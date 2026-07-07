# Testing Guide

How we write, organize, run, and maintain tests in TACo.

---

## Stack

| Tool             | Purpose                                    | Config                            |
| ---------------- | ------------------------------------------ | --------------------------------- |
| **Vitest**       | Unit / integration test runner             | `vitest.config.ts`                |
| **Vitest**       | API/Functions test runner                  | `vitest.config.functions.ts`      |
| **jsdom**        | Browser environment simulation             | via Vitest `environment: 'jsdom'` |
| **Cucumber BDD** | Behavior-driven acceptance tests (planned) | `features/*.feature`              |

---

## Quick Reference

```bash
# ============ FRONTEND TESTS ============
# Run tests in watch mode (development)
pnpm test

# Run tests once (CI / pre-commit)
pnpm test:run

# Run with coverage report
pnpm test:coverage

# Run a specific test file
pnpm test:run src/test/sync.test.ts

# ============ API TESTS ============
# Run API tests in watch mode
pnpm test:api

# Run API tests once (CI)
pnpm test:api:run

# Run a specific API test file
pnpm test:api:run functions/test/api/feedback-api.test.ts

# ============ ALL TESTS ============
# Run both frontend and API tests
pnpm test:all

# Full validation (includes all tests)
pnpm validate
```

---

## File Structure

```
src/
  test/
    setup.ts              # Global test setup (localStorage, fetch, crypto mocks)
    sync.test.ts          # Sync system tests (feature gates, SyncManager, export/import)
    [feature].test.ts     # Future: one file per feature area
  test-data/
    prospect.json         # Importable test fixtures for /tenure/prospect
    prepare.json          # Importable test fixtures for /tenure/prepare
    prosper.json          # Importable test fixtures for /tenure/prosper

functions/
  test/
    setup.ts              # API test setup (Web Crypto API mocks)
    mocks/
      d1.ts               # In-memory D1 database mock
      auth.ts             # JWT generation and test user helpers
      resend.ts           # Email service mock (captures sent emails)
    fixtures/
      feedback-requests.ts # Test data for feedback API
    api/
      feedback-api.test.ts      # Feedback API tests (46 tests)
      labor-market-api.test.ts  # Labor Market API tests (17 tests)

vitest.config.ts              # Frontend Vitest configuration
vitest.config.functions.ts    # API Vitest configuration

features/                 # Future: Cucumber BDD feature files
  sync.feature
  export-import.feature
```

---

## Writing Tests

### Conventions

1. **One test file per feature area**, not per source file. Group related behavior together.
2. **Test files go in `src/test/`**, not next to source files. Keeps the `src/` tree clean.
3. **Test data goes in `src/test-data/`** as JSON fixtures. These are also importable from the browser console for manual QA.
4. **Use `describe` blocks** to group by feature area, then by sub-concern.
5. **Use `vi.resetModules()`** in `beforeEach` when testing modules that cache state (feature-gates, stores).

### Naming

```
src/test/sync.test.ts       # Sync system (SyncManager, feature gates, export/import)
src/test/auth.test.ts        # Authentication flows
src/test/pipeline.test.ts    # Pipeline store operations
src/test/prepare.test.ts     # Prepare store operations
src/test/prosper.test.ts     # Prosper store operations
```

### Test Structure

```typescript
import { describe, it, expect, vi, beforeEach } from 'vitest';

describe('Feature Area: Sub-concern', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.resetModules();
  });

  it('should do the expected thing', async () => {
    // Arrange
    localStorage.setItem('taco_session_token', 'valid-token');

    // Act
    const { canUseTenureSync } = await import('../lib/feature-gates');
    const result = canUseTenureSync();

    // Assert
    expect(result.allowed).toBe(false);
  });
});
```

### Mocked Browser APIs

The global setup (`src/test/setup.ts`) provides:

| API                                           | Mock Behavior                          |
| --------------------------------------------- | -------------------------------------- |
| `localStorage`                                | In-memory store, cleared between tests |
| `fetch`                                       | `vi.fn()` - stub per test as needed    |
| `crypto.randomUUID()`                         | Returns `test-{random}` strings        |
| `crypto.subtle.digest()`                      | Simple hash mock                       |
| `navigator.onLine`                            | Defaults to `true`, override per test  |
| `window.addEventListener/removeEventListener` | Tracked via spy                        |

### Testing Feature Gates

Feature gates read from `localStorage` synchronously. To test them:

```typescript
beforeEach(() => {
  localStorage.clear();
  vi.resetModules(); // CRITICAL: clears cached module state
});

it('should allow with correct subscription', async () => {
  // Set the token and subscriptions BEFORE importing the module
  localStorage.setItem('taco_session_token', 'valid-jwt');
  localStorage.setItem('taco_subscriptions', JSON.stringify(['sync']));

  const { canUseTenureSync } = await import('../lib/feature-gates');
  expect(canUseTenureSync().allowed).toBe(true);
});
```

### Testing Export/Import Round-trips

```typescript
it('should round-trip through sync code', () => {
  const data = { version: 1, masterResume: { id: 'mr-1' } };

  // Encode
  const code = btoa(encodeURIComponent(JSON.stringify(data)));

  // Decode
  const decoded = JSON.parse(decodeURIComponent(atob(code)));

  expect(decoded.masterResume.id).toBe('mr-1');
});
```

---

## Test Data Fixtures

JSON files in `src/test-data/` serve two purposes:

1. **Automated tests** import them to verify fixture validity
2. **Manual QA** - paste into browser console for import testing between devices

### Available Fixtures

| File            | Route              | Contents                                                     |
| --------------- | ------------------ | ------------------------------------------------------------ |
| `prospect.json` | `/tenure/prospect` | 2 applications, profile, settings                            |
| `prepare.json`  | `/tenure/prepare`  | Master resume, 1 variant, completed wizard, mutation history |
| `prosper.json`  | `/tenure/prosper`  | 2 salary entries, 1 check-in, 2 accomplishments, 1 accolade  |

### Using Fixtures for Manual Import

Open browser dev tools console on the app:

```javascript
// Fetch and import prospect test data
const data = await fetch('/test-data/prospect.json').then((r) => r.json());
// Then use the app's import function or paste into Settings > Import
```

---

## API Testing (Cloudflare Functions)

API tests verify the behavior of Cloudflare Pages Functions handlers. They test request/response flows including authentication, authorization, validation, and database operations.

### API Test Structure

```typescript
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createD1Mock, type D1Mock } from '../mocks/d1';
import { onRequestGet } from '../../api/labor-market/snapshot';

describe('GET /api/endpoint', () => {
  let db: D1Mock;

  beforeEach(() => {
    db = createD1Mock();
    vi.clearAllMocks();
  });

  it('should return data when available', async () => {
    // Arrange - seed the mock database
    db._insertRow('table_name', { id: '123', ... });

    // Act - call the handler directly
    const response = await onRequestGet({
      request: new Request('https://example.com/api/endpoint'),
      env: { BILLING_DB: db as unknown as D1Database },
    });

    // Assert
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.success).toBe(true);
  });
});
```

### D1 Mock Usage

The D1 mock (`functions/test/mocks/d1.ts`) provides an in-memory SQLite-like database:

```typescript
import { createD1Mock } from '../mocks/d1';

// Create a fresh database
const db = createD1Mock();

// Insert test data
db._insertRow('users', { id: 'user-1', email: 'test@example.com' });

// Query data (as the handler does)
const row = await db.prepare('SELECT * FROM users WHERE id = ?').bind('user-1').first();

// Or without bind for queries with no params
const row = await db.prepare('SELECT * FROM users WHERE active = 1').first();

// Check what's in a table
const rows = db._getTable('users');

// Reset between tests
db._reset();
```

### Auth Mock Usage

For authenticated endpoints, use the auth helpers:

```typescript
import { createTestToken, createTestContext } from '../mocks/auth';

// Create a valid JWT for testing
const token = await createTestToken('user-123', ['tenure_extras']);

// Create a full context with auth header
const context = createTestContext({
  userId: 'user-123',
  subscriptions: ['tenure_extras'],
  db: createD1Mock(),
});

// Call the handler
const response = await onRequestPost(context);
```

### Key Patterns

1. **Test handlers directly** - Import and call `onRequestGet`/`onRequestPost` rather than making HTTP requests
2. **Mock D1 database** - Use `createD1Mock()` for in-memory state
3. **Mock external services** - Use `createResendMock()` for email capture
4. **Type response bodies** - Define response interfaces and cast `await response.json()`
5. **Reset state in beforeEach** - Clear mocks and database between tests

### UAT Conversion Pattern

When converting UAT plans to automated tests:

1. Read the UAT document section by section
2. Create a `describe` block for each UAT section
3. Convert each UAT test case to an `it` block
4. Reference UAT case numbers in test names: `'should return 403 for wrong code (9.14)'`
5. Verify all edge cases and error conditions

---

## Cucumber BDD (Planned)

We use Cucumber-style BDD for acceptance/integration tests that describe user-facing behavior.

### Feature File Format

```gherkin
Feature: Sync between devices
  As a premium user
  I want my data to sync across browsers
  So that I can access my job search from any device

  Background:
    Given I am authenticated as a premium user with "sync" subscription

  Scenario: Push local changes to cloud
    Given I have 3 applications in my pipeline
    When I trigger a sync push
    Then the server should receive version 1
    And the server should store all 3 applications

  Scenario: Pull remote changes to local
    Given the server has version 5 of my data
    And my local version is 3
    When I open the app
    Then my local data should update to version 5

  Scenario: Conflict detection
    Given the server has version 5
    And my local version is 3
    And I have unsaved local changes
    When I trigger a sync push
    Then I should see a conflict resolution dialog
    And I can choose "Keep Local" or "Use Remote"
```

### Step Definition Pattern (Future)

```typescript
import { Given, When, Then } from '@cucumber/cucumber';

Given('I am authenticated as a premium user with {string} subscription', (sub: string) => {
  localStorage.setItem('taco_session_token', 'test-token');
  localStorage.setItem('taco_subscriptions', JSON.stringify([sub]));
});

When('I trigger a sync push', async () => {
  // Call SyncManager.push()
});

Then('the server should receive version {int}', (version: number) => {
  // Assert against mock
});
```

---

## CI Integration

Tests run automatically in the GitHub Actions CI pipeline on every push and PR to `main` or `staging`.

**Pipeline order:** Lint → Type Check → **Test** → Build → Validate

See: `.github/workflows/ci.yml`

The `validate` script also runs tests:

```bash
pnpm validate
# Runs: type-check → lint → format:check → test:run → build
```

---

## Coverage

Coverage is collected via `@vitest/coverage-v8` and focuses on critical paths:

- `src/lib/sync/**` - Sync system
- `src/lib/feature-gates.ts` - Subscription enforcement

Run coverage locally:

```bash
pnpm test:coverage
# Output: coverage/ directory with HTML report
```

Coverage reports are uploaded as artifacts in CI for review.
