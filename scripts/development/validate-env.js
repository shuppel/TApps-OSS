#!/usr/bin/env node
/**
 * Environment Variable Validator
 *
 * Validates that all required environment variables are set for the current environment.
 * Used in CI/CD pipeline to prevent deployments with missing configuration.
 *
 * Usage:
 *   node scripts/validate-env.js [production|staging|preview]
 *
 * Exit codes:
 *   0 - All required variables are set
 *   1 - One or more required variables are missing
 *   2 - Invalid environment specified
 */

const ENV = process.argv[2] || 'staging';

// Validate environment argument
const VALID_ENVS = ['production', 'staging', 'preview', 'development'];
if (!VALID_ENVS.includes(ENV)) {
  console.error(`\n❌ Invalid environment: ${ENV}`);
  console.error(`Valid environments: ${VALID_ENVS.join(', ')}`);
  process.exit(2);
}

// Environment variable definitions
// Each variable has:
// - required: boolean - must be set
// - validate: function - optional validation logic
// - envs: string[] - which environments require this variable
const ENV_DEFINITIONS = {
  // Core Application
  TACO_ENV: {
    required: true,
    envs: ['production', 'staging', 'preview', 'development'],
    validate: (val) => ['production', 'staging', 'preview', 'development'].includes(val),
    description: 'Application environment identifier',
  },

  // JWT Secrets (required in all environments)
  JWT_SECRET_TEST: {
    required: true,
    envs: ['production', 'staging', 'preview', 'development'],
    validate: (val) => val && val.length >= 32,
    description: 'JWT signing secret for test tokens (min 32 chars)',
  },
  JWT_SECRET_PROD: {
    required: true,
    envs: ['production', 'staging', 'preview', 'development'],
    validate: (val) => val && val.length >= 32,
    description: 'JWT signing secret for production tokens (min 32 chars)',
  },

  // Stripe (required for billing functionality)
  STRIPE_SECRET_KEY: {
    required: true,
    envs: ['production', 'staging', 'preview', 'development'],
    validate: (val) => val && (val.startsWith('sk_live_') || val.startsWith('sk_test_')),
    description: 'Stripe API secret key',
  },
  STRIPE_WEBHOOK_SECRET: {
    required: true,
    envs: ['production', 'staging', 'preview', 'development'],
    validate: (val) => val && val.startsWith('whsec_'),
    description: 'Stripe webhook signing secret',
  },

  // Price IDs (required for billing)
  STRIPE_PRICE_TACO_CLUB_MONTHLY: {
    required: true,
    envs: ['production', 'staging', 'preview', 'development'],
    description: 'Stripe Price ID for TACo Club Monthly',
  },
  STRIPE_PRICE_TACO_CLUB_YEARLY: {
    required: true,
    envs: ['production', 'staging', 'preview', 'development'],
    description: 'Stripe Price ID for TACo Club Yearly',
  },
  STRIPE_PRICE_TACO_CLUB_LIFETIME: {
    required: true,
    envs: ['production', 'staging', 'preview', 'development'],
    description: 'Stripe Price ID for TACo Club Lifetime',
  },
  STRIPE_PRICE_SYNC_MONTHLY: {
    required: true,
    envs: ['production', 'staging', 'preview', 'development'],
    description: 'Stripe Price ID for Sync Monthly',
  },
  STRIPE_PRICE_SYNC_YEARLY: {
    required: true,
    envs: ['production', 'staging', 'preview', 'development'],
    description: 'Stripe Price ID for Sync Yearly',
  },
  STRIPE_PRICE_TEMPO_EXTRAS_MONTHLY: {
    required: true,
    envs: ['production', 'staging', 'preview', 'development'],
    description: 'Stripe Price ID for Tempo Extras Monthly',
  },
  STRIPE_PRICE_TEMPO_EXTRAS_YEARLY: {
    required: true,
    envs: ['production', 'staging', 'preview', 'development'],
    description: 'Stripe Price ID for Tempo Extras Yearly',
  },
  STRIPE_PRICE_TENURE_EXTRAS_MONTHLY: {
    required: true,
    envs: ['production', 'staging', 'preview', 'development'],
    description: 'Stripe Price ID for Tenure Extras Monthly',
  },
  STRIPE_PRICE_TENURE_EXTRAS_YEARLY: {
    required: true,
    envs: ['production', 'staging', 'preview', 'development'],
    description: 'Stripe Price ID for Tenure Extras Yearly',
  },
  STRIPE_PRICE_TEMPO_EXTRAS_MONTHLY_CLUB: {
    required: true,
    envs: ['production', 'staging', 'preview', 'development'],
    description: 'Stripe Price ID for Tempo Extras Monthly (Club discount)',
  },
  STRIPE_PRICE_TEMPO_EXTRAS_YEARLY_CLUB: {
    required: true,
    envs: ['production', 'staging', 'preview', 'development'],
    description: 'Stripe Price ID for Tempo Extras Yearly (Club discount)',
  },
  STRIPE_PRICE_TENURE_EXTRAS_MONTHLY_CLUB: {
    required: true,
    envs: ['production', 'staging', 'preview', 'development'],
    description: 'Stripe Price ID for Tenure Extras Monthly (Club discount)',
  },
  STRIPE_PRICE_TENURE_EXTRAS_YEARLY_CLUB: {
    required: true,
    envs: ['production', 'staging', 'preview', 'development'],
    description: 'Stripe Price ID for Tenure Extras Yearly (Club discount)',
  },
  STRIPE_PRICE_BRAIN_GATE_MONTHLY: {
    required: true,
    envs: ['production', 'staging', 'preview', 'development'],
    description: 'Stripe Price ID for Brain Gate Monthly',
  },
  STRIPE_PRICE_BRAIN_GATE_YEARLY: {
    required: true,
    envs: ['production', 'staging', 'preview', 'development'],
    description: 'Stripe Price ID for Brain Gate Yearly',
  },

  // External APIs (optional but recommended)
  ONET_API_KEY: {
    required: false,
    envs: ['production', 'staging'],
    description: 'O*NET Web Services API key (optional)',
  },
  BLS_API_KEY: {
    required: false,
    envs: ['production', 'staging'],
    description: 'Bureau of Labor Statistics API key (optional)',
  },
  GUARDIAN_API_KEY: {
    required: false,
    envs: ['production', 'staging'],
    description: 'The Guardian News API key (optional)',
  },
  GNEWS_API_KEY: {
    required: false,
    envs: ['production', 'staging'],
    description: 'GNews API key (optional)',
  },
  ANTHROPIC_API_KEY: {
    required: false,
    envs: ['production', 'staging'],
    description: 'Anthropic API key for AI features (optional)',
  },

  // Email (optional for local dev)
  RESEND_API_KEY: {
    required: false,
    envs: ['production', 'staging'],
    description: 'Resend API key for email (optional in dev)',
  },
  RESEND_FROM_EMAIL: {
    required: false,
    envs: ['production', 'staging'],
    description: 'Resend verified sender email (optional in dev)',
  },
};

// Check if running in CI environment
const IS_CI = process.env.CI === 'true' || process.env.GITHUB_ACTIONS === 'true';

// Get environment variables from different sources
function getEnvVar(name) {
  // Check process.env first
  if (process.env[name]) {
    return process.env[name];
  }

  // In CI, Cloudflare secrets are injected differently
  // Check for CF_ prefixed versions
  if (process.env[`CF_${name}`]) {
    return process.env[`CF_${name}`];
  }

  return undefined;
}

// Validate all environment variables
function validateEnvironment() {
  const results = {
    passed: [],
    failed: [],
    warnings: [],
  };

  console.log(`\n🔍 Validating environment variables for: ${ENV.toUpperCase()}`);
  console.log('='.repeat(60));

  for (const [varName, config] of Object.entries(ENV_DEFINITIONS)) {
    // Check if this variable is required for the current environment
    const isRequiredForEnv = config.required && config.envs.includes(ENV);
    const isRecommendedForEnv = !config.required && config.envs.includes(ENV);

    const value = getEnvVar(varName);
    const isSet = value !== undefined && value !== '';

    if (isRequiredForEnv) {
      if (!isSet) {
        results.failed.push({
          name: varName,
          reason: 'Missing required variable',
          description: config.description,
        });
      } else if (config.validate && !config.validate(value)) {
        results.failed.push({
          name: varName,
          reason: 'Invalid value format',
          description: config.description,
          value: value.substring(0, 10) + '...', // Show partial value for debugging
        });
      } else {
        results.passed.push({
          name: varName,
          description: config.description,
        });
      }
    } else if (isRecommendedForEnv && !isSet) {
      results.warnings.push({
        name: varName,
        description: config.description,
      });
    }
  }

  return results;
}

// Print validation results
function printResults(results) {
  console.log('\n');

  // Failed checks
  if (results.failed.length > 0) {
    console.log('❌ FAILED - Required variables missing or invalid:\n');
    for (const fail of results.failed) {
      console.log(`  ${fail.name}`);
      console.log(`    Reason: ${fail.reason}`);
      console.log(`    Description: ${fail.description}`);
      if (fail.value) {
        console.log(`    Value: ${fail.value}`);
      }
      console.log('');
    }
  }

  // Warnings
  if (results.warnings.length > 0) {
    console.log('⚠️  WARNINGS - Optional variables not set:\n');
    for (const warning of results.warnings) {
      console.log(`  ${warning.name}`);
      console.log(`    ${warning.description}`);
    }
    console.log('');
  }

  // Passed checks
  if (results.passed.length > 0) {
    console.log(`✅ PASSED - ${results.passed.length} variables validated\n`);
    if (IS_CI) {
      // In CI, show all passed variables
      for (const pass of results.passed) {
        console.log(`  ✓ ${pass.name}`);
      }
    }
  }

  // Summary
  console.log('\n' + '='.repeat(60));
  console.log(
    `Summary: ${results.passed.length} passed, ${results.failed.length} failed, ${results.warnings.length} warnings`
  );

  if (results.failed.length > 0) {
    console.log('\n❌ Validation FAILED');
    console.log('\nTo fix:');
    console.log('  1. For local dev: Add variables to .dev.vars file');
    console.log('  2. For Cloudflare: Set secrets via dashboard or wrangler CLI');
    console.log('  3. For GitHub Actions: Add secrets to repository settings');
    return false;
  }

  console.log('\n✅ Validation PASSED');
  return true;
}

// Main execution
function main() {
  const results = validateEnvironment();
  const success = printResults(results);

  if (!success) {
    process.exit(1);
  }

  process.exit(0);
}

main();
