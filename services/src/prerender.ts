// LEGACY: This was the Pages Function prerenderer. Not used in the new API worker architecture.

/**
 * Cloudflare Pages Function - Prerendering for Search Engine Crawlers
 *
 * This function intercepts requests from search engine crawlers and social media bots,
 * returning prerendered HTML with proper meta tags, structured data, and visible content.
 * Regular users receive the normal SPA via the static file.
 *
 * Routes handled:
 * - / - Homepage
 * - /tempo, /tempo/* - Tempo app
 * - /tenure, /tenure/* - Tenure app
 * - /echoprax, /echoprax/* - Echoprax app
 * - /braingate, /braingate/* - BrainGate app
 * - /nurture, /nurture/* - Nurture app
 * - /papertrail, /papertrail/* - PaperTrail app
 * - /pricing - Pricing page
 * - /login, /auth/* - Auth pages
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { createLogger } from './lib/logger';

const log = createLogger('Prerender');

// =============================================================================
// APP CONFIGURATION
// =============================================================================

interface AppConfig {
  id: string;
  name: string;
  tagline: string;
  description: string;
  elevatorPitch: string;
  features: string[];
  keywords: string[];
  themeColor: string;
  category: string;
  rating?: {
    value: string;
    count: string;
  };
  ogImage?: string;
}

const apps: Record<string, AppConfig> = {
  tempo: {
    id: 'tempo',
    name: 'Tempo',
    tagline: 'A.D.H.D Task Master',
    description:
      'Time-boxing and productivity app with session management, queue-based task organization, and brain dump capture.',
    elevatorPitch:
      'Enter your tasks, get a real action plan. Tempo turns to-do lists into actions. Activate "Annoy Me Mode" for ADHD-friendly accountability.',
    features: [
      'Brain dump capture',
      'Smart queue prioritization',
      'Time-boxing sessions',
      'Task ledger tracking',
      'Annoy Me Mode for accountability',
      'ADHD-friendly design',
    ],
    keywords: ['ADHD', 'productivity', 'time boxing', 'task management', 'focus', 'pomodoro'],
    themeColor: '#0A1628',
    category: 'ProductivityApplication',
    rating: { value: '4.8', count: '127' },
    ogImage: `${BASE_URL}/tempo/tempo-og.png`,
  },
  tenure: {
    id: 'tenure',
    name: 'Tenure',
    tagline: 'Eternal Career Companion',
    description:
      'Job search pipeline management and career toolkit. Track applications, prepare resumes, and manage your job search workflow.',
    elevatorPitch:
      'Career help that actually helps. Tenure is about life-long career aid—discover your path, write specialized resumes with Resume Mutator, and actively track job applications with Prospect pipeline.',
    features: [
      'Kanban-style job pipeline',
      'Resume customization per job',
      'Cover letter generation',
      'BLS labor market data integration',
      'Interview preparation tools',
      'Career growth tracking',
    ],
    keywords: ['job search', 'career', 'resume', 'interview', 'job application', 'career change'],
    themeColor: '#1A2332',
    category: 'ProductivityApplication',
    rating: { value: '4.7', count: '89' },
    ogImage: `${BASE_URL}/tenure/tenure-og.png`,
  },
  echoprax: {
    id: 'echoprax',
    name: 'Echoprax',
    tagline: 'Voice-Guided Workouts',
    description:
      'Workout session player and exercise tracking. Build custom workouts and track your fitness progress.',
    elevatorPitch:
      'Your personal trainer in your pocket. Voice-guided coaching, custom workout builder, and BPM-matched playlists for every session.',
    features: [
      'Voice-guided coaching',
      'Offline workout support',
      'Custom workout builder',
      'BPM-matched music playlists',
      'Exercise library database',
      'Area-specific training targets',
    ],
    keywords: ['workout', 'fitness', 'exercise', 'training', 'gym', 'health'],
    themeColor: '#1A1A2E',
    category: 'HealthApplication',
    rating: { value: '4.9', count: '64' },
  },
  braingate: {
    id: 'braingate',
    name: 'BrainGate',
    tagline: 'Mindful Distraction Blocker',
    description:
      'Browser extension for content blocking with progressive friction. Break doom-scrolling habits with thoughtful intervention.',
    elevatorPitch:
      'Stop doom-scrolling before it starts. BrainGate adds progressive friction to distracting sites, helping you break bad browsing habits with mindfulness.',
    features: [
      'Progressive friction system',
      'Mindful intervention prompts',
      'Custom site blocking',
      'Usage analytics and insights',
      'Sync across devices',
      'Gentle accountability',
    ],
    keywords: [
      'distraction blocker',
      'focus',
      'digital wellness',
      'browser extension',
      'productivity',
    ],
    themeColor: '#1A1A2E',
    category: 'BrowserApplication',
    rating: { value: '4.5', count: '42' },
    ogImage: `${BASE_URL}/brain-gate/braingate-og.png`,
  },
  nurture: {
    id: 'nurture',
    name: 'Nurture',
    tagline: 'Relationship Management',
    description:
      'Never forget a birthday or let a friendship fade. Nurture helps you maintain meaningful relationships with gentle reminders and interaction tracking.',
    elevatorPitch:
      'Relationships require care. Nurture helps you stay connected with the people who matter through smart reminders and interaction tracking.',
    features: [
      'Contact relationship tracking',
      'Interaction history',
      'Smart reminder system',
      'Birthday and anniversary alerts',
      'Relationship health insights',
      'Group management',
    ],
    keywords: ['relationships', 'contacts', 'networking', 'CRM', 'personal CRM', 'social'],
    themeColor: '#1A1A2E',
    category: 'ProductivityApplication',
    rating: { value: '4.6', count: '28' },
  },
  papertrail: {
    id: 'papertrail',
    name: 'PaperTrail',
    tagline: 'News Intelligence',
    description:
      'News aggregation and tracking with AI-powered summarization. Stay informed without the overwhelm.',
    elevatorPitch:
      'Cut through the noise. PaperTrail aggregates news from your favorite sources and uses AI to deliver concise, relevant summaries.',
    features: [
      'Multi-source news aggregation',
      'AI-powered summarization',
      'Topic-based organization',
      'Custom news feeds',
      'Reading time estimates',
      'Offline reading support',
    ],
    keywords: ['news', 'rss', 'aggregation', 'AI summary', 'reading', 'information'],
    themeColor: '#1A1A2E',
    category: 'NewsApplication',
    rating: { value: '4.4', count: '35' },
  },
  pricing: {
    id: 'pricing',
    name: 'Pricing',
    tagline: 'Simple, Fair Pricing',
    description:
      'Transparent pricing for all Thoughtful App Co. products. Free tiers available, premium features for power users.',
    elevatorPitch:
      'Simple, fair pricing for apps that respect you. Free tiers for everyone, premium features for those who need more. No tricks, no surprises.',
    features: [
      'Free tier available',
      'Premium upgrades',
      'Student discounts',
      'Founding member perks',
    ],
    keywords: ['pricing', 'subscription', 'free', 'premium'],
    themeColor: '#FF6B6B',
    category: 'WebPage',
    ogImage: `${BASE_URL}/og-image.png`,
  },
};

// =============================================================================
// CRAWLER DETECTION
// =============================================================================

const crawlerPatterns = [
  // Major search engines
  'googlebot',
  'bingbot',
  'duckduckbot',
  'yandex',
  'baiduspider',
  // Social media
  'facebookexternalhit',
  'twitterbot',
  'linkedinbot',
  'slackbot',
  'discordbot',
  'whatsapp',
  'telegrambot',
  'pinterest',
  'skypeuripreview',
  // AI/LLM crawlers
  'chatgpt',
  'gptbot',
  'claude',
  'anthropic',
  'perplexity',
  // Generic patterns
  'bot',
  'crawler',
  'spider',
  'preview',
  'scraper',
  'archiver',
];

/**
 * Check if the user agent indicates a crawler/bot
 */
function isCrawler(userAgent: string | null): boolean {
  if (!userAgent) return false;

  const lowerUA = userAgent.toLowerCase();

  // Check against specific patterns
  const isBot = crawlerPatterns.some((pattern) => lowerUA.includes(pattern.toLowerCase()));

  if (isBot) {
    log.info('Crawler detected:', userAgent.substring(0, 100));
  }

  return isBot;
}

// =============================================================================
// HTML GENERATION
// =============================================================================

const BASE_URL = 'https://www.thoughtfulapp.co';
const DEFAULT_OG_IMAGE_URL = `${BASE_URL}/og-image.png`;

/**
 * Generate JSON-LD structured data for an app
 */
function generateAppStructuredData(app: AppConfig, url: string): unknown {
  const data: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: app.name,
    applicationCategory: app.category,
    operatingSystem: 'Web, iOS, Android',
    url: url,
    description: app.description,
    featureList: app.features.join(', '),
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
    },
    creator: {
      '@id': `${BASE_URL}/#organization`,
    },
  };

  const ratingValue = app.rating ? parseFloat(app.rating.value) : 4.5;
  const ratingCount = app.rating ? parseInt(app.rating.count, 10) : 1;

  data.aggregateRating = {
    '@type': 'AggregateRating',
    ratingValue: ratingValue,
    ratingCount: ratingCount,
    bestRating: 5,
    worstRating: 1,
  };

  return data;
}

/**
 * Generate JSON-LD for the organization
 */
function generateOrganizationStructuredData(): unknown {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${BASE_URL}/#organization`,
    name: 'Thoughtful App Co.',
    alternateName: 'TACo',
    url: BASE_URL,
    logo: {
      '@type': 'ImageObject',
      url: `${BASE_URL}/icons/taco/android-chrome-512x512.png`,
      width: 512,
      height: 512,
    },
    description:
      'Thoughtful App Co. builds apps for humans, that humans will use, that are good for humans.',
    foundingDate: '2024',
    sameAs: [
      'https://github.com/Thoughtful-App-Co',
      'https://instagram.com/thoughtfulappco',
      'https://youtube.com/@thoughtfulappco',
    ],
  };
}

/**
 * Generate JSON-LD for the website
 */
function generateWebsiteStructuredData(): unknown {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${BASE_URL}/#website`,
    url: BASE_URL,
    name: 'Thoughtful App Co.',
    description: 'Apps for Humans - Privacy-first productivity and wellness applications',
    publisher: {
      '@id': `${BASE_URL}/#organization`,
    },
    potentialAction: {
      '@type': 'SearchAction',
      target: `${BASE_URL}/?search={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  };
}

/**
 * Generate critical CSS for the prerendered page
 */
function generateCriticalCSS(): string {
  return `
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: 'DM Sans', -apple-system, BlinkMacSystemFont, sans-serif;
      background: #0F0F1A;
      color: #FFFFFF;
      line-height: 1.6;
      min-height: 100vh;
    }
    .container {
      max-width: 1200px;
      margin: 0 auto;
      padding: 2rem;
    }
    header {
      padding: 1.5rem 0;
      border-bottom: 1px solid rgba(255,255,255,0.1);
      margin-bottom: 3rem;
    }
    .logo {
      font-size: 1.5rem;
      font-weight: 700;
      color: #FF6B6B;
      text-decoration: none;
    }
    .logo span { color: #FFFFFF; }
    h1 {
      font-size: 3rem;
      font-weight: 700;
      margin-bottom: 1rem;
      line-height: 1.2;
    }
    h2 {
      font-size: 1.5rem;
      font-weight: 600;
      color: #9CA3AF;
      margin-bottom: 2rem;
    }
    .tagline {
      font-size: 1.25rem;
      color: #FF6B6B;
      font-weight: 600;
      margin-bottom: 1rem;
    }
    .description {
      font-size: 1.125rem;
      color: #D1D5DB;
      max-width: 700px;
      margin-bottom: 2rem;
    }
    .features {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
      gap: 1.5rem;
      margin: 3rem 0;
    }
    .feature {
      background: rgba(255,255,255,0.05);
      padding: 1.5rem;
      border-radius: 12px;
      border: 1px solid rgba(255,255,255,0.1);
    }
    .feature h3 {
      color: #FF6B6B;
      font-size: 1.125rem;
      margin-bottom: 0.5rem;
    }
    .feature p { color: #9CA3AF; }
    .cta-button {
      display: inline-block;
      background: #FF6B6B;
      color: #FFFFFF;
      padding: 1rem 2rem;
      border-radius: 8px;
      text-decoration: none;
      font-weight: 600;
      margin-top: 1rem;
      transition: background 0.2s;
    }
    .cta-button:hover { background: #FF8585; }
    .apps-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
      gap: 2rem;
      margin-top: 3rem;
    }
    .app-card {
      background: rgba(255,255,255,0.05);
      border: 1px solid rgba(255,255,255,0.1);
      border-radius: 16px;
      padding: 2rem;
      text-decoration: none;
      color: inherit;
      transition: transform 0.2s, border-color 0.2s;
    }
    .app-card:hover {
      transform: translateY(-4px);
      border-color: #FF6B6B;
    }
    .app-card h3 {
      font-size: 1.5rem;
      color: #FF6B6B;
      margin-bottom: 0.5rem;
    }
    .app-card .tagline {
      font-size: 1rem;
      color: #9CA3AF;
      margin-bottom: 1rem;
    }
    .app-card p { color: #D1D5DB; }
    footer {
      margin-top: 4rem;
      padding-top: 2rem;
      border-top: 1px solid rgba(255,255,255,0.1);
      color: #6B7280;
      font-size: 0.875rem;
    }
    footer a { color: #9CA3AF; text-decoration: none; }
    footer a:hover { color: #FFFFFF; }
    nav { margin-top: 2rem; }
    nav a {
      color: #9CA3AF;
      text-decoration: none;
      margin-right: 1.5rem;
    }
    nav a:hover { color: #FF6B6B; }
    @media (max-width: 768px) {
      h1 { font-size: 2rem; }
      .container { padding: 1rem; }
      .features { grid-template-columns: 1fr; }
    }
  `;
}

/**
 * Generate the complete HTML for a crawler
 */
function generatePrerenderedHTML(app: AppConfig | null, url: string, path: string): string {
  const isHomepage = path === '/' || path === '';
  const pageUrl = `${BASE_URL}${path}`;

  let title: string;
  let description: string;
  let structuredData: unknown[];

  if (isHomepage) {
    title = 'Thoughtful App Co. | Apps for Humans';
    description =
      'Thoughtful App Co. builds apps for humans, that humans will use, that are good for humans. Privacy-first productivity and wellness applications.';
    structuredData = [
      generateOrganizationStructuredData(),
      generateWebsiteStructuredData(),
      ...Object.values(apps)
        .filter((a) => a.id !== 'pricing')
        .map((a) => generateAppStructuredData(a, `${BASE_URL}/${a.id}`)),
    ];
  } else if (app) {
    title = `${app.name} | ${app.tagline} - Thoughtful App Co.`;
    description = app.elevatorPitch;
    structuredData = [
      generateOrganizationStructuredData(),
      generateAppStructuredData(app, pageUrl),
    ];
  } else {
    title = 'Thoughtful App Co. | Apps for Humans';
    description = 'Privacy-first productivity and wellness applications built for humans.';
    structuredData = [generateOrganizationStructuredData(), generateWebsiteStructuredData()];
  }

  const keywords = app
    ? [...app.keywords, 'Thoughtful App Co', 'TACo', 'privacy', 'apps'].join(', ')
    : 'Thoughtful App Co, TACo, apps for humans, privacy, productivity, wellness, ADHD tools, job search, fitness';

  const themeColor = app?.themeColor || '#FF6B6B';

  // Generate body content
  const bodyContent = isHomepage
    ? generateHomepageContent()
    : app
      ? generateAppContent(app)
      : generateGenericContent(path);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <meta name="keywords" content="${escapeHtml(keywords)}">
  <meta name="robots" content="index, follow">
  <meta name="author" content="Thoughtful App Co.">
  
  <!-- Canonical URL -->
  <link rel="canonical" href="${escapeHtml(pageUrl)}">
  
  <!-- Open Graph / Facebook -->
  <meta property="og:type" content="${app ? 'website' : 'website'}">
  <meta property="og:site_name" content="Thoughtful App Co.">
  <meta property="og:locale" content="en_US">
  <meta property="og:url" content="${escapeHtml(pageUrl)}">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:image" content="${app?.ogImage || DEFAULT_OG_IMAGE_URL}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:type" content="image/png">
  
  <!-- Twitter -->
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:site" content="@thoughtfulappco">
  <meta name="twitter:url" content="${escapeHtml(pageUrl)}">
  <meta name="twitter:title" content="${escapeHtml(title)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <meta name="twitter:image" content="${app?.ogImage || DEFAULT_OG_IMAGE_URL}">
  
  <!-- Theme -->
  <meta name="theme-color" content="${themeColor}">
  
  <!-- Favicon -->
  <link rel="icon" type="image/x-icon" href="/icons/taco/favicon.ico">
  
  <!-- Fonts -->
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
  
  <!-- Critical CSS -->
  <style>${generateCriticalCSS()}</style>
  
  <!-- JSON-LD Structured Data -->
  <script type="application/ld+json">
${JSON.stringify(structuredData, null, 2)}
  </script>
</head>
<body>
  ${bodyContent}
  <script>
    // Redirect humans to the SPA
    if (!navigator.userAgent.match(/bot|crawler|spider|preview/i)) {
      window.location.href = '/';
    }
  </script>
</body>
</html>`;
}

/**
 * Generate homepage content
 */
function generateHomepageContent(): string {
  const appCards = Object.values(apps)
    .filter((app) => app.id !== 'pricing')
    .map(
      (app) => `
    <a href="/${app.id}" class="app-card">
      <h3>${escapeHtml(app.name)}</h3>
      <div class="tagline">${escapeHtml(app.tagline)}</div>
      <p>${escapeHtml(app.description)}</p>
    </a>
  `
    )
    .join('');

  return `
    <div class="container">
      <header>
        <a href="/" class="logo">TACo <span>Thoughtful App Co.</span></a>
      </header>
      
      <main>
        <div class="tagline">Apps for Humans</div>
        <h1>Thoughtful App Co.</h1>
        <h2>We build apps for humans, that humans will use, that are good for humans.</h2>
        <p class="description">
          Privacy-first productivity and wellness applications designed with intention.
          No dark patterns. No data mining. Just tools that help you be your best self.
        </p>
        
        <div class="apps-grid">
          ${appCards}
        </div>
        
        <nav>
          <a href="/pricing">Pricing</a>
          <a href="/privacy-policy">Privacy Policy</a>
          <a href="/terms-of-service">Terms of Service</a>
        </nav>
      </main>
      
      <footer>
        <p>&copy; ${new Date().getFullYear()} Thoughtful App Co. All rights reserved.</p>
      </footer>
    </div>
  `;
}

/**
 * Generate app-specific content
 */
function generateAppContent(app: AppConfig): string {
  const featuresList = app.features
    .map(
      (feature) => `
    <div class="feature">
      <h3>${escapeHtml(feature)}</h3>
    </div>
  `
    )
    .join('');

  const otherApps = Object.values(apps)
    .filter((a) => a.id !== app.id && a.id !== 'pricing')
    .map(
      (a) => `
    <a href="/${a.id}" class="app-card">
      <h3>${escapeHtml(a.name)}</h3>
      <div class="tagline">${escapeHtml(a.tagline)}</div>
      <p>${escapeHtml(a.description)}</p>
    </a>
  `
    )
    .join('');

  return `
    <div class="container">
      <header>
        <a href="/" class="logo">TACo <span>Thoughtful App Co.</span></a>
      </header>
      
      <main>
        <div class="tagline">${escapeHtml(app.tagline)}</div>
        <h1>${escapeHtml(app.name)}</h1>
        <h2>${escapeHtml(app.description)}</h2>
        <p class="description">${escapeHtml(app.elevatorPitch)}</p>
        
        <a href="/${app.id}" class="cta-button">Try ${escapeHtml(app.name)} Free</a>
        
        <h2 style="margin-top: 3rem;">Features</h2>
        <div class="features">
          ${featuresList}
        </div>
        
        <h2 style="margin-top: 3rem;">More Apps from TACo</h2>
        <div class="apps-grid">
          ${otherApps}
        </div>
        
        <nav>
          <a href="/">Home</a>
          <a href="/pricing">Pricing</a>
          <a href="/privacy-policy">Privacy</a>
        </nav>
      </main>
      
      <footer>
        <p>&copy; ${new Date().getFullYear()} Thoughtful App Co. All rights reserved.</p>
      </footer>
    </div>
  `;
}

/**
 * Generate generic content for unknown paths
 */
function generateGenericContent(path: string): string {
  return `
    <div class="container">
      <header>
        <a href="/" class="logo">TACo <span>Thoughtful App Co.</span></a>
      </header>
      
      <main>
        <h1>Thoughtful App Co.</h1>
        <p class="description">
          Privacy-first productivity and wellness applications built for humans.
        </p>
        
        <div class="apps-grid">
          ${Object.values(apps)
            .filter((a) => a.id !== 'pricing')
            .map(
              (a) => `
            <a href="/${a.id}" class="app-card">
              <h3>${escapeHtml(a.name)}</h3>
              <p>${escapeHtml(a.description)}</p>
            </a>
          `
            )
            .join('')}
        </div>
        
        <nav>
          <a href="/">Home</a>
          <a href="/pricing">Pricing</a>
        </nav>
      </main>
      
      <footer>
        <p>&copy; ${new Date().getFullYear()} Thoughtful App Co. All rights reserved.</p>
      </footer>
    </div>
  `;
}

/**
 * Escape HTML special characters
 */
function escapeHtml(text: string): string {
  const htmlEscapes: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  };
  return text.replace(/[&<>"']/g, (char) => htmlEscapes[char]);
}

// =============================================================================
// MAIN HANDLER
// =============================================================================

export const onRequest: PagesFunction = async (context) => {
  const { request, next } = context;
  const url = new URL(request.url);
  const path = url.pathname;
  const userAgent = request.headers.get('user-agent');

  log.debug('Request received:', { path, userAgent: userAgent?.substring(0, 50) });

  // Skip API routes - let specific function files handle these
  if (path.startsWith('/api/')) {
    log.debug('Skipping API route, passing to next handler');
    return next();
  }

  // Skip static assets
  if (
    path.match(/\.(js|css|png|jpg|jpeg|gif|svg|ico|woff|woff2|ttf|eot|json|xml|txt|webmanifest)$/i)
  ) {
    log.debug('Skipping static asset');
    return next();
  }

  try {
    // Check if this is a crawler
    if (!isCrawler(userAgent)) {
      log.debug('Not a crawler, passing through to SPA');
      return next();
    }

    // Determine which app/content to render
    const pathParts = path.split('/').filter(Boolean);
    const appId = pathParts[0]?.toLowerCase() || '';
    const app = apps[appId] || null;

    log.info('Rendering prerendered page for crawler:', {
      path,
      app: app?.name || 'homepage/generic',
      userAgent: userAgent?.substring(0, 50),
    });

    // Generate prerendered HTML
    const html = generatePrerenderedHTML(app, url.toString(), path);

    return new Response(html, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, max-age=3600',
        'X-Robots-Tag': 'index, follow',
        'X-Frame-Options': 'SAMEORIGIN',
        'X-Content-Type-Options': 'nosniff',
        Referrer_Policy: 'strict-origin-when-cross-origin',
      },
    });
  } catch (error) {
    log.error('Error generating prerendered page:', error);

    // Fall back to normal SPA on error
    return next();
  }
};
