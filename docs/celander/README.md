# Celander Documentation

**"Only one person needs the app to coordinate everyone."**

Celander is TACo's asymmetric multiplayer calendar system. Unlike traditional calendars, Celander lets you coordinate with family, friends, and groups via **SMS and email**—without forcing them to install an app.

---

## Quick Links

- **[PRD (Product Requirements Document)](./PRD.md)** - Complete product vision, features, user flows
- **[Technical Specification](./TECHNICAL_SPEC.md)** - Architecture, data model, API endpoints, implementation details
- **[Workers Architecture](./WORKERS_ARCHITECTURE.md)** - Cloudflare Workers, NLP pipeline, Durable Objects, Queues

---

## Key Concepts

### Asymmetric Multiplayer

- **Primary User:** Has Celander app, manages coordination
- **Secondary Participants:** Receive SMS/email prompts, reply with natural language
- **No Forced Adoption:** Participants never need to install Celander

### Farm Out Coordination

Send weekly check-ins to family/groups:

- **You:** "Any plans for Feb 10-24?"
- **Spouse (via SMS):** "Feb 14 dinner 7pm, Feb 18 book club"
- **Celander:** Auto-creates events, sends calendar invites

### Dependency Logic

Implicit scheduling rules:

- "Wife out = I have kids"
- Auto-generates dependency events
- Updates cascade when parent events change

### Event Delegation

Two patterns:

- **Broadcast:** "Who wants to take kids to soccer?" (first claim wins)
- **Direct Assignment:** "Can you do school pickup Thursday?" (accept/decline/counter-offer)

---

## Architecture Highlights

### Local-First with Edge Sync

- Primary data: localStorage (offline-capable)
- Coordination layer: Cloudflare Workers + R2
- Multiplayer sync: R2 shared namespaces per circle

### SMS/Email Integration

- **Outbound:** Twilio (SMS) + Resend (email)
- **Inbound:** Webhooks → NLP Queue (Durable Object) → Processing
- **NLP Parsing:** 3-tier approach (rule-based → Workers AI → Claude fallback)

### NLP Processing (3-Tier Cost Optimization)

| Tier  | Method               | Cost       | Accuracy | Use Case                  |
| ----- | -------------------- | ---------- | -------- | ------------------------- |
| **1** | Rule-Based           | Free       | 60-70%   | Simple patterns           |
| **2** | Workers AI (Llama 3) | $0.001/req | 80-85%   | Complex patterns          |
| **3** | Claude API           | $0.01/req  | 95%+     | Edge cases, premium users |

**Result:** ~$36/month for 1,000 users (vs $100+ with Claude-only)

### Tech Stack

- **Frontend:** SolidJS + TypeScript
- **Backend:** Cloudflare Workers (serverless, edge compute)
- **Storage:** R2 (events), D1 (participants, circles), KV (rate limits, cache)
- **Queues:** Cloudflare Queues (NLP jobs, notifications)
- **Durable Objects:** NLP Queue (rate limiting, prioritization, batching)
- **SMS:** Twilio
- **Email:** Resend
- **AI (Tier 1):** Rule-based parser (free)
- **AI (Tier 2):** Cloudflare Workers AI / Llama 3 (cheap)
- **AI (Tier 3):** Anthropic Claude (fallback for edge cases)

---

## Development Roadmap

### Phase 1: MVP (Months 1-3)

- Solo calendar view (personal events)
- Basic SMS farm-out (one-time prompts)
- NLP response parsing (Claude API)
- Calendar invite generation (.ics)
- Today view (events + free time)

### Phase 2: Multiplayer (Months 4-6)

- Trust system (QR code pairing)
- Multiple circles (Family, Friends, Groups)
- Event delegation (both patterns)
- RSVP tracking
- Conflict detection

### Phase 3: Polish (Months 7-9)

- Week/month views
- Recurring events
- Free time analytics
- Reminder system (SMS/email)
- Export calendar (CSV, iCal)

### Phase 4: Scale (Months 10-12)

- Google Calendar import
- Smart suggestions (AI-powered)
- Family activity dashboard
- Bulk event import (CSV)
- Trend analytics

---

## Current Status

**Pre-Development** - PRD and technical spec complete, ready for design mockups and MVP build.

---

## Design Philosophy

**Duotone Japandi / Ember Hearthfire Theme**

- **Light Mode:** Warm paper (#FFF8F0), amber accents, papermorphic shadows
- **Dark Mode:** Charred wood (#1A1410), glowing ember accents, inner glow on events
- **Atomic Design:** Atoms → Molecules → Organisms → Views
- **Mobile-First:** Today view optimized for quick glance

---

## Core Entities

| Entity             | Description                                              |
| ------------------ | -------------------------------------------------------- |
| **User**           | Primary app owner (has Celander installed)               |
| **Participant**    | Family/friend (may not have app, responds via SMS/email) |
| **Circle**         | Group (Family, Rugby Friends, Book Club)                 |
| **Event**          | Calendar event (personal, family, circle, dependency)    |
| **FarmOutRequest** | SMS/email coordination log                               |
| **DependencyRule** | Auto-generate events based on conditions                 |
| **Conflict**       | Schedule overlaps or dependency violations               |

---

## Key Differentiators

### vs. Traditional Calendars (Google, Apple, Outlook)

- ❌ **Them:** Everyone needs an account
- ✅ **Celander:** Only one person needs the app

### vs. Family Apps (Cozi, FamCal)

- ❌ **Them:** Force entire family to install app
- ✅ **Celander:** SMS/email farm-out, no forced adoption

### vs. Scheduling Tools (Calendly, Doodle)

- ❌ **Them:** Manual poll-based coordination
- ✅ **Celander:** Automated NLP parsing, dependency logic

---

## Success Metrics (V1 Target)

- **1,000 active users** (app installed) in 6 months
- **5,000 SMS/email participants** (no app) in 6 months
- **1:5 ratio** (1 app user coordinates 5 non-users)
- **60%+ SMS/email response rate** within 48 hours
- **70%+ calendar invite acceptance rate**

---

## Cost Estimates (1,000 Users)

| Component          | Free Tier       | Hybrid NLP      | Claude-Only     |
| ------------------ | --------------- | --------------- | --------------- |
| **Infrastructure** | $0              | ~$6             | ~$6             |
| **SMS (Twilio)**   | N/A             | ~$100           | ~$100           |
| **Email (Resend)** | N/A             | ~$50            | ~$50            |
| **NLP Processing** | $0 (rule-based) | ~$20            | ~$100           |
| **Total**          | **$0**          | **~$176/month** | **~$256/month** |

**Recommendation:** Use hybrid NLP (3-tier) for 30% cost savings with 85-90% accuracy.

---

## Related Documentation

- [TACo Architecture](../context_engineering/development/ARCHITECTURE.md)
- [TACo Auth System](../core/auth/UNIFIED_AUTH.md)
- [Sync Architecture](../core/SYNC_ARCHITECTURE.md)
- [Feature Gating](../core/FEATURE_GATING.md)

---

## Questions?

Contact: Erikk Shupp  
Status: Ready for design mockups and MVP development
