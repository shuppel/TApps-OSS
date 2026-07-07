/**
 * ApplyView - Redesigned Job Search & Application View
 *
 * Redesign goals:
 * - Match Discover/Prepare floating card design (no background div)
 * - Power-user focused search UI
 * - Floating token card at screen edge
 * - Same-page transitions (no view switching)
 * - Cards/List view toggle
 * - Portal-based dropdowns (not clipped)
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import {
  Component,
  createSignal,
  Show,
  For,
  onMount,
  createEffect,
  createMemo,
  onCleanup,
  on,
} from 'solid-js';
import { Portal } from 'solid-js/web';
import {
  MagnifyingGlass,
  MapPin,
  Buildings,
  Coin,
  Check,
  Faders,
  CaretUp,
  CaretDown,
  Eye,
  Rocket,
  ListBullets,
  SquaresFour,
  SpinnerGap,
  Clock,
  Briefcase,
  X,
  Star,
  ClockCounterClockwise,
  Trash,
  Brain,
  Lock,
} from 'phosphor-solid';
import { logger } from '@shared/auth'
import { authFetch } from '@shared/auth'
import { useMobile } from '../lib/use-mobile';
import { MobileMenuProvider, MobileDrawer } from '../lib/mobile-menu-context';
import { MobileHeader, MOBILE_HEADER_HEIGHT } from '../lib/MobileHeader';
import { startApplyStorePersistence } from './store';
import { initCreditsStore } from './stores/credits.store';
import { Grid, Container } from '@shared/ui'
import { FluidCard } from '../pipeline/ui/FluidCard';
import {
  loadSearchHistory,
  loadFavoriteSearches,
  loadAppliedJobs,
  addToSearchHistory,
  addFavoriteSearch,
  removeFavoriteSearch,
  saveAppliedJobs,
  type SearchHistoryEntry,
  type FavoriteSearch,
} from './search-storage';
import {
  getPricingPreview,
  submitBulkApply,
  streamBatchProgress,
  formatTokenCost,
  type PricingBreakdown,
  type BulkApplyResponse,
} from './services/bulk-apply.service';
import { MatchBadge } from './components/MatchBadge';
import { EvaluationModal } from './components/EvaluationModal';
import { canUseMutation } from '@shared/auth'
import { Paywall } from '@shared/auth'
import { calmTokens } from '@/theme/calm-tokens';
import { PillTabs } from '@/components/tenure/ui/PillTabs';
import { liquidTenure } from '../pipeline/theme/liquid-tenure';
import { useLocation, useNavigate } from '@tanstack/solid-router';
import { MobileDrawerNavItem } from '../lib/mobile-menu-context';
import { HitListView } from './components/HitListView';

// ============================================================================
// TYPES
// ============================================================================

interface ApplyViewProps {
  currentTheme?: () => Partial<typeof liquidTenure> & typeof liquidTenure;
  onOpenProfile?: () => void;
  onOpenSettings?: () => void;
}

export interface JobResult {
  id: string;
  title: string;
  company: string;
  companyLogo?: string;
  location?: string;
  locationType?: 'remote' | 'hybrid' | 'onsite';
  description?: string;
  descriptionSnippet?: string;
  salary?: {
    min?: number;
    max?: number;
    currency?: string;
    period?: 'yearly' | 'monthly' | 'hourly';
  };
  jobUrl: string;
  applyUrl?: string;
  source: string;
  postedAt?: string;
  employmentType?: string;
  // Match scoring fields
  matchScore?: number;
  matchedSkills?: string[];
  missingSkills?: string[];
}

interface GeoSuggestion {
  id: string;
  label: string;
  value: string;
  type: 'city' | 'metro' | 'state' | 'remote' | 'country';
}

interface Suggestion {
  id: string;
  label: string;
  value: string;
  type: 'job_title' | 'company' | 'keyword';
  source: string;
}

// ============================================================================
// VIEW MODES
// ============================================================================
type ViewMode = 'cards' | 'list';

// ============================================================================
// APPLY SUB-SECTIONS
// ============================================================================
type ApplySection = 'search' | 'hitlist';

const WrappedMagnifyingGlass: Component<{ size?: number; color?: string }> = (props) => (
  <MagnifyingGlass size={props.size} color={props.color} />
);
const WrappedBuildings: Component<{ size?: number; color?: string }> = (props) => (
  <Buildings size={props.size} color={props.color} />
);

const APPLY_NAV_ITEMS: MobileDrawerNavItem[] = [
  {
    id: 'search',
    label: 'Search',
    icon: WrappedMagnifyingGlass,
    ariaLabel: 'Job search and apply',
  },
  {
    id: 'hitlist',
    label: 'Hit List',
    icon: WrappedBuildings,
    ariaLabel: 'Strategic company hit list',
  },
];

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export const ApplyView: Component<ApplyViewProps> = (props) => {
  // v1.2.3: Start persistence effects only while Apply is mounted
  let disposePersistence: (() => void) | undefined;

  onMount(() => {
    disposePersistence = startApplyStorePersistence();
    initCreditsStore();
    onCleanup(() => {
      disposePersistence?.();
    });
  });

  const isMobile = useMobile();
  const log = logger.create('ApplyView');

  const location = useLocation();
  const navigate = useNavigate();

  // Parse active section from URL: /tenure/apply/search or /tenure/apply/hitlist
  const activeSection = createMemo((): ApplySection => {
    const path = location.pathname;
    const match = path.match(/\/tenure\/apply\/([^/]+)/);
    if (match) {
      const section = match[1] as ApplySection;
      if (['search', 'hitlist'].includes(section)) return section;
    }
    return 'search';
  });

  // Redirect base /tenure/apply -> /tenure/apply/search
  createEffect(
    on(
      () => location.pathname,
      (path) => {
        if (path === '/tenure/apply' || path === '/tenure/apply/') {
          navigate({ to: '/tenure/apply/search', ...{ replace: true } });
        }
      }
    )
  );

  // Theme merged with applyDesign defaults - uses CSS custom properties with fallbacks
  const theme = () => {
    const provided = props.currentTheme?.() || {};
    return {
      colors: {
        background: 'var(--calm-background, #1A1A2E)',
        surface: 'var(--calm-surface, #252422)',
        surfaceHover: 'var(--calm-surface-hover, rgba(255, 255, 255, 0.06))',
        border: 'var(--calm-border, rgba(255, 255, 255, 0.1))',
        text: 'var(--calm-text, #F5F3F0)',
        textMuted: 'var(--calm-text-muted, #9A9590)',
        primary: provided.colors?.primary,
        textOnPrimary: provided.colors?.textOnPrimary,
        ...(provided.colors || {}),
      },
      gradients: provided.gradients,
      fonts: provided.fonts || { body: "'Space Grotesk', system-ui, sans-serif" },
      spacing: provided.spacing || {},
      radii: provided.radii || { md: '12px', lg: '16px' },
    };
  };

  // Search state
  const [searchQuery, setSearchQuery] = createSignal('');
  const [locationQuery, setLocationQuery] = createSignal('');
  const [locationSuggestions, setLocationSuggestions] = createSignal<GeoSuggestion[]>([]);
  const [showLocationDropdown, setShowLocationDropdown] = createSignal(false);
  const [searchSuggestions, setSearchSuggestions] = createSignal<Suggestion[]>([]);
  const [showSearchDropdown, setShowSearchDropdown] = createSignal(false);
  const [isSearching, setIsSearching] = createSignal(false);
  const [hasSearched, setHasSearched] = createSignal(false);

  // Results state
  const [jobs, setJobs] = createSignal<JobResult[]>([]);
  const [selectedJobIds, setSelectedJobIds] = createSignal<Set<string>>(new Set());

  // Checkout state
  const [showCheckout, setShowCheckout] = createSignal(false);
  const [includeCoverLetter, setIncludeCoverLetter] = createSignal(false);
  const [pricing, setPricing] = createSignal<PricingBreakdown | null>(null);
  const [isCalculating, setIsCalculating] = createSignal(false);

  // Processing state
  const [batchResponse, setBatchResponse] = createSignal<BulkApplyResponse | null>(null);
  const [applyProgress, setApplyProgress] = createSignal(0);
  const [applyStatus, setApplyStatus] = createSignal<
    'idle' | 'processing' | 'completed' | 'failed'
  >('idle');

  const [selectAllMode, setSelectAllMode] = createSignal(false);
  const [totalResults, setTotalResults] = createSignal(0);
  const [currentPage, setCurrentPage] = createSignal(1);

  // Applied jobs tracking
  const [appliedJobIds, setAppliedJobIds] = createSignal<Set<string>>(new Set());

  // Search history and favorites
  const [searchHistory, setSearchHistory] = createSignal<SearchHistoryEntry[]>([]);
  const [favoriteSearches, setFavoriteSearches] = createSignal<FavoriteSearch[]>([]);
  const [showSearchHistory, setShowSearchHistory] = createSignal(false);
  const [showFavorites, setShowFavorites] = createSignal(false);
  const [favoriteNameInput, setFavoriteNameInput] = createSignal('');

  // Load data from storage on mount
  onMount(() => {
    setAppliedJobIds(loadAppliedJobs());
    setSearchHistory(loadSearchHistory());
    setFavoriteSearches(loadFavoriteSearches());
  });

  // Persist applied jobs to storage
  createEffect(() => {
    saveAppliedJobs(appliedJobIds());
  });

  // Search progress state
  const [searchProgress, setSearchProgress] = createSignal<
    { source: string; status: 'started' | 'complete' | 'error' | 'cached'; count?: number }[]
  >([]);
  const [searchElapsedMs, setSearchElapsedMs] = createSignal(0);

  // View mode
  const [viewMode, setViewMode] = createSignal<ViewMode>('cards');
  const [showFilters, setShowFilters] = createSignal(false);

  // Filters
  const [remoteOnly, setRemoteOnly] = createSignal(false);
  const [datePosted, setDatePosted] = createSignal<'all' | 'today' | '3days' | 'week' | 'month'>(
    'all'
  );
  const [employmentType, setEmploymentType] = createSignal<
    'all' | 'fulltime' | 'parttime' | 'contract' | 'intern'
  >('all');

  // Token balance
  const [creditBalance, setCreditBalance] = createSignal<number>(0);

  // Evaluation modal state
  const [showEvaluationModal, setShowEvaluationModal] = createSignal(false);
  const [evaluatingJob, setEvaluatingJob] = createSignal<JobResult | null>(null);

  // Paywall state for premium features
  const [showPaywall, setShowPaywall] = createSignal(false);

  // ============================================================================
  // HELPERS
  // ============================================================================

  const formatSalary = (salary?: JobResult['salary']) => {
    if (!salary) return null;
    const { min, max, currency = 'USD', period = 'yearly' } = salary;
    const symbol = currency === 'USD' ? '$' : currency;
    const periodLabel = period === 'yearly' ? '/yr' : period === 'monthly' ? '/mo' : '/hr';

    if (min && max)
      return `${symbol}${(min / 1000).toFixed(0)}k-${(max / 1000).toFixed(0)}k${periodLabel}`;
    if (min) return `${symbol}${(min / 1000).toFixed(0)}k+${periodLabel}`;
    if (max) return `Up to ${symbol}${(max / 1000).toFixed(0)}k${periodLabel}`;
    return null;
  };

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return null;
    const date = new Date(dateStr);
    const now = new Date();
    const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays}d ago`;
    if (diffDays < 30) return `${Math.floor(diffDays / 7)}w ago`;
    return `${Math.floor(diffDays / 30)}mo ago`;
  };

  // Get color based on match score
  const getMatchScoreColor = (score: number) => {
    if (score >= 80) return '#10B981'; // Green
    if (score >= 60) return '#3B82F6'; // Blue
    if (score >= 40) return '#F59E0B'; // Yellow
    return '#6B7280'; // Gray
  };

  // ============================================================================
  // API CALLS
  // ============================================================================

  const fetchCreditBalance = async () => {
    try {
      const res = await authFetch('/api/apply/credits');
      if (res.ok) {
        const data = await res.json();
        setCreditBalance(data.balance || 0);
      } else {
        log.error('Credits API error', { status: res.status });
      }
    } catch (err) {
      log.error('Failed to fetch credits', err);
    }
  };

  onMount(() => {
    void fetchCreditBalance();
  });

  const fetchSearchSuggestions = async (query: string) => {
    if (!query.trim() || query.length < 2) {
      setSearchSuggestions([]);
      return;
    }
    try {
      const res = await authFetch(`/api/apply/suggestions?q=${encodeURIComponent(query)}&limit=10`);
      if (res.ok) {
        const data = await res.json();
        setSearchSuggestions(data.suggestions || []);
      } else {
        log.error('Suggestions API error', { status: res.status });
        setSearchSuggestions([]);
      }
    } catch (err) {
      log.error('Search suggestions failed', err);
      setSearchSuggestions([]);
    }
  };

  let suggestionTimeout: ReturnType<typeof setTimeout>;
  const fetchSearchSuggestionsDebounced = (query: string) => {
    clearTimeout(suggestionTimeout);
    if (!query.trim()) {
      setSearchSuggestions([]);
      return;
    }
    suggestionTimeout = setTimeout(() => fetchSearchSuggestions(query), 200);
  };

  const fetchLocationSuggestions = async (query: string) => {
    if (!query.trim()) {
      setLocationSuggestions([]);
      return;
    }
    try {
      const res = await authFetch(`/api/apply/geography?q=${encodeURIComponent(query)}&limit=10`);
      if (res.ok) {
        const data = await res.json();
        // Geography API returns { suggestions: [...] }
        setLocationSuggestions(data.suggestions || []);
      } else {
        log.error('Geography API error', { status: res.status });
        setLocationSuggestions([]);
      }
    } catch (err) {
      log.error('Location suggestions failed', err);
      setLocationSuggestions([]);
    }
  };

  let locationTimeout: ReturnType<typeof setTimeout>;
  const fetchLocationDebounced = (query: string) => {
    clearTimeout(locationTimeout);
    if (!query.trim()) {
      setLocationSuggestions([]);
      return;
    }
    locationTimeout = setTimeout(() => fetchLocationSuggestions(query), 200);
  };

  const handleSearch = async (page = 1) => {
    if (!searchQuery().trim()) return;

    setIsSearching(true);
    setCurrentPage(page);
    setSearchProgress([]);
    setSearchElapsedMs(0);

    if (page === 1) {
      setJobs([]);
      setSelectedJobIds(new Set<string>());
      setSelectAllMode(false);
    }

    try {
      const body = {
        query: searchQuery(),
        page,
        pageSize: 20,
        location: locationQuery() || undefined,
        remoteOnly: remoteOnly(),
        datePosted: datePosted(),
        employmentType: employmentType(),
      };

      const token = localStorage.getItem('taco_session_token');
      let res = await fetch('/api/apply/search-stream', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: token ? `Bearer ${token}` : '',
        },
        body: JSON.stringify(body),
      });

      // Fallback to non-streaming endpoint if streaming is not available (405)
      let useFallback = false;
      if (res.status === 405) {
        useFallback = true;
        log.info('Streaming endpoint not available, falling back to regular search');
        res = await fetch('/api/apply/search', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: token ? `Bearer ${token}` : '',
          },
          body: JSON.stringify(body),
        });
      }

      if (!res.ok) {
        const errorText = await res.text();
        log.error('Search API error', { status: res.status, body: errorText });
        setIsSearching(false);
        return;
      }

      if (useFallback) {
        // Handle non-streaming JSON response
        const data = await res.json();

        if (data.error) {
          log.error('Search API error', data);
          setIsSearching(false);
          return;
        }

        // Set jobs - replace for new search, append for pagination
        if (page === 1) {
          setJobs(data.jobs);
        } else {
          setJobs((prev) => {
            const existingIds = new Set(prev.map((j) => j.id));
            const newJobs = data.jobs.filter((job: JobResult) => !existingIds.has(job.id));
            return [...prev, ...newJobs];
          });
        }
        setTotalResults(data.totalResults);
        setSearchElapsedMs(data.elapsedMs);
        setHasSearched(true);
        setCurrentPage(page);
        setIsSearching(false);

        // Save to search history
        if (page === 1) {
          saveSearchToHistory(data.totalResults);
        }

        // Auto-select new jobs if select-all mode is active
        if (selectAllMode() && page > 1) {
          setSelectedJobIds((prev) => {
            const next = new Set(prev);
            data.jobs.forEach((job: JobResult) => next.add(job.id));
            return next;
          });
        }
        return;
      }

      // Handle streaming response
      if (!res.body) {
        log.error('Search API error: no response body');
        setIsSearching(false);
        return;
      }

      // Read SSE stream
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n\n');
        buffer = lines.pop() || '';

        for (const chunk of lines) {
          const eventMatch = chunk.match(/event: (\w+)/);
          const dataMatch = chunk.match(/data: (.+)/);

          if (eventMatch && dataMatch) {
            const event = eventMatch[1];
            const data = JSON.parse(dataMatch[1]);

            switch (event) {
              case 'progress':
                setSearchProgress((prev) => [...prev, data]);
                if (data.elapsedMs) setSearchElapsedMs(data.elapsedMs);
                break;
              case 'results':
                // Progress indicator only - don't add jobs (they come in 'complete')
                setHasSearched(true);
                break;
              case 'complete':
                // Set final deduplicated jobs - replace for new search, append for pagination
                if (page === 1) {
                  setJobs(data.jobs);
                  setSelectedJobIds(new Set<string>());
                  setSelectAllMode(false);
                } else {
                  // For pagination, only append jobs that don't already exist
                  setJobs((prev) => {
                    const existingIds = new Set(prev.map((j) => j.id));
                    const newJobs = data.jobs.filter((job: JobResult) => !existingIds.has(job.id));
                    return [...prev, ...newJobs];
                  });
                }
                setTotalResults(data.totalResults);
                setSearchElapsedMs(data.elapsedMs);
                setCurrentPage(page);
                setIsSearching(false);

                // Save to search history
                if (page === 1) {
                  saveSearchToHistory(data.totalResults);
                }

                // Auto-select new jobs if select-all mode is active
                if (selectAllMode() && page > 1) {
                  setSelectedJobIds((prev) => {
                    const next = new Set(prev);
                    data.jobs.forEach((job: JobResult) => next.add(job.id));
                    return next;
                  });
                }
                break;
              case 'error':
                log.error('Search stream error', data);
                setIsSearching(false);
                break;
            }
          }
        }
      }
    } catch (err) {
      log.error('Search failed', err);
      setIsSearching(false);
    }
  };

  const selectSearchSuggestion = (suggestion: Suggestion) => {
    setSearchQuery(suggestion.value);
    setShowSearchDropdown(false);
    setSearchSuggestions([]);
    void handleSearch(1);
  };

  const selectLocation = (suggestion: GeoSuggestion) => {
    setLocationQuery(suggestion.value);
    setShowLocationDropdown(false);
    setLocationSuggestions([]);
  };

  const toggleJobSelection = (jobId: string) => {
    setSelectedJobIds((prev) => {
      const next = new Set(prev);
      if (next.has(jobId)) next.delete(jobId);
      else next.add(jobId);
      return next;
    });
  };

  const markJobApplied = (jobId: string) => {
    setAppliedJobIds((prev) => {
      const next = new Set(prev);
      next.add(jobId);
      return next;
    });
    // Also remove from selection since it's been applied
    setSelectedJobIds((prev) => {
      const next = new Set(prev);
      next.delete(jobId);
      return next;
    });
  };

  const unmarkJobApplied = (jobId: string) => {
    setAppliedJobIds((prev) => {
      const next = new Set(prev);
      next.delete(jobId);
      return next;
    });
  };

  const isJobApplied = (jobId: string) => appliedJobIds().has(jobId);

  // Check if user has premium access for analysis
  const hasAnalysisAccess = () => {
    const access = canUseMutation();
    return access.allowed;
  };

  // Open evaluation modal for a job (or paywall if no access)
  const openEvaluationModal = (job: JobResult) => {
    setEvaluatingJob(job);
    if (hasAnalysisAccess()) {
      setShowEvaluationModal(true);
    } else {
      setShowPaywall(true);
    }
  };

  // Save search to history after search completes
  const saveSearchToHistory = (resultCount?: number) => {
    if (!searchQuery().trim()) return;
    addToSearchHistory(
      searchQuery(),
      locationQuery(),
      remoteOnly(),
      datePosted(),
      employmentType(),
      resultCount
    );
    setSearchHistory(loadSearchHistory());
  };

  // Handle adding a favorite
  const handleAddFavorite = () => {
    if (!searchQuery().trim() || !favoriteNameInput().trim()) return;
    addFavoriteSearch(
      favoriteNameInput(),
      searchQuery(),
      locationQuery(),
      remoteOnly(),
      datePosted(),
      employmentType()
    );
    setFavoriteSearches(loadFavoriteSearches());
    setFavoriteNameInput('');
    setShowFavorites(false);
  };

  // Handle removing a favorite
  const handleRemoveFavorite = (id: string) => {
    removeFavoriteSearch(id);
    setFavoriteSearches(loadFavoriteSearches());
  };

  // Apply a saved search (history or favorite)
  const applySavedSearch = (entry: SearchHistoryEntry | FavoriteSearch) => {
    setSearchQuery(entry.query);
    setLocationQuery(entry.location || '');
    setRemoteOnly(entry.remoteOnly || false);
    setDatePosted(entry.datePosted || 'all');
    setEmploymentType(entry.employmentType || 'all');
    setShowSearchHistory(false);
    setShowFavorites(false);
    void handleSearch(1);
  };

  // =============================================================================
  // BULK APPLY
  // =============================================================================

  const openCheckout = async () => {
    if (selectedJobIds().size === 0) return;

    setIsCalculating(true);
    setShowCheckout(true);

    const pricingData = await getPricingPreview(selectedJobIds().size, includeCoverLetter());
    if (pricingData) {
      setPricing(pricingData);
    }

    setIsCalculating(false);
  };

  const handleSubmitApply = async () => {
    if (!pricing()) return;

    setApplyStatus('processing');

    try {
      // Get full job objects for selected jobs
      const selectedJobs = jobs().filter((job) => selectedJobIds().has(job.id));

      const response = await submitBulkApply({
        jobs: selectedJobs,
        includeCoverLetter: includeCoverLetter(),
      });

      if (response) {
        setBatchResponse(response);
        startProgressTracking(response.batchId);
      } else {
        setApplyStatus('failed');
      }
    } catch (err) {
      log.error('Bulk apply failed', err);
      setApplyStatus('failed');
    }
  };

  const startProgressTracking = (batchId: string) => {
    const cleanup = streamBatchProgress(
      batchId,
      (update) => {
        setApplyProgress(update.progress);
      },
      (final) => {
        setApplyProgress(100);
        setApplyStatus(final.status === 'completed' ? 'completed' : 'failed');
        cleanup();
      },
      (err) => {
        log.error('Progress stream error', err);
        setApplyStatus('failed');
      }
    );
  };

  const resetApplyFlow = () => {
    setShowCheckout(false);
    setIncludeCoverLetter(false);
    setPricing(null);
    setIsCalculating(false);
    setBatchResponse(null);
    setApplyProgress(0);
    setApplyStatus('idle');
    setSelectedJobIds(new Set<string>());
  };

  // Trigger search when filters change
  const handleFilterChange = <T,>(setter: (value: T) => void, value: T) => {
    setter(value);
    // Debounce the search to avoid too many requests
    setTimeout(() => {
      if (hasSearched()) {
        void handleSearch(1);
      }
    }, 300);
  };

  // ============================================================================
  // COMPONENTS
  // ============================================================================

  const TokenBadge: Component = () => (
    <div
      style={{
        position: 'fixed',
        top: '100px',
        right: '24px',
        'z-index': 100,
        display: 'flex',
        'align-items': 'center',
        gap: '8px',
        padding: '10px 16px',
        background: 'rgba(10, 10, 15, 0.9)',
        'backdrop-filter': 'blur(12px)',
        border: `1px solid ${theme().colors.border}`,
        'border-radius': '24px',
        cursor: 'pointer',
        transition: 'all 0.2s ease',
      }}
      onClick={() => {}}
      title="Click to add tokens"
    >
      <Coin size={16} weight="duotone" color={theme().colors.primary} />
      <span
        style={{
          'font-size': '14px',
          'font-weight': 600,
          color: theme().colors.text,
        }}
      >
        {creditBalance()}
      </span>
    </div>
  );

  const SearchInput: Component = () => {
    const [inputEl, setInputEl] = createSignal<HTMLInputElement | null>(null);
    const [dropdownPos, setDropdownPos] = createSignal({ top: 0, left: 0, width: 0 });
    const [selectedIndex, setSelectedIndex] = createSignal(0);
    let containerRef: HTMLDivElement | undefined;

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

    // Reset selection when suggestions change
    createEffect(() => {
      searchSuggestions();
      setSelectedIndex(0);
    });

    // Update position when input element is set
    createEffect(() => {
      if (inputEl()) {
        updatePosition();
      }
    });

    // Update position when dropdown opens
    createEffect(() => {
      if (showSearchDropdown() && searchSuggestions().length > 0) {
        updatePosition();
      }
    });

    // Close dropdown when clicking outside
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef && !containerRef.contains(e.target as Node)) {
        setShowSearchDropdown(false);
      }
    };

    onMount(() => {
      document.addEventListener('click', handleClickOutside);
      window.addEventListener('resize', updatePosition);
      onCleanup(() => {
        document.removeEventListener('click', handleClickOutside);
        window.removeEventListener('resize', updatePosition);
      });
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      const suggestions = searchSuggestions();

      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault();
          if (suggestions.length > 0) {
            setShowSearchDropdown(true);
            setSelectedIndex((i) => (i + 1) % suggestions.length);
          }
          break;
        case 'ArrowUp':
          e.preventDefault();
          if (suggestions.length > 0) {
            setShowSearchDropdown(true);
            setSelectedIndex((i) => (i - 1 + suggestions.length) % suggestions.length);
          }
          break;
        case 'Enter':
          e.preventDefault();
          if (showSearchDropdown() && suggestions.length > 0) {
            selectSearchSuggestion(suggestions[selectedIndex()]);
          } else {
            setShowSearchDropdown(false);
            void handleSearch(1);
          }
          break;
        case 'Escape':
          setShowSearchDropdown(false);
          break;
      }
    };

    return (
      <div ref={containerRef} style={{ position: 'relative', flex: 1 }}>
        <input
          ref={setInputEl}
          type="text"
          placeholder="Search jobs..."
          value={searchQuery()}
          onInput={(e) => {
            setSearchQuery(e.currentTarget.value);
            updatePosition();
            setShowSearchDropdown(true);
            fetchSearchSuggestionsDebounced(e.currentTarget.value);
          }}
          onFocus={() => {
            updatePosition();
            if (searchQuery()) setShowSearchDropdown(true);
          }}
          onKeyDown={handleKeyDown}
          style={{
            width: '100%',
            padding: '14px 16px 14px 44px',
            background: theme().colors.surface,
            border: `1px solid ${theme().colors.border}`,
            'border-radius': '12px',
            color: theme().colors.text,
            'font-size': '15px',
            outline: 'none',
            transition: 'all 0.2s ease',
          }}
        />
        <div
          style={{
            position: 'absolute',
            left: '14px',
            top: '50%',
            transform: 'translateY(-50%)',
            'pointer-events': 'none',
          }}
        >
          <MagnifyingGlass size={18} color={theme().colors.textMuted} />
        </div>

        {/* Search Suggestions Portal */}
        <Show when={showSearchDropdown() && searchSuggestions().length > 0}>
          <Portal>
            <div
              style={{
                position: 'fixed',
                top: `${dropdownPos().top}px`,
                left: `${dropdownPos().left}px`,
                width: `${dropdownPos().width}px`,
                background: theme().colors.surface,
                'backdrop-filter': 'blur(12px)',
                border: `1px solid ${theme().colors.border}`,
                'border-radius': '12px',
                'z-index': 9999,
                'max-height': '300px',
                overflow: 'auto',
                'box-shadow': `var(--calm-shadow-lg, 0 8px 32px rgba(45, 42, 38, 0.1))`,
              }}
            >
              <For each={searchSuggestions()}>
                {(suggestion, index) => (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      selectSearchSuggestion(suggestion);
                    }}
                    onMouseEnter={() => setSelectedIndex(index())}
                    style={{
                      width: '100%',
                      padding: '12px 16px',
                      background:
                        index() === selectedIndex()
                          ? calmTokens.colors.surfaceElevated
                          : 'transparent',
                      border: 'none',
                      'border-bottom':
                        index() === searchSuggestions().length - 1
                          ? 'none'
                          : `1px solid ${calmTokens.colors.border}`,
                      color: theme().colors.text,
                      'font-size': '14px',
                      cursor: 'pointer',
                      display: 'flex',
                      'align-items': 'center',
                      'justify-content': 'space-between',
                      'text-align': 'left',
                      transition: 'background 0.1s ease',
                    }}
                  >
                    <span>{suggestion.label}</span>
                    <span
                      style={{
                        'font-size': '11px',
                        color: theme().colors.textMuted,
                        'text-transform': 'capitalize',
                        padding: '2px 8px',
                        'border-radius': '4px',
                        background: theme().colors.surface,
                      }}
                    >
                      {suggestion.type === 'job_title' ? 'Job' : suggestion.type}
                    </span>
                  </button>
                )}
              </For>
            </div>
          </Portal>
        </Show>
      </div>
    );
  };

  const LocationInput: Component = () => {
    const [inputEl, setInputEl] = createSignal<HTMLInputElement | null>(null);
    const [dropdownPos, setDropdownPos] = createSignal({ top: 0, left: 0, width: 0 });
    const [selectedIndex, setSelectedIndex] = createSignal(0);
    let containerRef: HTMLDivElement | undefined;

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

    // Reset selection when suggestions change
    createEffect(() => {
      locationSuggestions();
      setSelectedIndex(0);
    });

    // Update position when input element is set
    createEffect(() => {
      if (inputEl()) {
        updatePosition();
      }
    });

    // Close dropdown when clicking outside
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef && !containerRef.contains(e.target as Node)) {
        setShowLocationDropdown(false);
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

    const handleKeyDown = (e: KeyboardEvent) => {
      const suggestions = locationSuggestions();

      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault();
          if (suggestions.length > 0) {
            setShowLocationDropdown(true);
            setSelectedIndex((i) => (i + 1) % suggestions.length);
          }
          break;
        case 'ArrowUp':
          e.preventDefault();
          if (suggestions.length > 0) {
            setShowLocationDropdown(true);
            setSelectedIndex((i) => (i - 1 + suggestions.length) % suggestions.length);
          }
          break;
        case 'Enter':
          e.preventDefault();
          if (showLocationDropdown() && suggestions.length > 0) {
            selectLocation(suggestions[selectedIndex()]);
          } else {
            setShowLocationDropdown(false);
            void handleSearch(1);
          }
          break;
        case 'Escape':
          setShowLocationDropdown(false);
          break;
      }
    };

    return (
      <div
        ref={containerRef}
        style={{ position: 'relative', width: isMobile() ? '100%' : '280px' }}
      >
        <input
          ref={setInputEl}
          type="text"
          placeholder="Location"
          value={locationQuery()}
          onInput={(e) => {
            setLocationQuery(e.currentTarget.value);
            updatePosition();
            setShowLocationDropdown(true);
            fetchLocationDebounced(e.currentTarget.value);
          }}
          onFocus={() => {
            updatePosition();
            setShowLocationDropdown(true);
          }}
          onKeyDown={handleKeyDown}
          style={{
            width: '100%',
            padding: '14px 16px 14px 44px',
            background: theme().colors.surface,
            border: `1px solid ${theme().colors.border}`,
            'border-radius': '12px',
            color: theme().colors.text,
            'font-size': '15px',
            outline: 'none',
            transition: 'all 0.2s ease',
          }}
        />
        <div
          style={{
            position: 'absolute',
            left: '14px',
            top: '50%',
            transform: 'translateY(-50%)',
            'pointer-events': 'none',
          }}
        >
          <MapPin size={18} color={theme().colors.textMuted} />
        </div>

        {/* Location Suggestions Portal */}
        <Show when={showLocationDropdown() && locationSuggestions().length > 0}>
          <Portal>
            <div
              style={{
                position: 'fixed',
                top: `${dropdownPos().top}px`,
                left: `${dropdownPos().left}px`,
                width: `${dropdownPos().width}px`,
                background: theme().colors.surface,
                'backdrop-filter': 'blur(12px)',
                border: `1px solid ${theme().colors.border}`,
                'border-radius': '12px',
                'z-index': 9999,
                'max-height': '280px',
                overflow: 'auto',
                'box-shadow': `var(--calm-shadow-lg, 0 8px 32px rgba(45, 42, 38, 0.1))`,
              }}
            >
              <For each={locationSuggestions()}>
                {(suggestion, index) => (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      selectLocation(suggestion);
                    }}
                    onMouseEnter={() => setSelectedIndex(index())}
                    style={{
                      width: '100%',
                      padding: '12px 16px',
                      display: 'flex',
                      'align-items': 'center',
                      gap: '12px',
                      background:
                        index() === selectedIndex()
                          ? calmTokens.colors.surfaceElevated
                          : 'transparent',
                      border: 'none',
                      cursor: 'pointer',
                      'text-align': 'left',
                      color: theme().colors.text,
                      transition: 'background 0.1s ease',
                    }}
                  >
                    <MapPin
                      size={16}
                      color={
                        suggestion.type === 'remote'
                          ? theme().colors.primary
                          : theme().colors.textMuted
                      }
                    />
                    <span>{suggestion.label}</span>
                    <span
                      style={{
                        'margin-left': 'auto',
                        'font-size': '11px',
                        color: theme().colors.textMuted,
                        'text-transform': 'capitalize',
                      }}
                    >
                      {suggestion.type}
                    </span>
                  </button>
                )}
              </For>
            </div>
          </Portal>
        </Show>
      </div>
    );
  };

  const ViewModeToggle: Component = () => (
    <div
      style={{
        display: 'flex',
        gap: '4px',
        padding: '4px',
        background: theme().colors.surface,
        'border-radius': '8px',
      }}
    >
      <button
        onClick={() => setViewMode('cards')}
        style={{
          padding: '8px',
          background: viewMode() === 'cards' ? theme().colors.surfaceHover : 'transparent',
          border: 'none',
          'border-radius': '6px',
          cursor: 'pointer',
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          transition: 'all 0.15s ease',
        }}
        title="Card view"
      >
        <SquaresFour
          size={18}
          color={viewMode() === 'cards' ? theme().colors.text : theme().colors.textMuted}
        />
      </button>
      <button
        onClick={() => setViewMode('list')}
        style={{
          padding: '8px',
          background: viewMode() === 'list' ? theme().colors.surfaceHover : 'transparent',
          border: 'none',
          'border-radius': '6px',
          cursor: 'pointer',
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          transition: 'all 0.15s ease',
        }}
        title="List view"
      >
        <ListBullets
          size={18}
          color={viewMode() === 'list' ? theme().colors.text : theme().colors.textMuted}
        />
      </button>
    </div>
  );

  const JobCard: Component<{ job: JobResult }> = (cardProps) => (
    <div
      style={{
        background: theme().colors.surface,
        border: `1px solid ${theme().colors.border}`,
        'border-radius': '12px',
        padding: '20px',
        cursor: 'pointer',
        transition: 'all 0.2s ease',
        position: 'relative',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.background = theme().colors.surfaceHover;
        e.currentTarget.style.borderColor = theme().colors.primary + '40';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = theme().colors.surface;
        e.currentTarget.style.borderColor = theme().colors.border;
      }}
    >
      {/* Selection checkbox */}
      <div
        style={{
          position: 'absolute',
          top: '16px',
          right: '16px',
        }}
        onClick={(e) => {
          e.stopPropagation();
          toggleJobSelection(cardProps.job.id);
        }}
      >
        <div
          style={{
            width: '20px',
            height: '20px',
            'border-radius': '4px',
            border: `2px solid ${selectedJobIds().has(cardProps.job.id) ? theme().colors.primary : theme().colors.border}`,
            background: selectedJobIds().has(cardProps.job.id)
              ? theme().colors.primary
              : 'transparent',
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            cursor: 'pointer',
            transition: 'all 0.15s ease',
          }}
        >
          <Show when={selectedJobIds().has(cardProps.job.id)}>
            <Check size={12} weight="bold" color="#FFFFFF" />
          </Show>
        </div>
      </div>

      {/* Job header */}
      <div style={{ display: 'flex', gap: '12px', 'margin-bottom': '12px' }}>
        <div
          style={{
            width: '44px',
            height: '44px',
            'border-radius': '8px',
            background: cardProps.job.companyLogo ? 'transparent' : theme().colors.surfaceHover,
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            overflow: 'hidden',
            'flex-shrink': 0,
          }}
        >
          <Show
            when={cardProps.job.companyLogo}
            fallback={<Buildings size={24} color={theme().colors.textMuted} />}
          >
            <img
              src={cardProps.job.companyLogo}
              alt={cardProps.job.company}
              style={{ width: '100%', height: '100%', 'object-fit': 'contain' }}
            />
          </Show>
        </div>

        <div style={{ flex: 1, 'min-width': 0 }}>
          <h3
            style={{
              'font-size': '16px',
              'font-weight': 600,
              color: theme().colors.text,
              margin: '0 0 4px 0',
              overflow: 'hidden',
              'text-overflow': 'ellipsis',
              'white-space': 'nowrap',
              'padding-right': '32px',
            }}
          >
            {cardProps.job.title}
          </h3>
          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              gap: '8px',
              color: theme().colors.textMuted,
              'font-size': '13px',
            }}
          >
            <span>{cardProps.job.company}</span>
            <Show when={cardProps.job.location}>
              <span style={{ color: theme().colors.border }}>•</span>
              <span>{cardProps.job.location}</span>
            </Show>
          </div>
        </div>
      </div>

      {/* Tags row */}
      <div
        style={{
          display: 'flex',
          'flex-wrap': 'wrap',
          gap: '8px',
          'margin-bottom': '12px',
        }}
      >
        {/* Match Score Badge */}
        <Show when={cardProps.job.matchScore}>
          <MatchBadge
            score={cardProps.job.matchScore}
            matchedSkills={cardProps.job.matchedSkills}
            missingSkills={cardProps.job.missingSkills}
            size="md"
            showTooltip={true}
            theme={theme()}
          />
        </Show>
        <Show when={formatSalary(cardProps.job.salary)}>
          <span
            style={{
              padding: '4px 10px',
              background: `${theme().colors.primary}15`,
              color: theme().colors.primary,
              'border-radius': '6px',
              'font-size': '12px',
              'font-weight': 500,
            }}
          >
            {formatSalary(cardProps.job.salary)}
          </span>
        </Show>
        <Show when={cardProps.job.locationType === 'remote'}>
          <span
            style={{
              padding: '4px 10px',
              background: theme().colors.surfaceHover,
              color: theme().colors.textMuted,
              'border-radius': '6px',
              'font-size': '12px',
            }}
          >
            Remote
          </span>
        </Show>
        <Show when={cardProps.job.employmentType}>
          <span
            style={{
              padding: '4px 10px',
              background: theme().colors.surfaceHover,
              color: theme().colors.textMuted,
              'border-radius': '6px',
              'font-size': '12px',
              'text-transform': 'capitalize',
            }}
          >
            {cardProps.job.employmentType}
          </span>
        </Show>
        <Show when={formatDate(cardProps.job.postedAt)}>
          <span
            style={{
              display: 'flex',
              'align-items': 'center',
              gap: '4px',
              padding: '4px 10px',
              background: theme().colors.surfaceHover,
              color: theme().colors.textMuted,
              'border-radius': '6px',
              'font-size': '12px',
            }}
          >
            <Clock size={12} />
            {formatDate(cardProps.job.postedAt)}
          </span>
        </Show>
        <span
          style={{
            padding: '4px 10px',
            background: theme().colors.surfaceHover,
            color: theme().colors.textMuted,
            'border-radius': '6px',
            'font-size': '12px',
            'text-transform': 'capitalize',
          }}
        >
          {cardProps.job.source}
        </span>
      </div>

      {/* Description */}
      <Show when={cardProps.job.descriptionSnippet}>
        <p
          style={{
            margin: '0 0 16px 0',
            'font-size': '13px',
            color: theme().colors.textMuted,
            'line-height': '1.5',
            overflow: 'hidden',
            display: '-webkit-box',
            '-webkit-line-clamp': '2',
            '-webkit-box-orient': 'vertical',
          }}
        >
          {cardProps.job.descriptionSnippet}
        </p>
      </Show>

      {/* Actions */}
      <div style={{ display: 'flex', gap: '8px', 'flex-wrap': 'wrap' }}>
        <a
          href={cardProps.job.jobUrl}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            flex: 1,
            'min-width': '70px',
            padding: '10px 12px',
            background: theme().colors.surfaceHover,
            color: theme().colors.text,
            'border-radius': '8px',
            'text-decoration': 'none',
            'font-size': '13px',
            'font-weight': 500,
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            gap: '6px',
            transition: 'all 0.15s ease',
          }}
          onClick={(e) => e.stopPropagation()}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = theme().colors.primary + '20';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = theme().colors.surfaceHover;
          }}
        >
          <Eye size={14} />
          View
        </a>

        {/* View Analysis Button */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            openEvaluationModal(cardProps.job);
          }}
          style={{
            flex: 1,
            'min-width': '90px',
            padding: '10px 12px',
            background: hasAnalysisAccess()
              ? cardProps.job.matchScore
                ? `${getMatchScoreColor(cardProps.job.matchScore)}20`
                : theme().colors.surfaceHover
              : theme().colors.surfaceHover,
            color: hasAnalysisAccess()
              ? cardProps.job.matchScore
                ? getMatchScoreColor(cardProps.job.matchScore)
                : theme().colors.textMuted
              : theme().colors.textMuted,
            border: hasAnalysisAccess()
              ? cardProps.job.matchScore
                ? `1px solid ${getMatchScoreColor(cardProps.job.matchScore)}40`
                : `1px solid ${theme().colors.border}`
              : `1px solid ${theme().colors.border}`,
            'border-radius': '8px',
            'font-size': '13px',
            'font-weight': 500,
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            gap: '6px',
            cursor: 'pointer',
            transition: 'all 0.15s ease',
            opacity: hasAnalysisAccess() ? 1 : 0.7,
          }}
          onMouseEnter={(e) => {
            if (hasAnalysisAccess()) {
              e.currentTarget.style.opacity = '0.8';
            } else {
              e.currentTarget.style.background = theme().colors.surfaceHover;
              e.currentTarget.style.opacity = '0.9';
            }
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.opacity = hasAnalysisAccess() ? '1' : '0.7';
          }}
          title={
            hasAnalysisAccess()
              ? cardProps.job.matchScore
                ? `${Math.round(cardProps.job.matchScore)}% match - Click for deep analysis`
                : 'Analyze job fit'
              : 'Tenure Extras required - Click to unlock'
          }
        >
          <Show when={hasAnalysisAccess()} fallback={<Lock size={14} />}>
            <Brain size={14} />
          </Show>
          {hasAnalysisAccess() ? 'Analysis' : 'Unlock'}
        </button>

        <Show when={cardProps.job.applyUrl}>
          <Show
            when={!isJobApplied(cardProps.job.id)}
            fallback={
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  unmarkJobApplied(cardProps.job.id);
                }}
                style={{
                  flex: 1,
                  'min-width': '70px',
                  padding: '10px 12px',
                  background: `${theme().colors.primary}30`,
                  color: theme().colors.primary,
                  border: 'none',
                  'border-radius': '8px',
                  'font-size': '13px',
                  'font-weight': 500,
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'center',
                  gap: '6px',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = '#EF444430';
                  e.currentTarget.style.color = '#EF4444';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = `${theme().colors.primary}30`;
                  e.currentTarget.style.color = theme().colors.primary;
                }}
                title="Click to mark as not applied"
              >
                <Check size={14} />
                Applied
              </button>
            }
          >
            <a
              href={cardProps.job.applyUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                flex: 1,
                'min-width': '70px',
                padding: '10px 12px',
                background: theme().colors.primary,
                color: '#FFFFFF',
                'border-radius': '8px',
                'text-decoration': 'none',
                'font-size': '13px',
                'font-weight': 500,
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
                gap: '6px',
                transition: 'all 0.15s ease',
              }}
              onClick={(e) => {
                e.stopPropagation();
                markJobApplied(cardProps.job.id);
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.opacity = '0.9';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.opacity = '1';
              }}
            >
              <Rocket size={14} />
              Apply
            </a>
          </Show>
        </Show>
      </div>
    </div>
  );

  const JobListItem: Component<{ job: JobResult }> = (listProps) => (
    <div
      style={{
        display: 'flex',
        'flex-direction': isMobile() ? 'column' : 'row',
        'align-items': isMobile() ? 'stretch' : 'center',
        gap: isMobile() ? '12px' : '16px',
        padding: isMobile() ? '12px 16px' : '16px 20px',
        background: theme().colors.surface,
        border: `1px solid ${theme().colors.border}`,
        'border-radius': '12px',
        cursor: 'pointer',
        transition: 'all 0.2s ease',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.background = theme().colors.surfaceHover;
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = theme().colors.surface;
      }}
    >
      {/* Top row: Checkbox, Logo, Info */}
      <div style={{ display: 'flex', 'align-items': 'center', gap: '12px', width: '100%' }}>
        {/* Checkbox */}
        <div
          onClick={(e) => {
            e.stopPropagation();
            toggleJobSelection(listProps.job.id);
          }}
        >
          <div
            style={{
              width: '20px',
              height: '20px',
              'border-radius': '4px',
              border: `2px solid ${selectedJobIds().has(listProps.job.id) ? theme().colors.primary : theme().colors.border}`,
              background: selectedJobIds().has(listProps.job.id)
                ? theme().colors.primary
                : 'transparent',
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              cursor: 'pointer',
            }}
          >
            <Show when={selectedJobIds().has(listProps.job.id)}>
              <Check size={12} weight="bold" color="#FFFFFF" />
            </Show>
          </div>
        </div>

        {/* Company logo */}
        <div
          style={{
            width: '40px',
            height: '40px',
            'border-radius': '8px',
            background: listProps.job.companyLogo ? 'transparent' : theme().colors.surfaceHover,
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            overflow: 'hidden',
            'flex-shrink': 0,
          }}
        >
          <Show
            when={listProps.job.companyLogo}
            fallback={<Buildings size={20} color={theme().colors.textMuted} />}
          >
            <img
              src={listProps.job.companyLogo}
              alt={listProps.job.company}
              style={{ width: '100%', height: '100%', 'object-fit': 'contain' }}
            />
          </Show>
        </div>

        {/* Job info */}
        <div style={{ flex: 1, 'min-width': 0 }}>
          <h3
            style={{
              'font-size': '15px',
              'font-weight': 600,
              color: theme().colors.text,
              margin: '0 0 4px 0',
              overflow: 'hidden',
              'text-overflow': 'ellipsis',
              'white-space': 'nowrap',
            }}
          >
            {listProps.job.title}
          </h3>
          <div
            style={{
              display: 'flex',
              'flex-wrap': 'wrap',
              'align-items': 'center',
              gap: '8px',
              color: theme().colors.textMuted,
              'font-size': '13px',
            }}
          >
            <span>{listProps.job.company}</span>
            <Show when={listProps.job.location}>
              <span style={{ color: theme().colors.border }}>•</span>
              <span>{listProps.job.location}</span>
            </Show>
            <Show when={formatSalary(listProps.job.salary)}>
              <span style={{ color: theme().colors.border }}>•</span>
              <span style={{ color: theme().colors.primary }}>
                {formatSalary(listProps.job.salary)}
              </span>
            </Show>
          </div>
        </div>
      </div>

      {/* Bottom row: Tags and Actions */}
      <div
        style={{
          display: 'flex',
          'flex-direction': isMobile() ? 'column' : 'row',
          'align-items': isMobile() ? 'stretch' : 'center',
          gap: '8px',
          width: '100%',
          'margin-top': isMobile() ? '4px' : '0',
        }}
      >
        {/* Tags */}
        <div
          style={{
            display: 'flex',
            gap: '8px',
            'flex-wrap': 'wrap',
            'align-items': 'center',
            flex: isMobile() ? undefined : 1,
          }}
        >
          <Show when={listProps.job.matchScore}>
            <MatchBadge
              score={listProps.job.matchScore}
              size="sm"
              showTooltip={false}
              theme={theme()}
            />
          </Show>
          <Show when={listProps.job.locationType === 'remote'}>
            <span
              style={{
                padding: '4px 10px',
                background: theme().colors.surfaceHover,
                color: theme().colors.textMuted,
                'border-radius': '6px',
                'font-size': '12px',
              }}
            >
              Remote
            </span>
          </Show>
          <Show when={formatDate(listProps.job.postedAt)}>
            <span
              style={{
                display: 'flex',
                'align-items': 'center',
                gap: '4px',
                padding: '4px 10px',
                background: theme().colors.surfaceHover,
                color: theme().colors.textMuted,
                'border-radius': '6px',
                'font-size': '12px',
              }}
            >
              <Clock size={12} />
              {formatDate(listProps.job.postedAt)}
            </span>
          </Show>
          <span
            style={{
              padding: '4px 10px',
              background: theme().colors.surfaceHover,
              color: theme().colors.textMuted,
              'border-radius': '6px',
              'font-size': '12px',
              'text-transform': 'capitalize',
            }}
          >
            {listProps.job.source}
          </span>
        </div>

        {/* Actions */}
        <div style={{ display: 'flex', gap: '8px', 'margin-top': isMobile() ? '8px' : '0' }}>
          <a
            href={listProps.job.jobUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              padding: '8px 12px',
              background: theme().colors.surfaceHover,
              color: theme().colors.text,
              'border-radius': '6px',
              'text-decoration': 'none',
              'font-size': '12px',
              display: 'flex',
              'align-items': 'center',
              gap: '4px',
              flex: isMobile() ? 1 : undefined,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <Eye size={14} />
            View
          </a>

          {/* View Analysis Button */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              openEvaluationModal(listProps.job);
            }}
            style={{
              padding: '8px 12px',
              background: hasAnalysisAccess()
                ? listProps.job.matchScore
                  ? `${getMatchScoreColor(listProps.job.matchScore)}20`
                  : theme().colors.surfaceHover
                : theme().colors.surfaceHover,
              color: hasAnalysisAccess()
                ? listProps.job.matchScore
                  ? getMatchScoreColor(listProps.job.matchScore)
                  : theme().colors.textMuted
                : theme().colors.textMuted,
              border: hasAnalysisAccess()
                ? listProps.job.matchScore
                  ? `1px solid ${getMatchScoreColor(listProps.job.matchScore)}40`
                  : `1px solid ${theme().colors.border}`
                : `1px solid ${theme().colors.border}`,
              'border-radius': '6px',
              'font-size': '12px',
              display: 'flex',
              'align-items': 'center',
              gap: '4px',
              cursor: 'pointer',
              flex: isMobile() ? 1 : undefined,
              opacity: hasAnalysisAccess() ? 1 : 0.7,
              transition: 'all 0.15s ease',
            }}
            title={
              hasAnalysisAccess()
                ? listProps.job.matchScore
                  ? `${Math.round(listProps.job.matchScore)}% match - Click for deep analysis`
                  : 'Analyze job fit'
                : 'Tenure Extras required - Click to unlock'
            }
          >
            <Show when={hasAnalysisAccess()} fallback={<Lock size={14} />}>
              <Brain size={14} />
            </Show>
            {hasAnalysisAccess() ? 'Analysis' : 'Unlock'}
          </button>

          <Show when={listProps.job.applyUrl}>
            <Show
              when={!isJobApplied(listProps.job.id)}
              fallback={
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    unmarkJobApplied(listProps.job.id);
                  }}
                  style={{
                    padding: '8px 12px',
                    background: `${theme().colors.primary}30`,
                    color: theme().colors.primary,
                    border: 'none',
                    'border-radius': '6px',
                    'font-size': '12px',
                    display: 'flex',
                    'align-items': 'center',
                    gap: '4px',
                    flex: isMobile() ? 1 : undefined,
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = '#EF444430';
                    e.currentTarget.style.color = '#EF4444';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = `${theme().colors.primary}30`;
                    e.currentTarget.style.color = theme().colors.primary;
                  }}
                  title="Click to mark as not applied"
                >
                  <Check size={14} />
                  Applied
                </button>
              }
            >
              <a
                href={listProps.job.applyUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  padding: '8px 12px',
                  background: theme().colors.primary,
                  color: '#FFFFFF',
                  'border-radius': '6px',
                  'text-decoration': 'none',
                  'font-size': '12px',
                  display: 'flex',
                  'align-items': 'center',
                  gap: '4px',
                  flex: isMobile() ? 1 : undefined,
                  'justify-content': 'center',
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  markJobApplied(listProps.job.id);
                }}
              >
                <Rocket size={14} />
                Apply
              </a>
            </Show>
          </Show>
        </div>
      </div>
    </div>
  );

  // ============================================================================
  // MAIN RENDER
  // ============================================================================

  return (
    <MobileMenuProvider>
      {/* Mobile Header - only on mobile */}
      <Show when={isMobile()}>
        <MobileHeader
          title="Apply"
          theme={() => ({
            colors: {
              primary: theme().colors.primary,
              text: theme().colors.text,
              textMuted: theme().colors.textMuted,
              border: theme().colors.border,
              background: 'rgba(15, 15, 18, 0.75)',
            },
          })}
        />
      </Show>

      <div
        style={{
          'min-height': '100%',
          'padding-top': isMobile() ? MOBILE_HEADER_HEIGHT : '24px',
          'padding-left': isMobile() ? '8px' : '24px',
          'padding-right': isMobile() ? '8px' : '24px',
          'padding-bottom': isMobile() ? '16px' : '24px',
          'font-family': theme().fonts.body,
        }}
      >
        {/* Floating Token Badge */}
        <TokenBadge />

        <Show when={!isMobile()}>
          <PillTabs
            tabs={[
              { id: 'search', label: 'Search', icon: WrappedMagnifyingGlass },
              { id: 'hitlist', label: 'Hit List', icon: WrappedBuildings },
            ]}
            activeTab={activeSection()}
            onTabChange={(id) => navigate({ to: `/tenure/apply/${id}` })}
            theme={{
              activeGradient: theme().gradients.primary,
              activeTextColor: theme().colors.textOnPrimary,
              inactiveTextColor: theme().colors.textMuted,
              disabledTextColor: theme().colors.textMuted,
              borderColor: theme().colors.border,
              surfaceColor: calmTokens.colors.surfaceLight,
              fontFamily: theme().fonts.body,
            }}
            centered
            marginBottom="24px"
          />
        </Show>

        <Show when={isMobile()}>
          <PillTabs
            tabs={[
              { id: 'search', label: 'Search', icon: WrappedMagnifyingGlass },
              { id: 'hitlist', label: 'Hit List', icon: WrappedBuildings },
            ]}
            activeTab={activeSection()}
            onTabChange={(id) => navigate({ to: `/tenure/apply/${id}` })}
            theme={{
              activeGradient: theme().gradients.primary,
              activeTextColor: theme().colors.textOnPrimary,
              inactiveTextColor: theme().colors.textMuted,
              disabledTextColor: theme().colors.textMuted,
              borderColor: theme().colors.border,
              surfaceColor: calmTokens.colors.surfaceLight,
              fontFamily: theme().fonts.body,
            }}
            mobile
          />
        </Show>

        <Show when={activeSection() === 'search'}>
          {/* Search Section - Compact power-user style */}
          <Container
            maxWidth={isMobile() ? 'none' : 'xl'}
            style={{
              'margin-bottom': '24px',
              'padding-left': isMobile() ? '0' : undefined,
              'padding-right': isMobile() ? '0' : undefined,
            }}
          >
            <FluidCard>
              <div style={{ display: 'flex', 'flex-direction': 'column', gap: '16px' }}>
                {/* Search inputs row */}
                <div
                  style={{
                    display: 'flex',
                    gap: '12px',
                    'flex-wrap': isMobile() ? 'wrap' : 'nowrap',
                  }}
                >
                  <SearchInput />
                  <LocationInput />
                  <button
                    onClick={() => handleSearch(1)}
                    disabled={isSearching() || !searchQuery().trim()}
                    style={{
                      padding: '14px 28px',
                      background: isSearching()
                        ? theme().colors.surfaceHover
                        : theme().colors.primary,
                      color: '#FFFFFF',
                      border: 'none',
                      'border-radius': '12px',
                      'font-size': '15px',
                      'font-weight': 600,
                      cursor: isSearching() || !searchQuery().trim() ? 'not-allowed' : 'pointer',
                      opacity: isSearching() || !searchQuery().trim() ? 0.6 : 1,
                      display: 'flex',
                      'align-items': 'center',
                      gap: '8px',
                      'white-space': 'nowrap',
                      transition: 'opacity 0.15s ease',
                    }}
                  >
                    <Show when={isSearching()} fallback={<MagnifyingGlass size={18} />}>
                      <SpinnerGap size={18} style={{ animation: 'spin 1s linear infinite' }} />
                    </Show>
                    Search
                  </button>
                </div>

                {/* Filters row */}
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    gap: '16px',
                    'flex-wrap': 'wrap',
                  }}
                >
                  <button
                    onClick={() => setShowFilters(!showFilters())}
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: '6px',
                      padding: '8px 14px',
                      background: showFilters() ? theme().colors.surfaceHover : 'transparent',
                      border: `1px solid ${theme().colors.border}`,
                      'border-radius': '8px',
                      color: theme().colors.text,
                      'font-size': '13px',
                      cursor: 'pointer',
                    }}
                  >
                    <Faders size={14} />
                    Filters
                    <Show when={showFilters()} fallback={<CaretDown size={14} />}>
                      <CaretUp size={14} />
                    </Show>
                  </button>

                  <label
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: '8px',
                      cursor: 'pointer',
                      'font-size': '13px',
                      color: theme().colors.text,
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={remoteOnly()}
                      onChange={(e) => handleFilterChange(setRemoteOnly, e.currentTarget.checked)}
                      style={{ cursor: 'pointer' }}
                    />
                    Remote only
                  </label>

                  <select
                    value={datePosted()}
                    onChange={(e) =>
                      handleFilterChange(
                        setDatePosted,
                        e.currentTarget.value as 'all' | 'today' | '3days' | 'week' | 'month'
                      )
                    }
                    style={{
                      padding: '8px 12px',
                      background: theme().colors.surface,
                      border: `1px solid ${theme().colors.border}`,
                      'border-radius': '8px',
                      color: theme().colors.text,
                      'font-size': '13px',
                      cursor: 'pointer',
                    }}
                  >
                    <option value="all">Any time</option>
                    <option value="today">Today</option>
                    <option value="3days">Last 3 days</option>
                    <option value="week">Last week</option>
                    <option value="month">Last month</option>
                  </select>

                  <select
                    value={employmentType()}
                    onChange={(e) =>
                      handleFilterChange(
                        setEmploymentType,
                        e.currentTarget.value as
                          | 'all'
                          | 'full-time'
                          | 'part-time'
                          | 'contract'
                          | 'internship'
                      )
                    }
                    style={{
                      padding: '8px 12px',
                      background: theme().colors.surface,
                      border: `1px solid ${theme().colors.border}`,
                      'border-radius': '8px',
                      color: theme().colors.text,
                      'font-size': '13px',
                      cursor: 'pointer',
                    }}
                  >
                    <option value="all">All types</option>
                    <option value="fulltime">Full-time</option>
                    <option value="parttime">Part-time</option>
                    <option value="contract">Contract</option>
                    <option value="intern">Internship</option>
                  </select>

                  {/* Search History & Favorites Buttons */}
                  <Show when={searchHistory().length > 0 || favoriteSearches().length > 0}>
                    <div style={{ display: 'flex', gap: '8px', 'margin-left': 'auto' }}>
                      <Show when={searchHistory().length > 0}>
                        <button
                          onClick={() => setShowSearchHistory(!showSearchHistory())}
                          style={{
                            display: 'flex',
                            'align-items': 'center',
                            gap: '6px',
                            padding: '8px 14px',
                            background: showSearchHistory()
                              ? theme().colors.surfaceHover
                              : 'transparent',
                            border: `1px solid ${theme().colors.border}`,
                            'border-radius': '8px',
                            color: theme().colors.text,
                            'font-size': '13px',
                            cursor: 'pointer',
                          }}
                        >
                          <ClockCounterClockwise size={14} />
                          History
                        </button>
                      </Show>
                      <Show when={favoriteSearches().length > 0}>
                        <button
                          onClick={() => setShowFavorites(!showFavorites())}
                          style={{
                            display: 'flex',
                            'align-items': 'center',
                            gap: '6px',
                            padding: '8px 14px',
                            background: showFavorites()
                              ? theme().colors.surfaceHover
                              : 'transparent',
                            border: `1px solid ${theme().colors.border}`,
                            'border-radius': '8px',
                            color: theme().colors.text,
                            'font-size': '13px',
                            cursor: 'pointer',
                          }}
                        >
                          <Star size={14} weight="fill" />
                          Favorites
                        </button>
                      </Show>
                    </div>
                  </Show>
                </div>

                {/* Search History Dropdown */}
                <Show when={showSearchHistory()}>
                  <div
                    style={{
                      display: 'flex',
                      'flex-direction': 'column',
                      gap: '8px',
                      padding: '12px',
                      background: theme().colors.surface,
                      border: `1px solid ${theme().colors.border}`,
                      'border-radius': '12px',
                      'margin-top': '8px',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        'justify-content': 'space-between',
                        'align-items': 'center',
                      }}
                    >
                      <span style={{ 'font-size': '13px', color: theme().colors.textMuted }}>
                        Recent Searches
                      </span>
                      <button
                        onClick={() => setShowSearchHistory(false)}
                        style={{
                          padding: '4px',
                          background: 'transparent',
                          border: 'none',
                          color: theme().colors.textMuted,
                          cursor: 'pointer',
                        }}
                      >
                        <X size={16} />
                      </button>
                    </div>
                    <For each={searchHistory().slice(0, 10)}>
                      {(entry) => (
                        <button
                          onClick={() => applySavedSearch(entry)}
                          style={{
                            display: 'flex',
                            'align-items': 'center',
                            'justify-content': 'space-between',
                            padding: '10px 12px',
                            background: 'transparent',
                            border: 'none',
                            'border-radius': '8px',
                            color: theme().colors.text,
                            'font-size': '14px',
                            cursor: 'pointer',
                            'text-align': 'left',
                            transition: 'background 0.15s ease',
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.background = theme().colors.surfaceHover;
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.background = 'transparent';
                          }}
                        >
                          <div style={{ display: 'flex', 'flex-direction': 'column', gap: '2px' }}>
                            <span style={{ 'font-weight': 500 }}>{entry.query}</span>
                            <Show when={entry.location}>
                              <span
                                style={{ 'font-size': '12px', color: theme().colors.textMuted }}
                              >
                                {entry.location}
                              </span>
                            </Show>
                          </div>
                          <span style={{ 'font-size': '12px', color: theme().colors.textMuted }}>
                            {new Date(entry.timestamp).toLocaleDateString()}
                            <Show when={entry.resultCount !== undefined}>
                              {' '}
                              • {entry.resultCount} results
                            </Show>
                          </span>
                        </button>
                      )}
                    </For>
                  </div>
                </Show>

                {/* Favorites Dropdown */}
                <Show when={showFavorites()}>
                  <div
                    style={{
                      display: 'flex',
                      'flex-direction': 'column',
                      gap: '8px',
                      padding: '12px',
                      background: theme().colors.surface,
                      border: `1px solid ${theme().colors.border}`,
                      'border-radius': '12px',
                      'margin-top': '8px',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        'justify-content': 'space-between',
                        'align-items': 'center',
                      }}
                    >
                      <span style={{ 'font-size': '13px', color: theme().colors.textMuted }}>
                        Favorite Searches
                      </span>
                      <button
                        onClick={() => setShowFavorites(false)}
                        style={{
                          padding: '4px',
                          background: 'transparent',
                          border: 'none',
                          color: theme().colors.textMuted,
                          cursor: 'pointer',
                        }}
                      >
                        <X size={16} />
                      </button>
                    </div>
                    <For each={favoriteSearches()}>
                      {(favorite) => (
                        <div
                          style={{
                            display: 'flex',
                            'align-items': 'center',
                            gap: '8px',
                            padding: '10px 12px',
                            background: 'transparent',
                            'border-radius': '8px',
                            transition: 'background 0.15s ease',
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.background = theme().colors.surfaceHover;
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.background = 'transparent';
                          }}
                        >
                          <button
                            onClick={() => applySavedSearch(favorite)}
                            style={{
                              flex: 1,
                              display: 'flex',
                              'flex-direction': 'column',
                              gap: '2px',
                              background: 'transparent',
                              border: 'none',
                              color: theme().colors.text,
                              'font-size': '14px',
                              cursor: 'pointer',
                              'text-align': 'left',
                            }}
                          >
                            <span style={{ 'font-weight': 500 }}>{favorite.name}</span>
                            <span style={{ 'font-size': '12px', color: theme().colors.textMuted }}>
                              {favorite.query}
                              <Show when={favorite.location}> • {favorite.location}</Show>
                            </span>
                          </button>
                          <button
                            onClick={() => handleRemoveFavorite(favorite.id)}
                            style={{
                              padding: '6px',
                              background: 'transparent',
                              border: 'none',
                              color: theme().colors.textMuted,
                              cursor: 'pointer',
                            }}
                            title="Remove favorite"
                          >
                            <Trash size={14} />
                          </button>
                        </div>
                      )}
                    </For>

                    {/* Add current search to favorites */}
                    <Show when={searchQuery().trim()}>
                      <div
                        style={{
                          display: 'flex',
                          gap: '8px',
                          padding: '12px',
                          'border-top': `1px solid ${theme().colors.border}`,
                          'margin-top': '8px',
                        }}
                      >
                        <input
                          type="text"
                          placeholder="Name this search..."
                          value={favoriteNameInput()}
                          onInput={(e) => setFavoriteNameInput(e.currentTarget.value)}
                          style={{
                            flex: 1,
                            padding: '8px 12px',
                            background: theme().colors.surfaceHover,
                            border: `1px solid ${theme().colors.border}`,
                            'border-radius': '8px',
                            color: theme().colors.text,
                            'font-size': '13px',
                          }}
                        />
                        <button
                          onClick={handleAddFavorite}
                          disabled={!favoriteNameInput().trim()}
                          style={{
                            padding: '8px 16px',
                            background: favoriteNameInput().trim()
                              ? theme().colors.primary
                              : theme().colors.surfaceHover,
                            color: '#FFFFFF',
                            border: 'none',
                            'border-radius': '8px',
                            'font-size': '13px',
                            cursor: favoriteNameInput().trim() ? 'pointer' : 'not-allowed',
                            opacity: favoriteNameInput().trim() ? 1 : 0.6,
                          }}
                        >
                          Save
                        </button>
                      </div>
                    </Show>
                  </div>
                </Show>
              </div>
            </FluidCard>
          </Container>

          {/* Results Section */}
          <Show when={hasSearched()}>
            <Container maxWidth="xl">
              {/* Results header */}
              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'space-between',
                  'margin-bottom': '16px',
                  'flex-wrap': 'wrap',
                  gap: '12px',
                }}
              >
                <div>
                  <h2
                    style={{
                      'font-size': '20px',
                      'font-weight': 600,
                      color: theme().colors.text,
                      margin: '0 0 4px 0',
                    }}
                  >
                    {totalResults()} jobs found
                  </h2>
                  <p style={{ margin: 0, 'font-size': '13px', color: theme().colors.textMuted }}>
                    {searchQuery()}
                    {locationQuery() && ` in ${locationQuery()}`}
                  </p>
                </div>

                <div style={{ display: 'flex', 'align-items': 'center', gap: '12px' }}>
                  {/* Select All Checkbox */}
                  <Show when={jobs().length > 0}>
                    <label
                      style={{
                        display: 'flex',
                        'align-items': 'center',
                        gap: '8px',
                        cursor: 'pointer',
                        padding: '6px 12px',
                        background: theme().colors.surface,
                        'border-radius': '6px',
                        'font-size': '13px',
                        color: theme().colors.text,
                      }}
                    >
                      <div
                        style={{
                          width: '16px',
                          height: '16px',
                          'border-radius': '3px',
                          border: `2px solid ${selectedJobIds().size === jobs().length && jobs().length > 0 ? theme().colors.primary : theme().colors.border}`,
                          background:
                            selectedJobIds().size === jobs().length && jobs().length > 0
                              ? theme().colors.primary
                              : 'transparent',
                          display: 'flex',
                          'align-items': 'center',
                          'justify-content': 'center',
                        }}
                      >
                        <Show when={selectedJobIds().size === jobs().length && jobs().length > 0}>
                          <Check size={12} weight="bold" color="#FFFFFF" />
                        </Show>
                      </div>
                      <input
                        type="checkbox"
                        checked={selectedJobIds().size === jobs().length && jobs().length > 0}
                        onChange={(e) => {
                          setSelectAllMode(e.currentTarget.checked);
                          if (e.currentTarget.checked) {
                            setSelectedJobIds(new Set<string>(jobs().map((j) => j.id)));
                          } else {
                            setSelectedJobIds(new Set<string>());
                          }
                        }}
                        style={{ display: 'none' }}
                      />
                      Select All
                    </label>
                  </Show>

                  <Show when={selectedJobIds().size > 0}>
                    <span
                      style={{
                        padding: '6px 12px',
                        background: `${theme().colors.primary}20`,
                        color: theme().colors.primary,
                        'border-radius': '6px',
                        'font-size': '13px',
                        'font-weight': 500,
                      }}
                    >
                      {selectedJobIds().size} selected
                    </span>
                  </Show>
                  <ViewModeToggle />
                </div>
              </div>

              {/* Jobs grid/list or Loading with Progress */}
              <Show
                when={!isSearching() || jobs().length > 0}
                fallback={
                  <div
                    style={{
                      display: 'flex',
                      'flex-direction': 'column',
                      'align-items': 'center',
                      gap: '24px',
                      padding: '60px 20px',
                    }}
                  >
                    <SpinnerGap
                      size={40}
                      color={theme().colors.primary}
                      style={{ animation: 'spin 1s linear infinite' }}
                    />

                    {/* Progress indicator */}
                    <div
                      style={{
                        display: 'flex',
                        'flex-direction': 'column',
                        gap: '8px',
                        'align-items': 'center',
                      }}
                    >
                      <p
                        style={{ margin: 0, color: theme().colors.textMuted, 'font-size': '14px' }}
                      >
                        Searching across job sources...
                      </p>

                      {/* Source progress list */}
                      <div
                        style={{
                          display: 'flex',
                          gap: '12px',
                          'flex-wrap': 'wrap',
                          'justify-content': 'center',
                          'margin-top': '8px',
                        }}
                      >
                        <For each={searchProgress()}>
                          {(progress) => (
                            <div
                              style={{
                                display: 'flex',
                                'align-items': 'center',
                                gap: '6px',
                                padding: '6px 12px',
                                background:
                                  progress.status === 'complete'
                                    ? `${theme().colors.primary}20`
                                    : progress.status === 'error'
                                      ? 'rgba(239, 68, 68, 0.2)'
                                      : theme().colors.surface,
                                'border-radius': '6px',
                                'font-size': '12px',
                                color:
                                  progress.status === 'complete'
                                    ? theme().colors.primary
                                    : progress.status === 'error'
                                      ? '#EF4444'
                                      : theme().colors.textMuted,
                                transition: 'all 0.3s ease',
                              }}
                            >
                              <Show when={progress.status === 'started'}>
                                <SpinnerGap
                                  size={12}
                                  style={{ animation: 'spin 1s linear infinite' }}
                                />
                              </Show>
                              <Show when={progress.status === 'complete'}>
                                <Check size={12} weight="bold" />
                              </Show>
                              <Show when={progress.status === 'error'}>
                                <X size={12} weight="bold" />
                              </Show>
                              <span style={{ 'text-transform': 'capitalize' }}>
                                {progress.source}
                              </span>
                              <Show when={progress.count !== undefined}>
                                <span style={{ opacity: 0.7 }}>({progress.count})</span>
                              </Show>
                            </div>
                          )}
                        </For>
                      </div>

                      <Show when={searchElapsedMs() > 0}>
                        <p
                          style={{
                            margin: '8px 0 0 0',
                            'font-size': '12px',
                            color: theme().colors.textMuted,
                          }}
                        >
                          {Math.round(searchElapsedMs() / 100) / 10}s elapsed
                        </p>
                      </Show>
                    </div>
                  </div>
                }
              >
                <Show
                  when={jobs().length > 0}
                  fallback={
                    <div
                      style={{
                        'text-align': 'center',
                        padding: '60px 20px',
                        color: theme().colors.textMuted,
                      }}
                    >
                      <p>No jobs found. Try adjusting your search.</p>
                    </div>
                  }
                >
                  <Show when={viewMode() === 'cards'}>
                    <Grid columns={1} columnsMd={2} columnsLg={3} gap="md">
                      <For each={jobs()}>{(job) => <JobCard job={job} />}</For>
                    </Grid>
                  </Show>

                  <Show when={viewMode() === 'list'}>
                    <div style={{ display: 'flex', 'flex-direction': 'column', gap: '12px' }}>
                      <For each={jobs()}>{(job) => <JobListItem job={job} />}</For>
                    </div>
                  </Show>

                  {/* Load more */}
                  <Show when={jobs().length < totalResults()}>
                    <div style={{ 'text-align': 'center', 'margin-top': '32px' }}>
                      <button
                        onClick={() => handleSearch(currentPage() + 1)}
                        style={{
                          padding: '12px 24px',
                          background: theme().colors.surface,
                          border: `1px solid ${theme().colors.border}`,
                          'border-radius': '8px',
                          color: theme().colors.text,
                          'font-size': '14px',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.background = theme().colors.surfaceHover;
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.background = theme().colors.surface;
                        }}
                      >
                        Load more ({totalResults() - jobs().length} remaining)
                      </button>
                    </div>
                  </Show>
                </Show>
              </Show>
            </Container>
          </Show>

          {/* Bulk Apply Action Bar - Fixed at bottom when jobs selected */}
          <Show when={selectedJobIds().size > 0 && !showCheckout()}>
            <div
              style={{
                position: 'fixed',
                bottom: isMobile() ? '72px' : '24px',
                left: isMobile() ? '8px' : '24px',
                right: isMobile() ? '8px' : '24px',
                'z-index': 100,
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'space-between',
                padding: '16px 20px',
                background: `${theme().colors.surface}`,
                'border-radius': '12px',
                border: `1px solid ${theme().colors.border}`,
                'box-shadow': '0 4px 20px rgba(0,0,0,0.3)',
                'backdrop-filter': 'blur(10px)',
              }}
            >
              <div style={{ display: 'flex', 'align-items': 'center', gap: '12px' }}>
                <span style={{ color: theme().colors.text, 'font-weight': 500 }}>
                  {selectedJobIds().size} job{selectedJobIds().size !== 1 ? 's' : ''} selected
                </span>
                <button
                  onClick={() => setSelectedJobIds(new Set<string>())}
                  style={{
                    padding: '6px 12px',
                    background: 'transparent',
                    border: 'none',
                    color: theme().colors.textMuted,
                    'font-size': '13px',
                    cursor: 'pointer',
                  }}
                >
                  Clear
                </button>
              </div>
              <button
                onClick={openCheckout}
                style={{
                  padding: '12px 24px',
                  background: theme().colors.primary,
                  color: '#FFFFFF',
                  border: 'none',
                  'border-radius': '8px',
                  'font-size': '15px',
                  'font-weight': 600,
                  cursor: 'pointer',
                  display: 'flex',
                  'align-items': 'center',
                  gap: '8px',
                }}
              >
                <Coin size={18} />
                Apply Now
              </button>
            </div>
          </Show>

          {/* Checkout Modal */}
          <Show when={showCheckout()}>
            <div
              style={{
                position: 'fixed',
                inset: 0,
                background: 'rgba(0,0,0,0.7)',
                'z-index': 200,
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
                padding: isMobile() ? '16px' : '24px',
              }}
              onClick={() => !isCalculating() && applyStatus() === 'idle' && setShowCheckout(false)}
            >
              <div
                style={{
                  background: theme().colors.surface,
                  'border-radius': '16px',
                  padding: isMobile() ? '24px' : '32px',
                  'max-width': '500px',
                  width: '100%',
                  'max-height': '90vh',
                  overflow: 'auto',
                }}
                onClick={(e) => e.stopPropagation()}
              >
                <Show when={applyStatus() === 'idle'}>
                  <h2 style={{ margin: '0 0 24px 0', color: theme().colors.text }}>
                    Apply to {selectedJobIds().size} Job{selectedJobIds().size !== 1 ? 's' : ''}
                  </h2>

                  {/* Cover Letter Toggle */}
                  <label
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: '12px',
                      padding: '16px',
                      background: theme().colors.background,
                      'border-radius': '8px',
                      cursor: 'pointer',
                      'margin-bottom': '20px',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={includeCoverLetter()}
                      onChange={(e) => {
                        setIncludeCoverLetter(e.currentTarget.checked);
                        // Recalculate pricing
                        setIsCalculating(true);
                        getPricingPreview(selectedJobIds().size, e.currentTarget.checked).then(
                          (p) => {
                            if (p) setPricing(p);
                            setIsCalculating(false);
                          }
                        );
                      }}
                      style={{ width: '20px', height: '20px' }}
                    />
                    <div>
                      <div style={{ color: theme().colors.text, 'font-weight': 500 }}>
                        Include AI Cover Letter
                      </div>
                      <div style={{ color: theme().colors.textMuted, 'font-size': '13px' }}>
                        Personalized for each job
                      </div>
                    </div>
                  </label>

                  {/* Pricing */}
                  <Show when={isCalculating()}>
                    <div
                      style={{
                        color: theme().colors.textMuted,
                        'text-align': 'center',
                        padding: '24px',
                      }}
                    >
                      Calculating price...
                    </div>
                  </Show>

                  <Show when={pricing() && !isCalculating()}>
                    <div
                      style={{
                        padding: '16px',
                        'border-radius': '8px',
                        background: theme().colors.background,
                        'margin-bottom': '20px',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          'justify-content': 'space-between',
                          'margin-bottom': '8px',
                        }}
                      >
                        <span style={{ color: theme().colors.textMuted }}>
                          {pricing()!.jobCount} applications
                        </span>
                        <span style={{ color: theme().colors.text }}>
                          {formatTokenCost(pricing()!.baseCost)}
                        </span>
                      </div>

                      <Show when={includeCoverLetter()}>
                        <div
                          style={{
                            display: 'flex',
                            'justify-content': 'space-between',
                            'margin-bottom': '8px',
                          }}
                        >
                          <span style={{ color: theme().colors.textMuted }}>Cover letters</span>
                          <span style={{ color: theme().colors.text }}>
                            +{formatTokenCost(pricing()!.coverLetterCost)}
                          </span>
                        </div>
                      </Show>

                      <Show when={pricing()!.freeApplications > 0}>
                        <div
                          style={{
                            display: 'flex',
                            'justify-content': 'space-between',
                            'margin-bottom': '8px',
                          }}
                        >
                          <span style={{ color: '#10b981' }}>
                            {pricing()!.freeApplications} FREE (every 10th)
                          </span>
                          <span style={{ color: '#10b981' }}>
                            -{formatTokenCost(pricing()!.discountAmount)}
                          </span>
                        </div>
                      </Show>

                      <div
                        style={{
                          'border-top': `1px solid ${theme().colors.border}`,
                          'margin-top': '12px',
                          'padding-top': '12px',
                          display: 'flex',
                          'justify-content': 'space-between',
                          'font-weight': 600,
                        }}
                      >
                        <span style={{ color: theme().colors.text }}>Total</span>
                        <span style={{ color: theme().colors.primary }}>
                          {formatTokenCost(pricing()!.totalCost)}
                        </span>
                      </div>
                    </div>

                    {/* Actions */}
                    <div style={{ display: 'flex', gap: '12px' }}>
                      <button
                        onClick={() => setShowCheckout(false)}
                        style={{
                          flex: 1,
                          padding: '14px',
                          background: 'transparent',
                          border: `1px solid ${theme().colors.border}`,
                          'border-radius': '8px',
                          color: theme().colors.text,
                          cursor: 'pointer',
                        }}
                      >
                        Cancel
                      </button>
                      <button
                        onClick={handleSubmitApply}
                        style={{
                          flex: 2,
                          padding: '14px',
                          background: theme().colors.primary,
                          border: 'none',
                          'border-radius': '8px',
                          color: '#FFFFFF',
                          'font-weight': 600,
                          cursor: 'pointer',
                        }}
                      >
                        Confirm & Apply
                      </button>
                    </div>
                  </Show>
                </Show>

                {/* Processing State */}
                <Show when={applyStatus() === 'processing'}>
                  <div style={{ 'text-align': 'center', padding: '24px' }}>
                    <div
                      style={{
                        width: '60px',
                        height: '60px',
                        'border-radius': '50%',
                        background: `${theme().colors.primary}20`,
                        display: 'flex',
                        'align-items': 'center',
                        'justify-content': 'center',
                        margin: '0 auto 24px',
                      }}
                    >
                      <SpinnerGap
                        size={32}
                        color={theme().colors.primary}
                        style={{ animation: 'spin 1s linear infinite' }}
                      />
                    </div>
                    <h3 style={{ color: theme().colors.text, margin: '0 0 8px 0' }}>
                      Auto-Applying...
                    </h3>
                    <p style={{ color: theme().colors.textMuted, 'margin-bottom': '24px' }}>
                      {Math.round(applyProgress())}% complete
                    </p>
                    <div
                      style={{
                        width: '100%',
                        height: '8px',
                        background: theme().colors.background,
                        'border-radius': '4px',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          width: `${applyProgress()}%`,
                          height: '100%',
                          background: theme().colors.primary,
                          transition: 'width 0.3s ease',
                        }}
                      />
                    </div>
                  </div>
                </Show>

                {/* Completed State */}
                <Show when={applyStatus() === 'completed'}>
                  <div style={{ 'text-align': 'center', padding: '24px' }}>
                    <div
                      style={{
                        width: '60px',
                        height: '60px',
                        'border-radius': '50%',
                        background: '#10b98120',
                        display: 'flex',
                        'align-items': 'center',
                        'justify-content': 'center',
                        margin: '0 auto 24px',
                      }}
                    >
                      <Check size={32} color="#10b981" weight="bold" />
                    </div>
                    <h3 style={{ color: theme().colors.text, margin: '0 0 8px 0' }}>
                      Applications Submitted!
                    </h3>
                    <p style={{ color: theme().colors.textMuted, 'margin-bottom': '24px' }}>
                      {batchResponse()?.totalJobs} jobs applied successfully
                    </p>
                    <button
                      onClick={resetApplyFlow}
                      style={{
                        width: '100%',
                        padding: '14px',
                        background: theme().colors.primary,
                        border: 'none',
                        'border-radius': '8px',
                        color: '#FFFFFF',
                        'font-weight': 600,
                        cursor: 'pointer',
                      }}
                    >
                      Done
                    </button>
                  </div>
                </Show>

                {/* Failed State */}
                <Show when={applyStatus() === 'failed'}>
                  <div style={{ 'text-align': 'center', padding: '24px' }}>
                    <div
                      style={{
                        width: '60px',
                        height: '60px',
                        'border-radius': '50%',
                        background: '#ef444420',
                        display: 'flex',
                        'align-items': 'center',
                        'justify-content': 'center',
                        margin: '0 auto 24px',
                      }}
                    >
                      <X size={32} color="#ef4444" weight="bold" />
                    </div>
                    <h3 style={{ color: theme().colors.text, margin: '0 0 8px 0' }}>
                      Something Went Wrong
                    </h3>
                    <p style={{ color: theme().colors.textMuted, 'margin-bottom': '24px' }}>
                      Please try again or contact support
                    </p>
                    <button
                      onClick={() => setApplyStatus('idle')}
                      style={{
                        width: '100%',
                        padding: '14px',
                        background: theme().colors.primary,
                        border: 'none',
                        'border-radius': '8px',
                        color: '#FFFFFF',
                        'font-weight': 600,
                        cursor: 'pointer',
                      }}
                    >
                      Try Again
                    </button>
                  </div>
                </Show>
              </div>
            </div>
          </Show>

          {/* Empty state - before search */}
          <Show when={!hasSearched() && !isSearching()}>
            <Container maxWidth="md" style={{ padding: '80px 20px', 'text-align': 'center' }}>
              <div
                style={{
                  width: '64px',
                  height: '64px',
                  'border-radius': '16px',
                  background: theme().colors.surface,
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'center',
                  margin: '0 auto 24px',
                }}
              >
                <Briefcase size={32} color={theme().colors.textMuted} />
              </div>
              <h2
                style={{
                  'font-size': '24px',
                  'font-weight': 600,
                  color: theme().colors.text,
                  margin: '0 0 8px 0',
                }}
              >
                Find your next opportunity
              </h2>
              <p style={{ margin: 0, color: theme().colors.textMuted, 'font-size': '15px' }}>
                Search for jobs by title, company, or keywords. Add location to narrow results.
              </p>
            </Container>
          </Show>

          <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
        </Show>

        <Show when={activeSection() === 'hitlist'}>
          <HitListView theme={theme} />
        </Show>
      </div>

      {/* Mobile Drawer - only on mobile */}
      <Show when={isMobile()}>
        <MobileDrawer
          appName="Apply"
          navItems={APPLY_NAV_ITEMS}
          currentSection={activeSection()}
          onNavigate={(sectionId: string) => navigate({ to: `/tenure/apply/${sectionId}` })}
          basePath="/tenure/apply"
          currentTenureApp="apply"
          theme={() => ({
            colors: {
              primary: theme().colors.primary,
              text: theme().colors.text,
              textMuted: theme().colors.textMuted,
              border: theme().colors.border,
              background: 'rgba(15, 15, 18, 0.75)',
            },
          })}
        />
      </Show>

      {/* Evaluation Modal */}
      <EvaluationModal
        job={evaluatingJob()}
        isOpen={showEvaluationModal()}
        onClose={() => {
          setShowEvaluationModal(false);
          setEvaluatingJob(null);
        }}
        theme={theme()}
      />

      {/* Paywall Modal for Premium Features */}
      <Paywall
        isOpen={showPaywall()}
        onClose={() => setShowPaywall(false)}
        feature="tenure_extras"
      />
    </MobileMenuProvider>
  );
};

export default ApplyView;
