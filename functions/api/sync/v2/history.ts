/**
 * Sync History API v2 — List user's sync backup versions
 *
 * GET /api/sync/v2/history?app=tempo|tenure
 * Returns: { versions: HistoryEntry[], consolidatedCount: number }
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { validateAuth, type AuthEnv } from '../../../lib/auth-middleware';
import {
  syncV2Log,
  syncError,
  syncSuccess,
  syncCors,
  hasSyncSubscription,
  getSyncHistory,
  type HistoryEntry,
  type ChangeSummary,
} from '../../../lib/sync-v2-helpers';

interface Env extends AuthEnv {}

/**
 * Derive which apps are affected from change summary paths.
 * Paths are dot-separated: "tempo.queue.tasks", "tenure.pipeline.applications"
 */
function deriveAppsFromPaths(changeSummary?: ChangeSummary): string[] {
  if (!changeSummary) return [];
  const apps = new Set<string>();
  const allPaths = [
    ...(changeSummary.added || []),
    ...(changeSummary.modified || []),
    ...(changeSummary.removed || []),
  ];
  for (const path of allPaths) {
    if (path.startsWith('tempo.')) apps.add('tempo');
    else if (path.startsWith('tenure.')) apps.add('tenure');
  }
  return Array.from(apps);
}

export async function onRequestGet(context: {
  request: Request;
  env: Env;
}): Promise<Response> {
  const { request, env } = context;

  try {
    // --- Auth ----------------------------------------------------------------
    const authResult = await validateAuth(request, env);
    if (!authResult.success) {
      return authResult.response;
    }
    const { auth } = authResult;

    if (!hasSyncSubscription(auth.subscriptions)) {
      return syncError(
        'subscription_required',
        'Sync subscription required',
        403,
        { upgradeUrl: '/pricing#sync' }
      );
    }

    // --- Parse query params --------------------------------------------------
    const url = new URL(request.url);
    const appFilter = url.searchParams.get('app'); // 'tempo' | 'tenure' | null

    // --- Fetch history -------------------------------------------------------
    const entries = await getSyncHistory(env.BILLING_DB, auth.userId, 50);

    // Augment with app derivation and filter if requested
    const augmented = entries.map((entry) => ({
      ...entry,
      apps: deriveAppsFromPaths(entry.changeSummary),
    }));

    const filtered = appFilter
      ? augmented.filter((e) => e.apps.includes(appFilter))
      : augmented;

    const consolidatedCount = entries.length - new Set(entries.map((e) => e.version)).size;

    syncV2Log.info('History listed', {
      userId: auth.userId,
      total: entries.length,
      filtered: filtered.length,
      appFilter,
    });

    return syncSuccess({
      versions: filtered.map((e) => ({
        id: e.id,
        version: e.version,
        deviceId: e.deviceId,
        pushedAt: e.pushedAt,
        sizeBefore: e.sizeBefore,
        sizeAfter: e.sizeAfter,
        changeSummary: e.changeSummary,
        conflictCount: e.conflictCount,
        mergeStrategy: e.mergeStrategy,
        errorMessage: e.errorMessage,
        apps: e.apps,
      })),
      consolidatedCount,
    });
  } catch (error) {
    syncV2Log.error('History endpoint error:', error);
    return syncError('server_error', 'Failed to list sync history', 500);
  }
}

export async function onRequestOptions(): Promise<Response> {
  return syncCors();
}
