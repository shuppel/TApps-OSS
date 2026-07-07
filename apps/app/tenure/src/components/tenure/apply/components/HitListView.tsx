/**
 * HitListView - Strategic Company Hit List Container
 *
 * Aggregated company profiles in a clean data table.
 * Desktop: styled table with sortable columns
 * Mobile: card-like list rows
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, createMemo, Show, For, Accessor } from 'solid-js';
import {
  type CompanyProfile,
  type CompanySize,
  type CompanyBadge,
} from '../../../../schemas/tenure/hitlist.schema';
import {
  getBadgeLabel,
  getBadgeColor,
  getSizeLabel,
} from '../../../../schemas/tenure/hitlist.schema';
import { hitListService } from '../services/hitlist.service';
import { CompanyDetailModal } from './CompanyDetailModal';
import { useMobile } from '../../lib/use-mobile';
import { MagnifyingGlass, X, Star, ArrowSquareOut, CaretDown, Faders } from 'phosphor-solid';

interface HitListViewProps {
  theme: Accessor<{
    colors: {
      primary: string;
      text: string;
      textMuted: string;
      background: string;
      surface: string;
      surfaceHover: string;
      border: string;
    };
  }>;
}

export const HitListView: Component<HitListViewProps> = (props) => {
  const theme = () => props.theme();
  const isMobile = useMobile();

  const [selectedCompany, setSelectedCompany] = createSignal<CompanyProfile | null>(null);
  const [searchQuery, setSearchQuery] = createSignal('');
  const [industryFilter, setIndustryFilter] = createSignal<string>('all');
  const [sizeFilter, setSizeFilter] = createSignal<CompanySize | 'all'>('all');
  const [badgeFilter, setBadgeFilter] = createSignal<CompanyBadge | 'all'>('all');
  const [metroFilter, setMetroFilter] = createSignal<string>('all');
  const [sortBy, setSortBy] = createSignal<'rating-desc' | 'rating-asc' | 'name-asc' | 'name-desc'>(
    'rating-desc'
  );

  const filteredCompanies = createMemo((): CompanyProfile[] => {
    let result = hitListService.getAllCompanies();

    // Apply search
    const query = searchQuery().trim();
    if (query) {
      result = hitListService.searchCompanies(query);
    }

    // Apply filters (AND logic)
    if (industryFilter() !== 'all') {
      result = result.filter((c) => c.industry === industryFilter());
    }
    if (sizeFilter() !== 'all') {
      result = result.filter((c) => c.size === sizeFilter());
    }
    if (badgeFilter() !== 'all') {
      result = result.filter((c) => c.badges.includes(badgeFilter() as CompanyBadge));
    }
    if (metroFilter() !== 'all') {
      result = result.filter((c) => c.metroArea === metroFilter());
    }

    // Apply sort
    const sorted = [...result];
    switch (sortBy()) {
      case 'rating-desc':
        sorted.sort((a, b) => b.ratings.overall - a.ratings.overall);
        break;
      case 'rating-asc':
        sorted.sort((a, b) => a.ratings.overall - b.ratings.overall);
        break;
      case 'name-asc':
        sorted.sort((a, b) => a.name.localeCompare(b.name));
        break;
      case 'name-desc':
        sorted.sort((a, b) => b.name.localeCompare(a.name));
        break;
    }
    return sorted;
  });

  const industries = createMemo(() => {
    const set = new Set(hitListService.getAllCompanies().map((c) => c.industry));
    return Array.from(set).sort();
  });

  const metros = createMemo(() => {
    const set = new Set(hitListService.getAllCompanies().map((c) => c.metroArea));
    return Array.from(set).sort();
  });

  const badges: { value: CompanyBadge; label: string }[] = [
    { value: 'fortune-100', label: 'Fortune 100' },
    { value: 'fortune-500', label: 'Fortune 500' },
    { value: 'fortune-best-workplace-2026', label: 'Best Workplace' },
    { value: 'gptw-certified-2026', label: 'Great Place to Work' },
    { value: 'linkedin-top-company-2026', label: 'LinkedIn Top Co' },
    { value: 'remote-first', label: 'Remote First' },
    { value: 'fast-growing', label: 'Fast Growing' },
  ];

  const sizes: { value: CompanySize; label: string }[] = [
    { value: 'enterprise', label: 'Enterprise' },
    { value: 'large', label: 'Large' },
    { value: 'mid', label: 'Mid' },
    { value: 'small', label: 'Small' },
  ];

  const clearAllFilters = () => {
    setIndustryFilter('all');
    setSizeFilter('all');
    setBadgeFilter('all');
    setMetroFilter('all');
    setSortBy('rating-desc');
    setSearchQuery('');
  };

  const hasActiveFilters = createMemo(
    () =>
      industryFilter() !== 'all' ||
      sizeFilter() !== 'all' ||
      badgeFilter() !== 'all' ||
      metroFilter() !== 'all' ||
      searchQuery().trim().length > 0
  );

  const handleClearSearch = () => {
    setSearchQuery('');
  };

  const handleCompanySelect = (company: CompanyProfile) => {
    setSelectedCompany(company);
  };

  const handleCloseModal = () => {
    setSelectedCompany(null);
  };

  const StarRating = (props: { rating: number }) => {
    const fullStars = () => Math.floor(props.rating);
    const hasHalfStar = () => props.rating - Math.floor(props.rating) >= 0.3;
    return (
      <div style={{ display: 'flex', 'align-items': 'center', gap: '2px' }}>
        <For each={Array.from({ length: 5 }, (_, i) => i)}>
          {(i) => (
            <Star
              size={14}
              weight={
                i < fullStars()
                  ? 'fill'
                  : i === fullStars() && hasHalfStar()
                    ? 'duotone'
                    : 'regular'
              }
              color={
                i < fullStars() || (i === fullStars() && hasHalfStar())
                  ? '#F59E0B'
                  : theme().colors.border
              }
            />
          )}
        </For>
      </div>
    );
  };

  return (
    <div>
      {/* Header */}
      <div
        style={{
          'text-align': 'center',
          padding: isMobile() ? '24px 16px 20px' : '32px 20px 28px',
        }}
      >
        <h1
          style={{
            margin: '0 0 8px 0',
            'font-size': isMobile() ? '22px' : '28px',
            'font-weight': '700',
            color: theme().colors.text,
          }}
        >
          Strategic Hit List
        </h1>
        <p
          style={{
            margin: 0,
            'font-size': isMobile() ? '14px' : '15px',
            color: theme().colors.textMuted,
            'max-width': '520px',
            'line-height': '1.5',
            'margin-left': 'auto',
            'margin-right': 'auto',
          }}
        >
          Curated top employers by industry, rankings, and workplace culture. Explore profiles and
          jump directly to career sites.
        </p>
      </div>

      {/* Search Bar */}
      <div
        style={{
          padding: isMobile() ? '0 16px 16px' : '0 20px 20px',
          'max-width': '560px',
          margin: '0 auto',
        }}
      >
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            gap: '10px',
            background: theme().colors.surface,
            border: `1px solid ${theme().colors.border}`,
            'border-radius': '12px',
            padding: '12px 16px',
            transition: 'border-color 0.2s ease',
          }}
        >
          <MagnifyingGlass size={18} color={theme().colors.textMuted} />
          <input
            type="text"
            value={searchQuery()}
            onInput={(e) => setSearchQuery(e.currentTarget.value)}
            placeholder="Search companies, industries, roles..."
            style={{
              flex: 1,
              background: 'transparent',
              border: 'none',
              outline: 'none',
              color: theme().colors.text,
              'font-size': '15px',
              'font-family': "'Space Grotesk', system-ui, sans-serif",
            }}
          />
          <Show when={searchQuery()}>
            <button
              onClick={handleClearSearch}
              style={{
                background: 'transparent',
                border: 'none',
                cursor: 'pointer',
                padding: '4px',
                'border-radius': '6px',
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
              }}
            >
              <X size={16} color={theme().colors.textMuted} />
            </button>
          </Show>
        </div>
      </div>

      {/* Filter Bar */}
      <div
        style={{
          padding: isMobile() ? '0 16px 12px' : '0 20px 16px',
          'max-width': isMobile() ? '100%' : '1200px',
          margin: '0 auto',
        }}
      >
        <div
          style={{
            display: 'flex',
            gap: isMobile() ? '8px' : '10px',
            'flex-wrap': 'wrap',
            'align-items': 'center',
          }}
        >
          {/* Filter label */}
          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              gap: '4px',
              'font-size': '13px',
              'font-weight': '600',
              color: theme().colors.textMuted,
              'margin-right': '4px',
            }}
          >
            <Faders size={14} />
            Filters
          </div>

          {/* Industry select */}
          <div style={{ position: 'relative' }}>
            <select
              value={industryFilter()}
              onChange={(e) => setIndustryFilter(e.currentTarget.value)}
              style={{
                appearance: 'none',
                '-webkit-appearance': 'none',
                padding: '6px 28px 6px 12px',
                'border-radius': '8px',
                'font-size': '13px',
                'font-weight': '500',
                border: `1px solid ${industryFilter() !== 'all' ? theme().colors.primary : theme().colors.border}`,
                background:
                  industryFilter() !== 'all'
                    ? `${theme().colors.primary}12`
                    : theme().colors.surface,
                color:
                  industryFilter() !== 'all' ? theme().colors.primary : theme().colors.textMuted,
                cursor: 'pointer',
                'font-family': "'Space Grotesk', system-ui, sans-serif",
              }}
            >
              <option value="all">All Industries</option>
              <For each={industries()}>{(ind) => <option value={ind}>{ind}</option>}</For>
            </select>
            <span
              style={{
                position: 'absolute',
                right: '8px',
                top: '50%',
                transform: 'translateY(-50%)',
                'pointer-events': 'none',
              }}
            >
              <CaretDown
                size={12}
                color={
                  industryFilter() !== 'all' ? theme().colors.primary : theme().colors.textMuted
                }
              />
            </span>
          </div>

          {/* Size select */}
          <div style={{ position: 'relative' }}>
            <select
              value={sizeFilter()}
              onChange={(e) => setSizeFilter(e.currentTarget.value as CompanySize | 'all')}
              style={{
                appearance: 'none',
                '-webkit-appearance': 'none',
                padding: '6px 28px 6px 12px',
                'border-radius': '8px',
                'font-size': '13px',
                'font-weight': '500',
                border: `1px solid ${sizeFilter() !== 'all' ? theme().colors.primary : theme().colors.border}`,
                background:
                  sizeFilter() !== 'all' ? `${theme().colors.primary}12` : theme().colors.surface,
                color: sizeFilter() !== 'all' ? theme().colors.primary : theme().colors.textMuted,
                cursor: 'pointer',
                'font-family': "'Space Grotesk', system-ui, sans-serif",
              }}
            >
              <option value="all">All Sizes</option>
              <For each={sizes}>{(s) => <option value={s.value}>{s.label}</option>}</For>
            </select>
            <span
              style={{
                position: 'absolute',
                right: '8px',
                top: '50%',
                transform: 'translateY(-50%)',
                'pointer-events': 'none',
              }}
            >
              <CaretDown
                size={12}
                color={sizeFilter() !== 'all' ? theme().colors.primary : theme().colors.textMuted}
              />
            </span>
          </div>

          {/* Badge select */}
          <div style={{ position: 'relative' }}>
            <select
              value={badgeFilter()}
              onChange={(e) => setBadgeFilter(e.currentTarget.value as CompanyBadge | 'all')}
              style={{
                appearance: 'none',
                '-webkit-appearance': 'none',
                padding: '6px 28px 6px 12px',
                'border-radius': '8px',
                'font-size': '13px',
                'font-weight': '500',
                border: `1px solid ${badgeFilter() !== 'all' ? theme().colors.primary : theme().colors.border}`,
                background:
                  badgeFilter() !== 'all' ? `${theme().colors.primary}12` : theme().colors.surface,
                color: badgeFilter() !== 'all' ? theme().colors.primary : theme().colors.textMuted,
                cursor: 'pointer',
                'font-family': "'Space Grotesk', system-ui, sans-serif",
              }}
            >
              <option value="all">All Badges</option>
              <For each={badges}>{(b) => <option value={b.value}>{b.label}</option>}</For>
            </select>
            <span
              style={{
                position: 'absolute',
                right: '8px',
                top: '50%',
                transform: 'translateY(-50%)',
                'pointer-events': 'none',
              }}
            >
              <CaretDown
                size={12}
                color={badgeFilter() !== 'all' ? theme().colors.primary : theme().colors.textMuted}
              />
            </span>
          </div>

          {/* Metro select */}
          <div style={{ position: 'relative' }}>
            <select
              value={metroFilter()}
              onChange={(e) => setMetroFilter(e.currentTarget.value)}
              style={{
                appearance: 'none',
                '-webkit-appearance': 'none',
                padding: '6px 28px 6px 12px',
                'border-radius': '8px',
                'font-size': '13px',
                'font-weight': '500',
                border: `1px solid ${metroFilter() !== 'all' ? theme().colors.primary : theme().colors.border}`,
                background:
                  metroFilter() !== 'all' ? `${theme().colors.primary}12` : theme().colors.surface,
                color: metroFilter() !== 'all' ? theme().colors.primary : theme().colors.textMuted,
                cursor: 'pointer',
                'font-family': "'Space Grotesk', system-ui, sans-serif",
              }}
            >
              <option value="all">All Locations</option>
              <For each={metros()}>{(m) => <option value={m}>{m}</option>}</For>
            </select>
            <span
              style={{
                position: 'absolute',
                right: '8px',
                top: '50%',
                transform: 'translateY(-50%)',
                'pointer-events': 'none',
              }}
            >
              <CaretDown
                size={12}
                color={metroFilter() !== 'all' ? theme().colors.primary : theme().colors.textMuted}
              />
            </span>
          </div>

          {/* Sort select */}
          <div style={{ position: 'relative' }}>
            <select
              value={sortBy()}
              onChange={(e) =>
                setSortBy(
                  e.currentTarget.value as 'rating-desc' | 'rating-asc' | 'name-asc' | 'name-desc'
                )
              }
              style={{
                appearance: 'none',
                '-webkit-appearance': 'none',
                padding: '6px 28px 6px 12px',
                'border-radius': '8px',
                'font-size': '13px',
                'font-weight': '500',
                border: `1px solid ${theme().colors.border}`,
                background: theme().colors.surface,
                color: theme().colors.textMuted,
                cursor: 'pointer',
                'font-family': "'Space Grotesk', system-ui, sans-serif",
              }}
            >
              <option value="rating-desc">Rating: High to Low</option>
              <option value="rating-asc">Rating: Low to High</option>
              <option value="name-asc">Name: A to Z</option>
              <option value="name-desc">Name: Z to A</option>
            </select>
            <span
              style={{
                position: 'absolute',
                right: '8px',
                top: '50%',
                transform: 'translateY(-50%)',
                'pointer-events': 'none',
              }}
            >
              <CaretDown size={12} color={theme().colors.textMuted} />
            </span>
          </div>

          {/* Clear all */}
          <Show when={hasActiveFilters()}>
            <button
              onClick={clearAllFilters}
              style={{
                'margin-left': 'auto',
                padding: '6px 12px',
                'border-radius': '8px',
                'font-size': '13px',
                'font-weight': '500',
                color: theme().colors.primary,
                background: 'transparent',
                border: 'none',
                cursor: 'pointer',
                display: 'flex',
                'align-items': 'center',
                gap: '4px',
              }}
            >
              <X size={14} />
              Clear all
            </button>
          </Show>
        </div>
      </div>

      {/* Results count */}
      <div
        style={{
          padding: isMobile() ? '0 16px 12px' : '0 20px 16px',
          'max-width': isMobile() ? '100%' : '1200px',
          margin: '0 auto',
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'space-between',
        }}
      >
        <span
          style={{
            'font-size': '14px',
            'font-weight': '600',
            color: theme().colors.text,
          }}
        >
          {filteredCompanies().length} {filteredCompanies().length === 1 ? 'company' : 'companies'}
        </span>
      </div>

      {/* Content */}
      <Show
        when={filteredCompanies().length > 0}
        fallback={
          <div
            style={{
              'text-align': 'center',
              padding: '60px 20px',
              color: theme().colors.textMuted,
            }}
          >
            <div style={{ 'font-size': '18px', 'font-weight': '500', 'margin-bottom': '8px' }}>
              No companies found
            </div>
            <div style={{ 'font-size': '14px' }}>Try adjusting your search or filters.</div>
          </div>
        }
      >
        <Show when={!isMobile()}>
          <div
            style={{
              'max-width': '1200px',
              margin: '0 auto',
              padding: isMobile() ? '0 16px' : '0 20px',
            }}
          >
            {/* Table */}
            <div
              style={{
                background: theme().colors.surface,
                border: `1px solid ${theme().colors.border}`,
                'border-radius': '12px',
                overflow: 'hidden',
              }}
            >
              {/* Header row */}
              <div
                style={{
                  display: 'flex',
                  background: theme().colors.surfaceHover || theme().colors.background,
                  'font-size': '12px',
                  'font-weight': '600',
                  'text-transform': 'uppercase',
                  'letter-spacing': '0.04em',
                  color: theme().colors.textMuted,
                  padding: '12px 16px',
                }}
              >
                <div style={{ width: '30%' }}>Company</div>
                <div style={{ width: '14%' }}>Industry</div>
                <div style={{ width: '18%' }}>Location</div>
                <div style={{ width: '16%' }}>Rating</div>
                <div style={{ width: '10%' }}>Size</div>
                <div style={{ width: '12%', 'text-align': 'right' }}>Actions</div>
              </div>

              {/* Data rows */}
              <For each={filteredCompanies()}>
                {(company, index) => (
                  <div
                    onClick={() => handleCompanySelect(company)}
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      padding: '14px 16px',
                      'border-bottom':
                        index() === filteredCompanies().length - 1
                          ? 'none'
                          : `1px solid ${theme().colors.border}`,
                      cursor: 'pointer',
                      transition: 'background 0.15s ease',
                    }}
                    onMouseEnter={(e) => {
                      (e.currentTarget as HTMLElement).style.background =
                        theme().colors.surfaceHover || 'rgba(255,255,255,0.03)';
                    }}
                    onMouseLeave={(e) => {
                      (e.currentTarget as HTMLElement).style.background = 'transparent';
                    }}
                  >
                    <div style={{ width: '30%' }}>
                      <div
                        style={{
                          'font-size': '16px',
                          'font-weight': '600',
                          color: theme().colors.text,
                        }}
                      >
                        {company.name}
                      </div>
                      <Show when={company.badges.length > 0}>
                        <div
                          style={{
                            display: 'flex',
                            'flex-wrap': 'wrap',
                            gap: '4px',
                            'margin-top': '6px',
                          }}
                        >
                          <For each={company.badges.slice(0, 2)}>
                            {(badge) => (
                              <span
                                style={{
                                  'font-size': '10px',
                                  'font-weight': '600',
                                  'text-transform': 'uppercase',
                                  'letter-spacing': '0.04em',
                                  padding: '3px 6px',
                                  'border-radius': '4px',
                                  background: `${getBadgeColor(badge)}20`,
                                  color: getBadgeColor(badge),
                                  border: `1px solid ${getBadgeColor(badge)}30`,
                                  'white-space': 'nowrap',
                                }}
                              >
                                {getBadgeLabel(badge)}
                              </span>
                            )}
                          </For>
                        </div>
                      </Show>
                    </div>

                    <div
                      style={{
                        width: '14%',
                        'font-size': '14px',
                        color: theme().colors.textMuted,
                      }}
                    >
                      {company.industry}
                    </div>

                    <div style={{ width: '18%' }}>
                      <div
                        style={{
                          'font-size': '14px',
                          color: theme().colors.textMuted,
                        }}
                      >
                        {company.headquarters}
                      </div>
                      <Show when={company.metroArea && company.metroArea !== company.headquarters}>
                        <div
                          style={{
                            'font-size': '12px',
                            color: theme().colors.textMuted,
                            'margin-top': '2px',
                          }}
                        >
                          {company.metroArea}
                        </div>
                      </Show>
                    </div>

                    <div style={{ width: '16%' }}>
                      <div style={{ display: 'flex', 'align-items': 'center', gap: '8px' }}>
                        <StarRating rating={company.ratings.overall} />
                        <span
                          style={{
                            'font-size': '13px',
                            'font-weight': '600',
                            color: theme().colors.text,
                          }}
                        >
                          {company.ratings.overall.toFixed(1)}
                        </span>
                      </div>
                      <Show when={company.ratings.reviewCount}>
                        <div
                          style={{
                            'font-size': '12px',
                            color: theme().colors.textMuted,
                            'margin-top': '2px',
                          }}
                        >
                          ({company.ratings.reviewCount!.toLocaleString()} reviews)
                        </div>
                      </Show>
                    </div>

                    <div
                      style={{
                        width: '10%',
                        'font-size': '14px',
                        color: theme().colors.textMuted,
                      }}
                    >
                      {getSizeLabel(company.size)}
                    </div>

                    <div style={{ width: '12%', 'text-align': 'right' }}>
                      <a
                        href={company.careersUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        style={{
                          display: 'inline-flex',
                          'align-items': 'center',
                          gap: '4px',
                          padding: '6px 10px',
                          'border-radius': '6px',
                          color: theme().colors.primary,
                          'font-size': '13px',
                          'font-weight': '600',
                          'text-decoration': 'none',
                          transition: 'background 0.15s ease',
                        }}
                        onMouseEnter={(e) => {
                          (e.currentTarget as HTMLElement).style.background =
                            `${theme().colors.primary}15`;
                        }}
                        onMouseLeave={(e) => {
                          (e.currentTarget as HTMLElement).style.background = 'transparent';
                        }}
                      >
                        <ArrowSquareOut size={14} />
                        Careers
                      </a>
                    </div>
                  </div>
                )}
              </For>
            </div>
          </div>
        </Show>

        {/* Mobile List */}
        <Show when={isMobile()}>
          <div style={{ padding: '0 16px' }}>
            <For each={filteredCompanies()}>
              {(company) => (
                <div
                  onClick={() => handleCompanySelect(company)}
                  style={{
                    background: theme().colors.surface,
                    border: `1px solid ${theme().colors.border}`,
                    'border-radius': '10px',
                    padding: '14px 16px',
                    'margin-bottom': '10px',
                    cursor: 'pointer',
                  }}
                >
                  {/* Name + badges */}
                  <div
                    style={{
                      'font-size': '16px',
                      'font-weight': '700',
                      color: theme().colors.text,
                      'margin-bottom': '6px',
                    }}
                  >
                    {company.name}
                  </div>
                  <Show when={company.badges.length > 0}>
                    <div
                      style={{
                        display: 'flex',
                        'flex-wrap': 'wrap',
                        gap: '4px',
                        'margin-bottom': '10px',
                      }}
                    >
                      <For each={company.badges.slice(0, 2)}>
                        {(badge) => (
                          <span
                            style={{
                              'font-size': '10px',
                              'font-weight': '600',
                              'text-transform': 'uppercase',
                              'letter-spacing': '0.04em',
                              padding: '3px 6px',
                              'border-radius': '4px',
                              background: `${getBadgeColor(badge)}20`,
                              color: getBadgeColor(badge),
                              border: `1px solid ${getBadgeColor(badge)}30`,
                              'white-space': 'nowrap',
                            }}
                          >
                            {getBadgeLabel(badge)}
                          </span>
                        )}
                      </For>
                    </div>
                  </Show>

                  {/* Meta line */}
                  <div
                    style={{
                      display: 'flex',
                      'flex-wrap': 'wrap',
                      gap: '8px',
                      'font-size': '13px',
                      color: theme().colors.textMuted,
                      'margin-bottom': '10px',
                    }}
                  >
                    <span>{company.industry}</span>
                    <span style={{ color: theme().colors.border }}>|</span>
                    <span>{getSizeLabel(company.size)}</span>
                    <span style={{ color: theme().colors.border }}>|</span>
                    <span>{company.headquarters}</span>
                  </div>

                  {/* Rating row */}
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: '8px',
                      'margin-bottom': '12px',
                    }}
                  >
                    <StarRating rating={company.ratings.overall} />
                    <span
                      style={{
                        'font-size': '13px',
                        'font-weight': '600',
                        color: theme().colors.text,
                      }}
                    >
                      {company.ratings.overall.toFixed(1)}
                    </span>
                    <Show when={company.ratings.reviewCount}>
                      <span style={{ 'font-size': '12px', color: theme().colors.textMuted }}>
                        ({company.ratings.reviewCount!.toLocaleString()} reviews)
                      </span>
                    </Show>
                  </div>

                  {/* Actions */}
                  <div style={{ display: 'flex', 'justify-content': 'flex-end' }}>
                    <a
                      href={company.careersUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      style={{
                        display: 'inline-flex',
                        'align-items': 'center',
                        gap: '4px',
                        padding: '8px 12px',
                        'border-radius': '6px',
                        color: theme().colors.primary,
                        'font-size': '13px',
                        'font-weight': '600',
                        'text-decoration': 'none',
                        border: `1px solid ${theme().colors.primary}30`,
                        background: `${theme().colors.primary}10`,
                      }}
                    >
                      <ArrowSquareOut size={14} />
                      Careers
                    </a>
                  </div>
                </div>
              )}
            </For>
          </div>
        </Show>
      </Show>

      {/* Detail Modal */}
      <CompanyDetailModal
        company={selectedCompany()}
        isOpen={!!selectedCompany()}
        onClose={handleCloseModal}
        theme={theme}
      />
    </div>
  );
};

export default HitListView;
