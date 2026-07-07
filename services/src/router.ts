import { Hono } from 'hono';
import { createRouteFromModule } from './lib/hono-adapter';

const router = new Hono();

// === . Routes ===
import * as ai from './api/ai';
createRouteFromModule(ai, '/api/ai', router);
import * as labor_market from './api/labor-market';
createRouteFromModule(labor_market, '/api/labor-market', router);
import * as news from './api/news';
createRouteFromModule(news, '/api/news', router);
import * as onet from './api/onet';
createRouteFromModule(onet, '/api/onet', router);

// === Accountability Routes ===
import * as accountability_buddies from './api/accountability/buddies';
createRouteFromModule(accountability_buddies, '/api/accountability/buddies', router);
import * as accountability_buddies__id_ from './api/accountability/buddies/[id]';
createRouteFromModule(accountability_buddies__id_, '/api/accountability/buddies/:id', router);
import * as accountability_buddies__id__resend_verification from './api/accountability/buddies/[id]/resend-verification';
createRouteFromModule(accountability_buddies__id__resend_verification, '/api/accountability/buddies/:id/resend-verification', router);
import * as accountability_buddies_verify from './api/accountability/buddies/verify';
createRouteFromModule(accountability_buddies_verify, '/api/accountability/buddies/verify', router);
import * as accountability_devices from './api/accountability/devices';
createRouteFromModule(accountability_devices, '/api/accountability/devices', router);
import * as accountability_events from './api/accountability/events';
createRouteFromModule(accountability_events, '/api/accountability/events', router);
import * as accountability_heartbeat from './api/accountability/heartbeat';
createRouteFromModule(accountability_heartbeat, '/api/accountability/heartbeat', router);
import * as accountability_history_settings from './api/accountability/history-settings';
createRouteFromModule(accountability_history_settings, '/api/accountability/history-settings', router);
import * as accountability_history_sync from './api/accountability/history/sync';
createRouteFromModule(accountability_history_sync, '/api/accountability/history/sync', router);

// === Admin Routes ===
import * as admin_fix_subscription from './api/admin/fix-subscription';
createRouteFromModule(admin_fix_subscription, '/api/admin/fix-subscription', router);

// === Apply Routes ===
import * as apply_analyze from './api/apply/analyze';
createRouteFromModule(apply_analyze, '/api/apply/analyze', router);
import * as apply_applications from './api/apply/applications';
createRouteFromModule(apply_applications, '/api/apply/applications', router);
import * as apply_ats_pdf from './api/apply/ats-pdf';
createRouteFromModule(apply_ats_pdf, '/api/apply/ats-pdf', router);
import * as apply_auto_apply from './api/apply/auto-apply';
createRouteFromModule(apply_auto_apply, '/api/apply/auto-apply', router);
import * as apply_batch__id__cancel from './api/apply/batch/[id]/cancel';
createRouteFromModule(apply_batch__id__cancel, '/api/apply/batch/:id/cancel', router);
import * as apply_batch__id__pause from './api/apply/batch/[id]/pause';
createRouteFromModule(apply_batch__id__pause, '/api/apply/batch/:id/pause', router);
import * as apply_batch__id__resume from './api/apply/batch/[id]/resume';
createRouteFromModule(apply_batch__id__resume, '/api/apply/batch/:id/resume', router);
import * as apply_batch__id__status from './api/apply/batch/[id]/status';
createRouteFromModule(apply_batch__id__status, '/api/apply/batch/:id/status', router);
import * as apply_batch__id__stream from './api/apply/batch/[id]/stream';
createRouteFromModule(apply_batch__id__stream, '/api/apply/batch/:id/stream', router);
import * as apply_batch_index from './api/apply/batch/index';
createRouteFromModule(apply_batch_index, '/api/apply/batch', router);
import * as apply_batch_list from './api/apply/batch/list';
createRouteFromModule(apply_batch_list, '/api/apply/batch/list', router);
import * as apply_bulk_apply from './api/apply/bulk-apply';
createRouteFromModule(apply_bulk_apply, '/api/apply/bulk-apply', router);
import * as apply_bulk_apply_preview from './api/apply/bulk-apply/preview';
createRouteFromModule(apply_bulk_apply_preview, '/api/apply/bulk-apply/preview', router);
import * as apply_cover_letter from './api/apply/cover-letter';
createRouteFromModule(apply_cover_letter, '/api/apply/cover-letter', router);
import * as apply_credits from './api/apply/credits';
createRouteFromModule(apply_credits, '/api/apply/credits', router);
import * as apply_evaluate from './api/apply/evaluate';
createRouteFromModule(apply_evaluate, '/api/apply/evaluate', router);
import * as apply_geography from './api/apply/geography';
createRouteFromModule(apply_geography, '/api/apply/geography', router);
import * as apply_health from './api/apply/health';
createRouteFromModule(apply_health, '/api/apply/health', router);
import * as apply_scan from './api/apply/scan';
createRouteFromModule(apply_scan, '/api/apply/scan', router);
import * as apply_scan_detect from './api/apply/scan/detect';
createRouteFromModule(apply_scan_detect, '/api/apply/scan/detect', router);
import * as apply_search_stream from './api/apply/search-stream';
createRouteFromModule(apply_search_stream, '/api/apply/search-stream', router);
import * as apply_search from './api/apply/search';
createRouteFromModule(apply_search, '/api/apply/search', router);
import * as apply_suggestions from './api/apply/suggestions';
createRouteFromModule(apply_suggestions, '/api/apply/suggestions', router);

// === Auth Routes ===
import * as auth_delete_account from './api/auth/delete-account';
createRouteFromModule(auth_delete_account, '/api/auth/delete-account', router);
import * as auth_poll from './api/auth/poll';
createRouteFromModule(auth_poll, '/api/auth/poll', router);
import * as auth_request_deletion_code from './api/auth/request-deletion-code';
createRouteFromModule(auth_request_deletion_code, '/api/auth/request-deletion-code', router);
import * as auth_request_magic_link from './api/auth/request-magic-link';
createRouteFromModule(auth_request_magic_link, '/api/auth/request-magic-link', router);
import * as auth_validate from './api/auth/validate';
createRouteFromModule(auth_validate, '/api/auth/validate', router);
import * as auth_verify from './api/auth/verify';
createRouteFromModule(auth_verify, '/api/auth/verify', router);

// === Backup Routes ===
import * as backup_download from './api/backup/download';
createRouteFromModule(backup_download, '/api/backup/download', router);
import * as backup_upload from './api/backup/upload';
createRouteFromModule(backup_upload, '/api/backup/upload', router);

// === Billing Routes ===
import * as billing_create_checkout from './api/billing/create-checkout';
createRouteFromModule(billing_create_checkout, '/api/billing/create-checkout', router);
import * as billing_credits from './api/billing/credits';
createRouteFromModule(billing_credits, '/api/billing/credits', router);
import * as billing_founding_stats from './api/billing/founding-stats';
createRouteFromModule(billing_founding_stats, '/api/billing/founding-stats', router);
import * as billing_portal from './api/billing/portal';
createRouteFromModule(billing_portal, '/api/billing/portal', router);
import * as billing_prices from './api/billing/prices';
createRouteFromModule(billing_prices, '/api/billing/prices', router);
import * as billing_token_balance from './api/billing/token-balance';
createRouteFromModule(billing_token_balance, '/api/billing/token-balance', router);

// === Brain-gate Routes ===
import * as brain_gate_analytics_sync from './api/brain-gate/analytics/sync';
createRouteFromModule(brain_gate_analytics_sync, '/api/brain-gate/analytics/sync', router);
import * as brain_gate_dashboard from './api/brain-gate/dashboard';
createRouteFromModule(brain_gate_dashboard, '/api/brain-gate/dashboard', router);
import * as brain_gate_request_deletion_code from './api/brain-gate/request-deletion-code';
createRouteFromModule(brain_gate_request_deletion_code, '/api/brain-gate/request-deletion-code', router);
import * as brain_gate_validate_deletion_code from './api/brain-gate/validate-deletion-code';
createRouteFromModule(brain_gate_validate_deletion_code, '/api/brain-gate/validate-deletion-code', router);

// === Echoprax Routes ===
import * as echoprax_generate from './api/echoprax/generate';
createRouteFromModule(echoprax_generate, '/api/echoprax/generate', router);

// === Feedback Routes ===
import * as feedback__requestId__resend from './api/feedback/[requestId]/resend';
createRouteFromModule(feedback__requestId__resend, '/api/feedback/:requestId/resend', router);
import * as feedback__token_ from './api/feedback/[token]';
createRouteFromModule(feedback__token_, '/api/feedback/:token', router);
import * as feedback__token__unlock from './api/feedback/[token]/unlock';
createRouteFromModule(feedback__token__unlock, '/api/feedback/:token/unlock', router);
import * as feedback_request from './api/feedback/request';
createRouteFromModule(feedback_request, '/api/feedback/request', router);
import * as feedback_requests__cycleId_ from './api/feedback/requests/[cycleId]';
createRouteFromModule(feedback_requests__cycleId_, '/api/feedback/requests/:cycleId', router);
import * as feedback_yearly_count from './api/feedback/yearly-count';
createRouteFromModule(feedback_yearly_count, '/api/feedback/yearly-count', router);

// === Health Routes ===
import * as health_schema from './api/health/schema';
createRouteFromModule(health_schema, '/api/health/schema', router);

// === Jobs Routes ===
import * as jobs_scrape from './api/jobs/scrape';
createRouteFromModule(jobs_scrape, '/api/jobs/scrape', router);

// === Labor-market Routes ===
import * as labor_market_snapshot from './api/labor-market/snapshot';
createRouteFromModule(labor_market_snapshot, '/api/labor-market/snapshot', router);

// === Prosper Routes ===
import * as prosper_snapshot__cycleId_ from './api/prosper/snapshot/[cycleId]';
createRouteFromModule(prosper_snapshot__cycleId_, '/api/prosper/snapshot/:cycleId', router);

// === Push Routes ===
import * as push_subscribe from './api/push/subscribe';
createRouteFromModule(push_subscribe, '/api/push/subscribe', router);
import * as push_unsubscribe from './api/push/unsubscribe';
createRouteFromModule(push_unsubscribe, '/api/push/unsubscribe', router);

// === Resume Routes ===
import * as resume_categorize_skills from './api/resume/categorize-skills';
createRouteFromModule(resume_categorize_skills, '/api/resume/categorize-skills', router);
import * as resume_cover_letter from './api/resume/cover-letter';
createRouteFromModule(resume_cover_letter, '/api/resume/cover-letter', router);
import * as resume_generate_summary from './api/resume/generate-summary';
createRouteFromModule(resume_generate_summary, '/api/resume/generate-summary', router);
import * as resume_mutate_by_role from './api/resume/mutate-by-role';
createRouteFromModule(resume_mutate_by_role, '/api/resume/mutate-by-role', router);
import * as resume_mutate from './api/resume/mutate';
createRouteFromModule(resume_mutate, '/api/resume/mutate', router);
import * as resume_parse from './api/resume/parse';
createRouteFromModule(resume_parse, '/api/resume/parse', router);

// === Stripe Routes ===
import * as stripe_webhook_test from './api/stripe/webhook-test';
createRouteFromModule(stripe_webhook_test, '/api/stripe/webhook-test', router);
import * as stripe_webhook from './api/stripe/webhook';
createRouteFromModule(stripe_webhook, '/api/stripe/webhook', router);

// === Support Routes ===
import * as support_discord from './api/support/discord';
createRouteFromModule(support_discord, '/api/support/discord', router);

// === Sync Routes ===
import * as sync_brain_gate_meta from './api/sync/brain-gate/meta';
createRouteFromModule(sync_brain_gate_meta, '/api/sync/brain-gate/meta', router);
import * as sync_brain_gate_pull from './api/sync/brain-gate/pull';
createRouteFromModule(sync_brain_gate_pull, '/api/sync/brain-gate/pull', router);
import * as sync_brain_gate_push from './api/sync/brain-gate/push';
createRouteFromModule(sync_brain_gate_push, '/api/sync/brain-gate/push', router);
import * as sync_tempo_meta from './api/sync/tempo/meta';
createRouteFromModule(sync_tempo_meta, '/api/sync/tempo/meta', router);
import * as sync_tempo_pull from './api/sync/tempo/pull';
createRouteFromModule(sync_tempo_pull, '/api/sync/tempo/pull', router);
import * as sync_tempo_push from './api/sync/tempo/push';
createRouteFromModule(sync_tempo_push, '/api/sync/tempo/push', router);
import * as sync_tenure_meta from './api/sync/tenure/meta';
createRouteFromModule(sync_tenure_meta, '/api/sync/tenure/meta', router);
import * as sync_tenure_pull from './api/sync/tenure/pull';
createRouteFromModule(sync_tenure_pull, '/api/sync/tenure/pull', router);
import * as sync_tenure_push from './api/sync/tenure/push';
createRouteFromModule(sync_tenure_push, '/api/sync/tenure/push', router);
import * as sync_v2_history from './api/sync/v2/history';
createRouteFromModule(sync_v2_history, '/api/sync/v2/history', router);
import * as sync_v2_meta from './api/sync/v2/meta';
createRouteFromModule(sync_v2_meta, '/api/sync/v2/meta', router);
import * as sync_v2_pull from './api/sync/v2/pull';
createRouteFromModule(sync_v2_pull, '/api/sync/v2/pull', router);
import * as sync_v2_push from './api/sync/v2/push';
createRouteFromModule(sync_v2_push, '/api/sync/v2/push', router);
import * as sync_v2_resolve from './api/sync/v2/resolve';
createRouteFromModule(sync_v2_resolve, '/api/sync/v2/resolve', router);
import * as sync_v2_restore from './api/sync/v2/restore';
createRouteFromModule(sync_v2_restore, '/api/sync/v2/restore', router);

// === Tasks Routes ===
import * as tasks_create_session from './api/tasks/create-session';
createRouteFromModule(tasks_create_session, '/api/tasks/create-session', router);
import * as tasks_process from './api/tasks/process';
createRouteFromModule(tasks_process, '/api/tasks/process', router);
import * as tasks_scrape_job from './api/tasks/scrape-job';
createRouteFromModule(tasks_scrape_job, '/api/tasks/scrape-job', router);

// === Tempo Routes ===
import * as tempo_send_report from './api/tempo/send-report';
createRouteFromModule(tempo_send_report, '/api/tempo/send-report', router);

export { router };
