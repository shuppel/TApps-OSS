# TACo Apps

Open-source, local-first, human-centered apps for productivity, career, fitness, and relationships.

Built by [Thoughtful App Co.](https://thoughtfulapp.co). You can self-host TACo Apps, run them entirely offline, or use the hosted version at [ta-co.ai](https://ta-co.ai). You can also bring your own AI keys and route AI calls client-side — no server required.

## Apps

| App | Status | Description |
|-----|--------|-------------|
| **Tempo** | Beta | A.D.H.D task master — brain dump, queue, sessions, and ledger |
| **Tenure** | Alpha | Eternal career companion — job pipeline, resume wizard, and coaching |
| **Echoprax** | Alpha | Voice-guided boutique fitness workouts |
| **BrainGate** | Alpha | Mindful distraction blocker |
| **Nurture** | Alpha | Relationship management |
| **PaperTrail** | Coming soon | Personal news aggregation and curation |
| **Celander** | Coming soon | Asymmetric multiplayer calendar |
| **JustInCase** | Coming soon | Small claims helper |
| **Manifest** | Coming soon | Picky matchmaking |
| **LoL** | Coming soon | Gamified chores |

## Core Philosophy

- **Human-first**: Tools should serve you, not extract from you.
- **Local-first**: Your data lives on your device first. Sync is optional.
- **Bring your own AI**: Use your own API keys. AI calls can run directly from the browser.
- **Open contribution**: Build the apps you want to use. PRs welcome.

## Quick Start

```bash
# 1. Clone
git clone https://github.com/Thoughtful-App-Co/taco-apps.git
cd taco-apps

# 2. Install dependencies
pnpm install

# 3. Set up local environment
cp apps/app/.dev.vars.example apps/app/.dev.vars
# Edit apps/app/.dev.vars with your test keys (optional for local-only use)

# 4. Set up local databases
pnpm db:setup

# 5. Start the dev server
pnpm dev:apps
```

The dev server runs the unified app shell on `http://localhost:3002`. Apps are available at `/tempo`, `/tenure`, `/echoprax`, etc.

## Architecture

```
taco-apps/
├── apps/app/           # Unified app shell + all apps (path-based routing)
├── packages/           # Shared packages
│   ├── taco-core/      # Schemas, types, pure utilities
│   ├── taco-ui/        # Design system and shared components
│   ├── taco-auth/      # Auth client, feature gates, Stripe
│   ├── taco-sync/      # WASM-backed local-first sync engine
│   ├── taco-wasm/      # WASM wrappers
│   ├── taco-api-client/# Typed API client (work in progress)
│   └── taco-config/    # Build toolchain configs
├── functions/          # Cloudflare Pages Functions (optional backend)
├── services/           # Hono API on Cloudflare Workers (optional backend)
├── workers/            # Cron workers
└── migrations/         # D1 database schemas
```

## Multi-Router + Bring Your Own AI

TACo Apps supports multiple AI providers and routers:

- **Direct providers**: OpenAI, Anthropic, Fireworks, Google
- **Routers/aggregators**: OpenRouter, LiteLLM, or any OpenAI-compatible endpoint

You can configure your own AI keys in the app settings. When BYO-AI is enabled, calls are made directly from your browser to the provider. A thin server-side proxy is available for providers that block CORS from the browser.

For the hosted version, AI calls fall back to TACo's server-side keys when no BYO-AI config is set.

## Self-Hosting

See [docs/SELF_HOSTING.md](docs/SELF_HOSTING.md) for a full guide. The minimal self-hosted deployment requires:

1. A Cloudflare account (free tier works)
2. Two D1 databases (auth + billing)
3. A Pages project for the frontend
4. Optional: KV namespaces for rate limiting and search caching

You can also run TACo Apps entirely offline with no backend at all — data stays local and AI uses your own keys.

## Contributing

We love contributions. Please read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a PR.

## Hosted Version

Thoughtful App Co. runs a hosted version of TACo Apps at [ta-co.ai](https://ta-co.ai) with a free tier, optional sync, and server-side AI routing. The hosted version uses the same open-source code in this repository.

## License

TACo Apps is licensed under the [MIT License](LICENSE).

## Community

- GitHub Issues: bug reports and feature requests
- GitHub Discussions: questions and ideas
- Email: [contact@thoughtfulapp.co](mailto:contact@thoughtfulapp.co)

---

**Enable, don't enslave.**
