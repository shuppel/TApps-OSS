/**
 * JobTitlePanel - Create resume variant for a specific job title/role
 *
 * Different from MutationPanel (JD-based):
 * - Uses O*NET occupation search instead of JD text
 * - Fetches role requirements from O*NET API
 * - Shows RIASEC-based suggestions as clickable chips
 * - Transforms resume to match role archetype
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, Show, For, createEffect, onCleanup, onMount } from 'solid-js';
import { Portal } from 'solid-js/web';
import { FileText, FilePlus, Lightning } from 'phosphor-solid';
import {
  searchOccupationByTitle,
  getOccupationDetails,
  type OnetOccupationSkills,
} from '../../../../services/onet';
// TODO: Extract usage-tracker to @shared/* workspace package
import { getMutationsRemaining, getUsageSummary } from '../../../../lib/usage-tracker';
import { canUseMutation } from '@shared/auth'
import { logger } from '@shared/auth'
import { IconSearch, IconLoader } from '../../pipeline/ui/Icons';
import { Paywall } from '@shared/auth'
import { calmTokens } from '../../../../theme/calm-tokens';
import { useMobile } from '../../lib/use-mobile';
import { mobileTokens } from '@/theme/mobile-tokens';

interface JobTitlePanelProps {
  onMutate: (params: {
    occupationCode: string;
    occupationTitle: string;
    occupationData: OnetOccupationSkills;
    strategy: 'standard' | 'cv' | 'force';
  }) => void;
  isLoading?: boolean;
  riasecScores?: { code: string; score: number; label: string }[];
  currentTheme: () => {
    colors: {
      primary: string;
      secondary: string;
      text: string;
      textMuted: string;
      textOnPrimary: string;
      background: string;
      surface: string;
      border: string;
      success: string;
      error: string;
    };
    fonts: { body: string; heading: string };
    gradients: { primary: string };
  };
}

interface OccupationResult {
  code: string;
  title: string;
}

export const JobTitlePanel: Component<JobTitlePanelProps> = (props) => {
  const theme = () => props.currentTheme();
  const isMobile = useMobile();

  const [searchQuery, setSearchQuery] = createSignal('');
  const [searchResults, setSearchResults] = createSignal<OccupationResult[]>([]);
  const [isSearching, setIsSearching] = createSignal(false);
  const [selectedOccupation, setSelectedOccupation] = createSignal<OccupationResult | null>(null);
  const [occupationData, setOccupationData] = createSignal<OnetOccupationSkills | null>(null);
  const [isLoadingDetails, setIsLoadingDetails] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);
  const [showDropdown, setShowDropdown] = createSignal(false);
  const [showPaywall, setShowPaywall] = createSignal(false);
  const [selectedIndex, setSelectedIndex] = createSignal(0);
  const [inputEl, setInputEl] = createSignal<HTMLInputElement | null>(null);
  const [dropdownPos, setDropdownPos] = createSignal({ top: 0, left: 0, width: 0 });
  const [strategy, setStrategy] = createSignal<'standard' | 'cv' | 'force'>('standard');
  let containerRef: HTMLDivElement | undefined;

  // Debounced search
  let searchTimeout: ReturnType<typeof setTimeout>;

  createEffect(() => {
    const query = searchQuery();
    if (query.length < 2) {
      setSearchResults([]);
      setShowDropdown(false);
      return;
    }

    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(async () => {
      setIsSearching(true);
      try {
        const results = await searchOccupationByTitle(query);
        setSearchResults(results.slice(0, 10)); // Limit to 10 results
        setShowDropdown(results.length > 0);
      } catch (e) {
        logger.onet.error('Search failed:', e);
      } finally {
        setIsSearching(false);
      }
    }, 300);
  });

  onCleanup(() => clearTimeout(searchTimeout));

  // Reset selection when results change
  createEffect(() => {
    searchResults();
    setSelectedIndex(0);
  });

  // Update dropdown position
  const updatePosition = () => {
    const el = inputEl();
    if (el) {
      const rect = el.getBoundingClientRect();
      setDropdownPos({
        top: rect.bottom + 8,
        left: rect.left,
        width: rect.width,
      });
    }
  };

  createEffect(() => {
    if (inputEl()) {
      updatePosition();
    }
  });

  createEffect(() => {
    if (showDropdown() && searchResults().length > 0) {
      updatePosition();
    }
  });

  // Close dropdown when clicking outside
  const handleClickOutside = (e: MouseEvent) => {
    if (containerRef && !containerRef.contains(e.target as Node)) {
      setShowDropdown(false);
    }
  };

  onMount(() => {
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('resize', updatePosition);
    onCleanup(() => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('resize', updatePosition);
    });
  });

  // Keyboard navigation
  const handleKeyDown = (e: KeyboardEvent) => {
    const results = searchResults();

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        if (results.length > 0) {
          setShowDropdown(true);
          setSelectedIndex((i) => (i + 1) % results.length);
        }
        break;
      case 'ArrowUp':
        e.preventDefault();
        if (results.length > 0) {
          setShowDropdown(true);
          setSelectedIndex((i) => (i - 1 + results.length) % results.length);
        }
        break;
      case 'Enter':
        e.preventDefault();
        if (showDropdown() && results.length > 0) {
          handleSelectOccupation(results[selectedIndex()]);
        }
        break;
      case 'Escape':
        setShowDropdown(false);
        break;
    }
  };

  // Load occupation details when selected
  createEffect(() => {
    const occupation = selectedOccupation();
    if (!occupation) {
      setOccupationData(null);
      return;
    }

    setIsLoadingDetails(true);
    getOccupationDetails(occupation.code)
      .then((data) => {
        setOccupationData(data);
      })
      .catch((e) => {
        logger.onet.error('Failed to load occupation details:', e);
        setError('Failed to load occupation details');
      })
      .finally(() => {
        setIsLoadingDetails(false);
      });
  });

  const handleSelectOccupation = (occupation: OccupationResult) => {
    setSelectedOccupation(occupation);
    setSearchQuery(occupation.title);
    setShowDropdown(false);
  };

  const handleSelectSuggestion = (title: string) => {
    setSearchQuery(title);
    // Trigger search
  };

  const usageSummary = () => getUsageSummary();
  const canMutate = () => {
    const access = canUseMutation();
    const hasQuota = getMutationsRemaining() > 0;
    return access.allowed && hasQuota;
  };

  const handleMutate = () => {
    setError(null);

    if (!selectedOccupation()) {
      setError('Please select a job title from the search results');
      return;
    }

    if (!occupationData()) {
      setError('Please wait for occupation data to load');
      return;
    }

    // Check access first
    const access = canUseMutation();
    if (!access.allowed) {
      // Show paywall for subscription issues
      if (access.requiresAuth || access.requiresSubscription) {
        setShowPaywall(true);
        return;
      }
    }

    // Check quota separately
    if (getMutationsRemaining() <= 0) {
      setError('You have reached your mutation limit for this month. Limit resets on the 1st.');
      return;
    }

    props.onMutate({
      occupationCode: selectedOccupation()!.code,
      occupationTitle: selectedOccupation()!.title,
      occupationData: occupationData()!,
      strategy: strategy(),
    });
  };

  // RIASEC-based suggestions
  const getRiasecSuggestions = (): string[] => {
    if (!props.riasecScores || props.riasecScores.length === 0) {
      return [];
    }

    const topCode = props.riasecScores[0].code.toUpperCase();
    const suggestions: Record<string, string[]> = {
      R: [
        'Mechanical Engineer',
        'Electrician',
        'Construction Manager',
        'Lab Technician',
        'Civil Engineer',
      ],
      I: [
        'Data Scientist',
        'Software Developer',
        'Research Scientist',
        'Financial Analyst',
        'Pharmacist',
      ],
      A: ['Graphic Designer', 'UX Designer', 'Marketing Manager', 'Content Writer', 'Architect'],
      S: [
        'Registered Nurse',
        'Teacher',
        'Social Worker',
        'Human Resources Manager',
        'Physical Therapist',
      ],
      E: [
        'Sales Manager',
        'Business Analyst',
        'Project Manager',
        'Real Estate Agent',
        'Operations Manager',
      ],
      C: [
        'Accountant',
        'Financial Analyst',
        'Administrative Manager',
        'Quality Assurance',
        'Compliance Officer',
      ],
    };

    return suggestions[topCode] || [];
  };

  const STRATEGIES: {
    key: 'standard' | 'cv' | 'force';
    label: string;
    description: string;
    icon: typeof FileText;
    recommended?: boolean;
    warning?: string;
  }[] = [
    {
      key: 'standard',
      label: 'Standard Resume',
      description: 'Professional, balanced tone optimized for most job applications',
      icon: FileText,
      recommended: true,
    },
    {
      key: 'cv',
      label: 'Curriculum Vitae',
      description: 'Comprehensive academic format with full detail and chronology',
      icon: FilePlus,
    },
    {
      key: 'force',
      label: 'ForceResume (Aggressive)',
      description: 'High-impact, assertive tone designed to stand out boldly',
      icon: Lightning,
      warning: 'May come across as overly aggressive for conservative industries',
    },
  ];

  return (
    <div
      style={{
        padding: isMobile() ? mobileTokens.spacing.lg : mobileTokens.spacing.xl,
        background: 'rgba(255, 255, 255, 0.02)',
        border: `1px solid ${theme().colors.border}`,
        'border-radius': '16px',
      }}
    >
      {/* Header */}
      <div style={{ 'margin-bottom': mobileTokens.spacing.lg }}>
        <h3
          style={{
            margin: '0 0 8px',
            'font-size': isMobile() ? mobileTokens.fontSize['2xl'] : mobileTokens.fontSize['4xl'],
            color: theme().colors.text,
            'font-family': theme().fonts.heading,
          }}
        >
          Create Resume for Job Title
        </h3>
        <p
          style={{
            margin: 0,
            'font-size': '14px',
            color: theme().colors.textMuted,
          }}
        >
          Search for a role and we'll optimize your resume using industry-standard requirements from
          O*NET
        </p>
      </div>

      {/* RIASEC Suggestions */}
      <Show when={getRiasecSuggestions().length > 0}>
        <div style={{ 'margin-bottom': mobileTokens.spacing.lg }}>
          <label
            style={{
              display: 'block',
              'margin-bottom': '12px',
              'font-size': '14px',
              'font-weight': '600',
              color: theme().colors.text,
            }}
          >
            Suggested based on your profile
          </label>
          <div style={{ display: 'flex', 'flex-wrap': 'wrap', gap: '10px' }}>
            <For each={getRiasecSuggestions()}>
              {(suggestion) => (
                <button
                  onClick={() => handleSelectSuggestion(suggestion)}
                  style={{
                    padding: '10px 16px',
                    background: `${theme().colors.primary}15`,
                    border: `1px solid ${theme().colors.primary}40`,
                    'border-radius': '8px',
                    color: theme().colors.text,
                    'font-size': '14px',
                    'font-weight': '500',
                    cursor: 'pointer',
                    'font-family': theme().fonts.body,
                    transition: 'all 0.2s',
                    'min-height': mobileTokens.touchTargets.minimum,
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = `${theme().colors.primary}25`;
                    e.currentTarget.style.borderColor = theme().colors.primary;
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = `${theme().colors.primary}15`;
                    e.currentTarget.style.borderColor = `${theme().colors.primary}40`;
                  }}
                  onMouseDown={(e) => {
                    e.currentTarget.style.opacity = '0.8';
                  }}
                  onMouseUp={(e) => {
                    e.currentTarget.style.opacity = '1';
                  }}
                  onTouchStart={(e) => {
                    e.currentTarget.style.opacity = '0.8';
                  }}
                  onTouchEnd={(e) => {
                    e.currentTarget.style.opacity = '1';
                  }}
                >
                  {suggestion}
                </button>
              )}
            </For>
          </div>
        </div>
      </Show>

      {/* Job Title Search */}
      <div
        ref={containerRef}
        style={{ 'margin-bottom': mobileTokens.spacing.lg, position: 'relative' }}
      >
        <label
          style={{
            display: 'block',
            'margin-bottom': '8px',
            'font-size': '14px',
            'font-weight': '600',
            color: theme().colors.text,
          }}
        >
          Search Job Title *
        </label>
        <div style={{ position: 'relative' }}>
          <input
            ref={setInputEl}
            type="text"
            value={searchQuery()}
            onInput={(e) => {
              setSearchQuery(e.currentTarget.value);
              setSelectedOccupation(null);
              updatePosition();
              setShowDropdown(true);
            }}
            onFocus={() => {
              updatePosition();
              if (searchResults().length > 0) {
                setShowDropdown(true);
              }
            }}
            onKeyDown={handleKeyDown}
            placeholder="e.g., Software Developer, Registered Nurse, Project Manager..."
            disabled={props.isLoading}
            style={{
              width: '100%',
              padding: isMobile()
                ? `${mobileTokens.spacing.md} ${mobileTokens.spacing.lg}`
                : `${mobileTokens.spacing.lg} ${mobileTokens.spacing.xl}`,
              'padding-left': '44px',
              background: 'rgba(255, 255, 255, 0.05)',
              border: `1px solid ${selectedOccupation() ? theme().colors.success : theme().colors.border}`,
              'border-radius': '10px',
              color: theme().colors.text,
              'font-family': theme().fonts.body,
              'font-size': '15px',
              outline: 'none',
            }}
          />
          <div
            style={{
              position: 'absolute',
              left: '14px',
              top: '50%',
              transform: 'translateY(-50%)',
              color: theme().colors.textMuted,
              'pointer-events': 'none',
            }}
          >
            <Show when={isSearching()} fallback={<IconSearch size={18} />}>
              <IconLoader size={18} />
            </Show>
          </div>
        </div>

        {/* Search Results Dropdown - Portal */}
        <Show when={showDropdown() && searchResults().length > 0}>
          <Portal>
            <div
              style={{
                position: 'fixed',
                top: `${dropdownPos().top}px`,
                left: `${dropdownPos().left}px`,
                width: `${dropdownPos().width}px`,
                'max-width': isMobile() ? 'calc(100% - 32px)' : '600px',
                background: theme().colors.background || theme().colors.surface,
                'backdrop-filter': 'blur(12px)',
                border: `1px solid ${theme().colors.border}`,
                'border-radius': '10px',
                'box-shadow': '0 8px 24px rgba(0, 0, 0, 0.4)',
                'z-index': 9999,
                overflow: 'hidden',
                'overflow-x': 'hidden',
                'max-height': '300px',
                'overflow-y': 'auto',
              }}
            >
              <For each={searchResults()}>
                {(result, index) => (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      handleSelectOccupation(result);
                    }}
                    onMouseEnter={() => setSelectedIndex(index())}
                    style={{
                      width: '100%',
                      padding: '14px 16px',
                      background:
                        index() === selectedIndex()
                          ? calmTokens.colors.surfaceElevated
                          : 'transparent',
                      border: 'none',
                      'border-bottom':
                        index() === searchResults().length - 1
                          ? 'none'
                          : `1px solid ${theme().colors.border}`,
                      color: theme().colors.text,
                      'font-size': '14px',
                      'text-align': 'left',
                      cursor: 'pointer',
                      'font-family': theme().fonts.body,
                      transition: 'background 0.1s ease',
                      display: 'block',
                    }}
                  >
                    <div style={{ 'font-weight': '500' }}>{result.title}</div>
                    <div
                      style={{
                        'font-size': '12px',
                        color: theme().colors.textMuted,
                        'margin-top': '2px',
                      }}
                    >
                      O*NET Code: {result.code}
                    </div>
                  </button>
                )}
              </For>
            </div>
          </Portal>
        </Show>
      </div>

      {/* Selected Occupation Details */}
      <Show when={selectedOccupation()}>
        <div
          style={{
            'margin-bottom': mobileTokens.spacing.lg,
            padding: isMobile() ? mobileTokens.spacing.lg : mobileTokens.spacing.xl,
            background: `${theme().colors.success}10`,
            border: `1px solid ${theme().colors.success}40`,
            'border-radius': '12px',
          }}
        >
          <div
            style={{
              display: 'flex',
              'justify-content': 'space-between',
              'align-items': 'flex-start',
            }}
          >
            <div>
              <h4
                style={{
                  margin: '0 0 4px',
                  'font-size': isMobile() ? mobileTokens.fontSize.lg : mobileTokens.fontSize['2xl'],
                  color: theme().colors.text,
                  'font-family': theme().fonts.heading,
                }}
              >
                {selectedOccupation()!.title}
              </h4>
              <p style={{ margin: 0, 'font-size': '13px', color: theme().colors.textMuted }}>
                O*NET Code: {selectedOccupation()!.code}
              </p>
            </div>
            <button
              onClick={() => {
                setSelectedOccupation(null);
                setSearchQuery('');
              }}
              style={{
                padding: '12px 16px',
                background: 'transparent',
                border: `1px solid ${theme().colors.border}`,
                'border-radius': '6px',
                color: theme().colors.textMuted,
                'font-size': mobileTokens.fontSize.base,
                cursor: 'pointer',
                'min-height': mobileTokens.touchTargets.minimum,
              }}
              onMouseDown={(e) => {
                e.currentTarget.style.opacity = '0.8';
              }}
              onMouseUp={(e) => {
                e.currentTarget.style.opacity = '1';
              }}
              onTouchStart={(e) => {
                e.currentTarget.style.opacity = '0.8';
              }}
              onTouchEnd={(e) => {
                e.currentTarget.style.opacity = '1';
              }}
            >
              Change
            </button>
          </div>

          {/* Occupation Data Preview */}
          <Show when={isLoadingDetails()}>
            <div
              style={{ 'margin-top': '16px', display: 'flex', 'align-items': 'center', gap: '8px' }}
            >
              <IconLoader size={16} color={theme().colors.textMuted} />
              <span style={{ 'font-size': '13px', color: theme().colors.textMuted }}>
                Loading role requirements...
              </span>
            </div>
          </Show>

          <Show when={occupationData() && !isLoadingDetails()}>
            <div style={{ 'margin-top': '16px' }}>
              <div style={{ 'margin-bottom': '12px' }}>
                <div
                  style={{
                    'font-size': '12px',
                    'font-weight': '600',
                    color: theme().colors.text,
                    'margin-bottom': '6px',
                  }}
                >
                  Key Skills ({occupationData()!.skills.length})
                </div>
                <div style={{ display: 'flex', 'flex-wrap': 'wrap', gap: '6px' }}>
                  <For each={occupationData()!.skills.slice(0, 6)}>
                    {(skill) => (
                      <span
                        style={{
                          padding: '4px 10px',
                          background: 'rgba(255, 255, 255, 0.1)',
                          'border-radius': '4px',
                          'font-size': '12px',
                          color: theme().colors.text,
                        }}
                      >
                        {skill.name}
                      </span>
                    )}
                  </For>
                  <Show when={occupationData()!.skills.length > 6}>
                    <span
                      style={{
                        'font-size': '12px',
                        color: theme().colors.textMuted,
                        'align-self': 'center',
                      }}
                    >
                      +{occupationData()!.skills.length - 6} more
                    </span>
                  </Show>
                </div>
              </div>

              <div>
                <div
                  style={{
                    'font-size': '12px',
                    'font-weight': '600',
                    color: theme().colors.text,
                    'margin-bottom': '6px',
                  }}
                >
                  Technologies ({occupationData()!.technologies.length})
                </div>
                <div style={{ display: 'flex', 'flex-wrap': 'wrap', gap: '6px' }}>
                  <For each={occupationData()!.technologies.slice(0, 6)}>
                    {(tech) => (
                      <span
                        style={{
                          padding: '4px 10px',
                          background: `${theme().colors.primary}20`,
                          'border-radius': '4px',
                          'font-size': '12px',
                          color: theme().colors.primary,
                        }}
                      >
                        {tech}
                      </span>
                    )}
                  </For>
                  <Show when={occupationData()!.technologies.length > 6}>
                    <span
                      style={{
                        'font-size': '12px',
                        color: theme().colors.textMuted,
                        'align-self': 'center',
                      }}
                    >
                      +{occupationData()!.technologies.length - 6} more
                    </span>
                  </Show>
                </div>
              </div>
            </div>
          </Show>
        </div>

        {/* Strategy Selection */}
        <div style={{ 'margin-bottom': mobileTokens.spacing.lg }}>
          <label
            style={{
              display: 'block',
              'margin-bottom': '12px',
              'font-size': '14px',
              'font-weight': '600',
              color: theme().colors.text,
            }}
          >
            Resume Strategy
          </label>
          <div style={{ display: 'flex', 'flex-direction': 'column', gap: '10px' }}>
            <For each={STRATEGIES}>
              {(s) => {
                const isSelected = () => strategy() === s.key;
                const Icon = s.icon;
                return (
                  <button
                    onClick={() => setStrategy(s.key)}
                    style={{
                      display: 'flex',
                      'align-items': 'flex-start',
                      gap: '12px',
                      padding: isMobile() ? mobileTokens.spacing.lg : mobileTokens.spacing.xl,
                      background: isSelected()
                        ? `${theme().colors.primary}10`
                        : 'rgba(255, 255, 255, 0.03)',
                      border: `2px solid ${isSelected() ? theme().colors.primary : theme().colors.border}`,
                      'border-radius': '12px',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease',
                      'text-align': 'left',
                      width: '100%',
                    }}
                    onMouseEnter={(e) => {
                      if (!isSelected()) {
                        e.currentTarget.style.background = 'rgba(255, 255, 255, 0.06)';
                        e.currentTarget.style.borderColor = `${theme().colors.primary}60`;
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (!isSelected()) {
                        e.currentTarget.style.background = 'rgba(255, 255, 255, 0.03)';
                        e.currentTarget.style.borderColor = theme().colors.border;
                      }
                    }}
                    onMouseDown={(e) => {
                      if (!isSelected()) {
                        e.currentTarget.style.background = 'rgba(255, 255, 255, 0.06)';
                        e.currentTarget.style.borderColor = `${theme().colors.primary}60`;
                      }
                    }}
                    onMouseUp={(e) => {
                      if (!isSelected()) {
                        e.currentTarget.style.background = 'rgba(255, 255, 255, 0.03)';
                        e.currentTarget.style.borderColor = theme().colors.border;
                      }
                    }}
                    onTouchStart={(e) => {
                      if (!isSelected()) {
                        e.currentTarget.style.background = 'rgba(255, 255, 255, 0.06)';
                        e.currentTarget.style.borderColor = `${theme().colors.primary}60`;
                      }
                    }}
                    onTouchEnd={(e) => {
                      if (!isSelected()) {
                        e.currentTarget.style.background = 'rgba(255, 255, 255, 0.03)';
                        e.currentTarget.style.borderColor = theme().colors.border;
                      }
                    }}
                  >
                    <div
                      style={{
                        'flex-shrink': 0,
                        width: isMobile() ? '36px' : '40px',
                        height: isMobile() ? '36px' : '40px',
                        'border-radius': '10px',
                        display: 'flex',
                        'align-items': 'center',
                        'justify-content': 'center',
                        background: isSelected()
                          ? `${theme().colors.primary}20`
                          : 'rgba(255, 255, 255, 0.05)',
                        color: isSelected() ? theme().colors.primary : theme().colors.textMuted,
                      }}
                    >
                      <Icon size={20} weight={isSelected() ? 'fill' : 'regular'} />
                    </div>
                    <div style={{ flex: 1, 'min-width': 0 }}>
                      <div
                        style={{
                          display: 'flex',
                          'align-items': 'center',
                          gap: '8px',
                          'margin-bottom': '4px',
                        }}
                      >
                        <span
                          style={{
                            'font-size': '15px',
                            'font-weight': '600',
                            color: theme().colors.text,
                          }}
                        >
                          {s.label}
                        </span>
                        <Show when={s.recommended}>
                          <span
                            style={{
                              padding: '2px 8px',
                              background: `${theme().colors.primary}20`,
                              color: theme().colors.primary,
                              'border-radius': '4px',
                              'font-size': mobileTokens.fontSize.sm,
                              'font-weight': '600',
                            }}
                          >
                            Recommended
                          </span>
                        </Show>
                      </div>
                      <p
                        style={{
                          margin: 0,
                          'font-size': '13px',
                          color: theme().colors.textMuted,
                          'line-height': '1.4',
                        }}
                      >
                        {s.description}
                      </p>
                      <Show when={s.warning}>
                        <div
                          style={{
                            'margin-top': '8px',
                            padding: '8px 12px',
                            background: `${theme().colors.error}15`,
                            border: `1px solid ${theme().colors.error}30`,
                            'border-radius': '6px',
                            color: theme().colors.error,
                            'font-size': '12px',
                          }}
                        >
                          {s.warning}
                        </div>
                      </Show>
                    </div>
                  </button>
                );
              }}
            </For>
          </div>
        </div>
      </Show>

      {/* Error Message */}
      <Show when={error()}>
        <div
          style={{
            'margin-bottom': mobileTokens.spacing.md,
            padding: `${mobileTokens.spacing.md} ${mobileTokens.spacing.lg}`,
            background: `${theme().colors.error}20`,
            border: `1px solid ${theme().colors.error}`,
            'border-radius': '8px',
            color: theme().colors.error,
            'font-size': '14px',
          }}
        >
          {error()}
        </div>
      </Show>

      {/* Action Button */}
      <div style={{ display: 'flex', 'align-items': 'center', 'justify-content': 'space-between' }}>
        <button
          onClick={handleMutate}
          disabled={props.isLoading || !canMutate() || !selectedOccupation() || !occupationData()}
          style={{
            padding: '14px 32px',
            background:
              canMutate() && selectedOccupation() && occupationData()
                ? theme().gradients.primary
                : theme().colors.border,
            border: 'none',
            'border-radius': '10px',
            color:
              canMutate() && selectedOccupation()
                ? theme().colors.textOnPrimary
                : theme().colors.textMuted,
            'font-family': theme().fonts.body,
            'font-size': '16px',
            'font-weight': '600',
            cursor:
              props.isLoading || !canMutate() || !selectedOccupation() ? 'not-allowed' : 'pointer',
            opacity: props.isLoading ? 0.6 : 1,
            'min-height': mobileTokens.touchTargets.minimum,
          }}
          onMouseDown={(e) => {
            if (!props.isLoading && canMutate() && selectedOccupation() && occupationData()) {
              e.currentTarget.style.opacity = '0.8';
            }
          }}
          onMouseUp={(e) => {
            if (!props.isLoading && canMutate() && selectedOccupation() && occupationData()) {
              e.currentTarget.style.opacity = '1';
            }
          }}
          onTouchStart={(e) => {
            if (!props.isLoading && canMutate() && selectedOccupation() && occupationData()) {
              e.currentTarget.style.opacity = '0.8';
            }
          }}
          onTouchEnd={(e) => {
            if (!props.isLoading && canMutate() && selectedOccupation() && occupationData()) {
              e.currentTarget.style.opacity = '1';
            }
          }}
        >
          {props.isLoading ? 'Creating Variant...' : 'Create Resume Variant'}
        </button>

        <div
          style={{
            'font-size': '14px',
            color: theme().colors.textMuted,
          }}
        >
          {usageSummary().mutations.remaining === -1
            ? 'Unlimited mutations'
            : `${usageSummary().mutations.remaining}/${usageSummary().mutations.limit} mutations left`}
        </div>
      </div>

      {/* Paywall Modal */}
      <Paywall
        isOpen={showPaywall()}
        onClose={() => setShowPaywall(false)}
        feature="tenure_extras"
        featureName="Role-Based Resume Mutation"
      />
    </div>
  );
};
