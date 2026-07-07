# Contributing to TACo Apps

Thanks for helping build TACo Apps. This guide covers how to set up the repo, run tests, and submit changes.

## Quick Start

```bash
# 1. Clone the repo
git clone https://github.com/Thoughtful-App-Co/taco-apps.git
cd taco-apps

# 2. Install dependencies
pnpm install

# 3. Set up environment
cp apps/app/.dev.vars.example apps/app/.dev.vars
# Edit .dev.vars with your test keys (optional for local-only use)

# 4. Set up local databases
pnpm db:setup

# 5. Start the dev server
pnpm dev:apps
```

## Project Structure

TACo Apps is a pnpm monorepo with Turborepo:

- `apps/app/` — Unified app shell and all individual apps (Tempo, Tenure, etc.)
- `packages/` — Shared libraries consumed by the apps
- `functions/` — Cloudflare Pages Functions (backend API, optional)
- `services/` — Hono API on Cloudflare Workers (backend API, optional)
- `workers/` — Scheduled cron workers
- `migrations/` — D1 database schemas

## Development Workflow

1. Create a feature branch from `main`
2. Make your changes
3. Run the quality checks: `pnpm validate`
4. Push your branch and open a pull request

## Branch Naming

Use descriptive names:

```bash
git checkout -b feature/tempo-byo-ai
git checkout -b fix/tenure-pipeline-drag-drop
git checkout -b docs/self-hosting-guide
```

## Commit Messages

Use [Conventional Commits](https://www.conventionalcommits.org/):

```
feat(tempo): add client-side AI router
fix(tenure): prevent duplicate pipeline entries
docs: update self-hosting instructions
refactor(sync): simplify conflict resolution
```

Scopes: `tempo`, `tenure`, `echoprax`, `braingate`, `nurture`, `papertrail`, `auth`, `sync`, `ai`, `core`, `ui`, `docs`.

## Code Quality

Before opening a PR, run:

```bash
pnpm validate
```

This runs type-checking, linting, tests, and the app build.

### Linting and Formatting

- ESLint is enforced. No `console.*` calls; use the provided logger instead.
- Prettier formats all code. Run `pnpm format` to fix formatting.

### Testing

- Add tests for new logic in `packages/` or `functions/`.
- Run `pnpm test:turbo` to execute all tests.

## App Development Rules

- **Local-first**: Read from local stores immediately. No loading spinners for cached data.
- **No app-to-app imports**: Shared logic belongs in `packages/`.
- **No circular dependencies**: `packages/taco-core` must not depend on any other package.
- **One sync engine**: Use `TacoSyncEngine` with domain-scoped paths (`tempo.sessions.*`, `tenure.pipeline.*`).
- **Data protection**: Destructive operations require backup + confirmation.
- **No emojis in UI**: Keep the interface clean and professional.

## AI and Router Contributions

When adding support for a new AI provider or router:

1. Add the provider implementation to `packages/taco-ai/src/providers/` (or `functions/lib/ai/providers/` for server-side).
2. Add the model to the registry in `packages/taco-ai/src/model-registry.ts`.
3. Add a configuration UI component in `apps/app/src/components/settings/ai/`.
4. Document any required environment variables or CORS setup.

## Self-Hosting Contributions

If you improve the self-hosting experience, update `docs/SELF_HOSTING.md` and test the changes with a fresh Cloudflare account.

## Security

- Never commit real API keys, secrets, or production database IDs.
- Wrangler `database_id` and `id` values in the repo are placeholders. Replace them with your own when deploying.
- If you find a security issue, please email [contact@thoughtfulapp.co](mailto:contact@thoughtfulapp.co) instead of opening a public issue.

## Getting Help

- Open a GitHub Discussion for questions
- Open a GitHub Issue for bugs or feature requests
- Read the docs in `docs/`

## License

By contributing, you agree that your contributions will be licensed under the MIT License.
