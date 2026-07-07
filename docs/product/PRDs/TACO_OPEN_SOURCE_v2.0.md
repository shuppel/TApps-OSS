# TACo Apps Open Source Initiative v2.0

Combined PRD + Tech Spec

**Status**: In Progress  
**License**: MIT  
**Date**: July 2026  
**Author**: Thoughtful App Co.  

---

## PRD

### 1. Title & Overview

TACo Apps will become an open-source, self-hostable, local-first application platform released under the MIT license. The current proprietary monorepo will be split: a public `taco-apps` repository will contain the app platform, shared packages, and optional backend; a private repository will retain the marketing website, production secrets, and operational runbooks. The public repo will ship with path-based routing (replacing the broken subdomain architecture), a multi-router AI abstraction that lets users bring their own AI keys, and a hosted-service fallback for users who do not want to self-host.

### 2. User Stories

- **As an open-source contributor**, I want to clone a clean repo, run one install command, and start developing an app so that I can improve TACo without needing production credentials.
- **As a self-hoster**, I want to deploy TACo Apps on my own Cloudflare account using my own AI keys so that my data and AI spend stay under my control.
- **As a hosted free user**, I want to use Tempo or Tenure without configuring anything so that I can try the apps immediately.
- **As a hosted paid user**, I want sync, server-side AI, and verification so that I can use TACo across devices without managing keys.
- **As an AI-first user**, I want to plug in my OpenAI, Anthropic, Fireworks, OpenRouter, or LiteLLM keys and have AI calls run from my browser so that I pay my own provider directly.
- **As a TACo maintainer**, I want the hosted service to continue generating revenue from convenience features so that the open-source project can be funded.

### 3. Acceptance Criteria

- [ ] New public repo exists at `github.com/Thoughtful-App-Co/taco-apps` with MIT license, README, CONTRIBUTING, issue templates, and security policy.
- [ ] All apps are reachable from a unified SPA at `/tempo`, `/tenure`, `/echoprax`, `/brain-gate`, `/nurture`, `/papertrail`, `/celander`, `/justincase`, `/manifest`, `/lol`.
- [ ] Landing page no longer links to subdomains; it links to internal routes.
- [ ] Users can open **Settings → AI** and choose between **Hosted AI** and **Bring your own key**.
- [ ] BYO-AI supports direct providers (OpenAI, Anthropic, Fireworks, Google) and routers (OpenRouter, LiteLLM, any OpenAI-compatible endpoint).
- [ ] AI calls with BYO keys execute from the browser when the provider allows CORS.
- [ ] A thin `/api/ai/proxy` endpoint exists for providers that block browser CORS; the proxy does not store the user's key.
- [ ] When BYO-AI is configured, AI feature gates are unlocked without requiring a subscription.
- [ ] Self-hosted mode works without auth, sync, or billing; all local features are available.
- [ ] Hosted mode continues to provide auth, sync, and server-side AI fallback.
- [ ] No real secrets, database IDs, or production resource identifiers are present in the public repo.
- [ ] Self-hosting documentation enables a new contributor to deploy end-to-end in under an hour.
- [ ] `pnpm validate` passes in the new repo.

### 4. User Flow / UX

#### 4.1 New user on the hosted version

1. User visits `https://ta-co.ai` (marketing site, separate repo).
2. CTA links to `https://app.ta-co.ai/` (the unified SPA in this repo).
3. Landing page at `/` shows the app marketplace.
4. User clicks **Tempo** → navigates to `/tempo`.
5. Tempo loads immediately from local IndexedDB; no auth required.
6. User tries an AI feature → sees a nudge to either upgrade to hosted extras or configure BYO-AI in settings.
7. User opens **Settings → AI**, chooses **Use my own key**, picks OpenAI, pastes key, saves.
8. AI feature works; calls go directly from browser to `api.openai.com`.

#### 4.2 User configuring BYO-AI

1. User opens **Settings → AI Configuration**.
2. Selects mode: **Hosted** or **Bring your own key**.
3. If BYO:
   - Provider selector shows: OpenAI, Anthropic, Fireworks, Google, OpenRouter, LiteLLM, Custom OpenAI-compatible.
   - Base URL field pre-fills based on provider; editable for custom routers.
   - Model field pre-fills with a sensible default; editable.
   - API key field is masked and stored only in browser localStorage.
   - Test button sends a tiny completion to verify the key works.
4. On save, the key is validated and the app's AI router is switched to client-side.
5. All subsequent AI features use the configured provider.

#### 4.3 OSS user self-hosting

1. Contributor clones `taco-apps`.
2. Runs `pnpm install` and `pnpm db:setup`.
3. Runs `pnpm dev:apps` and opens `http://localhost:3002`.
4. All apps work locally; no backend needed.
5. To deploy, they follow `docs/SELF_HOSTING.md`, create D1 databases, replace placeholder IDs in `wrangler.toml`, and deploy Pages.
6. They configure BYO-AI in the deployed app and use their own provider keys.

#### 4.4 Contributor setting up dev environment

1. Clone repo, run `pnpm install`.
2. Copy `apps/app/.dev.vars.example` to `apps/app/.dev.vars` and add optional test keys.
3. Run `pnpm db:setup` to create local D1 databases.
4. Run `pnpm dev:apps`.
5. Navigate to `/tenure`, `/tempo`, etc. and make changes.

### 5. Business Logic

#### 5.1 AI routing decision tree

```
User triggers AI feature
│
├─ Is BYO-AI configured? ──Yes──┬─ Provider supports CORS? ──Yes──► Call provider directly from browser
│                                │
│                                └─ Provider blocks CORS? ──Yes──► Call /api/ai/proxy with user key
│
└─ No BYO-AI configured? ──Is hosted AI available? ──Yes──► Use server-side model registry + TACo's key
                              │
                              └─ No hosted AI? ──► Show "configure AI or upgrade" prompt
```

#### 5.2 Feature gating in OSS vs hosted mode

- **Local/self-hosted mode**: No auth, no subscription checks. AI features are gated only by whether a valid AI configuration exists.
- **Hosted mode, BYO-AI**: AI features unlocked for the configured app; no subscription required for AI because the user pays the provider.
- **Hosted mode, no BYO**: AI features require the corresponding app extras subscription (`tempo_extras`, `tenure_extras`, `echoprax_extras`, etc.).
- **Sync**: Always requires a hosted `sync` subscription or self-hosted backend with sync enabled.
- **Verification**: Hosted service can provide verification badges; self-hosted has no verification layer.

#### 5.3 Sync availability

- Local-only usage: sync disabled, data never leaves the device.
- Self-hosted with backend: sync can be enabled if the backend is configured.
- Hosted: sync is a paid subscription feature.

### 6. Error & Empty States

| Scenario | UX |
|----------|-----|
| No AI key configured | Inline nudge: "Add your AI key in Settings or use hosted AI." |
| AI key invalid | Test button shows red checkmark; API call shows "Invalid API key. Please check your provider settings." |
| AI provider down | Show offline banner, retry button, and option to switch provider. |
| Provider CORS block | Automatic fallback to `/api/ai/proxy` if backend exists; otherwise show "Provider does not allow browser requests. Use a CORS-friendly provider or self-host with the proxy." |
| Sync unavailable in OSS mode | Subtle indicator: "Sync off — local-only mode." No blocking spinner. |
| App component lazy-load fails | Error boundary with "Try reloading" and link back to home. |
| Model not available on chosen provider | Show "Model not found on {provider}. Choose another model." |
| User switches BYO → hosted mid-session | Confirm: "Switching will use TACo's AI. Some features may require a subscription." |

### 7. Dependencies

- Existing monorepo packages (`taco-core`, `taco-ui`, `taco-auth`, `taco-sync`, `taco-wasm`, `taco-api-client`, `taco-config`) move into the new repo.
- New `@shared/ai` package (or `taco-ai`) for client-side AI routing.
- TanStack Solid Router for unified path-based routing.
- Cloudflare Pages Functions for optional AI proxy and backend.
- Vite for build and lazy loading.

### 8. Out of Scope

- The marketing website (`apps/www`) stays in the private repo.
- Production deployment runbooks, secrets reference, and Stripe live setup docs stay private.
- Existing user data and production databases are not migrated or exposed.
- Git history of the original private repo is not preserved in the public repo (fresh export).
- Mobile native apps (iOS/Android) are not part of this initiative.
- Rewriting the sync engine from scratch; the existing `TacoSyncEngine` is reused.
- Removing the existing subscription model for hosted users; it remains intact.

---

## Tech Spec

### 1. Title & Overview

Engineering plan for extracting TACo Apps into a public, MIT-licensed repository with path-based routing, client-side AI multi-router support, and an optional self-hosted backend.

### 2. Context & Motivation

The current monorepo mixes marketing, operational, and application code. The intended subdomain architecture (`tempo.ta-co.ai`, `tenure.ta-co.ai`) was never operational in production; instead, `apps/app` is a single SPA that only serves marketing pages, and individual apps are isolated Vite builds with no working route. The codebase also has a server-side AI abstraction but no user-controlled AI routing. Open-sourcing requires a clean boundary, a working routing strategy, and a flexible AI layer that aligns with the local-first philosophy.

### 3. Design Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| License | MIT | Permissive, encourages adoption and contribution. |
| Repo split | Fresh export of app platform to public repo; marketing + ops stay private | No risk of leaking secrets in git history; clean contributor onboarding. |
| Routing | Path-based unified SPA (`/tempo`, `/tenure`) | One Cloudflare Pages project, one domain, no broken subdomains. |
| AI architecture | Client-side primary with optional server proxy | Aligns with local-first; user's key never hits TACo server unless CORS proxy is used. |
| Multi-router | OpenRouter, LiteLLM, custom OpenAI-compatible endpoints + direct providers | Maximizes flexibility for self-hosters. |
| Hosted vs self-hosted | Dual mode: auto-detect backend availability | Same codebase runs local-only or with a backend. |
| Shared packages | Move all packages into public repo | Tight coupling makes separate publication premature. |
| Auth | Keep existing magic-link auth; make it optional for local-only mode | Self-hosters can enable auth/sync; local users don't need it. |

### 4. API / Interface Changes

#### 4.1 New `@shared/ai` package

Create `packages/taco-ai/src/`:

```typescript
// types.ts
export interface AIChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface AICompletionRequest {
  model: string;
  messages: AIChatMessage[];
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
  stream?: boolean;
}

export interface AICompletionResponse {
  content: string;
  usage?: {
    inputTokens: number;
    outputTokens: number;
  };
  model: string;
  finishReason?: string;
}

export interface AIProviderConfig {
  id: string;           // e.g. 'openai', 'anthropic', 'openrouter'
  displayName: string;
  baseUrl: string;
  apiKey: string;
  model: string;
  supportsCors: boolean;
  requiresProxy: boolean;
}

export type AIMode = 'hosted' | 'byo';

export interface AIUserConfig {
  mode: AIMode;
  byo?: AIProviderConfig;
}
```

```typescript
// router.ts
export interface AIClient {
  complete(request: AICompletionRequest): Promise<AICompletionResponse>;
  stream(request: AICompletionRequest, onChunk: (chunk: string, done: boolean) => void): Promise<AICompletionResponse>;
}

export function createAIClient(config: AIUserConfig, backendAvailable: boolean): AIClient;
export function getDefaultProviderConfig(providerId: string): AIProviderConfig;
export function listSupportedProviders(): AIProviderConfig[];
```

#### 4.2 New server-side proxy endpoint

`functions/api/ai/proxy.ts`:

```typescript
export async function onRequestPost(context: { request: Request; env: Env }) {
  // Expects: { provider, baseUrl, model, messages, temperature, maxTokens, apiKey }
  // Forwards request to provider's chat completions endpoint.
  // Returns response verbatim to the browser.
  // Does NOT store apiKey.
  // Rate-limited by IP using RATE_LIMIT KV.
}
```

#### 4.3 AI configuration schema

`packages/taco-core/src/schemas/ai.schema.ts`:

```typescript
import { z } from 'zod';

export const aiProviderConfigSchema = z.object({
  id: z.enum(['openai', 'anthropic', 'fireworks', 'google', 'openrouter', 'litellm', 'custom']),
  displayName: z.string(),
  baseUrl: z.string().url(),
  apiKey: z.string().min(1),
  model: z.string().min(1),
  supportsCors: z.boolean().default(true),
  requiresProxy: z.boolean().default(false),
});

export const aiUserConfigSchema = z.object({
  mode: z.enum(['hosted', 'byo']),
  byo: aiProviderConfigSchema.optional(),
});

export type AIProviderConfig = z.infer<typeof aiProviderConfigSchema>;
export type AIUserConfig = z.infer<typeof aiUserConfigSchema>;
```

#### 4.4 Modified `AuthProvider`

`packages/taco-auth/src/context.tsx`:

```typescript
export interface AuthProviderProps {
  apiBase?: string;
  selfHosted?: boolean; // if true, auth is optional and gates are relaxed
  children: JSX.Element;
}
```

When `selfHosted` is true, the provider does not redirect to login and feature gates default to unlocked for local-only features.

#### 4.5 Feature gate bypass

`packages/taco-auth/src/feature-gates.ts`:

```typescript
export function hasAIFeatureAccess(
  user: User | null,
  feature: FeatureName,
  aiConfig: AIUserConfig | null
): FeatureGateResult {
  if (aiConfig?.mode === 'byo' && isAIFeature(feature)) {
    return { allowed: true };
  }
  // existing subscription check
}
```

#### 4.6 New route tree

`apps/app/src/main.tsx` will be rewritten to include:

```typescript
const routes = [
  { path: '/', component: LandingPage },
  { path: '/pricing', component: PricingPage },
  { path: '/privacy', component: PrivacyPage },
  { path: '/terms', component: TermsPage },
  { path: '/support', component: SupportPage },
  { path: '/investors', component: InvestorsPage },
  { path: '/partners', component: PartnersPage },
  { path: '/settings', component: SettingsPage },
  { path: '/tempo/*', component: lazy(() => import('./apps/tempo/TempoApp')) },
  { path: '/tenure/*', component: lazy(() => import('./apps/tenure/TenureApp')) },
  { path: '/echoprax/*', component: lazy(() => import('./apps/echoprax/EchopraxApp')) },
  { path: '/brain-gate/*', component: lazy(() => import('./apps/brain-gate/BrainGateApp')) },
  { path: '/nurture/*', component: lazy(() => import('./apps/nurture/NurtureApp')) },
  { path: '/papertrail/*', component: lazy(() => import('./apps/papertrail/PaperTrailApp')) },
  { path: '/celander/*', component: lazy(() => import('./apps/celander/CelanderApp')) },
  { path: '/justincase/*', component: lazy(() => import('./apps/justincase/JustInCaseApp')) },
  { path: '/manifest/*', component: lazy(() => import('./apps/manifest/ManifestApp')) },
  { path: '/lol/*', component: lazy(() => import('./apps/lol/LoLApp')) },
];
```

Existing app components will be wrapped to render inside the unified shell and will use the shared `AuthProvider`.

### 5. Data Model

No D1 schema changes are required for open-sourcing. New localStorage schemas:

| Key | Schema | Purpose |
|-----|--------|---------|
| `taco_ai_config` | `AIUserConfig` | User's AI provider choice and keys |
| `taco_app_settings` | App-specific settings | Theme, defaults, AI provider per app |

Existing schemas remain unchanged:
- `taco_session_token`, `taco_user_cache` (auth)
- `taco_subscriptions` (feature gates)
- Domain-scoped sync paths (`tempo.*`, `tenure.*`, etc.)

### 6. Implementation Plan

#### Phase 1: Open Source Foundation

1. Create public repo skeleton in `/tmp/opencode/taco-apps-oss`.
2. Copy `apps/app/`, `apps/app/*`, `packages/`, `functions/`, `services/`, `workers/`, `migrations/`, `docs/` (excluding operations/seo/archive).
3. Remove private assets: `.git/`, `.claude/`, `.zap/`, `.dev.vars*`, `apps/www/`, `docs/operations/`, `docs/seo/`, `docs/judge-reports/`, `scripts/build-www-deploy.sh`, `scripts/production/`, `setup/setup-production.sh`.
4. Scrub real database IDs, KV IDs, and API base URLs from `wrangler.toml` files; replace with placeholders.
5. Add `LICENSE` (MIT), `README.md`, `CONTRIBUTING.md`, `SECURITY.md`, `.github/CODE_OF_CONDUCT.md`, issue templates, PR template.
6. Add `docs/SELF_HOSTING.md`.
7. Update `package.json` (remove www scripts, add license/repository), `pnpm-workspace.yaml` (remove `apps/www`), `.gitignore`.
8. Update `docs/README.md` to reflect open-source status and new doc structure.
9. Add `.dev.vars.example` files for `apps/app/` and `services/`.
10. Run `pnpm validate` and fix any issues caused by the repo split.

**Dependencies for next phase**: Phase 1 complete.

#### Phase 2: Path-Based Routing

1. Create new `apps/app/src/main.tsx` with TanStack Router route tree containing all apps as lazy-loaded routes.
2. Move existing `apps/app/tempo/src/main.tsx` logic into `apps/app/src/apps/tempo/TempoApp.tsx` with a route wrapper that preserves the existing Tempo router inside `/tempo/*`.
3. Repeat for `tenure`, `echoprax`, `brain-gate`, `nurture`, `papertrail`, `celander`, `justincase`, `manifest`, `lol`.
4. Update `apps/app/src/App.tsx` to remove `window.open(subdomain)` and use internal `<Link to="/tempo">` navigation.
5. Add an app registry in `packages/taco-core/src/utils/app-registry.ts` with metadata for each app.
6. Update `apps/app/src/components/Footer.tsx` to use internal routes.
7. Update `functions/[[path]].ts` SEO prerendering to recognize all new paths.
8. Update Vite alias resolution in `apps/app/vite.config.ts` so lazy-loaded app imports resolve correctly.
9. Add error boundaries for lazy-loaded app chunks.
10. Test navigation across all apps locally.

**Dependencies for next phase**: Phase 2 complete.

#### Phase 3: Multi-Router + BYO-AI

1. Create `packages/taco-ai/` package with `types.ts`, `router.ts`, `providers/`, `model-registry.ts`, and `config.ts`.
2. Implement direct provider clients: OpenAI, Anthropic, Fireworks, Google (using fetch).
3. Implement generic OpenAI-compatible client for OpenRouter, LiteLLM, and custom endpoints.
4. Add streaming support for providers that support it; degrade to non-streaming for others.
5. Create `packages/taco-core/src/schemas/ai.schema.ts` for config validation.
6. Add localStorage persistence for AI config in `packages/taco-ai/src/config.ts`.
7. Create `apps/app/src/components/settings/AISettings.tsx` UI for provider selection, key input, model selection, and test.
8. Add new route `/settings` to the unified router.
9. Create `functions/api/ai/proxy.ts` for CORS-blocked providers; add rate limiting.
10. Modify `packages/taco-auth/src/feature-gates.ts` to bypass AI subscription checks when BYO-AI is active.
11. Update existing AI call sites in `tempo` and `tenure` to use the new AI router instead of direct backend calls.
12. Add a backend availability check so the app knows whether to offer `/api/ai/proxy` fallback.
13. Add tests for provider selection, config validation, and proxy forwarding.

**Dependencies for next phase**: Phase 3 complete.

#### Phase 4: Hosted Service Integration

1. Keep existing auth, sync, and billing code intact.
2. Add `selfHosted` flag to `AuthProvider` and make it configurable at build time via `VITE_SELF_HOSTED` or runtime check.
3. Detect backend availability by calling `/api/health` at startup; if it fails, switch to local-only mode.
4. In local-only mode, disable sync UI and skip auth checks for AI features that have BYO config.
5. In hosted mode, preserve existing subscription gating for AI when no BYO config is set.
6. Ensure server-side AI model registry (`functions/lib/ai/`) remains the fallback for hosted users.
7. Add verification badge logic for hosted users (reuse existing subscription verification).
8. Add tests for dual-mode behavior.

**Dependencies for next phase**: Phase 4 complete.

#### Phase 5: Self-Hosting Documentation

1. Finalize `docs/SELF_HOSTING.md` with verified commands.
2. Add `scripts/setup-self-hosted.sh` to create D1 databases, KV namespaces, and R2 bucket.
3. Add `wrangler.toml.example` files if separate from the scrubbed ones.
4. Add GitHub Actions workflow for CI (lint, type-check, test, build) in the public repo.
5. Add a GitHub Actions workflow for release notes.
6. Verify a clean clone + install + build on a fresh machine.
7. Document how to keep the public repo in sync with the private repo for future TACo-developed features.
8. Tag `v2.0.0` and publish the public repo.

### 7. Error Handling & Edge Cases

| Case | Handling |
|------|----------|
| AI key invalid | Validate with a tiny test request on save; show specific error. Do not log the key. |
| AI provider returns 429 | Back off with exponential retry; show rate-limit message. |
| Provider CORS block | Use `/api/ai/proxy` if backend exists; otherwise guide user to CORS-friendly provider. |
| BYO config corrupt | Detect on read, clear to defaults, log schema error. |
| User switches AI mode mid-session | Re-instantiate AI client; show confirmation only if switching away from BYO. |
| Backend unavailable | App boots in local-only mode; sync and proxy disabled. |
| Lazy app chunk fails | Error boundary shows reload link; report chunk load error to console. |
| Feature gate bypass for BYO | Only bypass AI features; subscription still required for sync/backup. |
| Model not in registry | Allow custom model string for OpenAI-compatible routers. |
| Streaming unsupported | Degrade to non-streaming and emit the whole response as one chunk. |

### 8. Testing Strategy

| Type | Coverage |
|------|----------|
| Unit | AI provider selection, config Zod validation, feature gate bypass, app registry lookup. |
| Integration | Client-side AI call to each provider type, proxy endpoint forwarding, backend availability detection. |
| E2E | Landing → app → AI feature with BYO key; settings save and persist; offline mode. |
| Build | `pnpm validate` passes; all apps build in unified SPA; no circular deps. |
| Security | Gitleaks scan for secrets; no real IDs in repo; API keys not in logs. |

### 9. Observability

- **Client-side logs**: Use existing logger. Log AI provider name, request duration, success/failure, and error code. Never log the API key or full message content.
- **Server-side logs**: Log proxy endpoint usage, rate-limit hits, and hosted AI fallback usage. Log provider name and status, not user keys.
- **Metrics**: Track which providers users choose (anonymized) to guide future model defaults.
- **Alerts**: Alert on high proxy error rates or rate-limit saturation.

### 10. Security & Compliance

- **API keys**: User keys are stored in browser localStorage only. The server proxy receives the key in the `Authorization` header and forwards it without persistence.
- **Logs**: No API keys in logs, error messages, or analytics.
- **Rate limiting**: Proxy endpoint is rate-limited by IP using the existing `RATE_LIMIT` KV namespace.
- **CORS**: The proxy sends appropriate CORS headers for the app's origin.
- **Secrets scanning**: Use `.gitleaks.toml` and pre-commit hooks to prevent committed secrets.
- **Self-hosted mode**: No auth required; all local features available. Backend optional.
- **Hosted mode**: Existing auth, subscription, and data protection rules remain.

---

## Appendix: New Repo File Checklist

- [ ] `LICENSE` (MIT)
- [ ] `README.md`
- [ ] `CONTRIBUTING.md`
- [ ] `SECURITY.md`
- [ ] `.github/CODE_OF_CONDUCT.md`
- [ ] `.github/ISSUE_TEMPLATE/bug_report.yml`
- [ ] `.github/ISSUE_TEMPLATE/feature_request.yml`
- [ ] `.github/PULL_REQUEST_TEMPLATE.md`
- [ ] `docs/SELF_HOSTING.md`
- [ ] `docs/product/PRDs/TACO_OPEN_SOURCE_v2.0.md` (this file)
- [ ] `apps/app/.dev.vars.example`
- [ ] `services/.dev.vars.example`
- [ ] Scrubbed `wrangler.toml` files with placeholder IDs
