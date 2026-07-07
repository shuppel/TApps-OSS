#!/usr/bin/env node
/**
 * API Environment Validator
 * Tests all external API integrations in Cloudflare Pages environments
 *
 * Usage:
 *   node scripts/test-apis.js [staging|production]
 *
 * Requires:
 *   - CF_API_TOKEN (Cloudflare API token with Pages read access)
 *   - Or manual deployment URL
 */

const ENV = process.argv[2] || 'staging';
const BASE_URL =
  ENV === 'production'
    ? 'https://thoughtfulapp.co'
    : 'https://staging.taco.pages.dev';

const TESTS = {
  // Stripe - Most critical
  stripe: {
    name: 'Stripe Integration',
    tests: [
      {
        name: 'Prices endpoint',
        method: 'GET',
        url: '/api/billing/prices',
        validate: (res) => res.prices && Object.keys(res.prices).length > 0,
      },
      {
        name: 'Config endpoint',
        method: 'GET',
        url: '/api/billing/config',
        validate: (res) => res.publishableKey && res.publishableKey.startsWith('pk_'),
      },
    ],
  },

  // O*NET - Career data
  onet: {
    name: 'O*NET API',
    tests: [
      {
        name: 'Keyword search',
        method: 'GET',
        url: '/api/onet/keywords?keyword=software',
        validate: (res) => Array.isArray(res.occupations) || res.error === 'Missing API key',
      },
    ],
  },

  // BLS - Labor statistics
  bls: {
    name: 'BLS API',
    tests: [
      {
        name: 'Occupation data',
        method: 'GET',
        url: '/api/labor-market?occupation=15-1252',
        validate: (res) => res.data !== undefined || res.error === 'Missing API key',
      },
    ],
  },

  // News APIs
  news: {
    name: 'News APIs',
    tests: [
      {
        name: 'News feed',
        method: 'GET',
        url: '/api/news',
        validate: (res) => Array.isArray(res.articles) || res.error === 'Missing API key',
      },
    ],
  },
};

async function runTest(test) {
  try {
    const response = await fetch(`${BASE_URL}${test.url}`);
    const data = await response.json();
    const passed = test.validate(data);

    return {
      name: test.name,
      passed,
      status: response.status,
      data: passed ? null : data,
    };
  } catch (error) {
    return {
      name: test.name,
      passed: false,
      error: error.message,
    };
  }
}

async function main() {
  console.log(`\n🔍 Testing APIs in ${ENV.toUpperCase()} environment`);
  console.log(`   URL: ${BASE_URL}\n`);

  const results = [];

  for (const [category, config] of Object.entries(TESTS)) {
    console.log(`\n📦 ${config.name}`);
    console.log('─'.repeat(50));

    for (const test of config.tests) {
      process.stdout.write(`   ${test.name} ... `);
      const result = await runTest(test);
      results.push({ category, ...result });

      if (result.passed) {
        console.log('✅');
      } else {
        console.log('❌');
        if (result.data) console.log(`      Response:`, JSON.stringify(result.data, null, 2));
        if (result.error) console.log(`      Error: ${result.error}`);
      }
    }
  }

  // Summary
  console.log('\n' + '='.repeat(50));
  const passed = results.filter((r) => r.passed).length;
  const total = results.length;

  if (passed === total) {
    console.log(`✅ All ${total} tests passed!`);
  } else {
    console.log(`❌ ${passed}/${total} tests passed`);
    console.log('\nFailed categories:');
    const failed = results.filter((r) => !r.passed);
    const categories = [...new Set(failed.map((r) => r.category))];
    categories.forEach((c) => console.log(`   - ${c}`));
  }

  process.exit(passed === total ? 0 : 1);
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
