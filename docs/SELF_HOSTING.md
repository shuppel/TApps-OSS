# Self-Hosting TACo Apps

You can run TACo Apps entirely on your own Cloudflare account. The minimum setup is free-tier eligible.

## What You Need

- A Cloudflare account
- pnpm and Node.js 20+
- A domain name (optional — `*.pages.dev` works fine)
- API keys for any AI providers you want to use (optional if you only use local features)

## Architecture Overview

A self-hosted TACo Apps deployment consists of:

1. **Frontend**: Cloudflare Pages project serving `apps/app/dist`
2. **Backend** (optional): Cloudflare Pages Functions in `functions/` for auth, sync, billing, and AI proxy
3. **Databases**: Two D1 databases (auth and billing)
4. **KV** (optional): Rate limiting and search caching
5. **R2** (optional): Backup storage for sync

You can also run TACo Apps entirely without a backend: data stays local in the browser and AI calls use your own keys.

## Step-by-Step Setup

### 1. Create Cloudflare Resources

```bash
# Create D1 databases
wrangler d1 create taco-auth
wrangler d1 create taco-billing

# Create KV namespaces
wrangler kv namespace create RATE_LIMIT
wrangler kv namespace create SEARCH_CACHE

# Create R2 bucket (optional, for sync backups)
wrangler r2 bucket create taco-backups
```

Save the IDs returned by each command.

### 2. Configure Wrangler

Edit the `wrangler.toml` files and replace the placeholder IDs:

- `apps/app/wrangler.toml`
- `services/wrangler.toml`
- `workers/labor-market-cron/wrangler.toml`
- `workers/accountability-cron/wrangler.toml`

### 3. Apply Database Migrations

```bash
wrangler d1 execute taco-auth --remote --file=migrations/0001_auth_schema.sql
wrangler d1 execute taco-billing --remote --file=migrations/0002_billing_schema.sql
wrangler d1 execute taco-billing --remote --file=migrations/0003_credits_schema.sql
```

### 4. Set Secrets

```bash
# In apps/app/
wrangler secret put JWT_SECRET_TEST
wrangler secret put JWT_SECRET_PROD
wrangler secret put STRIPE_SECRET_KEY
wrangler secret put STRIPE_WEBHOOK_SECRET
wrangler secret put RESEND_API_KEY
wrangler secret put RESEND_FROM_EMAIL
wrangler secret put ANTHROPIC_API_KEY
wrangler secret put FIREWORKS_API_KEY

# In services/
wrangler secret put JWT_SECRET
wrangler secret put STRIPE_SECRET_KEY
# etc.
```

### 5. Build and Deploy the Frontend

```bash
pnpm install
pnpm build:apps
wrangler pages deploy apps/app/dist --project-name=taco-apps
```

### 6. Deploy the Backend (Optional)

If you want auth, sync, and server-side AI routing, deploy the Pages Functions:

```bash
cd apps/app
wrangler pages deploy dist --project-name=taco-apps
```

For the standalone Hono API:

```bash
cd services
wrangler deploy
```

### 7. Deploy Workers (Optional)

```bash
cd workers/labor-market-cron
wrangler deploy

cd workers/accountability-cron
wrangler deploy
```

## Running Without a Backend

You can run TACo Apps entirely locally or from a static host:

```bash
cd apps/app
pnpm dev
```

In this mode:

- All data is stored in IndexedDB/localStorage in the browser.
- AI features require BYO-AI configuration in the app settings.
- Sync, auth, and hosted AI features are unavailable.

## BYO-AI in Self-Hosted Mode

Open the app settings, go to **AI Configuration**, and select **Bring your own key**. Enter:

- Provider type (OpenAI, Anthropic, Fireworks, OpenRouter, etc.)
- Base URL (optional — defaults to the provider's standard URL)
- Model ID (optional — defaults to the provider's recommended model)
- API key

The key is stored in the browser's localStorage and sent directly to the provider from the browser. TACo's server never sees it.

## Updating

```bash
git pull origin main
pnpm install
pnpm build:apps
wrangler pages deploy apps/app/dist --project-name=taco-apps
```

## Troubleshooting

### App routes return 404

Make sure `not_found_handling = "single-page-application"` is set in `apps/app/wrangler.toml` for Pages deployments, or configure your static host to serve `index.html` for all routes.

### AI calls fail with CORS

Some providers do not allow browser-side requests. Enable the server-side AI proxy in `functions/api/ai/proxy.ts` and configure the app to use `/api/ai/proxy` as the base URL. The proxy forwards requests without storing your key.

### Sync is unavailable

Sync requires a hosted backend. In pure local/self-hosted mode without a backend, sync is disabled. This is expected.

## Community Support

If you run into issues, open a GitHub Discussion or Issue. For security concerns, email [contact@thoughtfulapp.co](mailto:contact@thoughtfulapp.co).
