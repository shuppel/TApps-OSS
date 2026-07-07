#!/usr/bin/env node
/**
 * API Integration Test Script
 *
 * Tests that all external API integrations are working correctly.
 * Used in CI/CD pipeline to prevent deployments with broken API connections.
 *
 * Usage:
 *   node scripts/test-api-integrations.js [staging|production]
 *
 * Tests:
 *   - Stripe API connectivity
 *   - Stripe webhook signature validation
 *   - JWT token generation/validation
 *   - External APIs (O*NET, BLS, etc.) - optional
 *
 * Exit codes:
 *   0 - All API tests passed
 *   1 - One or more API tests failed
 *   2 - Configuration error
 */

const ENV = process.argv[2] || 'staging';

// Validate environment
const VALID_ENVS = ['staging', 'production'];
if (!VALID_ENVS.includes(ENV)) {
  console.error(`\n❌ Invalid environment: ${ENV}`);
  console.error(`Valid environments: ${VALID_ENVS.join(', ')}`);
  process.exit(2);
}

const BASE_URL =
  ENV === 'production'
    ? 'https://thoughtfulapp.co'
    : 'https://staging.taco.pages.dev';

console.log(`\n🔍 Testing API Integrations for: ${ENV.toUpperCase()}`);
console.log(`   Base URL: ${BASE_URL}`);
console.log('='.repeat(70));

const results = {
  passed: [],
  failed: [],
  skipped: [],
};

async function runTest(name, testFn) {
  process.stdout.write(`\n  Testing ${name}... `);
  try {
    const startTime = Date.now();
    await testFn();
    const duration = Date.now() - startTime;
    console.log(`✅ (${duration}ms)`);
    results.passed.push({ name, duration });
  } catch (error) {
    console.log(`❌`);
    console.log(`     Error: ${error.message}`);
    results.failed.push({ name, error: error.message });
  }
}

// Test 1: Stripe Prices API
async function testStripePrices() {
  const response = await fetch(`${BASE_URL}/api/billing/prices`);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
  }
  const data = await response.json();
  if (!data.prices || Object.keys(data.prices).length === 0) {
    throw new Error('No prices returned');
  }
  // Verify we have the expected price IDs
  const requiredPrices = [
    'tacoClubMonthly',
    'tacoClubYearly',
    'tacoClubLifetime',
    'syncMonthly',
    'syncYearly',
  ];
  const missing = requiredPrices.filter((p) => !data.prices[p]);
  if (missing.length > 0) {
    throw new Error(`Missing price IDs: ${missing.join(', ')}`);
  }
}

// Test 2: Stripe Config API
async function testStripeConfig() {
  const response = await fetch(`${BASE_URL}/api/billing/config`);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
  }
  const data = await response.json();
  if (!data.publishableKey) {
    throw new Error('Missing publishableKey');
  }
  if (!data.publishableKey.startsWith('pk_')) {
    throw new Error('Invalid publishableKey format');
  }
}

// Test 3: JWT Token Generation (via auth endpoint)
async function testJWTAuth() {
  // Test that the auth endpoint is accessible
  // We can't test full flow without email, but we can verify endpoint exists
  const response = await fetch(`${BASE_URL}/api/auth/config`);
  if (response.status === 404) {
    // Endpoint doesn't exist, skip
    throw new Error('Auth config endpoint not found (expected in some setups)');
  }
  if (!response.ok && response.status !== 401) {
    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
  }
}

// Test 4: O*NET API (optional)
async function testONET() {
  const apiKey = process.env.ONET_API_KEY;
  if (!apiKey) {
    throw new Error('ONET_API_KEY not configured (optional)');
  }
  const response = await fetch(`${BASE_URL}/api/onet/keywords?keyword=software`);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
  }
}

// Test 5: BLS API (optional)
async function testBLS() {
  const apiKey = process.env.BLS_API_KEY;
  if (!apiKey) {
    throw new Error('BLS_API_KEY not configured (optional)');
  }
  const response = await fetch(`${BASE_URL}/api/labor-market?occupation=15-1252`);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
  }
}

// Test 6: News API (optional)
async function testNews() {
  const hasGuardian = !!process.env.GUARDIAN_API_KEY;
  const hasGNews = !!process.env.GNEWS_API_KEY;
  if (!hasGuardian && !hasGNews) {
    throw new Error('No news API keys configured (optional)');
  }
  const response = await fetch(`${BASE_URL}/api/news`);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
  }
}

// Main test execution
async function main() {
  // Required tests (will fail build if they fail)
  await runTest('Stripe Prices API', testStripePrices);
  await runTest('Stripe Config API', testStripeConfig);
  await runTest('JWT Auth Endpoint', testJWTAuth);

  // Optional tests (will warn but not fail build)
  console.log("\n  Optional API Tests (won't fail build if skipped):");

  try {
    await runTest('O*NET API', testONET);
  } catch (error) {
    if (error.message.includes('not configured')) {
      console.log(`     ⚠️  Skipped: ${error.message}`);
      results.skipped.push({ name: 'O*NET API', reason: error.message });
    } else {
      throw error;
    }
  }

  try {
    await runTest('BLS API', testBLS);
  } catch (error) {
    if (error.message.includes('not configured')) {
      console.log(`     ⚠️  Skipped: ${error.message}`);
      results.skipped.push({ name: 'BLS API', reason: error.message });
    } else {
      throw error;
    }
  }

  try {
    await runTest('News API', testNews);
  } catch (error) {
    if (error.message.includes('not configured')) {
      console.log(`     ⚠️  Skipped: ${error.message}`);
      results.skipped.push({ name: 'News API', reason: error.message });
    } else {
      throw error;
    }
  }

  // Summary
  console.log('\n' + '='.repeat(70));
  console.log(
    `Results: ${results.passed.length} passed, ${results.failed.length} failed, ${results.skipped.length} skipped`
  );

  if (results.failed.length > 0) {
    console.log('\n❌ FAILED TESTS:');
    for (const fail of results.failed) {
      console.log(`   - ${fail.name}: ${fail.error}`);
    }
    console.log('\nDeployment blocked: Fix API issues before deploying');
    process.exit(1);
  }

  if (results.skipped.length > 0) {
    console.log('\n⚠️  SKIPPED (optional):');
    for (const skip of results.skipped) {
      console.log(`   - ${skip.name}: ${skip.reason}`);
    }
  }

  console.log('\n✅ All required API tests passed!');
  process.exit(0);
}

main().catch((err) => {
  console.error('\n💥 Fatal error:', err.message);
  process.exit(2);
});
