/**
 * Tenure Theme Provider
 *
 * Provides dynamic theming context for the Tenure app based on:
 * 1. User's RIASEC profile (from Discover assessment) for primary/secondary colors
 * 2. Fixed semantic colors (success, warning, error) for consistency
 * 3. Light/Dark mode preference with system detection
 * 4. Calm theme colors for eye-friendly experience
 *
 * Usage:
 *   <TenureThemeProvider>
 *     <YourComponent />
 *   </TenureThemeProvider>
 *
 *   // In components:
 *   const theme = useTenureTheme();
 *   <div style={{ color: theme.colors.primary }}>...</div>
 *   <div style={{ color: theme.semantic.success.base }}>...</div>
 *
 *   // Toggle theme mode:
 *   const { mode, setThemeMode } = useThemeMode();
 *   <button onClick={() => setThemeMode('dark')}>Dark</button>
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import {
  createContext,
  useContext,
  ParentComponent,
  createMemo,
  createSignal,
  createEffect,
  Accessor,
  onMount,
  onCleanup,
} from 'solid-js';
import { liquidTenure } from './pipeline/theme/liquid-tenure';
import { getCurrentDuotone } from './pipeline/theme/riasec-colors';
import {
  semanticColors,
  velocityColors,
  scoreColors,
  agingColors,
  trendColors,
} from '../../theme/semantic-colors';
import {
  ThemeMode,
  CalmTheme,
  CalmSemanticColors,
  getCalmTheme,
  getEffectiveTheme,
  saveThemeMode,
  loadThemeMode,
  systemPrefersDark,
  applyCalmThemeToDocument,
  verifyCalmThemeApplied,
} from '../../theme/calm-theme';
import { logger } from '@shared/auth'

// ============================================================================
// THEME TYPE DEFINITION
// ============================================================================

export type TenureTheme = Omit<typeof liquidTenure, 'semantic'> & {
  semantic: SemanticColors;
  velocity: typeof velocityColors;
  score: typeof scoreColors;
  aging: typeof agingColors;
  trend: typeof trendColors;
  // Dynamic colors from RIASEC profile
  dynamic: {
    primary: string;
    secondary: string;
  };
  // Calm theme integration
  calm: CalmTheme;
  // Current mode
  mode: 'light' | 'dark';
};

// ============================================================================
// CONTEXT CREATION
// ============================================================================

interface ThemeModeContextValue {
  /** Current theme mode setting ('light', 'dark', or 'system') */
  mode: Accessor<ThemeMode>;
  /** Currently effective mode ('light' or 'dark', resolved from system if needed) */
  effectiveMode: Accessor<'light' | 'dark'>;
  /** Set the theme mode preference */
  setThemeMode: (mode: ThemeMode) => void;
  /** Toggle between light and dark (cycles through system -> light -> dark -> system) */
  toggleTheme: () => void;
}

const TenureThemeContext = createContext<TenureTheme>();
const ThemeModeContext = createContext<ThemeModeContextValue>();

// ============================================================================
// HOOKS
// ============================================================================

/**
 * Hook to access Tenure theme in any child component
 *
 * @throws Error if used outside TenureThemeProvider
 * @returns TenureTheme object with all theme tokens
 *
 * @example
 * const theme = useTenureTheme();
 * <div style={{ color: theme.colors.primary }}>Themed text</div>
 * <div style={{ background: theme.semantic.success.bg }}>Success card</div>
 * <div style={{ color: theme.calm.colors.text }}>Calm text</div>
 */
export function useTenureTheme(): TenureTheme {
  const context = useContext(TenureThemeContext);
  if (!context) {
    throw new Error('useTenureTheme must be used within TenureThemeProvider');
  }
  return context;
}

/**
 * Hook to access theme mode controls
 *
 * @throws Error if used outside TenureThemeProvider
 * @returns ThemeModeContextValue with mode state and setters
 *
 * @example
 * const { mode, effectiveMode, setThemeMode, toggleTheme } = useThemeMode();
 * <span>Current: {effectiveMode()}</span>
 * <button onClick={toggleTheme}>Toggle</button>
 */
export function useThemeMode(): ThemeModeContextValue {
  const context = useContext(ThemeModeContext);
  if (!context) {
    throw new Error('useThemeMode must be used within TenureThemeProvider');
  }
  return context;
}

// ============================================================================
// MERGE CALM SEMANTIC WITH LEGACY SEMANTIC
// ============================================================================

/**
 * Semantic color set structure
 */
interface SemanticColorSet {
  base: string;
  light: string;
  dark: string;
  bg: string;
  border: string;
}

/**
 * Semantic colors collection
 */
interface SemanticColors {
  success: SemanticColorSet;
  warning: SemanticColorSet;
  error: SemanticColorSet;
  info: SemanticColorSet;
  optimal: SemanticColorSet;
  neutral: SemanticColorSet;
}

/**
 * Merge calm semantic colors with legacy semantic colors
 * Uses calm colors when available, falls back to legacy
 */
function mergeSemanticColors(
  calm: CalmSemanticColors,
  _legacy: typeof semanticColors
): SemanticColors {
  return {
    success: {
      base: calm.success.base,
      light: calm.success.light,
      dark: calm.success.dark,
      bg: calm.success.bg,
      border: calm.success.border,
    },
    warning: {
      base: calm.warning.base,
      light: calm.warning.light,
      dark: calm.warning.dark,
      bg: calm.warning.bg,
      border: calm.warning.border,
    },
    error: {
      base: calm.error.base,
      light: calm.error.light,
      dark: calm.error.dark,
      bg: calm.error.bg,
      border: calm.error.border,
    },
    info: {
      base: calm.info.base,
      light: calm.info.light,
      dark: calm.info.dark,
      bg: calm.info.bg,
      border: calm.info.border,
    },
    optimal: {
      base: calm.optimal.base,
      light: calm.optimal.light,
      dark: calm.optimal.dark,
      bg: calm.optimal.bg,
      border: calm.optimal.border,
    },
    neutral: {
      base: calm.neutral.base,
      light: calm.neutral.light,
      dark: calm.neutral.dark,
      bg: calm.neutral.bg,
      border: calm.neutral.border,
    },
  };
}

// ============================================================================
// PROVIDER COMPONENT
// ============================================================================

/**
 * TenureThemeProvider - Provides theme context to all Tenure components
 *
 * Features:
 * - Loads RIASEC profile from localStorage for dynamic colors
 * - Manages light/dark/system theme mode with persistence
 * - Respects system preference on first load
 * - Applies CSS custom properties to document root
 * - Provides smooth transitions between modes
 * - Merges calm theme colors for eye-friendly experience
 *
 * @example
 * <TenureThemeProvider>
 *   <PipelineView />
 *   <TrendsView />
 * </TenureThemeProvider>
 */
export const TenureThemeProvider: ParentComponent = (props) => {
  // Theme mode state
  const [mode, setMode] = createSignal<ThemeMode>('system');

  // Effective mode (resolved from system if needed)
  const effectiveMode = createMemo((): 'light' | 'dark' => {
    const currentMode = mode();
    if (currentMode === 'system') {
      return systemPrefersDark() ? 'dark' : 'light';
    }
    return currentMode;
  });

  // Load saved mode on mount
  onMount(() => {
    const savedMode = loadThemeMode();
    setMode(savedMode);
    logger.features.info('Tenure theme provider mounted', { savedMode });

    // Apply initial theme to document
    const initialMode = effectiveMode();
    applyCalmThemeToDocument(initialMode);
    logger.features.debug('Initial theme applied', { mode: initialMode });

    // Verify theme was applied correctly
    const verified = verifyCalmThemeApplied();
    if (!verified) {
      logger.features.warn('Theme verification failed on mount, retrying...');
      // Retry once after a short delay
      setTimeout(() => {
        applyCalmThemeToDocument(effectiveMode());
        const retryVerified = verifyCalmThemeApplied();
        logger.features.info('Theme retry result', { success: retryVerified });
      }, 100);
    }

    // Listen for system preference changes
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = () => {
      if (mode() === 'system') {
        // Re-apply theme when system changes (memo will update effectiveMode)
        const newMode = effectiveMode();
        applyCalmThemeToDocument(newMode);
        logger.features.debug('Theme updated for system change', { newMode });
      }
    };

    mediaQuery.addEventListener('change', handleChange);

    // Cleanup
    onCleanup(() => {
      mediaQuery.removeEventListener('change', handleChange);
    });
  });

  // Apply theme when effective mode changes
  createEffect(() => {
    const currentEffectiveMode = effectiveMode();
    applyCalmThemeToDocument(currentEffectiveMode);
    logger.features.debug('Theme applied from effect', { mode: currentEffectiveMode });

    // Verify after effect runs
    const verified = verifyCalmThemeApplied();
    if (!verified) {
      logger.features.warn('Theme verification failed in effect', { mode: currentEffectiveMode });
    }
  });

  // Set theme mode and persist
  const handleSetThemeMode = (newMode: ThemeMode) => {
    setMode(newMode);
    saveThemeMode(newMode);
  };

  // Toggle between light/dark/system
  const toggleTheme = () => {
    const currentMode = mode();
    let newMode: ThemeMode;

    if (currentMode === 'system') {
      newMode = 'light';
    } else if (currentMode === 'light') {
      newMode = 'dark';
    } else {
      newMode = 'system';
    }

    handleSetThemeMode(newMode);
  };

  // Create reactive theme object
  const theme = createMemo((): TenureTheme => {
    // Get effective mode and calm theme
    const currentMode = effectiveMode();
    const calmTheme = getCalmTheme(currentMode);

    // Get dynamic colors from RIASEC profile
    const duotone = getCurrentDuotone();

    // Merge semantic colors
    const mergedSemantic = mergeSemanticColors(calmTheme.semantic, semanticColors);

    return {
      ...liquidTenure,
      // Override base colors with dynamic RIASEC colors
      colors: {
        ...liquidTenure.colors,
        primary: duotone.primary,
        secondary: duotone.secondary,
      },
      // Add merged semantic colors (calm theme preferred)
      semantic: mergedSemantic,
      velocity: velocityColors,
      score: scoreColors,
      aging: agingColors,
      trend: trendColors,
      // Expose dynamic colors separately
      dynamic: {
        primary: duotone.primary,
        secondary: duotone.secondary,
      },
      // Add calm theme
      calm: calmTheme,
      // Add current mode
      mode: currentMode,
    };
  });

  // Context values
  const modeContextValue: ThemeModeContextValue = {
    mode,
    effectiveMode,
    setThemeMode: handleSetThemeMode,
    toggleTheme,
  };

  return (
    <ThemeModeContext.Provider value={modeContextValue}>
      <TenureThemeContext.Provider value={theme()}>{props.children}</TenureThemeContext.Provider>
    </ThemeModeContext.Provider>
  );
};

// ============================================================================
// HELPER HOOKS
// ============================================================================

/**
 * Hook to get semantic colors only (success, warning, error, etc.)
 */
export function useSemanticColors() {
  const theme = useTenureTheme();
  return theme.semantic;
}

/**
 * Hook to get dynamic RIASEC-based colors only
 */
export function useDynamicColors() {
  const theme = useTenureTheme();
  return theme.dynamic;
}

/**
 * Hook to get velocity status colors
 */
export function useVelocityColors() {
  const theme = useTenureTheme();
  return theme.velocity;
}

/**
 * Hook to get score range colors
 */
export function useScoreColors() {
  const theme = useTenureTheme();
  return theme.score;
}

/**
 * Hook to get aging indicator colors
 */
export function useAgingColors() {
  const theme = useTenureTheme();
  return theme.aging;
}

/**
 * Hook to get trend direction colors
 */
export function useTrendColors() {
  const theme = useTenureTheme();
  return theme.trend;
}

/**
 * Hook to get calm theme colors (eye-friendly palette)
 */
export function useCalmTheme(): CalmTheme {
  const theme = useTenureTheme();
  return theme.calm;
}

// ============================================================================
// RE-EXPORTS FOR CONVENIENCE
// ============================================================================

export {
  semanticColors,
  velocityColors,
  scoreColors,
  agingColors,
  trendColors,
  getCalmTheme,
  getEffectiveTheme,
  saveThemeMode,
  loadThemeMode,
  systemPrefersDark,
  applyCalmThemeToDocument,
  verifyCalmThemeApplied,
};

export type { ThemeMode, CalmTheme } from '../../theme/calm-theme';

export type {
  SemanticColorKey,
  VelocityStatus,
  ScoreRange,
  AgingStatus,
  TrendDirection,
} from '../../theme/semantic-colors';
