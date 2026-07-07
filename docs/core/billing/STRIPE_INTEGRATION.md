# Stripe Billing Integration

**Payment Processor:** Stripe  
**Products:** Sync, Tempo Extras, Tenure Extras, Loco TACo Club  
**Status:** Architecture Design

---

## Products & Pricing

### Stripe Product Structure

| Product ID                | Name                    | Price               | Billing   | Notes                 |
| ------------------------- | ----------------------- | ------------------- | --------- | --------------------- |
| `prod_sync`               | Sync & Backup           | $5/mo or $50/year   | Recurring | All apps included     |
| `prod_tempo_extras`       | Tempo Extras            | $12/mo or $120/year | Recurring | AI features           |
| `prod_tenure_extras`      | Tenure Extras           | $5/mo or $30/year   | Recurring | AI resume tools       |
| `prod_brain_gate`         | BrainGate Extras        | $3/mo or $28/year   | Recurring | Advanced blocking     |
| `prod_echoprax_extras`    | Echoprax Extras         | $8/mo or $80/year   | Recurring | Workout AI            |
| `prod_taco_club_monthly`  | Loco TACo Club          | $25/mo              | Recurring | 24 months to lifetime |
| `prod_taco_club_lifetime` | Loco TACo Club Lifetime | $500                | One-time  | Instant lifetime      |

> **Note:** There is NO per-app sync. The unified `sync` product covers all current and future TACo apps.

### Tenure Extras Pricing (Hybrid Model)

**Base subscription:** $5/month (or $30/year)

- Includes: 20 AI credits/month (10 operations at 2 credits each)
- Includes: Resume parsing, job/role-based mutations, cover letters
- Includes: Trends Dashboard, Analytics, Notifications

**Token Cost per Operation:**

- Resume mutation (job-based): 2 credits
- Resume mutation (role-based): 2 credits
- Cover letter generation: 2 credits

Note: The hybrid metered billing model has been simplified to a fixed monthly allocation with predictable limits.

---

## Stripe Setup

### 1. Create Products

```bash
# Sync & Backup (all apps)
stripe products create \
  --name="Sync & Backup" \
  --description="Cloud backup and cross-device sync for all TACo apps"

# Create prices (monthly and annual)
stripe prices create \
  --product=prod_sync \
  --unit-amount=500 \
  --currency=usd \
  --recurring[interval]=month

stripe prices create \
  --product=prod_sync \
  --unit-amount=5000 \
  --currency=usd \
  --recurring[interval]=year
```

### 2. Webhook Configuration

```bash
stripe listen --forward-to localhost:8787/api/stripe/webhook

# Production webhook endpoint
https://thoughtfulapp.co/api/stripe/webhook

# Events to subscribe to:
# - customer.subscription.created
# - customer.subscription.updated
# - customer.subscription.deleted
# - invoice.payment_succeeded
# - invoice.payment_failed
# - checkout.session.completed
```

---

## Implementation

### Checkout Flow

```typescript
// functions/api/billing/create-checkout.ts

import Stripe from 'stripe';

interface Env {
  STRIPE_SECRET_KEY: string;
  TACO_ENV: string;
  DB: D1Database;
}

export async function onRequestPost(context: { request: Request; env: Env }) {
  // Same env var name in all environments; different values per Cloudflare Pages env
  // Production: sk_live_xxx, Staging: sk_test_xxx
  const stripe = new Stripe(context.env.STRIPE_SECRET_KEY, {
    apiVersion: '2023-10-16',
  });

  // Get authenticated user
  const userId = await getUserFromToken(context.request, context.env);
  if (!userId) {
    return new Response('Unauthorized', { status: 401 });
  }

  // Get user's email
  const user = await context.env.DB.prepare('SELECT email FROM users WHERE id = ?')
    .bind(userId)
    .first();

  // Parse request
  const { priceId, successUrl, cancelUrl } = await context.request.json();

  // Create or get Stripe customer
  let customer = await getStripeCustomer(userId, context.env);
  if (!customer) {
    customer = await stripe.customers.create({
      email: user.email,
      metadata: { userId },
    });

    // Save customer ID
    await context.env.DB.prepare('UPDATE users SET stripe_customer_id = ? WHERE id = ?')
      .bind(customer.id, userId)
      .run();
  }

  // Create checkout session
  const session = await stripe.checkout.sessions.create({
    customer: customer.id,
    mode: 'subscription',
    payment_method_types: ['card'],
    line_items: [
      {
        price: priceId,
        quantity: 1,
      },
    ],
    success_url: successUrl,
    cancel_url: cancelUrl,
    metadata: {
      userId,
    },
  });

  return new Response(JSON.stringify({ sessionId: session.id }), {
    headers: { 'Content-Type': 'application/json' },
  });
}
```

### Webhook Handler

```typescript
// functions/api/stripe/webhook.ts

export async function onRequestPost(context: { request: Request; env: Env }) {
  // Same env var name in all environments; different values per Cloudflare Pages env
  const stripe = new Stripe(context.env.STRIPE_SECRET_KEY, {
    apiVersion: '2023-10-16',
  });

  // Verify webhook signature
  const webhookSecret = context.env.STRIPE_WEBHOOK_SECRET;

  const sig = context.request.headers.get('stripe-signature')!;
  const body = await context.request.text();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, sig, webhookSecret);
  } catch (err) {
    return new Response(`Webhook Error: ${err.message}`, { status: 400 });
  }

  // Handle events
  switch (event.type) {
    case 'checkout.session.completed':
      await handleCheckoutCompleted(event.data.object as Stripe.Checkout.Session, context.env);
      break;

    case 'customer.subscription.created':
    case 'customer.subscription.updated':
      await handleSubscriptionUpdate(event.data.object as Stripe.Subscription, context.env);
      break;

    case 'customer.subscription.deleted':
      await handleSubscriptionDeleted(event.data.object as Stripe.Subscription, context.env);
      break;

    case 'invoice.payment_succeeded':
      await handlePaymentSucceeded(event.data.object as Stripe.Invoice, context.env);
      break;

    case 'invoice.payment_failed':
      await handlePaymentFailed(event.data.object as Stripe.Invoice, context.env);
      break;
  }

  return new Response(JSON.stringify({ received: true }), {
    headers: { 'Content-Type': 'application/json' },
  });
}

async function handleSubscriptionUpdate(subscription: Stripe.Subscription, env: Env) {
  const userId = subscription.metadata.userId;
  const product = extractProductFromSubscription(subscription);

  // Upsert subscription in database
  await env.DB.prepare(
    `
      INSERT INTO subscriptions (
        id, user_id, product, status,
        stripe_customer_id, stripe_subscription_id,
        current_period_start, current_period_end,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(stripe_subscription_id) DO UPDATE SET
        status = excluded.status,
        current_period_start = excluded.current_period_start,
        current_period_end = excluded.current_period_end,
        updated_at = excluded.updated_at
    `
  )
    .bind(
      crypto.randomUUID(),
      userId,
      product,
      subscription.status,
      subscription.customer as string,
      subscription.id,
      subscription.current_period_start * 1000,
      subscription.current_period_end * 1000,
      Date.now(),
      Date.now()
    )
    .run();
}

async function handleSubscriptionDeleted(subscription: Stripe.Subscription, env: Env) {
  const userId = subscription.metadata.userId;

  // Mark subscription as cancelled
  await env.DB.prepare(
    `
      UPDATE subscriptions
      SET status = 'cancelled', cancelled_at = ?, updated_at = ?
      WHERE stripe_subscription_id = ?
    `
  )
    .bind(Date.now(), Date.now(), subscription.id)
    .run();

  // Trigger backup email
  await triggerCancellationBackup(userId, env);
}
```

---

## Tenure Extras: Metered Billing

### Track Mutation Usage

```typescript
// When user creates a mutation

export async function recordMutationUsage(userId: string, costCents: number, env: Env) {
  // 1. Record in local database for quota tracking
  const month = new Date().toISOString().slice(0, 7); // "2025-01"

  await env.DB.prepare(
    `
      INSERT INTO usage (id, user_id, resource, count, cost_cents, month, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `
  )
    .bind(crypto.randomUUID(), userId, 'tenure_mutation', 1, costCents, month, Date.now())
    .run();

  // 2. Report to Stripe for metered billing
  const subscription = await getActiveSubscription(userId, 'tenure_extras', env);

  if (!subscription) return;

  const stripe = new Stripe(env.STRIPE_SECRET_KEY, {
    apiVersion: '2023-10-16',
  });

  // Find the metered price item
  const items = await stripe.subscriptionItems.list({
    subscription: subscription.stripe_subscription_id,
  });

  const meteredItem = items.data.find((item) => item.price.billing_scheme === 'tiered');

  if (meteredItem) {
    // Report usage
    await stripe.subscriptionItems.createUsageRecord(meteredItem.id, {
      quantity: 1, // 1 mutation
      timestamp: Math.floor(Date.now() / 1000),
      action: 'increment',
    });
  }
}
```

### Check Mutation Quota

```typescript
// Before allowing a mutation

export async function checkMutationQuota(
  userId: string,
  env: Env
): Promise<{
  allowed: boolean;
  remaining: number;
  overage: number;
}> {
  const month = new Date().toISOString().slice(0, 7);

  // Get usage this month
  const result = await env.DB.prepare(
    `
      SELECT COUNT(*) as count
      FROM usage
      WHERE user_id = ? AND resource = 'tenure_mutation' AND month = ?
    `
  )
    .bind(userId, month)
    .first();

  const usedThisMonth = result.count || 0;
  const included = 10; // Base subscription includes 10
  const remaining = Math.max(0, included - usedThisMonth);
  const overage = Math.max(0, usedThisMonth - included);

  return {
    allowed: true, // Always allowed (they pay for overage)
    remaining,
    overage,
  };
}
```

---

## Customer Portal

```typescript
// functions/api/billing/portal.ts

export async function onRequestPost(context: { request: Request; env: Env }) {
  const stripe = new Stripe(context.env.STRIPE_SECRET_KEY, {
    apiVersion: '2023-10-16',
  });

  const userId = await getUserFromToken(context.request, context.env);
  if (!userId) {
    return new Response('Unauthorized', { status: 401 });
  }

  // Get Stripe customer
  const customer = await getStripeCustomer(userId, context.env);
  if (!customer) {
    return new Response('No customer found', { status: 404 });
  }

  // Create portal session
  const session = await stripe.billingPortal.sessions.create({
    customer: customer.id,
    return_url: 'https://thoughtfulapp.co/account',
  });

  return new Response(JSON.stringify({ url: session.url }), {
    headers: { 'Content-Type': 'application/json' },
  });
}
```

---

## Client-Side Integration

### Checkout Button

```typescript
// src/components/billing/CheckoutButton.tsx

import { createSignal } from 'solid-js';
import { useAuth } from '../../lib/auth-context';

interface CheckoutButtonProps {
  priceId: string;
  productName: string;
}

export const CheckoutButton = (props: CheckoutButtonProps) => {
  const auth = useAuth();
  const [loading, setLoading] = createSignal(false);

  async function handleCheckout() {
    if (!auth.user()) {
      // Prompt login first
      await auth.login(prompt('Enter your email:'));
      return;
    }

    setLoading(true);

    try {
      // Create checkout session
      const response = await fetch('/api/billing/create-checkout', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('taco_session_token')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          priceId: props.priceId,
          successUrl: `${window.location.origin}/success?product=${props.productName}`,
          cancelUrl: `${window.location.origin}/pricing`,
        }),
      });

      const { sessionId } = await response.json();

      // Redirect to Stripe Checkout
      const stripe = await loadStripe(import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY);
      await stripe?.redirectToCheckout({ sessionId });
    } catch (error) {
      alert('Checkout failed. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <button onClick={handleCheckout} disabled={loading()}>
      {loading() ? 'Loading...' : `Subscribe to ${props.productName}`}
    </button>
  );
};
```

### Customer Portal Link

```typescript
export const ManageSubscriptionButton = () => {
  const [loading, setLoading] = createSignal(false);

  async function openPortal() {
    setLoading(true);

    try {
      const response = await fetch('/api/billing/portal', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('taco_session_token')}`,
        },
      });

      const { url } = await response.json();
      window.location.href = url;
    } catch (error) {
      alert('Failed to open portal');
    } finally {
      setLoading(false);
    }
  }

  return (
    <button onClick={openPortal} disabled={loading()}>
      Manage Subscription
    </button>
  );
};
```

---

## Cost Analysis

### Stripe Fees

| Transaction Type | Stripe Fee   | Our Cost (1000 users)   |
| ---------------- | ------------ | ----------------------- |
| Subscription     | 2.9% + $0.30 | ~$145/month @ $5/mo avg |
| Annual payment   | 2.9% + $0.30 | ~$10/year per user      |
| Metered billing  | 2.9% + $0.30 | Variable based on usage |

**Revenue:** 1000 users × $5/mo = $5,000/month  
**Stripe fees:** ~$145/month  
**Net:** $4,855/month

---

## Testing

```typescript
// Use Stripe test mode

describe('Billing', () => {
  it('creates checkout session', async () => {
    const response = await fetch('/api/billing/create-checkout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${testToken}` },
      body: JSON.stringify({
        priceId: 'price_test_sync_monthly',
        successUrl: 'http://localhost/success',
        cancelUrl: 'http://localhost/cancel',
      }),
    });

    const { sessionId } = await response.json();
    expect(sessionId).toMatch(/^cs_test_/);
  });

  it('handles webhook events', async () => {
    const event = createTestWebhookEvent('customer.subscription.created');

    const response = await fetch('/api/stripe/webhook', {
      method: 'POST',
      headers: {
        'stripe-signature': generateTestSignature(event),
      },
      body: JSON.stringify(event),
    });

    expect(response.status).toBe(200);
  });
});
```

---

## Security Checklist

- [ ] Webhook signature verification (using correct LIVE/TEST secret)
- [ ] API keys stored in Cloudflare secrets (both TEST and LIVE)
- [ ] HTTPS only for all endpoints
- [ ] User authentication before checkout
- [ ] Validate subscription ownership before granting access
- [ ] Rate limit checkout endpoints
- [ ] Log all billing events
- [ ] Monitor for fraudulent activity
- [ ] Verify correct environment selection (TACO_ENV)
- [ ] Never mix test and live keys in the same environment

## Secret Management

### Stripe Secret Naming Convention

**Same env var name, different values per Cloudflare Pages environment.**

Each Cloudflare Pages environment (Production vs Preview/Staging) has its own set of environment variables. Use the same variable name in both — the environment itself determines which Stripe mode is used:

| Env Variable            | Production Value        | Staging/Preview Value   |
| ----------------------- | ----------------------- | ----------------------- |
| `STRIPE_SECRET_KEY`     | `sk_live_xxx`           | `sk_test_xxx`           |
| `STRIPE_WEBHOOK_SECRET` | `whsec_xxx` (live mode) | `whsec_xxx` (test mode) |

```typescript
// In code — no branching needed, just read the env var
import { getStripeClient, getWebhookSecret } from '../lib/stripe';

const stripe = getStripeClient(env); // Uses env.STRIPE_SECRET_KEY
const webhookSecret = getWebhookSecret(env); // Uses env.STRIPE_WEBHOOK_SECRET
```

### Required Secrets

**Stripe Secrets (set in each Cloudflare Pages environment with appropriate values):**

- `STRIPE_SECRET_KEY` - Stripe API key (`sk_live_xxx` in production, `sk_test_xxx` in staging)
- `STRIPE_WEBHOOK_SECRET` - Webhook signing secret (`whsec_xxx` from the corresponding Stripe mode)

**Client-Side:**

- Price IDs are served to the frontend via `GET /api/billing/prices` (no `VITE_` env vars needed)
- See `src/lib/stripe-prices.ts` for `fetchStripePrices()` and `getPriceIdForFeature()`

### Setting Secrets

```bash
# Local development (.dev.vars) — use test mode keys
STRIPE_SECRET_KEY=sk_test_xxx
STRIPE_WEBHOOK_SECRET=whsec_xxx

# Cloudflare Dashboard — set per environment
# Production env: sk_live_xxx / whsec_xxx (live)
# Preview env:    sk_test_xxx / whsec_xxx (test)
```

### Webhook Endpoints

You need TWO separate webhook endpoints in Stripe (one per mode):

**Test Mode Webhook (for staging/preview):**

- URL: Your staging URL `/api/stripe/webhook`
- Secret: `whsec_xxx` → Set as `STRIPE_WEBHOOK_SECRET` in the **Preview** environment

**Live Mode Webhook (for production):**

- URL: `https://thoughtfulapp.co/api/stripe/webhook`
- Secret: `whsec_xxx` → Set as `STRIPE_WEBHOOK_SECRET` in the **Production** environment

---

## Next Steps

1. [ ] Create Stripe account (use test mode first)
2. [ ] Set up products and prices
3. [ ] Configure webhook endpoint
4. [ ] Implement checkout flow
5. [ ] Build customer portal integration
6. [ ] Test with Stripe test cards
7. [ ] Set up metered billing for Tenure
8. [ ] Go live with production keys

---

## Related Docs

- [Unified Auth System](../auth/UNIFIED_AUTH.md)
- [Backup & Disaster Recovery](../infrastructure/BACKUP_RECOVERY.md)
- [Tempo Sync Integration](../tempo/SYNC_INTEGRATION.md)
- [Tenure Sync Integration](../tenure/SYNC_INTEGRATION.md)
- [Nurture Sync Integration](../nurture/SYNC_INTEGRATION.md)
