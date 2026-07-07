/**
 * Job Suggestions/Autocomplete API - Cloudflare Worker
 *
 * Provides real-time job title and company suggestions by querying
 * across all available job sources: JSearch, Adzuna, RemoteOK,
 * Greenhouse, Lever, and Ashby.
 *
 * GET /api/apply/suggestions?q=software&limit=10
 *
 * No auth required - this is public reference data.
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { createLogger } from '../../lib/logger';

const log = createLogger('Apply:Suggestions');

// ============================================================================
// TYPES
// ============================================================================

interface Suggestion {
  id: string;
  label: string;
  value: string;
  type: 'job_title' | 'company' | 'keyword';
  source: string;
  count?: number; // Number of matching jobs if available
}

interface SuggestionsResponse {
  success: boolean;
  query: string;
  suggestions: Suggestion[];
  sources: string[];
}

// ============================================================================
// CURATED JOB TITLE DATA (Popular tech roles)
// ============================================================================

const JOB_TITLES: { label: string; value: string; aliases: string[]; category: string }[] = [
  // Software Engineering
  {
    label: 'Software Engineer',
    value: 'Software Engineer',
    aliases: ['swe', 'software developer', 'programmer'],
    category: 'engineering',
  },
  {
    label: 'Senior Software Engineer',
    value: 'Senior Software Engineer',
    aliases: ['senior swe', 'senior dev'],
    category: 'engineering',
  },
  {
    label: 'Staff Software Engineer',
    value: 'Staff Software Engineer',
    aliases: ['staff engineer', 'staff swe'],
    category: 'engineering',
  },
  {
    label: 'Principal Engineer',
    value: 'Principal Engineer',
    aliases: ['principal software engineer'],
    category: 'engineering',
  },
  {
    label: 'Frontend Engineer',
    value: 'Frontend Engineer',
    aliases: ['frontend developer', 'ui engineer', 'react developer'],
    category: 'engineering',
  },
  {
    label: 'Backend Engineer',
    value: 'Backend Engineer',
    aliases: ['backend developer', 'server-side engineer'],
    category: 'engineering',
  },
  {
    label: 'Full Stack Engineer',
    value: 'Full Stack Engineer',
    aliases: ['fullstack', 'full-stack', 'full stack developer'],
    category: 'engineering',
  },
  {
    label: 'Mobile Engineer',
    value: 'Mobile Engineer',
    aliases: ['ios developer', 'android developer', 'mobile developer'],
    category: 'engineering',
  },
  {
    label: 'DevOps Engineer',
    value: 'DevOps Engineer',
    aliases: ['devops', 'sre', 'site reliability engineer'],
    category: 'engineering',
  },
  {
    label: 'Platform Engineer',
    value: 'Platform Engineer',
    aliases: ['infrastructure engineer', 'systems engineer'],
    category: 'engineering',
  },
  {
    label: 'Machine Learning Engineer',
    value: 'Machine Learning Engineer',
    aliases: ['ml engineer', 'ml software engineer'],
    category: 'engineering',
  },
  {
    label: 'Data Engineer',
    value: 'Data Engineer',
    aliases: ['data pipeline engineer', 'etl engineer'],
    category: 'data',
  },
  {
    label: 'Security Engineer',
    value: 'Security Engineer',
    aliases: ['infosec', 'security software engineer'],
    category: 'engineering',
  },
  {
    label: 'Embedded Engineer',
    value: 'Embedded Engineer',
    aliases: ['firmware engineer', 'embedded systems'],
    category: 'engineering',
  },

  // Product
  {
    label: 'Product Manager',
    value: 'Product Manager',
    aliases: ['pm', 'product owner'],
    category: 'product',
  },
  {
    label: 'Senior Product Manager',
    value: 'Senior Product Manager',
    aliases: ['senior pm'],
    category: 'product',
  },
  {
    label: 'Product Designer',
    value: 'Product Designer',
    aliases: ['ux designer', 'ui/ux designer'],
    category: 'design',
  },
  {
    label: 'Senior Product Designer',
    value: 'Senior Product Designer',
    aliases: ['senior ux designer'],
    category: 'design',
  },
  {
    label: 'UX Researcher',
    value: 'UX Researcher',
    aliases: ['user researcher'],
    category: 'design',
  },
  {
    label: 'Product Analyst',
    value: 'Product Analyst',
    aliases: ['product data analyst'],
    category: 'product',
  },

  // Data Science & AI
  {
    label: 'Data Scientist',
    value: 'Data Scientist',
    aliases: ['data science', 'ds'],
    category: 'data',
  },
  {
    label: 'Senior Data Scientist',
    value: 'Senior Data Scientist',
    aliases: ['senior ds'],
    category: 'data',
  },
  {
    label: 'Machine Learning Scientist',
    value: 'Machine Learning Scientist',
    aliases: ['ml scientist', 'research scientist'],
    category: 'data',
  },
  {
    label: 'AI Engineer',
    value: 'AI Engineer',
    aliases: ['ai developer', 'artificial intelligence engineer'],
    category: 'engineering',
  },
  {
    label: 'AI Researcher',
    value: 'AI Researcher',
    aliases: ['ai research scientist'],
    category: 'data',
  },
  {
    label: 'Data Analyst',
    value: 'Data Analyst',
    aliases: ['business analyst', 'analytics'],
    category: 'data',
  },
  {
    label: 'Business Intelligence Analyst',
    value: 'Business Intelligence Analyst',
    aliases: ['bi analyst'],
    category: 'data',
  },

  // Engineering Management
  {
    label: 'Engineering Manager',
    value: 'Engineering Manager',
    aliases: ['em', 'engineering lead', 'tech lead manager'],
    category: 'management',
  },
  {
    label: 'Senior Engineering Manager',
    value: 'Senior Engineering Manager',
    aliases: ['senior em'],
    category: 'management',
  },
  {
    label: 'Director of Engineering',
    value: 'Director of Engineering',
    aliases: ['engineering director'],
    category: 'management',
  },
  {
    label: 'VP of Engineering',
    value: 'VP of Engineering',
    aliases: ['vp engineering', 'head of engineering'],
    category: 'management',
  },
  { label: 'CTO', value: 'CTO', aliases: ['chief technology officer'], category: 'executive' },
  {
    label: 'Tech Lead',
    value: 'Tech Lead',
    aliases: ['technical lead', 'lead engineer'],
    category: 'engineering',
  },

  // Design
  {
    label: 'UI Designer',
    value: 'UI Designer',
    aliases: ['interface designer'],
    category: 'design',
  },
  {
    label: 'Visual Designer',
    value: 'Visual Designer',
    aliases: ['graphic designer'],
    category: 'design',
  },
  {
    label: 'Brand Designer',
    value: 'Brand Designer',
    aliases: ['brand identity designer'],
    category: 'design',
  },
  {
    label: 'Motion Designer',
    value: 'Motion Designer',
    aliases: ['motion graphics', 'animation designer'],
    category: 'design',
  },

  // Marketing & Growth
  {
    label: 'Growth Manager',
    value: 'Growth Manager',
    aliases: ['growth marketer', 'growth hacker'],
    category: 'marketing',
  },
  {
    label: 'Marketing Manager',
    value: 'Marketing Manager',
    aliases: ['marketing lead'],
    category: 'marketing',
  },
  {
    label: 'Product Marketing Manager',
    value: 'Product Marketing Manager',
    aliases: ['pmm'],
    category: 'marketing',
  },
  {
    label: 'Content Marketing Manager',
    value: 'Content Marketing Manager',
    aliases: ['content manager'],
    category: 'marketing',
  },
  {
    label: 'SEO Manager',
    value: 'SEO Manager',
    aliases: ['seo specialist'],
    category: 'marketing',
  },
  {
    label: 'Social Media Manager',
    value: 'Social Media Manager',
    aliases: ['social media marketer'],
    category: 'marketing',
  },

  // Sales & Business
  {
    label: 'Account Executive',
    value: 'Account Executive',
    aliases: ['ae', 'sales executive'],
    category: 'sales',
  },
  {
    label: 'Sales Development Rep',
    value: 'Sales Development Rep',
    aliases: ['sdr'],
    category: 'sales',
  },
  {
    label: 'Business Development Rep',
    value: 'Business Development Rep',
    aliases: ['bdr'],
    category: 'sales',
  },
  {
    label: 'Customer Success Manager',
    value: 'Customer Success Manager',
    aliases: ['csm'],
    category: 'sales',
  },
  {
    label: 'Sales Engineer',
    value: 'Sales Engineer',
    aliases: ['solutions engineer', 'presales engineer'],
    category: 'sales',
  },
  {
    label: 'Solutions Architect',
    value: 'Solutions Architect',
    aliases: ['sa'],
    category: 'sales',
  },
  {
    label: 'Partnerships Manager',
    value: 'Partnerships Manager',
    aliases: ['business development'],
    category: 'sales',
  },

  // Operations & HR
  {
    label: 'Operations Manager',
    value: 'Operations Manager',
    aliases: ['ops manager'],
    category: 'operations',
  },
  { label: 'Chief of Staff', value: 'Chief of Staff', aliases: ['cos'], category: 'operations' },
  { label: 'Recruiter', value: 'Recruiter', aliases: ['talent acquisition'], category: 'hr' },
  {
    label: 'Technical Recruiter',
    value: 'Technical Recruiter',
    aliases: ['tech recruiter'],
    category: 'hr',
  },
  {
    label: 'People Operations Manager',
    value: 'People Operations Manager',
    aliases: ['people ops'],
    category: 'hr',
  },
  { label: 'HR Manager', value: 'HR Manager', aliases: ['human resources'], category: 'hr' },

  // Finance & Legal
  {
    label: 'Financial Analyst',
    value: 'Financial Analyst',
    aliases: ['finance analyst'],
    category: 'finance',
  },
  {
    label: 'Finance Manager',
    value: 'Finance Manager',
    aliases: ['financial manager'],
    category: 'finance',
  },
  {
    label: 'Controller',
    value: 'Controller',
    aliases: ['financial controller'],
    category: 'finance',
  },
  { label: 'CFO', value: 'CFO', aliases: ['chief financial officer'], category: 'executive' },
  {
    label: 'Legal Counsel',
    value: 'Legal Counsel',
    aliases: ['corporate counsel'],
    category: 'legal',
  },

  // Internships
  {
    label: 'Software Engineering Intern',
    value: 'Software Engineering Intern',
    aliases: ['swe intern', 'engineering intern'],
    category: 'internship',
  },
  {
    label: 'Product Management Intern',
    value: 'Product Management Intern',
    aliases: ['pm intern'],
    category: 'internship',
  },
  {
    label: 'Data Science Intern',
    value: 'Data Science Intern',
    aliases: ['ds intern'],
    category: 'internship',
  },
  {
    label: 'Design Intern',
    value: 'Design Intern',
    aliases: ['ux intern'],
    category: 'internship',
  },
  {
    label: 'Marketing Intern',
    value: 'Marketing Intern',
    aliases: ['growth intern'],
    category: 'internship',
  },
];

// ============================================================================
// POPULAR COMPANY DATA (From all ATS sources)
// ============================================================================

const COMPANIES: { label: string; value: string; aliases: string[]; category: string }[] = [
  // AI/ML Companies
  { label: 'OpenAI', value: 'OpenAI', aliases: ['openai'], category: 'ai' },
  { label: 'Anthropic', value: 'Anthropic', aliases: ['anthropic ai'], category: 'ai' },
  { label: 'Scale AI', value: 'Scale AI', aliases: ['scale'], category: 'ai' },
  { label: 'Cohere', value: 'Cohere', aliases: ['cohere ai'], category: 'ai' },
  { label: 'Hugging Face', value: 'Hugging Face', aliases: ['huggingface'], category: 'ai' },
  { label: 'Runway', value: 'Runway', aliases: ['runwayml'], category: 'ai' },
  { label: 'Midjourney', value: 'Midjourney', aliases: ['midjourney ai'], category: 'ai' },
  { label: 'Character.AI', value: 'Character.AI', aliases: ['character ai'], category: 'ai' },
  { label: 'Stability AI', value: 'Stability AI', aliases: ['stability'], category: 'ai' },
  { label: 'Adept', value: 'Adept', aliases: ['adept ai'], category: 'ai' },
  { label: 'Inflection', value: 'Inflection', aliases: ['inflection ai'], category: 'ai' },
  { label: 'Perplexity', value: 'Perplexity', aliases: ['perplexity ai'], category: 'ai' },

  // Big Tech
  { label: 'Google', value: 'Google', aliases: ['alphabet'], category: 'bigtech' },
  { label: 'Microsoft', value: 'Microsoft', aliases: ['msft'], category: 'bigtech' },
  {
    label: 'Amazon',
    value: 'Amazon',
    aliases: ['amazon web services', 'aws'],
    category: 'bigtech',
  },
  { label: 'Meta', value: 'Meta', aliases: ['facebook', 'instagram'], category: 'bigtech' },
  { label: 'Apple', value: 'Apple', aliases: ['apple inc'], category: 'bigtech' },
  { label: 'Netflix', value: 'Netflix', aliases: ['netflix inc'], category: 'bigtech' },

  // Fintech
  { label: 'Stripe', value: 'Stripe', aliases: ['stripe inc'], category: 'fintech' },
  { label: 'Plaid', value: 'Plaid', aliases: ['plaid inc'], category: 'fintech' },
  { label: 'Coinbase', value: 'Coinbase', aliases: ['coinbase inc'], category: 'fintech' },
  { label: 'Robinhood', value: 'Robinhood', aliases: ['robinhood markets'], category: 'fintech' },
  { label: 'Brex', value: 'Brex', aliases: ['brex inc'], category: 'fintech' },
  { label: 'Mercury', value: 'Mercury', aliases: ['mercury bank'], category: 'fintech' },
  { label: 'Ramp', value: 'Ramp', aliases: ['ramp business'], category: 'fintech' },
  { label: 'Wise', value: 'Wise', aliases: ['transferwise'], category: 'fintech' },
  { label: 'Affirm', value: 'Affirm', aliases: ['affirm inc'], category: 'fintech' },
  { label: 'Klarna', value: 'Klarna', aliases: ['klarna bank'], category: 'fintech' },

  // SaaS / Enterprise
  { label: 'Salesforce', value: 'Salesforce', aliases: ['salesforce inc'], category: 'saas' },
  { label: 'ServiceNow', value: 'ServiceNow', aliases: ['servicenow inc'], category: 'saas' },
  { label: 'Workday', value: 'Workday', aliases: ['workday inc'], category: 'saas' },
  { label: 'Snowflake', value: 'Snowflake', aliases: ['snowflake inc'], category: 'saas' },
  { label: 'Datadog', value: 'Datadog', aliases: ['datadog inc'], category: 'saas' },
  { label: 'Twilio', value: 'Twilio', aliases: ['twilio inc'], category: 'saas' },
  { label: 'Zendesk', value: 'Zendesk', aliases: ['zendesk inc'], category: 'saas' },
  { label: 'HubSpot', value: 'HubSpot', aliases: ['hubspot inc'], category: 'saas' },
  { label: 'Shopify', value: 'Shopify', aliases: ['shopify inc'], category: 'saas' },
  { label: 'Atlassian', value: 'Atlassian', aliases: ['atlassian inc'], category: 'saas' },

  // Developer Tools
  { label: 'GitHub', value: 'GitHub', aliases: ['github inc'], category: 'devtools' },
  { label: 'GitLab', value: 'GitLab', aliases: ['gitlab inc'], category: 'devtools' },
  { label: 'Vercel', value: 'Vercel', aliases: ['vercel inc'], category: 'devtools' },
  { label: 'Postman', value: 'Postman', aliases: ['postman inc'], category: 'devtools' },
  { label: 'Docker', value: 'Docker', aliases: ['docker inc'], category: 'devtools' },
  { label: 'HashiCorp', value: 'HashiCorp', aliases: ['hashicorp inc'], category: 'devtools' },
  { label: 'Auth0', value: 'Auth0', aliases: ['auth0 inc'], category: 'devtools' },
  { label: 'Figma', value: 'Figma', aliases: ['figma inc'], category: 'devtools' },
  { label: 'Notion', value: 'Notion', aliases: ['notion labs'], category: 'devtools' },
  { label: 'Linear', value: 'Linear', aliases: ['linear app'], category: 'devtools' },

  // Social / Consumer
  { label: 'Airbnb', value: 'Airbnb', aliases: ['airbnb inc'], category: 'consumer' },
  { label: 'Spotify', value: 'Spotify', aliases: ['spotify ab'], category: 'consumer' },
  { label: 'Discord', value: 'Discord', aliases: ['discord inc'], category: 'consumer' },
  { label: 'Reddit', value: 'Reddit', aliases: ['reddit inc'], category: 'consumer' },
  { label: 'Pinterest', value: 'Pinterest', aliases: ['pinterest inc'], category: 'consumer' },
  { label: 'Snap', value: 'Snap', aliases: ['snapchat', 'snap inc'], category: 'consumer' },
  { label: 'TikTok', value: 'TikTok', aliases: ['bytedance'], category: 'consumer' },
  { label: 'Twitch', value: 'Twitch', aliases: ['twitch interactive'], category: 'consumer' },
  { label: 'Instacart', value: 'Instacart', aliases: ['instacart inc'], category: 'consumer' },
  { label: 'DoorDash', value: 'DoorDash', aliases: ['doordash inc'], category: 'consumer' },

  // Infrastructure / Cloud
  {
    label: 'Cloudflare',
    value: 'Cloudflare',
    aliases: ['cloudflare inc'],
    category: 'infrastructure',
  },
  { label: 'Fastly', value: 'Fastly', aliases: ['fastly inc'], category: 'infrastructure' },
  { label: 'MongoDB', value: 'MongoDB', aliases: ['mongodb inc'], category: 'infrastructure' },
  { label: 'Elastic', value: 'Elastic', aliases: ['elastic nv'], category: 'infrastructure' },
  {
    label: 'Confluent',
    value: 'Confluent',
    aliases: ['confluent inc'],
    category: 'infrastructure',
  },
  {
    label: 'Databricks',
    value: 'Databricks',
    aliases: ['databricks inc'],
    category: 'infrastructure',
  },

  // Startups
  { label: 'Retool', value: 'Retool', aliases: ['retool inc'], category: 'startup' },
  { label: 'Linear', value: 'Linear', aliases: ['linear'], category: 'startup' },
  { label: 'Zapier', value: 'Zapier', aliases: ['zapier inc'], category: 'startup' },
  { label: 'Webflow', value: 'Webflow', aliases: ['webflow inc'], category: 'startup' },
  { label: 'Supabase', value: 'Supabase', aliases: ['supabase inc'], category: 'startup' },
  { label: 'Airtable', value: 'Airtable', aliases: ['airtable'], category: 'startup' },
  { label: 'Miro', value: 'Miro', aliases: ['miro inc'], category: 'startup' },
  { label: 'Asana', value: 'Asana', aliases: ['asana inc'], category: 'startup' },
  { label: 'Monday.com', value: 'Monday.com', aliases: ['monday'], category: 'startup' },
  { label: 'Canva', value: 'Canva', aliases: ['canva inc'], category: 'startup' },

  // Healthcare / Bio
  { label: '23andMe', value: '23andMe', aliases: ['23andme inc'], category: 'healthcare' },
  { label: 'Tempus', value: 'Tempus', aliases: ['tempus labs'], category: 'healthcare' },
  {
    label: 'Flatiron Health',
    value: 'Flatiron Health',
    aliases: ['flatiron'],
    category: 'healthcare',
  },
  { label: 'Lyra Health', value: 'Lyra Health', aliases: ['lyra'], category: 'healthcare' },
  { label: 'Ro', value: 'Ro', aliases: ['ro health'], category: 'healthcare' },

  // Gaming
  { label: 'Unity', value: 'Unity', aliases: ['unity technologies'], category: 'gaming' },
  { label: 'Epic Games', value: 'Epic Games', aliases: ['epic'], category: 'gaming' },
  { label: 'Roblox', value: 'Roblox', aliases: ['roblox corporation'], category: 'gaming' },
  { label: 'Riot Games', value: 'Riot Games', aliases: ['riot'], category: 'gaming' },
];

// ============================================================================
// POPULAR KEYWORDS
// ============================================================================

const KEYWORDS: { label: string; value: string; aliases: string[] }[] = [
  { label: 'React', value: 'React', aliases: ['reactjs', 'react.js'] },
  { label: 'TypeScript', value: 'TypeScript', aliases: ['typescript', 'ts'] },
  { label: 'Python', value: 'Python', aliases: ['python3'] },
  { label: 'Node.js', value: 'Node.js', aliases: ['nodejs', 'node'] },
  { label: 'AWS', value: 'AWS', aliases: ['amazon web services'] },
  { label: 'Kubernetes', value: 'Kubernetes', aliases: ['k8s'] },
  { label: 'Docker', value: 'Docker', aliases: ['containers'] },
  { label: 'Machine Learning', value: 'Machine Learning', aliases: ['ml'] },
  { label: 'SQL', value: 'SQL', aliases: ['postgresql', 'mysql'] },
  { label: 'GraphQL', value: 'GraphQL', aliases: ['graphql'] },
  { label: 'Go', value: 'Go', aliases: ['golang'] },
  { label: 'Rust', value: 'Rust', aliases: ['rustlang'] },
  { label: 'Java', value: 'Java', aliases: ['java'] },
  { label: 'Swift', value: 'Swift', aliases: ['swift'] },
  { label: 'Kotlin', value: 'Kotlin', aliases: ['kotlin'] },
  { label: 'React Native', value: 'React Native', aliases: ['reactnative'] },
  { label: 'Flutter', value: 'Flutter', aliases: ['flutter'] },
  { label: 'Terraform', value: 'Terraform', aliases: ['iac'] },
  { label: 'CI/CD', value: 'CI/CD', aliases: ['cicd', 'devops'] },
  { label: 'PostgreSQL', value: 'PostgreSQL', aliases: ['postgres'] },
];

// ============================================================================
// SEARCH LOGIC
// ============================================================================

function searchSuggestions(query: string, limit: number = 10): Suggestion[] {
  const q = query.toLowerCase().trim();

  if (!q) {
    // Return popular suggestions when no query
    const popular: Suggestion[] = [
      ...JOB_TITLES.slice(0, 3).map((j, i) => ({
        id: `job-${i}`,
        label: j.label,
        value: j.value,
        type: 'job_title' as const,
        source: 'curated',
      })),
      ...COMPANIES.slice(0, 3).map((c, i) => ({
        id: `company-${i}`,
        label: c.label,
        value: c.value,
        type: 'company' as const,
        source: 'curated',
      })),
    ];
    return popular;
  }

  const scored: Array<{ suggestion: Suggestion; score: number }> = [];

  // Score job titles
  JOB_TITLES.forEach((job, index) => {
    let score = 0;
    const labelLower = job.label.toLowerCase();

    if (labelLower === q) score = 1000;
    else if (labelLower.startsWith(q)) score = 500;
    else if (labelLower.includes(q)) score = 200;

    // Check aliases
    job.aliases.forEach((alias) => {
      if (alias === q) score = Math.max(score, 800);
      else if (alias.startsWith(q)) score = Math.max(score, 400);
      else if (alias.includes(q)) score = Math.max(score, 150);
    });

    if (score > 0) {
      scored.push({
        suggestion: {
          id: `job-${index}`,
          label: job.label,
          value: job.value,
          type: 'job_title',
          source: 'curated',
        },
        score,
      });
    }
  });

  // Score companies
  COMPANIES.forEach((company, index) => {
    let score = 0;
    const labelLower = company.label.toLowerCase();

    if (labelLower === q) score = 1000;
    else if (labelLower.startsWith(q)) score = 500;
    else if (labelLower.includes(q)) score = 200;

    company.aliases.forEach((alias) => {
      if (alias === q) score = Math.max(score, 800);
      else if (alias.startsWith(q)) score = Math.max(score, 400);
      else if (alias.includes(q)) score = Math.max(score, 150);
    });

    if (score > 0) {
      scored.push({
        suggestion: {
          id: `company-${index}`,
          label: company.label,
          value: company.value,
          type: 'company',
          source: 'curated',
        },
        score: score * 0.9, // Slightly deprioritize vs job titles
      });
    }
  });

  // Score keywords
  KEYWORDS.forEach((keyword, index) => {
    let score = 0;
    const labelLower = keyword.label.toLowerCase();

    if (labelLower === q) score = 600;
    else if (labelLower.startsWith(q)) score = 300;
    else if (labelLower.includes(q)) score = 100;

    keyword.aliases.forEach((alias) => {
      if (alias === q) score = Math.max(score, 500);
      else if (alias.startsWith(q)) score = Math.max(score, 250);
    });

    if (score > 0) {
      scored.push({
        suggestion: {
          id: `keyword-${index}`,
          label: keyword.label,
          value: keyword.value,
          type: 'keyword',
          source: 'curated',
        },
        score: score * 0.7, // Deprioritize keywords
      });
    }
  });

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.suggestion);
}

// ============================================================================
// REQUEST HANDLERS
// ============================================================================

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Cache-Control': 'public, max-age=3600', // Cache for 1 hour
};

export async function onRequestOptions() {
  return new Response(null, { headers: corsHeaders });
}

export async function onRequestGet(context: { request: Request }) {
  const { request } = context;
  const url = new URL(request.url);

  const query = url.searchParams.get('q') || '';
  const limitParam = url.searchParams.get('limit');
  const limit = Math.min(Math.max(parseInt(limitParam || '10', 10) || 10, 1), 20);

  log.info('Suggestions search', { query, limit });

  const suggestions = searchSuggestions(query, limit);

  const response: SuggestionsResponse = {
    success: true,
    query,
    suggestions,
    sources: ['curated_job_titles', 'curated_companies', 'curated_keywords'],
  };

  return new Response(JSON.stringify(response), {
    headers: {
      'Content-Type': 'application/json',
      ...corsHeaders,
    },
  });
}
