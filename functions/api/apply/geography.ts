/**
 * Geography Autocomplete API - Cloudflare Worker
 *
 * Provides fast, client-side-cacheable geography autocomplete for job search.
 * Uses a curated list of US metro areas + states + remote options.
 *
 * GET /api/apply/geography?q=san
 * GET /api/apply/geography?q=remote
 * GET /api/apply/geography?q=new+york
 *
 * No auth required - this is public reference data.
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { createLogger } from '../../lib/logger';

const log = createLogger('Apply:Geography');

// ============================================================================
// TYPES
// ============================================================================

interface GeoLocation {
  id: string;
  label: string; // Display label (e.g., "San Francisco, CA")
  value: string; // Value for API use (e.g., "San Francisco, CA")
  type: 'city' | 'metro' | 'state' | 'remote' | 'country';
  population?: number; // For sorting by relevance
  aliases?: string[]; // Alternative search terms
}

// ============================================================================
// CURATED LOCATION DATA
// ============================================================================

// Top 100+ US metro areas by population + common remote/international options
const LOCATIONS: GeoLocation[] = [
  // Remote options (highest priority)
  {
    id: 'remote',
    label: 'Remote',
    value: 'Remote',
    type: 'remote',
    population: 999999999,
    aliases: ['wfh', 'work from home', 'anywhere', 'distributed'],
  },
  {
    id: 'remote-us',
    label: 'Remote (US)',
    value: 'Remote (US)',
    type: 'remote',
    population: 999999998,
    aliases: ['us remote', 'usa remote'],
  },
  {
    id: 'hybrid',
    label: 'Hybrid',
    value: 'Hybrid',
    type: 'remote',
    population: 999999997,
    aliases: ['flexible', 'flex'],
  },

  // Top 50 US Metro Areas by population
  {
    id: 'nyc',
    label: 'New York, NY',
    value: 'New York, NY',
    type: 'metro',
    population: 19979477,
    aliases: ['nyc', 'manhattan', 'brooklyn', 'queens'],
  },
  {
    id: 'la',
    label: 'Los Angeles, CA',
    value: 'Los Angeles, CA',
    type: 'metro',
    population: 13291486,
    aliases: ['la', 'hollywood', 'santa monica', 'pasadena'],
  },
  {
    id: 'chicago',
    label: 'Chicago, IL',
    value: 'Chicago, IL',
    type: 'metro',
    population: 9618502,
    aliases: ['chi', 'chi-town'],
  },
  {
    id: 'dallas',
    label: 'Dallas, TX',
    value: 'Dallas, TX',
    type: 'metro',
    population: 7759615,
    aliases: ['dfw', 'fort worth', 'plano', 'irving'],
  },
  {
    id: 'houston',
    label: 'Houston, TX',
    value: 'Houston, TX',
    type: 'metro',
    population: 7206841,
    aliases: ['h-town'],
  },
  {
    id: 'dc',
    label: 'Washington, DC',
    value: 'Washington, DC',
    type: 'metro',
    population: 6356434,
    aliases: ['dc', 'dmv', 'arlington', 'alexandria', 'bethesda'],
  },
  {
    id: 'miami',
    label: 'Miami, FL',
    value: 'Miami, FL',
    type: 'metro',
    population: 6183199,
    aliases: ['south florida', 'fort lauderdale', 'boca raton'],
  },
  {
    id: 'philly',
    label: 'Philadelphia, PA',
    value: 'Philadelphia, PA',
    type: 'metro',
    population: 6228601,
    aliases: ['philly'],
  },
  {
    id: 'atlanta',
    label: 'Atlanta, GA',
    value: 'Atlanta, GA',
    type: 'metro',
    population: 6144050,
    aliases: ['atl'],
  },
  {
    id: 'boston',
    label: 'Boston, MA',
    value: 'Boston, MA',
    type: 'metro',
    population: 4941632,
    aliases: ['cambridge', 'somerville'],
  },
  {
    id: 'phoenix',
    label: 'Phoenix, AZ',
    value: 'Phoenix, AZ',
    type: 'metro',
    population: 4948203,
    aliases: ['scottsdale', 'tempe', 'mesa'],
  },
  {
    id: 'sf',
    label: 'San Francisco, CA',
    value: 'San Francisco, CA',
    type: 'metro',
    population: 4749008,
    aliases: [
      'sf',
      'bay area',
      'oakland',
      'berkeley',
      'san jose',
      'silicon valley',
      'palo alto',
      'mountain view',
    ],
  },
  {
    id: 'riverside',
    label: 'Riverside, CA',
    value: 'Riverside, CA',
    type: 'metro',
    population: 4650631,
    aliases: ['inland empire', 'san bernardino'],
  },
  {
    id: 'detroit',
    label: 'Detroit, MI',
    value: 'Detroit, MI',
    type: 'metro',
    population: 4392041,
    aliases: ['ann arbor'],
  },
  {
    id: 'seattle',
    label: 'Seattle, WA',
    value: 'Seattle, WA',
    type: 'metro',
    population: 4018762,
    aliases: ['bellevue', 'redmond', 'tacoma', 'puget sound'],
  },
  {
    id: 'minneapolis',
    label: 'Minneapolis, MN',
    value: 'Minneapolis, MN',
    type: 'metro',
    population: 3690512,
    aliases: ['twin cities', 'st paul', 'saint paul'],
  },
  {
    id: 'san-diego',
    label: 'San Diego, CA',
    value: 'San Diego, CA',
    type: 'metro',
    population: 3286069,
  },
  {
    id: 'tampa',
    label: 'Tampa, FL',
    value: 'Tampa, FL',
    type: 'metro',
    population: 3194831,
    aliases: ['st petersburg', 'clearwater'],
  },
  {
    id: 'denver',
    label: 'Denver, CO',
    value: 'Denver, CO',
    type: 'metro',
    population: 2963821,
    aliases: ['boulder', 'aurora'],
  },
  {
    id: 'st-louis',
    label: 'St. Louis, MO',
    value: 'St. Louis, MO',
    type: 'metro',
    population: 2820253,
    aliases: ['saint louis'],
  },
  {
    id: 'baltimore',
    label: 'Baltimore, MD',
    value: 'Baltimore, MD',
    type: 'metro',
    population: 2844510,
  },
  { id: 'orlando', label: 'Orlando, FL', value: 'Orlando, FL', type: 'metro', population: 2673376 },
  {
    id: 'charlotte',
    label: 'Charlotte, NC',
    value: 'Charlotte, NC',
    type: 'metro',
    population: 2660329,
  },
  {
    id: 'san-antonio',
    label: 'San Antonio, TX',
    value: 'San Antonio, TX',
    type: 'metro',
    population: 2558143,
  },
  {
    id: 'portland',
    label: 'Portland, OR',
    value: 'Portland, OR',
    type: 'metro',
    population: 2512859,
  },
  {
    id: 'sacramento',
    label: 'Sacramento, CA',
    value: 'Sacramento, CA',
    type: 'metro',
    population: 2397382,
  },
  {
    id: 'pittsburgh',
    label: 'Pittsburgh, PA',
    value: 'Pittsburgh, PA',
    type: 'metro',
    population: 2370930,
  },
  {
    id: 'las-vegas',
    label: 'Las Vegas, NV',
    value: 'Las Vegas, NV',
    type: 'metro',
    population: 2265461,
    aliases: ['vegas'],
  },
  { id: 'austin', label: 'Austin, TX', value: 'Austin, TX', type: 'metro', population: 2283371 },
  {
    id: 'cincinnati',
    label: 'Cincinnati, OH',
    value: 'Cincinnati, OH',
    type: 'metro',
    population: 2256884,
  },
  {
    id: 'kansas-city',
    label: 'Kansas City, MO',
    value: 'Kansas City, MO',
    type: 'metro',
    population: 2192035,
    aliases: ['kc'],
  },
  {
    id: 'columbus',
    label: 'Columbus, OH',
    value: 'Columbus, OH',
    type: 'metro',
    population: 2138926,
  },
  {
    id: 'indianapolis',
    label: 'Indianapolis, IN',
    value: 'Indianapolis, IN',
    type: 'metro',
    population: 2111040,
    aliases: ['indy'],
  },
  {
    id: 'cleveland',
    label: 'Cleveland, OH',
    value: 'Cleveland, OH',
    type: 'metro',
    population: 2088251,
  },
  {
    id: 'nashville',
    label: 'Nashville, TN',
    value: 'Nashville, TN',
    type: 'metro',
    population: 1989519,
  },
  {
    id: 'virginia-beach',
    label: 'Virginia Beach, VA',
    value: 'Virginia Beach, VA',
    type: 'metro',
    population: 1799674,
    aliases: ['norfolk', 'hampton roads'],
  },
  {
    id: 'providence',
    label: 'Providence, RI',
    value: 'Providence, RI',
    type: 'metro',
    population: 1676579,
  },
  {
    id: 'milwaukee',
    label: 'Milwaukee, WI',
    value: 'Milwaukee, WI',
    type: 'metro',
    population: 1574731,
  },
  {
    id: 'jacksonville',
    label: 'Jacksonville, FL',
    value: 'Jacksonville, FL',
    type: 'metro',
    population: 1559514,
    aliases: ['jax'],
  },
  {
    id: 'oklahoma-city',
    label: 'Oklahoma City, OK',
    value: 'Oklahoma City, OK',
    type: 'metro',
    population: 1425695,
    aliases: ['okc'],
  },
  {
    id: 'raleigh',
    label: 'Raleigh, NC',
    value: 'Raleigh, NC',
    type: 'metro',
    population: 1413982,
    aliases: ['durham', 'research triangle', 'rtp', 'chapel hill'],
  },
  { id: 'memphis', label: 'Memphis, TN', value: 'Memphis, TN', type: 'metro', population: 1348260 },
  {
    id: 'richmond',
    label: 'Richmond, VA',
    value: 'Richmond, VA',
    type: 'metro',
    population: 1314434,
  },
  {
    id: 'louisville',
    label: 'Louisville, KY',
    value: 'Louisville, KY',
    type: 'metro',
    population: 1297310,
  },
  {
    id: 'new-orleans',
    label: 'New Orleans, LA',
    value: 'New Orleans, LA',
    type: 'metro',
    population: 1271845,
    aliases: ['nola'],
  },
  {
    id: 'salt-lake-city',
    label: 'Salt Lake City, UT',
    value: 'Salt Lake City, UT',
    type: 'metro',
    population: 1257936,
    aliases: ['slc'],
  },
  {
    id: 'hartford',
    label: 'Hartford, CT',
    value: 'Hartford, CT',
    type: 'metro',
    population: 1214295,
  },
  {
    id: 'birmingham',
    label: 'Birmingham, AL',
    value: 'Birmingham, AL',
    type: 'metro',
    population: 1115289,
  },
  { id: 'buffalo', label: 'Buffalo, NY', value: 'Buffalo, NY', type: 'metro', population: 1127983 },

  // Tech hubs (may overlap with above but include specific suburbs)
  {
    id: 'silicon-valley',
    label: 'Silicon Valley, CA',
    value: 'San Jose, CA',
    type: 'metro',
    population: 4000000,
    aliases: ['san jose', 'palo alto', 'mountain view', 'sunnyvale', 'cupertino', 'menlo park'],
  },

  // US States (for broader searches)
  {
    id: 'state-ca',
    label: 'California',
    value: 'California',
    type: 'state',
    population: 39538223,
    aliases: ['ca'],
  },
  {
    id: 'state-tx',
    label: 'Texas',
    value: 'Texas',
    type: 'state',
    population: 29145505,
    aliases: ['tx'],
  },
  {
    id: 'state-fl',
    label: 'Florida',
    value: 'Florida',
    type: 'state',
    population: 21538187,
    aliases: ['fl'],
  },
  {
    id: 'state-ny',
    label: 'New York',
    value: 'New York',
    type: 'state',
    population: 20201249,
    aliases: ['ny'],
  },
  {
    id: 'state-pa',
    label: 'Pennsylvania',
    value: 'Pennsylvania',
    type: 'state',
    population: 13002700,
    aliases: ['pa'],
  },
  {
    id: 'state-il',
    label: 'Illinois',
    value: 'Illinois',
    type: 'state',
    population: 12812508,
    aliases: ['il'],
  },
  {
    id: 'state-oh',
    label: 'Ohio',
    value: 'Ohio',
    type: 'state',
    population: 11799448,
    aliases: ['oh'],
  },
  {
    id: 'state-ga',
    label: 'Georgia',
    value: 'Georgia',
    type: 'state',
    population: 10711908,
    aliases: ['ga'],
  },
  {
    id: 'state-nc',
    label: 'North Carolina',
    value: 'North Carolina',
    type: 'state',
    population: 10439388,
    aliases: ['nc'],
  },
  {
    id: 'state-mi',
    label: 'Michigan',
    value: 'Michigan',
    type: 'state',
    population: 10077331,
    aliases: ['mi'],
  },
  {
    id: 'state-nj',
    label: 'New Jersey',
    value: 'New Jersey',
    type: 'state',
    population: 9288994,
    aliases: ['nj'],
  },
  {
    id: 'state-va',
    label: 'Virginia',
    value: 'Virginia',
    type: 'state',
    population: 8631393,
    aliases: ['va'],
  },
  {
    id: 'state-wa',
    label: 'Washington',
    value: 'Washington',
    type: 'state',
    population: 7614893,
    aliases: ['wa'],
  },
  {
    id: 'state-az',
    label: 'Arizona',
    value: 'Arizona',
    type: 'state',
    population: 7278717,
    aliases: ['az'],
  },
  {
    id: 'state-ma',
    label: 'Massachusetts',
    value: 'Massachusetts',
    type: 'state',
    population: 7029917,
    aliases: ['ma'],
  },
  {
    id: 'state-tn',
    label: 'Tennessee',
    value: 'Tennessee',
    type: 'state',
    population: 6910840,
    aliases: ['tn'],
  },
  {
    id: 'state-in',
    label: 'Indiana',
    value: 'Indiana',
    type: 'state',
    population: 6785528,
    aliases: ['in'],
  },
  {
    id: 'state-md',
    label: 'Maryland',
    value: 'Maryland',
    type: 'state',
    population: 6177224,
    aliases: ['md'],
  },
  {
    id: 'state-mo',
    label: 'Missouri',
    value: 'Missouri',
    type: 'state',
    population: 6154913,
    aliases: ['mo'],
  },
  {
    id: 'state-wi',
    label: 'Wisconsin',
    value: 'Wisconsin',
    type: 'state',
    population: 5893718,
    aliases: ['wi'],
  },
  {
    id: 'state-co',
    label: 'Colorado',
    value: 'Colorado',
    type: 'state',
    population: 5773714,
    aliases: ['co'],
  },
  {
    id: 'state-mn',
    label: 'Minnesota',
    value: 'Minnesota',
    type: 'state',
    population: 5706494,
    aliases: ['mn'],
  },
  {
    id: 'state-sc',
    label: 'South Carolina',
    value: 'South Carolina',
    type: 'state',
    population: 5118425,
    aliases: ['sc'],
  },
  {
    id: 'state-al',
    label: 'Alabama',
    value: 'Alabama',
    type: 'state',
    population: 5024279,
    aliases: ['al'],
  },
  {
    id: 'state-la',
    label: 'Louisiana',
    value: 'Louisiana',
    type: 'state',
    population: 4657757,
    aliases: ['la'],
  },
  {
    id: 'state-ky',
    label: 'Kentucky',
    value: 'Kentucky',
    type: 'state',
    population: 4505836,
    aliases: ['ky'],
  },
  {
    id: 'state-or',
    label: 'Oregon',
    value: 'Oregon',
    type: 'state',
    population: 4237256,
    aliases: ['or'],
  },
  {
    id: 'state-ok',
    label: 'Oklahoma',
    value: 'Oklahoma',
    type: 'state',
    population: 3959353,
    aliases: ['ok'],
  },
  {
    id: 'state-ct',
    label: 'Connecticut',
    value: 'Connecticut',
    type: 'state',
    population: 3605944,
    aliases: ['ct'],
  },
  {
    id: 'state-ut',
    label: 'Utah',
    value: 'Utah',
    type: 'state',
    population: 3271616,
    aliases: ['ut'],
  },
  {
    id: 'state-ia',
    label: 'Iowa',
    value: 'Iowa',
    type: 'state',
    population: 3190369,
    aliases: ['ia'],
  },
  {
    id: 'state-nv',
    label: 'Nevada',
    value: 'Nevada',
    type: 'state',
    population: 3104614,
    aliases: ['nv'],
  },
  {
    id: 'state-ar',
    label: 'Arkansas',
    value: 'Arkansas',
    type: 'state',
    population: 3011524,
    aliases: ['ar'],
  },
  {
    id: 'state-ms',
    label: 'Mississippi',
    value: 'Mississippi',
    type: 'state',
    population: 2961279,
    aliases: ['ms'],
  },
  {
    id: 'state-ks',
    label: 'Kansas',
    value: 'Kansas',
    type: 'state',
    population: 2937880,
    aliases: ['ks'],
  },
  {
    id: 'state-nm',
    label: 'New Mexico',
    value: 'New Mexico',
    type: 'state',
    population: 2117522,
    aliases: ['nm'],
  },
  {
    id: 'state-ne',
    label: 'Nebraska',
    value: 'Nebraska',
    type: 'state',
    population: 1961504,
    aliases: ['ne'],
  },
  {
    id: 'state-id',
    label: 'Idaho',
    value: 'Idaho',
    type: 'state',
    population: 1839106,
    aliases: ['id'],
  },
  {
    id: 'state-wv',
    label: 'West Virginia',
    value: 'West Virginia',
    type: 'state',
    population: 1793716,
    aliases: ['wv'],
  },
  {
    id: 'state-hi',
    label: 'Hawaii',
    value: 'Hawaii',
    type: 'state',
    population: 1455271,
    aliases: ['hi'],
  },
  {
    id: 'state-nh',
    label: 'New Hampshire',
    value: 'New Hampshire',
    type: 'state',
    population: 1377529,
    aliases: ['nh'],
  },
  {
    id: 'state-me',
    label: 'Maine',
    value: 'Maine',
    type: 'state',
    population: 1362359,
    aliases: ['me'],
  },
  {
    id: 'state-ri',
    label: 'Rhode Island',
    value: 'Rhode Island',
    type: 'state',
    population: 1097379,
    aliases: ['ri'],
  },
  {
    id: 'state-mt',
    label: 'Montana',
    value: 'Montana',
    type: 'state',
    population: 1084225,
    aliases: ['mt'],
  },
  {
    id: 'state-de',
    label: 'Delaware',
    value: 'Delaware',
    type: 'state',
    population: 989948,
    aliases: ['de'],
  },
  {
    id: 'state-sd',
    label: 'South Dakota',
    value: 'South Dakota',
    type: 'state',
    population: 886667,
    aliases: ['sd'],
  },
  {
    id: 'state-nd',
    label: 'North Dakota',
    value: 'North Dakota',
    type: 'state',
    population: 779094,
    aliases: ['nd'],
  },
  {
    id: 'state-ak',
    label: 'Alaska',
    value: 'Alaska',
    type: 'state',
    population: 733391,
    aliases: ['ak'],
  },
  {
    id: 'state-vt',
    label: 'Vermont',
    value: 'Vermont',
    type: 'state',
    population: 643077,
    aliases: ['vt'],
  },
  {
    id: 'state-wy',
    label: 'Wyoming',
    value: 'Wyoming',
    type: 'state',
    population: 576851,
    aliases: ['wy'],
  },

  // International options (common for remote-friendly companies)
  {
    id: 'canada',
    label: 'Canada',
    value: 'Canada',
    type: 'country',
    population: 38000000,
    aliases: ['ca', 'toronto', 'vancouver', 'montreal'],
  },
  {
    id: 'uk',
    label: 'United Kingdom',
    value: 'United Kingdom',
    type: 'country',
    population: 67000000,
    aliases: ['uk', 'england', 'london', 'britain'],
  },
  {
    id: 'germany',
    label: 'Germany',
    value: 'Germany',
    type: 'country',
    population: 83000000,
    aliases: ['de', 'berlin', 'munich'],
  },
  {
    id: 'emea',
    label: 'EMEA',
    value: 'EMEA',
    type: 'remote',
    population: 100000,
    aliases: ['europe', 'middle east', 'africa'],
  },
  {
    id: 'apac',
    label: 'APAC',
    value: 'APAC',
    type: 'remote',
    population: 100000,
    aliases: ['asia', 'pacific', 'australia', 'singapore'],
  },
  {
    id: 'latam',
    label: 'LATAM',
    value: 'LATAM',
    type: 'remote',
    population: 100000,
    aliases: ['latin america', 'south america', 'mexico', 'brazil'],
  },
];

// ============================================================================
// SEARCH LOGIC
// ============================================================================

function searchLocations(query: string, limit: number = 10): GeoLocation[] {
  const q = query.toLowerCase().trim();

  if (!q) {
    // Return top remote + metro options when no query
    return LOCATIONS.filter((l) => l.type === 'remote' || l.type === 'metro')
      .sort((a, b) => (b.population || 0) - (a.population || 0))
      .slice(0, limit);
  }

  // Score each location
  const scored = LOCATIONS.map((loc) => {
    let score = 0;

    // Exact match on label or value
    const labelLower = loc.label.toLowerCase();
    const valueLower = loc.value.toLowerCase();

    if (labelLower === q || valueLower === q) {
      score = 1000;
    } else if (labelLower.startsWith(q) || valueLower.startsWith(q)) {
      score = 500;
    } else if (labelLower.includes(q) || valueLower.includes(q)) {
      score = 200;
    }

    // Check aliases
    if (loc.aliases) {
      for (const alias of loc.aliases) {
        if (alias === q) {
          score = Math.max(score, 800);
        } else if (alias.startsWith(q)) {
          score = Math.max(score, 400);
        } else if (alias.includes(q)) {
          score = Math.max(score, 150);
        }
      }
    }

    // Boost by population for ties
    if (score > 0 && loc.population) {
      score += Math.log10(loc.population);
    }

    // Boost remote options
    if (loc.type === 'remote' && score > 0) {
      score += 50;
    }

    return { loc, score };
  });

  return scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.loc);
}

// ============================================================================
// REQUEST HANDLERS
// ============================================================================

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Cache-Control': 'public, max-age=86400', // Cache for 24 hours
};

export async function onRequestOptions() {
  return new Response(null, { headers: corsHeaders });
}

export async function onRequestGet(context: { request: Request }) {
  const { request } = context;
  const url = new URL(request.url);

  const query = url.searchParams.get('q') || '';
  const limitParam = url.searchParams.get('limit');
  const limit = Math.min(Math.max(parseInt(limitParam || '10', 10) || 10, 1), 50);

  log.info('Geography search', { query, limit });

  const results = searchLocations(query, limit);

  // Transform to simpler response format
  const suggestions = results.map((loc) => ({
    id: loc.id,
    label: loc.label,
    value: loc.value,
    type: loc.type,
  }));

  return new Response(
    JSON.stringify({
      success: true,
      query,
      suggestions,
    }),
    {
      headers: {
        'Content-Type': 'application/json',
        ...corsHeaders,
      },
    }
  );
}
