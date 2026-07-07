# Agent Conventions: Logging, Testing, Code Style, Patterns

## Logging - USE THE LOGGER, NOT console.\*

**ESLint enforces `no-console: error`** - Direct `console.*` calls will fail linting.

### Frontend (src/)

```typescript
import { logger } from '@/lib/logger';

// Use pre-defined namespaced loggers
logger.auth.info('User logged in', { email });
logger.auth.error('Login failed', error);

logger.onet.debug('API response', data);
logger.resume.warn('Parse issue', { field });
logger.laborMarket.info('Data fetched');
logger.billing.error('Payment failed', error);

// Or create custom namespace
const log = logger.create('MyFeature');
log.debug('Processing...');
log.info('Complete');
log.error('Failed', error);
```

**Available namespaces:** `auth`, `onet`, `resume`, `laborMarket`, `push`, `pwa`, `billing`, `backup`, `tasks`, `news`, `features`, `storage`, `api`

### Backend (functions/)

```typescript
import { authLog, onetLog, resumeLog, billingLog, tasksLog, createLogger } from '../lib/logger';

// Use pre-configured loggers
authLog.info('Token validated');
onetLog.error('API failed', error);
billingLog.warn('Subscription expiring');

// Or create custom logger
const log = createLogger('MyEndpoint');
log.info('Request received');
log.error('Processing failed', error);
```

### Log Levels

| Level   | Use Case                     | Production Visibility      |
| ------- | ---------------------------- | -------------------------- |
| `trace` | Ultra-verbose debugging      | Hidden                     |
| `debug` | Development debugging        | Hidden (unless debug mode) |
| `info`  | Success messages, milestones | Hidden                     |
| `warn`  | Recoverable issues           | **Visible**                |
| `error` | Failures, exceptions         | **Visible**                |

### Debug Mode (Production)

Users/developers can enable debug logging in production:

```javascript
// In browser console
localStorage.setItem('debug', 'true');
location.reload();

// Or via URL param (temporary)
// https://app.com?debug=true
```

### Production Build Behavior

Vite automatically strips `console.log/debug/trace/info` calls from production builds via a custom plugin in `vite.config.ts`. Only `console.warn` and `console.error` remain (but you should still use the logger).

---

## File Organization

```
src/
  components/
    tenure/          # Job search app components
    tempo/           # Brain dump app components
    papertrail/      # News aggregator components
    nurture/         # Relationship manager components
    common/          # Shared components
    pricing/         # Pricing/billing components
  lib/
    logger.ts        # Frontend logging utility
    auth.ts          # Auth utilities
    auth-context.tsx # Auth SolidJS context
  services/          # API clients (BLS, O*NET, etc.)
  schemas/           # Zod validation schemas
  theme/             # Theme configurations

functions/
  api/               # Cloudflare Pages Functions
    auth/            # Authentication endpoints
    billing/         # Stripe billing endpoints
    resume/          # Resume parsing/mutation
    tasks/           # Task processing
  lib/
    logger.ts        # Backend logging utility
    auth-middleware.ts
```

---

## Code Style

- **TypeScript**: Strict mode, explicit types for public APIs
- **Components**: Functional components with SolidJS primitives
- **State**: SolidJS signals and stores (NOT React hooks)
- **Styling**: Inline styles with design tokens, custom CSS classes
- **Formatting**: Prettier (auto-formatted on commit)

---

## Common Patterns

### SolidJS Reactivity (NOT React)

```typescript
// CORRECT - SolidJS
import { createSignal, createEffect } from 'solid-js';

const [count, setCount] = createSignal(0);
createEffect(() => console.log(count())); // Note: count() not count

// WRONG - React patterns
const [count, setCount] = useState(0); // NO useState
useEffect(() => {}, []); // NO useEffect
```

### API Calls with Auth

```typescript
import { authFetch } from '@/lib/auth';

const response = await authFetch('/api/resume/parse', {
  method: 'POST',
  body: JSON.stringify(data),
});
```

### Error Handling

```typescript
import { logger } from '@/lib/logger';

try {
  const result = await riskyOperation();
  logger.myFeature.info('Success', { result });
} catch (error) {
  logger.myFeature.error('Operation failed', error);
  // Handle gracefully - show user feedback
}
```

---

## Testing

**Full reference:** `docs/core/TESTING.md`

### Running Tests

```bash
# Watch mode (development)
pnpm test

# Single run (CI / pre-commit)
pnpm test:run

# With coverage
pnpm test:coverage

# Full validation (type-check + lint + format + tests + build)
pnpm validate
```

### Test Stack

| Tool             | Purpose                                             |
| ---------------- | --------------------------------------------------- |
| **Vitest**       | Unit / integration test runner (`vitest.config.ts`) |
| **jsdom**        | Browser environment simulation                      |
| **Cucumber BDD** | Acceptance tests (planned, `features/*.feature`)    |

### File Organization

- **Test files:** `src/test/*.test.ts` (one file per feature area, NOT per source file)
- **Test setup:** `src/test/setup.ts` (global mocks for localStorage, fetch, crypto)
- **Test data:** `src/test-data/*.json` (importable fixtures for manual QA and automated tests)

### Writing Tests

```typescript
import { describe, it, expect, vi, beforeEach } from 'vitest';

describe('Feature Area: Sub-concern', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.resetModules(); // CRITICAL for modules with cached state
  });

  it('should do the expected thing', async () => {
    // Arrange - set up localStorage state BEFORE importing modules
    localStorage.setItem('taco_session_token', 'valid-token');
    localStorage.setItem('taco_subscriptions', JSON.stringify(['sync']));

    // Act - dynamic import to get fresh module with clean cache
    const { canUseTenureSync } = await import('../lib/feature-gates');
    const result = canUseTenureSync();

    // Assert
    expect(result.allowed).toBe(true);
  });
});
```

### Key Rules

1. **Tests run in CI** on every push/PR to `main` or `staging` (`.github/workflows/ci.yml`)
2. **Tests run in `validate`** - `pnpm validate` includes `test:run` before build
3. **Use `vi.resetModules()`** when testing modules that cache state (feature-gates, stores)
4. **Test data doubles as manual QA fixtures** - JSON files in `src/test-data/` can be imported via the app's Settings sidebar

### Before committing

```bash
pnpm run validate
# Runs: type-check → lint → format:check → test:run → build
```

---

## Environment Variables

- **Local dev**: `.dev.vars` file (not committed)
- **Production**: Cloudflare Pages secrets
- **Pattern**: TEST/LIVE suffix for env-specific secrets

```typescript
// Code selects correct secret based on TACO_ENV
const secret = env.TACO_ENV === 'production' ? env.JWT_SECRET_PROD : env.JWT_SECRET_TEST;
```

---

## Database

- **D1 bindings**: `AUTH_DB`, `BILLING_DB`
- **Local dev**: SQLite via `--local` flag
- **Migrations**: `migrations/*.sql` (applied manually)
- **Seed test data**: `pnpm run db:seed`
- **Full reset**: `pnpm run db:reset`


## Do NOT

1. Use `console.log/warn/error` directly - use the logger
2. Use React hooks (`useState`, `useEffect`) - use SolidJS primitives
3. Destructure props in SolidJS components - breaks reactivity
4. Commit `.dev.vars` or secrets
5. Skip `pnpm run validate` before PRs
6. **Use emojis in code, UI labels, or component text** - keep the interface clean and professional

---
