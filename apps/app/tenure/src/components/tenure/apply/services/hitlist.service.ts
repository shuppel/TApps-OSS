/**
 * Hit List Service - Company Data & Aggregation
 *
 * Provides filtered views, search, and category aggregation for the
 * curated strategic company hit list. All operations are synchronous
 * since data is loaded from static seed.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import {
  type CompanyProfile,
  type CompanyBadge,
  type HitListCategory,
  type HitListCategoryMeta,
  type CompanySection,
  BADGE_DISPLAY_CONFIG,
} from '../../../../schemas/tenure/hitlist.schema';
import HITLIST_SEED_COMPANIES from '../data/hitlist-seed';

// =============================================================================
// SINGLETON INSTANCE
// =============================================================================

class HitListService {
  private companies: CompanyProfile[];

  constructor() {
    this.companies = HITLIST_SEED_COMPANIES;
  }

  // =============================================================================
  // CORE QUERIES
  // =============================================================================

  /** Return all companies in the hit list */
  getAllCompanies(): CompanyProfile[] {
    return this.companies;
  }

  /** Get a single company by its kebab-case ID */
  getCompanyById(id: string): CompanyProfile | undefined {
    return this.companies.find((c) => c.id === id);
  }

  /** Search across all company fields with tokenization, relevance scoring, and fuzzy matching */
  searchCompanies(query: string): CompanyProfile[] {
    const normalized = query.toLowerCase().trim();
    if (!normalized) return this.companies;

    // Extract quoted phrases
    const phrases: string[] = [];
    const phraseRegex = /"([^"]+)"/g;
    let match: RegExpExecArray | null;
    while ((match = phraseRegex.exec(normalized)) !== null) {
      phrases.push(match[1]);
    }
    const withoutPhrases = normalized.replace(/"[^"]*"/g, ' ');
    const tokens = withoutPhrases.split(/\s+/).filter((t) => t.length >= 2);

    const scored = this.companies.map((company) => {
      const score = this._scoreCompany(company, tokens, phrases);
      return { company, score };
    });

    return scored
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((r) => r.company);
  }

  private _scoreCompany(company: CompanyProfile, tokens: string[], phrases: string[]): number {
    const searchable: string[] = [
      company.name,
      company.industry,
      ...(company.subIndustries || []),
      company.headquarters,
      company.metroArea,
      ...(company.featuredRoles || []),
      company.description,
    ].map((f) => f.toLowerCase());

    let score = 0;

    // Phrase matching (highest priority)
    for (const phrase of phrases) {
      const phraseLower = phrase.toLowerCase();
      for (const field of searchable) {
        if (field === phraseLower) score += 150;
        else if (field.includes(phraseLower)) score += 80;
      }
    }

    // Token matching with field weighting
    for (const token of tokens) {
      // Name field gets highest weight
      const name = company.name.toLowerCase();
      if (name === token) score += 100;
      else if (name.startsWith(token)) score += 50;
      else if (name.includes(token)) score += 30;

      // Other fields
      for (let i = 1; i < searchable.length; i++) {
        const field = searchable[i];
        if (field === token) score += 20;
        else if (field.startsWith(token)) score += 15;
        else if (field.includes(token)) score += 10;
      }

      // Fuzzy match for typo tolerance (only on name and industry)
      if (token.length >= 3) {
        const fuzzyTargets = [name, company.industry.toLowerCase()];
        for (const target of fuzzyTargets) {
          if (target.length >= 3) {
            const dist = this._levenshtein(
              token,
              target.slice(0, Math.max(target.length, token.length))
            );
            const similarity = 1 - dist / Math.max(token.length, target.length);
            if (similarity >= 0.75) {
              score += 5;
            }
          }
        }
      }
    }

    return score;
  }

  private _levenshtein(a: string, b: string): number {
    const m: number[][] = [];
    for (let i = 0; i <= b.length; i++) m[i] = [i];
    for (let j = 0; j <= a.length; j++) m[0][j] = j;
    for (let i = 1; i <= b.length; i++) {
      for (let j = 1; j <= a.length; j++) {
        m[i][j] =
          b[i - 1] === a[j - 1]
            ? m[i - 1][j - 1]
            : Math.min(m[i - 1][j - 1], m[i][j - 1], m[i - 1][j]) + 1;
      }
    }
    return m[b.length][a.length];
  }

  // =============================================================================
  // FILTER BY BADGE
  // =============================================================================

  getCompaniesByBadge(badge: CompanyBadge): CompanyProfile[] {
    return this.companies.filter((c) => c.badges.includes(badge));
  }

  // =============================================================================
  // FILTER BY METRO
  // =============================================================================

  /** Return sorted unique metro area names */
  getMetroAreas(): string[] {
    const set = new Set(this.companies.map((c) => c.metroArea));
    return Array.from(set).sort();
  }

  /** Filter companies by normalized metro area */
  getCompaniesByMetro(metro: string): CompanyProfile[] {
    return this.companies.filter((c) => c.metroArea === metro);
  }

  /** Build sections for top metros (3+ companies), limited to top 8 */
  getMetroSections(): CompanySection[] {
    const metros = this.getMetroCounts().slice(0, 8);
    return metros.map((m) => ({
      id: `metro-${m.metro.toLowerCase().replace(/\s+/g, '-')}`,
      title: m.metro,
      subtitle: `${m.count} top employers in ${m.metro}`,
      companies: m.companies.slice(0, 6),
      categoryId: 'by-metro' as HitListCategory,
    }));
  }

  // =============================================================================
  // FILTER BY CATEGORY
  // =============================================================================

  getCompaniesByCategory(category: HitListCategory | 'by-metro'): CompanyProfile[] {
    if (category === 'all' || category === 'by-metro') return this.companies;

    const badgeMap: Record<string, CompanyBadge[]> = {
      inc500: ['inc500-2026', 'inc5000-2026'],
      'fortune-best-workplace': ['fortune-best-workplace-2026', 'gptw-certified-2026'],
      'fortune-500': ['fortune-500', 'fortune-100'],
      'fortune-100': ['fortune-100'],
      'remote-first': ['remote-first'],
      'fast-growing': ['fast-growing', 'inc500-2026', 'inc5000-2026'],
      tech: [], // matched by industry below
      healthcare: [],
      finance: [],
    };

    // Industry-based categories
    if (category === 'tech') {
      return this.companies.filter((c) => c.industry === 'Technology');
    }
    if (category === 'healthcare') {
      return this.companies.filter((c) => c.industry === 'Healthcare');
    }
    if (category === 'finance') {
      return this.companies.filter((c) => c.industry === 'Finance');
    }

    // Badge-based categories
    const badges = badgeMap[category];
    if (badges) {
      return this.companies.filter((c) => c.badges.some((b) => badges.includes(b)));
    }

    return this.companies;
  }

  // =============================================================================
  // CATEGORY METADATA (counts & labels)
  // =============================================================================

  getCategories(): HitListCategoryMeta[] {
    const defs: { id: HitListCategory; label: string; description: string }[] = [
      { id: 'all', label: 'All Companies', description: 'Every company in the hit list' },
      { id: 'inc500', label: 'Inc 500 / 5000', description: 'Fastest-growing private companies' },
      {
        id: 'fortune-best-workplace',
        label: 'Best Workplaces',
        description: 'Fortune and Great Place to Work honorees',
      },
      { id: 'fortune-500', label: 'Fortune 500', description: "America's largest corporations" },
      { id: 'fortune-100', label: 'Fortune 100', description: 'Top 100 U.S. companies by revenue' },
      { id: 'tech', label: 'Technology', description: 'Tech companies and SaaS leaders' },
      { id: 'healthcare', label: 'Healthcare', description: 'Pharma, biotech, and health systems' },
      { id: 'finance', label: 'Finance', description: 'Banks, fintech, and investment firms' },
      { id: 'remote-first', label: 'Remote First', description: 'Fully distributed companies' },
      {
        id: 'fast-growing',
        label: 'Fast Growing',
        description: 'High-growth startups and scaleups',
      },
    ];

    return defs.map((def) => ({
      ...def,
      count: this.getCompaniesByCategory(def.id).length,
    }));
  }

  // =============================================================================
  // AGGREGATION SECTIONS (for "All" view)
  // =============================================================================

  /** Build featured sections for the default "All" dashboard view */
  getFeaturedSections(): CompanySection[] {
    const sections: CompanySection[] = [];

    // Inc 500 / Fast Growing
    const incCompanies = this.getCompaniesByCategory('inc500');
    if (incCompanies.length > 0) {
      sections.push({
        id: 'inc500',
        title: 'Inc 500 Honorees',
        subtitle: 'Fastest-growing private companies in America',
        companies: incCompanies.slice(0, 6),
        categoryId: 'inc500',
      });
    }

    // Best Workplaces
    const bestWorkplaces = this.getCompaniesByCategory('fortune-best-workplace');
    if (bestWorkplaces.length > 0) {
      sections.push({
        id: 'best-workplaces',
        title: 'Best Workplaces in USA',
        subtitle: 'Fortune and Great Place to Work certified',
        companies: bestWorkplaces.slice(0, 6),
        categoryId: 'fortune-best-workplace',
      });
    }

    // Fortune 100
    const fortune100 = this.getCompaniesByCategory('fortune-100');
    if (fortune100.length > 0) {
      sections.push({
        id: 'fortune-100',
        title: 'Fortune 100',
        subtitle: "America's largest companies by revenue",
        companies: fortune100.slice(0, 6),
        categoryId: 'fortune-100',
      });
    }

    // Remote First
    const remoteFirst = this.getCompaniesByCategory('remote-first');
    if (remoteFirst.length > 0) {
      sections.push({
        id: 'remote-first',
        title: 'Remote-First Employers',
        subtitle: 'Work from anywhere at these distributed companies',
        companies: remoteFirst.slice(0, 6),
        categoryId: 'remote-first',
      });
    }

    // Fast Growing (broader than Inc 500)
    const fastGrowing = this.getCompaniesByCategory('fast-growing');
    if (fastGrowing.length > 0) {
      sections.push({
        id: 'fast-growing',
        title: 'Fast Growing',
        subtitle: 'High-growth startups and scaleups to watch',
        companies: fastGrowing.slice(0, 6),
        categoryId: 'fast-growing',
      });
    }

    // By Industry
    const industries = ['Technology', 'Healthcare', 'Finance'];
    for (const industry of industries) {
      const industryCompanies = this.companies.filter((c) => c.industry === industry);
      if (industryCompanies.length > 0) {
        sections.push({
          id: `industry-${industry.toLowerCase()}`,
          title: `${industry} Leaders`,
          subtitle: `Top employers in ${industry.toLowerCase()}`,
          companies: industryCompanies.slice(0, 6),
          categoryId:
            industry === 'Technology'
              ? 'tech'
              : industry === 'Healthcare'
                ? 'healthcare'
                : 'finance',
        });
      }
    }

    // Top Employers by Metro
    const metroCounts = this.getMetroCounts();
    if (metroCounts.length >= 2) {
      const diverseMetros = metroCounts.slice(0, 3);
      const metroCompanies: CompanyProfile[] = [];
      for (const m of diverseMetros) {
        metroCompanies.push(...m.companies.slice(0, 2));
      }
      sections.push({
        id: 'top-metro-employers',
        title: 'Top Employers by Metro',
        subtitle: 'Leading companies across major metro areas',
        companies: metroCompanies.slice(0, 6),
        categoryId: 'by-metro' as HitListCategory,
      });
    }

    return sections;
  }

  // =============================================================================
  // INDUSTRY LIST
  // =============================================================================

  getIndustries(): string[] {
    const set = new Set(this.companies.map((c) => c.industry));
    return Array.from(set).sort();
  }

  // =============================================================================
  // BADGE UTILITIES
  // =============================================================================

  getBadgeLabel(badge: CompanyBadge): string {
    return BADGE_DISPLAY_CONFIG[badge]?.label || badge;
  }

  getBadgeColor(badge: CompanyBadge): string {
    return BADGE_DISPLAY_CONFIG[badge]?.color || '#6B7280';
  }

  // =============================================================================
  // PRIVATE HELPERS
  // =============================================================================

  /** Aggregate companies by metro area, filtering to metros with 3+ companies, sorted desc */
  private getMetroCounts(): { metro: string; count: number; companies: CompanyProfile[] }[] {
    const map = new Map<string, CompanyProfile[]>();
    for (const c of this.companies) {
      if (!map.has(c.metroArea)) {
        map.set(c.metroArea, []);
      }
      map.get(c.metroArea)!.push(c);
    }

    return Array.from(map.entries())
      .map(([metro, companies]) => ({ metro, count: companies.length, companies }))
      .filter((m) => m.count >= 3)
      .sort((a, b) => b.count - a.count);
  }
}

// =============================================================================
// EXPORT SINGLETON
// =============================================================================

export const hitListService = new HitListService();

export default hitListService;
