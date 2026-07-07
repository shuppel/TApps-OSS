# Changelog

All notable changes to TACo (Thoughtful App Co.) will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [1.2.4] - 2026-05-17

### Added

- **Unified sync notification API** — `notifyDataChanged(path, immediate)` replaces `notifyTenureDataChanged()` / `notifyTempoDataChanged()`
  - Single canonical API: one engine, one notify call, path parameter encodes the domain (`tenure.pipeline`, `tempo.sessions`, etc.)
  - 10 call sites migrated across Pipeline, Prepare, Tempo Queue, Sessions, Ledger, Debriefs, Profile, and Settings stores
  - Old shim functions still exist for backward compat but delegate to `notifyDataChanged` and are marked `@deprecated`
  - New architectural rule added to `AGENTS.md`: "Unified Sync: One Engine, One API"

### Fixed

- **"Resume Search" race condition** — Clicking "Resume Search" on dashboard was overwritten by auto-sync polling
  - Root cause: `notifyTenureDataChanged(false)` scheduled a 30-second debounced push; auto-sync poll (every 5s) pulled stale server data before push fired
  - Fix: Changed to `notifyDataChanged('tenure.pipeline', true)` for immediate push
  - Defense-in-depth: `callPull()` now skips applying server data to paths with pending local changes

## [1.3.2] - 2026-05-14

### Added

- **Tombstone support for deleted data** — Soft-delete with `deleted_at` timestamps prevents deleted tasks/jobs from resurrecting on sync
  - D1 schema: `deleted_at INTEGER` added to `sync_units` table
  - Server push endpoint marks deleted; pull endpoint includes tombstones
  - Client engine applies tombstones to local document on pull
  - 14 tombstone-specific tests (5 server + 9 client)
- **Engine file split** — 1,861-line `wasm-sync.ts` monolith split into 6 specialized modules
  - `sync-errors.ts` (106 lines) — HTTP status mapping
  - `sync-storage.ts` (364 lines) — IDB, WASM init, encryption
  - `sync-protocol.ts` (450 lines) — v2 API client
  - `sync-engine.ts` (940 lines) — `TacoSyncEngine` orchestration
  - `sync-bridge.ts` (102 lines) — Singleton management
  - `sync-reactivity.ts` (124 lines) — SolidJS hooks
- **Resume Wizard 2.0** — Gap qualification step before AI mutation
  - `RequirementQualificationView`: Yes/No/Add Detail inline checklist
  - `TrackChangesDiffView`: Per-change Accept/Reject/Edit with word-level redline diff
  - `EnrichmentSession` schema for tracking qualified gaps + strategy
- **Stored File Variants** — Upload PDF/DOCX/DOC/MD/TXT to resume repository
  - Metadata synced across devices; blobs local-only (10MB limit)
- **Backup & Restore UI** — Timeline layout with snapshot consolidation
  - `GET /api/sync/v2/history` — List last 20 versions
  - `POST /api/sync/v2/restore` — Restore from backup (new version)
- **Migration tracking scripts** — `check-migrations.sh`, `apply-migration.sh`, `dump-schema.sh`

### Changed

- **Date serialization** — 111 `z.date()` → `zDate` replacements across 5 schema files
  - Prevents sync validation failures from ISO string rejection
  - `zDate` accepts Date OR ISO string via `z.preprocess`
- **Dead code removal** — 1,393 lines deleted
  - `SyncManager.ts` (1,393 lines) — no consumers after shim rewrite
  - `InitialSyncOverlay.tsx` (215 lines)
  - `sync-initial-sync.test.ts` (475 lines)
  - `solidjs-storage.ts` (353 lines)

### Fixed

- **Store module-load race condition** — `pipeline/store.ts`, `prosper/store.ts`, `apply/store.ts` loaded data from `localStorage` at module-import time before `TacoSyncEngine` was initialized
  - Store starts with empty state at module level; `onEngineReady()` callback loads real data after engine `init()` completes
  - `reloadFromStorage()` merges engine data with local store data (newer `updatedAt` wins per card)
  - Persistence effects guarded by `_isDataLoaded` — no empty-data writes before first load
  - Same fix applied to: `notification-interactions.ts`, `credits.store.ts`
- **`engine-solidjs-storage.ts` localStorage fallback removed** — Reading/writing before engine init no longer falls back to `localStorage`
  - Previous behavior created divergent dual source of truth (IDB vs localStorage)
  - Store must wait for `onEngineReady()`; write returns default, read drops silently
- **`TenureApp.tsx` premature reload removed** — Removed `import('./pipeline/store').then(({ reloadFromStorage }))` that triggered before engine was ready

---

## [1.3.1] - 2026-05-07

### Added

- **SyncStatusBar redesign** — Replaced jarring slide-in/flash animation with ambient, subtle indicators
  - Aurora border shimmer (4s cycle) for syncing state — a slow, dreamy gradient that catches peripheral vision without demanding attention
  - Gentle dot "breathing" glow (2.4s cycle) — glow expands/fades, dot itself never snaps in size
  - Slow heartbeat (3s cycle) for error/conflict — single gentle pulse, enough to signal attention needed without alarm
  - Smooth color transitions (0.5s) between states — no more flashing when sync → error → conflict
  - Always-in-DOM opacity fade (never remounts) — eliminates the entrance-animation replay bug
- **Anonymous user engine initialization** — `AuthProvider` now eagerly creates a `TacoSyncEngine` for all users, even when not logged in
  - Anonymous users get `anon-{deviceId}` as userId; data persists to IDB and syncs on login
  - `updateUserId()` transitions engine identity on auth state change (anon → authenticated)
  - Fixes critical data-loss bug where anonymous users silently dropped all task/ledger data
- **CI/CD WASM build pipeline** — GitHub Actions now builds `wasm/crates/*` on every push instead of committing compiled artifacts
  - `build-wasm` job installs Rust stable + wasm-pack, caches dependencies, uploads `wasm/pkg/` artifact
  - `test` and `deploy` jobs download artifact before running — no more stale `.wasm` binaries in repo
  - `build.sh` auto-detects gcc vs clang, continues on per-crate failure, removes `-C lto=fat` conflict
  - All crates have `wasm-opt = false` in `[package.metadata.wasm-pack.profile.release]` to avoid bulk-memory errors
- **D1 migration tracking scripts** — Prevent "no such table" staging errors
  - `scripts/check-migrations.sh` — shows applied vs pending per environment
  - `scripts/apply-migration.sh` — applies + records a single migration
  - `scripts/dump-schema.sh` — dumps all CREATE TABLE/INDEX statements
  - `migrations/0000_migrations_tracking.sql` — bootstrap tracking table
  - `functions/api/sync/v2/meta.ts` — better 500 diagnostics: "Sync tables not found. Run migration 0018..."

### Changed

- **Gitignore compiled WASM artifacts** — `wasm/pkg/` and `public/wasm/pkg/` removed from git tracking
  - `DEVELOPER_SETUP.md` updated with Step 6: "Build WASM Crates (First-Time Setup)"
  - Prevents dirty `git status` after local builds and 150KB+ binary bloat in diffs

### Fixed

- **Engine initialization race condition** — `getSharedEngineState()` created signals at module-load time; if `SyncStatusBar` mounted before `AuthProvider` finished init, `isEnabled` stayed `false` forever
  - Added `onEngineCreated()` callback system — hooks subscribe reactively even if mounted before engine exists
- **Offline state transition** — `handleOffline()` now calls `setState('offline')` so UI can react; `handleOnline()` transitions `offline` → `idle` before triggering sync
- **IDB `keyPath` bug** — `createObjectStore('sync_documents', { keyPath: 'userId' })` failed because `TacoDocument` has `header.userId`, not root `userId`
  - Fix: Removed `keyPath`; pass key explicitly to `store.put(doc, doc.header.userId)`
- **`pendingChanges` state lag** — `SyncState.pendingChanges` was only updated during sync cycle, not after `write()`/`delete()`
  - Fix: Added `refreshPendingState()` call in `write()` and `delete()`
- **`fake-indexeddb` for tests** — jsdom environment has no IndexedDB; added `fake-indexeddb@6.2.5` as devDependency and auto-import in `src/test/setup.ts`

---

## [1.3.0] - 2026-05-05

### Added

- **WASM unified sync engine (`taco-sync`)** — Single engine replaces dual `SyncManager` instances
  - Storage: IndexedDB via WASM `IdbBackend` (single `taco_sync_v1` object store)
  - Diff: WASM `DiffEngine` (Rust LCS, ~5–10× faster than JS)
  - Merge: WASM `SyncEngine` three-way merge with strategy selection (`LocalWins`, `RemoteWins`, `Merge`, `TimestampWins`)
  - Protocol: v2 API endpoints (`POST /api/sync/v2/{meta,pull,push,resolve}`)
  - Reactivity: SolidJS signals, lazy-created on first subscription
- **Three-way merge wired to `resolveConflict('merge')`** — Loads base snapshot → pulls remote → calls `SyncEngine.merge_js(base, local, remote)` → applies merged result
- **Document-level encryption for unified engine** — `loadDocumentFromIdb()` decrypts AES-GCM envelope with `getMasterKey()`; `saveDocumentToIdb()` encrypts before write; snapshots encrypted too
- **Client + server integration tests** — 19 client tests (pressure, offline/online, IDB persistence, reactive bridge) + 25 server tests (meta/pull/push/resolve/auth/CORS)
- **Store migration to `engine.write()`** — All Tempo and Tenure stores migrated from localStorage to unified engine
  - Tempo: sessions, queue, ledger, brain-dump, active-session, debriefs, your-tempo, settings, profile, API config, break analytics, threat aggregation
  - Tenure: pipeline applications, assessments, search, prepare (master resume, variants, wizard, job targets, comparison sessions, stored files)
- **Offline indicator UI** — `SyncStatusBar` global floating capsule + `OfflineIndicator`
  - Shows syncing, offline+queued, error+retry, conflict+resolve, idle+pending
  - Dedup: only shows offline when queued changes exist; plain offline handled by `OfflineIndicator`

### Changed

- **D1 schema for sync v2** — `migrations/0018_sync_schema.sql` creates `sync_documents`, `sync_units`, `sync_devices` tables
  - Unit-based metadata: `path`, `version`, `checksum`, `modified_at`
  - Document-level versioning with `schema_version` field

### Fixed

- **Anonymous user data loss** — `AuthProvider` only initialized engine for logged-in users; anonymous users got `engine = null`, causing `EngineStorageService.save()` to silently drop data
  - Fix: AuthProvider initializes engine for ALL users with `anon-{deviceId}` as userId
- **WASM 404 on staging** — `wasm-pack build` was never run for `taco-sync`; browser 404'd `/wasm/pkg/taco-sync/index.js`
  - Fix: CI now builds all crates; `build.sh` handles hyphen→underscore in `index.js` imports

---

## [1.2.2] - 2026-05-04

### Added

- **ResumeBuilderHub mobile redesign** — Resume Optimizer dashboard cards redesigned for mobile-first UX
  - Edge-to-edge flat cards with bottom-border separators (matches editor card style)
  - 2-column 1:3 ratio interior layout: icon+score left (~25%), details right (~75%)
  - Icon and section name on same row; AI badge positioned top-right
  - Interactive info tooltip next to score — tap to toggle or hover to reveal improvement recommendations
  - Full-width status banner badge (`Needs work`, `Good`, `Best-in-class`)
- **ResponsiveText token system** — All `ResumeBuilderHub` typography now uses `ResponsiveText` from `@/components/common/grid` with `mobileTokens` font-size/weight/line-height scale. Eliminates ~30 inline `font-size` declarations.
- **Accessibility improvements**
  - Progress bars have `role="progressbar"` with `aria-valuenow`, `aria-valuemin`, `aria-valuemax`
  - Score ring has `role="img"` with descriptive `aria-label`
  - Tips carousel pauses on hover/focus (WCAG 2.2.2 Pause, Stop, Hide compliance)
  - Dot navigation converted from `<div>` to `<button>` with `aria-label`
  - Eliminated nested interactive elements (card `onClick` + button) — button is sole interactive element per card
- **Container safe-area support** — Root layout uses `<Container maxWidth="xl" safeArea gutterMobile="0">` for true edge-to-edge cards with safe-area-aware outer padding

### Changed

- **Spacing standardization** — All gaps, paddings, and margins in `ResumeBuilderHub` now use `mobileTokens.spacing` tokens (`xs`, `sm`, `md`, `lg`, `xl`). Replaces arbitrary pixel values (`6px`, `10px`, `14px`, etc.).
- **Touch targets** — All action buttons enforce `min-height: mobileTokens.touchTargets.minimum` (48px) per WCAG 2.1 AAA.
- **Status color documentation** — Hardcoded semantic status colors (`#9CA3AF`, `#F59E0B`, `#3B82F6`, `#10B981`) annotated as resume-status semantic colors, not theme tokens.
- **Mobile gamification layout** — Badges + Tips carousel now uses `Grid columns={1} columnsMd={2}` with responsive padding instead of `Row flex-wrap`.

### Fixed

- **Nested interactive violation** — Card `<div>` had `onClick` while also containing `<button>` children. Card `onClick` removed; action button is now the only interactive element.
- **MutationProgress import path** — Fixed broken `../../../lib/use-mobile` import to `../../lib/use-mobile`.

### Internal

- `ResumeBuilderHub.tsx` imports `Container`, `ResponsiveText`, `Spacer` from `@/components/common/grid` and `mobileTokens` from `@/theme/mobile-tokens`.
- Removed 6 accidentally-committed temporary Python color-fix scripts.

## [1.2.0] - 2026-04-24

### Added

- **Async `SyncManager<T>` callbacks** - `GetDataCallback<T>` and `SetDataCallback<T>` now accept `MaybePromise<T>`, enabling data providers to be either synchronous (localStorage) or asynchronous (IndexedDB). All six internal callsites await the callback result. Public `useTenureSync()` / `useTempoSync()` hook APIs are unchanged.
- **Tenure Prepare data in IndexedDB** - The 5 Prepare storage keys (`masterResume`, `variants`, `wizard`, `currentVariant`, `mutationHistory`) now live in the `tenure:prepare:data` IndexedDB store, synced via the async SyncManager.
- **`createEncryptedIdbStore<T>()`** - Field-level encryption wrapper for any `IdbStore<T>` at `src/lib/storage/encrypted-idb.ts`. Reuses existing AES-GCM primitives from `src/lib/crypto/`. Sensitive PII fields in `masterResume` (contact email/phone/address, summary, rawText) are encrypted at rest when the user has configured encryption.
- **Forward migration utility** - `runPrepareIdbMigrationIfNeeded()` at `src/lib/storage/migrate-prepare-to-idb.ts`. Runs once on first boot, uses per-key `updatedAt` merge, writes timestamped backups to localStorage, guarded by `tenure_v1_2_0_migration_completed` flag. Idempotent and non-destructive.
- **BroadcastChannel cross-tab sync for IDB** - `taco-sync-tenure` channel carries `DATA_CHANGED` messages so other tabs re-read IDB when data changes. Replaces the synthetic `storage` event path for IDB-backed data.
- **In-memory sync snapshot** - `SyncManager._lastSnapshot` refreshed after every successful push/pull. Beacon path (`pushWithBeacon` during `beforeunload`) uses the snapshot instead of awaiting IDB, which is unsafe during unload.
- **DevTools migration helpers** - `window.TACo.migration.inspect()` (non-destructive diagnostic report) and `window.TACo.migration.restore(key)` (restore a single Prepare key from its pre-v1.2.0 backup).
- **IDB layer hardening** - `createStore()` auto-awaits `initIdb()` on every op. `isIdbAvailable()` and `isPrivateBrowsing()` fixed to probe against `RepositoryMeta` (always registered) instead of a non-existent test store. `isRepositoryAvailable()` now awaits `initIdb()` explicitly.
- **24 new tests** - 12 migration scenarios + 12 encrypted-IDB wrapper contract tests. Total test count: 423 (up from 399).

### Changed

- **6 Prepare component imports** - `ParseReviewPanel`, `ResumeUploader`, `SkillsViewer`, `RepositoryView`, `prosper/DashboardView`, and `prosper/YourWorthView` (transitively) now import `prepareStore` from the IDB-backed `store-idb.ts`. Eliminates the dual-store data-divergence bug.
- **`mutationActions` ported to IDB store** - `applyMutationToMaster` and `createVariantFromMutation` now mutate the IDB-backed reactive state; writes persist to IDB via the same auto-save effect as manual edits.
- **`isLocalDataEmpty()` is now async** - Awaits the (potentially IDB-backed) data provider. All three callers (`checkAndSync`, push conflict handler, `resolveConflict`) updated to await.

### Fixed

- **Prepare edit → save → UI doesn't update** - The dual-store race where `PrepareApp` wrote to IDB but display components (`ParseReviewPanel`, etc.) read from localStorage is resolved. All components now read the same reactive store.
- **Encryption regression** - Master resume PII (contact email/phone/address, summary, rawText) is encrypted at rest in IDB when encryption is configured. Pre-v1.2.0, the IDB path bypassed encryption entirely.
- **IDB enum values that would throw on first use** - Removed 6 unused `IdbStoreName` values (`TenurePipelineData`, `TenureProsperData`, `TenureAssessmentData`, `TempoSessionData`, `TempoQueueData`, `TempoLedgerData`) that were declared but never registered in `initIdb()`.
- **Broken availability helpers** - `isIdbAvailable()` and `isPrivateBrowsing()` now return correct results. Previously both probed a `__test__` store that was never created, so `isIdbAvailable()` effectively always returned false and `isPrivateBrowsing()` always returned true.
- **Synthetic `StorageEvent` not firing for IDB data** - Cross-tab Prepare updates now propagate via BroadcastChannel. IDB writes do not fire native `storage` events, so the legacy path was silently failing for IDB-backed data.

### Removed

- **Legacy `src/components/tenure/prepare/store.ts`** - The localStorage-backed Prepare store (884 LOC). All consumers migrated to `store-idb.ts`.
- **`src/lib/sync/engines/AppendLogEngine.ts`** - Unused engine (455 LOC). Zero production consumers. Restorable from git history if a future feature needs it.
- **`src/lib/sync/engines/EntityCrudEngine.ts`** - Unused engine (647 LOC). Same rationale.
- **6 unused `IdbStoreName` enum values** - See Fixed above.

### Internal

- Added shared `src/lib/crypto/field-encryption.ts` (`encryptFields`, `decryptFields`, `containsEncryptedPayloads`) and refactored `encrypted-storage.service.ts` to import from it. Same logic now powers both the localStorage and IndexedDB encryption paths.
- Added `storage: 'localStorage' | 'indexeddb'` discriminator to `SensitiveFieldConfig`. `tenure_prepare_master_resume` config points at IDB (`TenurePrepareData` store, key `masterResume`).
- `tenure-sync.ts` `getTenureData` and `setTenureData` are now async. Hybrid provider: 5 Prepare keys → IndexedDB, remaining 16 keys → localStorage (unchanged). Parallel IDB reads via `Promise.all`.
- `setTenureData` fires both the legacy synthetic `StorageEvent` and a BroadcastChannel `DATA_CHANGED` message during the v1.2.0 migration window. The `StorageEvent` path will be removed in v1.2.5 once all Tenure data lives in IDB.

### Developer Notes

- Subsequent releases (v1.2.3, v1.2.4) will migrate additional domains (Pipeline, Prosper, Discover, Apply, then Tempo) to IDB following the same async-provider pattern.
- v1.2.5 will remove the `*_pre_v1_2_0_backup` localStorage keys after the 90-day monitoring window.
- Pre-existing type/lint errors in `ExperienceBulletWizard.tsx`, `PrepareApp.tsx`, and `prepare/index.ts` (`SummaryEditorProps`) are NOT related to v1.2.0 and remain unchanged. Tracked separately.

### Documentation

- **`docs/core/archive/IDB_MIGRATION_PLAN_v1.2.0.md`** - Full design document (written before implementation). 682 lines covering architecture, decisions, execution plan, risks.
- **`docs/core/IDB_MIGRATION_PROGRESS.md`** - Resumable turn-by-turn execution log. 8-item definition of done for production verification.
- **`docs/product/releases/archive/RELEASE_v1.2.0.md`** - This release's user-facing notes.
- **`AGENTS.md`** - User Data Protection section updated: 5 Prepare keys marked as migrated to IDB; legacy "localStorage bridge" footnote removed.
- **`docs/core/SYNC_ARCHITECTURE.md`** - Prepended with v1.2.0 amendment documenting the hybrid IDB+localStorage provider architecture. Full rewrite deferred until more domains migrate.

---

## [1.1.2] - 2026-04-11

### Added

- **Tempo Mobile Session View** - Complete mobile session experience overhaul
  - Three-tab interface: Dashboard, Calendar, and Timeline
  - Collapsible timer with fullscreen expand mode
  - Vertical timeline connector with clickable status nodes
  - Touch-optimized interactions with 48px minimum targets

- **Portal Modal Rendering** - All modals now render via SolidJS Portal
  - EditTaskModal, MobileAddTaskForm, ZenBreakScreen, ViewTaskModal
  - Fixes z-index issues and clipping on mobile devices
  - Modals always render above all other UI layers

### Changed

- **SEO Improvements** - Comprehensive domain consistency and prerendering
  - Canonical URL fixes across all pages
  - Improved meta tag generation in `src/lib/seo/meta.ts`
  - Updated sitemap.xml and robots.txt
  - Better prerender configuration for static generation

- **Text Truncation** - Changed from middle to end truncation
  - FrogTaskCard and ResponsiveTitle now use end truncation
  - Prevents unreadable titles like "Updat...ling"

### Fixed

- **Tempo**: Queue badge count now shows overdue tasks only (was showing all pending)
- **Tempo**: Zen break screen now renders true fullscreen via Portal
- **Tempo**: All modals properly escape parent stacking contexts
- **Build**: Removed stale solid-phosphor references from vite.config.ts

---

## [1.1.0] - 2026-04-09

### Added

- **Apply Module** (Tenure) - Agentic job application system with portal scanning and job evaluation
  - Gated behind `VITE_FEATURE_APPLY` environment variable (disabled by default for v1.1.0)
  - Requires Tenure Extras or TACo Club subscription
  - Features: Job scanner, 6-block evaluation, batch application tracking

### Fixed

- **Tenure**: Fix ellipsis menu clipping on JOB PIPELINE (Prospect) mobile view
  - Menu now renders via Portal to avoid overflow:hidden clipping from parent containers
  - Position is dynamically calculated based on button location
  - Properly handles window resize and scroll events

---

## [1.0.1] - 2026-04-02

### Security

- **Pricing**: Prevent TACo Club exploit - monthly club members can no longer purchase annual extras to get 75% discount on yearly billing
- **Dependencies**: Fixed 20+ security vulnerabilities across dependency tree
  - rollup: Arbitrary File Write via Path Traversal (CVE-2025-XXXX) [High]
  - lodash: Code Injection via `_.template` (CVE-2024-XXXX) [High]
  - flatted: Prototype Pollution via `parse()` (CVE-2025-XXXX) [High]
  - underscore: unlimited recursion DoS (CVE-2025-XXXX) [High]
  - serialize-javascript: RCE via RegExp.flags (CVE-2024-XXXX) [High]
  - dompurify: mutation-XSS (CVE-2025-XXXX) [Moderate]
  - picomatch: ReDoS via extglob quantifiers (CVE-2025-XXXX) [High]
  - wrangler/undici: WebSocket and HTTP smuggling issues [High]
  - xmldom: XML injection via unsafe CDATA [High]
  - brace-expansion: process hang/memory exhaustion [Moderate]
  - bn.js: infinite loop [Moderate]
  - ajv: ReDoS when using `$data` option [Moderate]

### Changed

- **Pricing**: Celander Extras completely hidden (not available for purchase yet)
- **Pricing**: Fixed Tempo pricing display bug - monthly was showing $12 instead of $16 in cart
- **Pricing**: Fixed Tenure pricing display bug - corrected monthly/annual prices in cart

---

## [1.0.0] - 2026-04-01

### Production Release

First stable production release of TACo (Thoughtful App Co.) at thoughtfulapp.co.

### Added

- Celander scheduling platform with booking links and asymmetric multiplayer coordination
- Settings sidebar with cross-app configuration
- DevSeed tool for demo data generation
- Celander Extras subscription tier with SMS/email notifications and custom branding

### Changed

- Domain consolidated to thoughtfulapp.co
- Beta markers removed from all apps
- Version display updated across UI
- Upgraded to Vite 7.0.0

### Fixed

- Circular dependency in Tenure loading
- Icon rendering with custom SVG components replacing solid-phosphor

---

## [0.1.0-beta] - 2026-01-XX

### 🎉 First Official Beta Release - "First Light"

This release marks the first feature-complete beta of **Tenure**, the career intelligence platform. All core modules (Discover, Prepare, Prospect, Prosper) are fully functional and production-ready.

### Added

#### Discover - Self-Assessment Suite

- **RIASEC Holland Code Assessment** - 60-question I/O psychology career aptitude test
- **OCEAN Big Five Personality Assessment** - Comprehensive personality inventory with percentile scoring
- **Jungian Cognitive Function Assessment** - MBTI-style personality typing with 16 types
- **Extended Profile Report** - Unified report combining all three assessments with career recommendations
- **Assessment History** - Track multiple assessment completions with date stamps and re-test capability

#### Prepare - Resume Intelligence

- **PDF/DOCX Resume Parsing** - Smart extraction of work history, education, and skills from uploaded resumes
- **Master Resume Storage** - Centralized source-of-truth resume with structured data model
- **AI-Powered Resume Mutation** - Claude Sonnet 4 integration for tailoring resumes to specific job descriptions
- **Cover Letter Generation** - Job-aware cover letter creation with company research integration
- **Resume Variant Repository** - Save and manage multiple customized resume versions
- **Job Title Mode Selector** - Toggle between exact role match and flexible skill-based positioning

#### Prospect - Application Pipeline

- **8-Stage Kanban Pipeline** - Drag-and-drop job tracking (Saved → Applied → Phone → Technical → Onsite → Offer → Rejected/Withdrawn)
- **Dashboard with Analytics** - Real-time stats, conversion metrics, and application velocity tracking
- **Sankey Flow Visualization** - Visual pipeline flow showing drop-off points and conversion rates
- **Aging Alerts** - Configurable stale application detection with batch action suggestions
- **Bulk Actions** - Archive, status update, and delete operations across multiple applications
- **CSV Import/Export** - Import from spreadsheets with field mapping; export with customizable columns
- **Notification Center** - In-app alerts for aging applications and interview reminders
- **Archive System** - Show/hide rejected applications while preserving historical data

#### Prosper - Career Journal

- **Quarterly Check-Ins** - Structured reflection prompts with mood tracking and satisfaction scoring
- **Accomplishment Logging** - Capture wins with quantifiable metrics, tags, and resume export readiness
- **Salary History Tracking** - Per-year salary entry with base + bonus + equity breakdown
- **Salary Range Quick-Fill** - Interpolate salary growth from start → current salary
- **360 Review Cycles** - Create review periods, collect self-reviews and external feedback
- **Accolades Collection** - Capture and categorize positive feedback from peers and managers
- **Salary Growth Chart** - Visualization of compensation over time

#### Infrastructure

- **Progressive Web App (PWA)** - Offline-first architecture with install-to-home-screen capability
- **localStorage Persistence** - Privacy-first client-side data storage with automatic save
- **Emergency Data Export** - One-click JSON export for backup and disaster recovery
- **7 Theme System** - Liquid, Brutalist, Biophilic, Maximalist, Daylight, Zen Touch, Papermorphic
- **Responsive Design** - Mobile, tablet, and desktop-optimized layouts
- **Font System** - Custom typography with Playfair Display, Space Grotesk, and Geist Mono

### Changed

- Reorganized feature documentation into `/docs/tenure/features/v1/` (shipped) and `/docs/tenure/features/v2/` (deferred)
- Feature-gated BLS market comparison (infrastructure complete, requires SOC code mapping)

### Deferred to v2

- **Market Salary Comparison** - BLS wage percentile overlay (chart infrastructure complete, SOC mapping needed)
- **Career Matching** - Personality-based job recommendations (marked as future roadmap)
- **SOC Code Auto-Detection** - Automatic job title → occupation code mapping

### Technical

- **Framework:** SolidJS 1.8.0
- **Language:** TypeScript 5.3.0
- **Validation:** Zod 3.25.76
- **Charts:** D3 7.9.0
- **AI:** Claude Sonnet 4 via Anthropic SDK 0.71.0
- **Build:** Vite 5.0.0
- **PWA:** vite-plugin-pwa 1.2.0
- **Hosting:** Cloudflare Pages + Functions

### Fixed

- BLS API integration stability improvements
- Resume parsing edge cases for non-standard formats
- Kanban drag-and-drop performance on large pipelines
- Theme persistence across module navigation

### Known Limitations

- No cloud sync (all data is client-side by design for privacy)
- No cross-device synchronization
- No authentication system (MVP deliberate choice)
- Export formats limited to JSON (no direct PDF resume export)
- Labor market data is US-centric (O\*NET and BLS)

### Security

- Client-side encryption for sensitive data (planned for v2)
- No external tracking or analytics
- Privacy-first design with all data stored locally

---

## [Unreleased]

### Planned for v2

- BLS market salary comparison with SOC code integration
- Career matching recommendations based on personality assessments
- Multi-device sync (requires authentication system)
- Enhanced labor market analytics
- PDF resume export
- International labor market data (Eurostat for EU)

---

**Legend:**

- ✅ Shipped in this release
- ⏸️ Deferred to v2
- 🚧 In progress
- 📋 Planned

For detailed feature documentation, see `/docs/tenure/features/v1/FEATURE_MANIFEST.md`
