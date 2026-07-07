#!/usr/bin/env npx tsx
/**
 * Audit Script: Verify all engine-backed stores register onChange listeners
 *
 * Scans src/ for files that write to the sync engine but don't subscribe
 * to engine changes. This catches the "data writes but never updates on sync"
 * bug before it reaches staging.
 *
 * Run: npx tsx scripts/audit-sync-listeners.ts
 * CI: add to pre-commit or PR check
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { readFileSync, readdirSync, statSync } from 'fs';
import { join, relative } from 'path';

const SRC_DIR = join(process.cwd(), 'src');

interface Finding {
  file: string;
  line: number;
  type: 'write' | 'read';
  detail: string;
}

const findings: Finding[] = [];
const warnings: string[] = [];

// ============================================================================
// HEURISTICS
// ============================================================================

/** Files that use engine-backed storage (read or write) */
const ENGINE_PATTERNS = [
  /getTacoSyncEngine\(\)/,
  /engine\.write\(/,
  /engine\.read\(/,
  /engine\.delete\(/,
  /saveWithBackupEngine\(/,
  /loadFromEngine\(/,
  /clearWithBackupEngine\(/,
  /new EngineStorageService\(/,
];

/** Patterns that indicate the file has reactive sync listening */
const SYNC_LISTENER_PATTERNS = [
  /engine\.onChange\(/,
  /\.onChange\(/,  // createEngineSignal bakes this in
  /createEngineSignal\(/,
  /subscribe\(/,   // EngineStorageService.subscribe
  /initNotificationInteractionStore\(/,
  /initPipelineStore\(/,
  /initPrepareStore\(/,
  /initCreditsStore\(/,
  /initAssessmentStore\(/,
  /startApplyStorePersistence\(/,
  /startProsperStorePersistence\(/,
  /usePipelineStorePersistence\(/,
  /startPrepareStoreSync\(/,
  /BroadcastChannel\(/,
];

/** Files that are known read-on-demand services (no reactive state, OK to skip) */
const KNOWN_READ_ON_DEMAND = [
  'salary-benchmark.service.ts',
  'brain-dump.service.ts',
  'break-analytics.ts',
  'sessionStorage.ts',
  'search-storage.ts',
  'RiasecAssessment.tsx',
  'active-session.service.ts',
  'debrief-storage.service.ts',
  'ledger.service.ts',
  'your-tempo-storage.service.ts',
  'tempo-profile.service.ts',
  'tempo-settings.service.ts',
  'api-config.service.ts',
  'report-scheduler.service.ts',
  'occurrence.service.ts',
  'threat-aggregation.service.ts',
  'activity.service.ts',
  'notification-interactions.ts', // initNotificationInteractionStore() registered
];

/** Files that are test files or non-store files */
const SKIP_FILES = [
  '.test.ts',
  '.test.tsx',
  '.spec.ts',
  '.spec.tsx',
  'engine-storage-service.ts', // the adapter itself
  'engine-bridge.ts',          // createEngineSignal handles it
  'wasm-sync.ts',              // the engine itself
  'engine-solidjs-storage.ts', // low-level utilities
  // Sync infrastructure (not data stores)
  'tempo-sync.ts',
  'tenure-sync.ts',
  // App roots that initialize engine but don't own reactive state
  'TenureApp.tsx',
  'TempoApp.tsx',
  'auth-context.tsx',
  // Onboarding configs (one-time completion flags, not reactive stores)
  'tempo-onboarding-config.ts',
  'tenure-onboarding-config.ts',
];

// ============================================================================
// SCANNER
// ============================================================================

function scanDir(dir: string) {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    const stat = statSync(path);

    if (stat.isDirectory()) {
      if (entry === 'test' || entry === 'tests' || entry === '__tests__') continue;
      scanDir(path);
      continue;
    }

    if (!entry.endsWith('.ts') && !entry.endsWith('.tsx')) continue;
    if (SKIP_FILES.some((s) => path.includes(s))) continue;

    scanFile(path);
  }
}

function scanFile(path: string) {
  const content = readFileSync(path, 'utf-8');
  const lines = content.split('\n');
  const relPath = relative(SRC_DIR, path);

  // Check if file uses engine-backed storage
  let usesEngine = false;
  let engineLines: number[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (ENGINE_PATTERNS.some((p) => p.test(line))) {
      usesEngine = true;
      engineLines.push(i + 1);
    }
  }

  if (!usesEngine) return;

  // Check if file has sync listener
  let hasListener = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (SYNC_LISTENER_PATTERNS.some((p) => p.test(line))) {
      hasListener = true;
      break;
    }
  }

  // Known read-on-demand services are exempt
  if (KNOWN_READ_ON_DEMAND.some((f) => path.endsWith(f))) {
    if (!hasListener) {
      warnings.push(
        `  ⚠️  ${relPath} — uses engine but has no onChange (known read-on-demand: verify OK)`
      );
    }
    return;
  }

  if (!hasListener) {
    findings.push({
      file: relPath,
      line: engineLines[0] || 0,
      type: 'write',
      detail: `Uses engine (${engineLines.join(', ')}) but no onChange/subscribe detected`,
    });
  }
}

// ============================================================================
// MAIN
// ============================================================================

scanDir(SRC_DIR);

console.log('\n=== Sync Listener Audit ===\n');

if (findings.length === 0) {
  console.log('✅ All engine-backed files have sync listeners.\n');
} else {
  console.log(`❌ ${findings.length} file(s) missing sync listeners:\n`);
  for (const f of findings) {
    console.log(`  ${f.file}:${f.line} — ${f.detail}`);
  }
  console.log('');
}

if (warnings.length > 0) {
  console.log(`⚠️  ${warnings.length} exemption(s) (verify these are truly read-on-demand):\n`);
  for (const w of warnings) {
    console.log(w);
  }
  console.log('');
}

// Exit with error if any findings
process.exit(findings.length > 0 ? 1 : 0);
