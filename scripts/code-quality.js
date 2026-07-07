#!/usr/bin/env node
/**
 * TACo Code Quality Runner
 *
 * Unified script to run all code quality checks:
 * - Dead exports / unused files (knip, ts-prune, depcheck)
 * - Duplicate / near-duplicate code (jscpd)
 * - Circular dependencies (madge)
 * - Test discovery
 *
 * Usage:
 *   pnpm quality           # Run all checks
 *   pnpm quality:dead      # Dead exports/unused only
 *   pnpm quality:dupes     # Duplicates only
 *   pnpm quality:circular  # Circular deps only
 *   pnpm quality:tests     # List all tests
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { spawn } from 'child_process';
import { promisify } from 'util';
import { readdir, stat } from 'fs/promises';
import { join, resolve } from 'path';

const exec = promisify(spawn);

// =============================================================================
// CONFIGURATION
// =============================================================================

const ROOT_DIR = resolve(process.cwd());
const SRC_DIR = join(ROOT_DIR, 'src');
const PACKAGES_DIR = join(ROOT_DIR, 'packages');
const APPS_DIR = join(ROOT_DIR, 'apps');

// Tool configurations
const TOOLS = {
  knip: {
    cmd: 'npx',
    args: ['knip', '--no-exit-code'],
    description: 'Find unused exports, files, and dependencies',
    category: 'dead-code',
  },
  tsPrune: {
    cmd: 'npx',
    args: ['ts-prune', '-p', 'tsconfig.json'],
    description: 'Find unused TypeScript exports',
    category: 'dead-code',
  },
  depcheck: {
    cmd: 'npx',
    args: ['depcheck'],
    description: 'Find unused npm dependencies',
    category: 'dead-code',
  },
  jscpd: {
    cmd: 'npx',
    args: [
      'jscpd',
      SRC_DIR,
      '--min-lines', '10',
      '--min-tokens', '50',
      '--reporters', 'console,html',
      '--output', '.jscpd-report',
    ],
    description: 'Detect copy-paste / duplicate code',
    category: 'duplicates',
  },
  madgeCircular: {
    cmd: 'npx',
    args: ['madge', '--circular', '--extensions', 'ts,tsx', SRC_DIR],
    description: 'Find circular dependencies',
    category: 'circular',
  },
  madgeOrphans: {
    cmd: 'npx',
    args: ['madge', '--orphans', '--extensions', 'ts,tsx', SRC_DIR],
    description: 'Find orphaned (unimported) modules',
    category: 'circular',
  },
};

// =============================================================================
// UTILITIES
// =============================================================================

function runCommand(name, config) {
  return new Promise((resolve) => {
    console.log(`\n${'─'.repeat(60)}`);
    console.log(`🔍 ${name}`);
    console.log(`   ${config.description}`);
    console.log(`${'─'.repeat(60)}\n`);

    const child = spawn(config.cmd, config.args, {
      stdio: 'inherit',
      cwd: ROOT_DIR,
      shell: true,
    });

    child.on('close', (code) => {
      resolve({ name, code, success: code === 0 });
    });

    child.on('error', (err) => {
      console.error(`   ⚠️  Failed to run ${name}: ${err.message}`);
      resolve({ name, code: -1, success: false, error: err.message });
    });
  });
}

async function findTests(dir, pattern, excludePattern) {
  const tests = [];

  async function walk(currentDir) {
    try {
      const entries = await readdir(currentDir, { withFileTypes: true });

      for (const entry of entries) {
        const fullPath = join(currentDir, entry.name);

        if (entry.isDirectory()) {
          if (!excludePattern || !entry.name.match(excludePattern)) {
            await walk(fullPath);
          }
        } else if (entry.isFile() && entry.name.match(pattern)) {
          const relativePath = fullPath.replace(ROOT_DIR + '/', '');
          tests.push(relativePath);
        }
      }
    } catch {
      // Directory might not exist
    }
  }

  await walk(dir);
  return tests.sort();
}

async function listTests() {
  console.log(`\n${'═'.repeat(60)}`);
  console.log('📋 TEST DISCOVERY');
  console.log(`${'═'.repeat(60)}\n`);

  // Frontend tests (*.test.ts, *.test.tsx)
  const frontendTests = await findTests(
    join(ROOT_DIR, 'src'),
    /\.(test|spec)\.(ts|tsx|js|jsx)$/,
    /node_modules/
  );

  // Functions tests
  const functionsTests = await findTests(
    join(ROOT_DIR, 'functions'),
    /\.(test|spec)\.(ts|tsx|js|jsx)$/,
    /node_modules/
  );

  // Services tests
  const servicesTests = await findTests(
    join(ROOT_DIR, 'services'),
    /\.(test|spec)\.(ts|tsx|js|jsx)$/,
    /node_modules/
  );

  // Feature files (Cucumber)
  const featureFiles = await findTests(
    join(ROOT_DIR, 'features'),
    /\.feature$/,
    /node_modules/
  );

  console.log(`Frontend Tests (${frontendTests.length}):`);
  frontendTests.forEach((t) => console.log(`  • ${t}`));

  console.log(`\nAPI/Functions Tests (${functionsTests.length}):`);
  functionsTests.forEach((t) => console.log(`  • ${t}`));

  console.log(`\nServices Tests (${servicesTests.length}):`);
  servicesTests.forEach((t) => console.log(`  • ${t}`));

  console.log(`\nFeature Files (${featureFiles.length}):`);
  featureFiles.forEach((t) => console.log(`  • ${t}`));

  const total = frontendTests.length + functionsTests.length + servicesTests.length + featureFiles.length;
  console.log(`\n${'─'.repeat(60)}`);
  console.log(`Total: ${total} test files`);
  console.log(`${'─'.repeat(60)}\n`);

  return { frontendTests, functionsTests, servicesTests, featureFiles };
}

// =============================================================================
// COMMANDS
// =============================================================================

async function runDeadCodeChecks() {
  console.log(`\n${'═'.repeat(60)}`);
  console.log('🗑️  DEAD CODE DETECTION');
  console.log(`${'═'.repeat(60)}`);

  const results = [];

  // Run tools that are available
  if (await isToolAvailable('knip')) {
    results.push(await runCommand('knip', TOOLS.knip));
  } else {
    console.log('\n⚠️  knip not installed. Run: pnpm add -D knip');
  }

  if (await isToolAvailable('ts-prune')) {
    results.push(await runCommand('ts-prune', TOOLS.tsPrune));
  } else {
    console.log('\n⚠️  ts-prune not installed. Run: pnpm add -D ts-prune');
  }

  if (await isToolAvailable('depcheck')) {
    results.push(await runCommand('depcheck', TOOLS.depcheck));
  } else {
    console.log('\n⚠️  depcheck not installed. Run: pnpm add -D depcheck');
  }

  return results;
}

async function runDupeChecks() {
  console.log(`\n${'═'.repeat(60)}`);
  console.log('🔁 DUPLICATE CODE DETECTION');
  console.log(`${'═'.repeat(60)}`);

  if (await isToolAvailable('jscpd')) {
    return [await runCommand('jscpd', TOOLS.jscpd)];
  } else {
    console.log('\n⚠️  jscpd not installed. Run: pnpm add -D jscpd');
    return [];
  }
}

async function runCircularChecks() {
  console.log(`\n${'═'.repeat(60)}`);
  console.log('🔄 CIRCULAR DEPENDENCY DETECTION');
  console.log(`${'═'.repeat(60)}`);

  if (await isToolAvailable('madge')) {
    const results = [];
    results.push(await runCommand('madge (circular)', TOOLS.madgeCircular));
    results.push(await runCommand('madge (orphans)', TOOLS.madgeOrphans));
    return results;
  } else {
    console.log('\n⚠️  madge not installed. Run: pnpm add -D madge');
    return [];
  }
}

async function isToolAvailable(tool) {
  try {
    const child = spawn('npx', ['which', tool], { stdio: 'pipe' });
    return new Promise((resolve) => {
      child.on('close', (code) => resolve(code === 0));
      child.on('error', () => resolve(false));
    });
  } catch {
    return false;
  }
}

// =============================================================================
// MAIN
// =============================================================================

async function main() {
  const command = process.argv[2] || 'all';

  console.log(`\n🌮 TACo Code Quality Suite`);
  console.log(`   Root: ${ROOT_DIR}`);
  console.log(`   Time: ${new Date().toISOString()}`);

  const results = [];

  switch (command) {
    case 'all':
      results.push(...(await runDeadCodeChecks()));
      results.push(...(await runDupeChecks()));
      results.push(...(await runCircularChecks()));
      await listTests();
      break;

    case 'dead':
    case 'dead-code':
      results.push(...(await runDeadCodeChecks()));
      break;

    case 'dupes':
    case 'duplicates':
      results.push(...(await runDupeChecks()));
      break;

    case 'circular':
      results.push(...(await runCircularChecks()));
      break;

    case 'tests':
    case 'list-tests':
      await listTests();
      break;

    default:
      console.log(`
Usage: pnpm quality [command]

Commands:
  all       Run all checks (default)
  dead      Dead exports and unused code
  dupes     Duplicate code detection
  circular  Circular dependency check
  tests     List all test files

Examples:
  pnpm quality           # Run everything
  pnpm quality:dead      # Dead code only
  pnpm quality:dupes     # Duplicates only
      `);
      process.exit(0);
  }

  // Summary
  if (results.length > 0) {
    console.log(`\n${'═'.repeat(60)}`);
    console.log('📊 SUMMARY');
    console.log(`${'═'.repeat(60)}\n`);

    const passed = results.filter((r) => r.success).length;
    const failed = results.filter((r) => !r.success).length;

    results.forEach((r) => {
      const icon = r.success ? '✅' : '⚠️';
      console.log(`${icon} ${r.name}: ${r.success ? 'OK' : 'Issues found'}`);
    });

    console.log(`\n${'─'.repeat(60)}`);
    console.log(`Passed: ${passed} | Issues: ${failed}`);
    console.log(`${'─'.repeat(60)}\n`);

    if (failed > 0) {
      console.log('💡 Tips:');
      console.log('   • Dead code: Review knip report and remove unused exports');
      console.log('   • Duplicates: Consider extracting shared utilities');
      console.log('   • Circular deps: Refactor to use dependency inversion');
      console.log('');
    }
  }

  console.log('✨ Done!\n');
}

main().catch((err) => {
  console.error('Error:', err);
  process.exit(1);
});
