# Celander Workers Architecture

**Version:** 1.0  
**Last Updated:** February 4, 2026  
**Status:** Technical Specification

---

## Overview

This document specifies the Cloudflare Workers architecture for Celander's backend services, including:

1. **SMS/Email Ingest Workers** - Handle inbound messages from Twilio/Resend
2. **NLP Processing Pipeline** - Parse natural language into calendar events
3. **Event Processing Workers** - Create events, apply dependencies, detect conflicts
4. **Notification Workers** - Send calendar invites, reminders, follow-ups
5. **Sync Workers** - Handle multiplayer data synchronization

**Key Design Decision:** Use **Cloudflare Workers AI** for NLP parsing instead of external APIs (Claude). This keeps all processing on the edge, reduces latency, and eliminates external dependencies.

---

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           INBOUND CHANNELS                                   │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│    [Twilio SMS]              [Resend Email]              [App Direct]       │
│         │                          │                          │             │
│         ▼                          ▼                          ▼             │
│    ┌─────────┐              ┌─────────────┐            ┌─────────────┐      │
│    │ Webhook │              │   Webhook   │            │  REST API   │      │
│    │ /sms    │              │   /email    │            │  /events    │      │
│    └────┬────┘              └──────┬──────┘            └──────┬──────┘      │
│         │                          │                          │             │
└─────────┼──────────────────────────┼──────────────────────────┼─────────────┘
          │                          │                          │
          ▼                          ▼                          ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                         WORKER LAYER (Cloudflare)                            │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌──────────────────────────────────────────────────────────────────────┐   │
│  │                      INGEST WORKER                                    │   │
│  │  - Validate webhook signatures                                        │   │
│  │  - Identify participant by phone/email                                │   │
│  │  - Find associated FarmOutRequest                                     │   │
│  │  - Queue message for NLP processing                                   │   │
│  └───────────────────────────┬──────────────────────────────────────────┘   │
│                              │                                              │
│                              ▼                                              │
│  ┌──────────────────────────────────────────────────────────────────────┐   │
│  │                      NLP QUEUE (Durable Object)                       │   │
│  │  - Rate limiting per user                                             │   │
│  │  - Batch processing for efficiency                                    │   │
│  │  - Retry logic with backoff                                           │   │
│  │  - Priority queue (paid users first)                                  │   │
│  └───────────────────────────┬──────────────────────────────────────────┘   │
│                              │                                              │
│                              ▼                                              │
│  ┌──────────────────────────────────────────────────────────────────────┐   │
│  │                      NLP PROCESSOR WORKER                             │   │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐                   │   │
│  │  │   Tier 1    │  │   Tier 2    │  │   Tier 3    │                   │   │
│  │  │ Rule-Based  │→ │ Workers AI  │→ │  External   │                   │   │
│  │  │   Parser    │  │   (Llama)   │  │    (Claude) │                   │   │
│  │  └─────────────┘  └─────────────┘  └─────────────┘                   │   │
│  │                                                                       │   │
│  │  Confidence threshold: 0.8 → 0.7 → 0.6 (cascade)                     │   │
│  └───────────────────────────┬──────────────────────────────────────────┘   │
│                              │                                              │
│                              ▼                                              │
│  ┌──────────────────────────────────────────────────────────────────────┐   │
│  │                      EVENT PROCESSOR WORKER                           │   │
│  │  - Create Event objects from parsed data                              │   │
│  │  - Apply dependency rules                                             │   │
│  │  - Detect conflicts                                                   │   │
│  │  - Update sync state                                                  │   │
│  └───────────────────────────┬──────────────────────────────────────────┘   │
│                              │                                              │
│                              ▼                                              │
│  ┌──────────────────────────────────────────────────────────────────────┐   │
│  │                      NOTIFICATION WORKER                              │   │
│  │  - Generate calendar invites (.ics)                                   │   │
│  │  - Send confirmation SMS/email                                        │   │
│  │  - Queue reminders                                                    │   │
│  │  - Handle delivery failures                                           │   │
│  └──────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                           STORAGE LAYER                                      │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐        │
│  │     R2      │  │     KV      │  │     D1      │  │   Queues    │        │
│  │  (Objects)  │  │   (Cache)   │  │  (SQLite)   │  │  (Messages) │        │
│  ├─────────────┤  ├─────────────┤  ├─────────────┤  ├─────────────┤        │
│  │ - Events    │  │ - Sessions  │  │ - Users     │  │ - NLP Jobs  │        │
│  │ - Farm Outs │  │ - Rate Lim  │  │ - Particip. │  │ - Notifs    │        │
│  │ - Conflicts │  │ - Lookups   │  │ - Circles   │  │ - Reminders │        │
│  └─────────────┘  └─────────────┘  └─────────────┘  └─────────────┘        │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## Worker Specifications

### 1. Ingest Worker (`/api/celander/ingest`)

**Purpose:** Receive and validate incoming SMS/email messages, queue for processing.

**Triggers:**

- POST `/api/celander/webhook/sms` (Twilio)
- POST `/api/celander/webhook/email` (Resend)

**Implementation:**

```typescript
// functions/api/celander/webhook/sms.ts

import { Hono } from 'hono';
import { validateTwilioSignature } from '../lib/twilio';
import { celenderLog } from '../lib/logger';

interface Env {
  CELANDER_QUEUE: Queue<NLPJob>;
  CELANDER_KV: KVNamespace;
  CELANDER_DB: D1Database;
  TWILIO_AUTH_TOKEN: string;
}

interface TwilioSMSPayload {
  From: string;
  Body: string;
  MessageSid: string;
  AccountSid: string;
  To: string;
}

interface NLPJob {
  id: string;
  type: 'sms' | 'email';
  participantId: string;
  farmOutRequestId: string;
  rawText: string;
  timezone: string;
  receivedAt: string;
  priority: 'high' | 'normal' | 'low';
}

const app = new Hono<{ Bindings: Env }>();

app.post('/webhook/sms', async (c) => {
  const env = c.env;

  // 1. Validate Twilio signature
  const signature = c.req.header('X-Twilio-Signature');
  const url = c.req.url;
  const body = (await c.req.parseBody()) as TwilioSMSPayload;

  if (!validateTwilioSignature(signature, url, body, env.TWILIO_AUTH_TOKEN)) {
    celenderLog.warn('Invalid Twilio signature', { from: body.From });
    return c.text('Forbidden', 403);
  }

  // 2. Identify participant by phone number
  const phoneHash = await hashPhone(body.From);
  const participant = await findParticipantByPhone(env.CELANDER_DB, phoneHash);

  if (!participant) {
    celenderLog.warn('Unknown phone number', { phoneHash });
    return c.text(
      '<?xml version="1.0" encoding="UTF-8"?><Response><Message>Sorry, I don\'t recognize this number. Please ask to be added to a Celander circle.</Message></Response>',
      200,
      {
        'Content-Type': 'text/xml',
      }
    );
  }

  // 3. Find active FarmOutRequest for this participant
  const farmOutRequest = await findActiveFarmOutRequest(env.CELANDER_DB, participant.id);

  if (!farmOutRequest) {
    // No active request - maybe they're just texting?
    celenderLog.info('No active farm-out request', { participantId: participant.id });
    return c.text(
      '<?xml version="1.0" encoding="UTF-8"?><Response><Message>Got your message! No active schedule request found. Ask your family/friend to send you a new request.</Message></Response>',
      200,
      {
        'Content-Type': 'text/xml',
      }
    );
  }

  // 4. Get user's timezone
  const user = await getUser(env.CELANDER_DB, farmOutRequest.userId);

  // 5. Queue for NLP processing
  const job: NLPJob = {
    id: crypto.randomUUID(),
    type: 'sms',
    participantId: participant.id,
    farmOutRequestId: farmOutRequest.id,
    rawText: body.Body,
    timezone: user.timezone || 'America/New_York',
    receivedAt: new Date().toISOString(),
    priority: user.subscription === 'taco_club' ? 'high' : 'normal',
  };

  await env.CELANDER_QUEUE.send(job);

  celenderLog.info('SMS queued for processing', {
    jobId: job.id,
    participantId: participant.id,
    textLength: body.Body.length,
  });

  // 6. Send immediate acknowledgment
  return c.text(
    `<?xml version="1.0" encoding="UTF-8"?><Response><Message>Got it! Processing your schedule... You'll get a calendar invite shortly.</Message></Response>`,
    200,
    {
      'Content-Type': 'text/xml',
    }
  );
});

export default app;
```

**Email Webhook (Resend):**

```typescript
// functions/api/celander/webhook/email.ts

import { Hono } from 'hono';
import { validateResendSignature } from '../lib/resend';
import { celenderLog } from '../lib/logger';

interface ResendEmailPayload {
  type: 'email.received';
  data: {
    from: string;
    to: string;
    subject: string;
    text: string;
    html: string;
    headers: Record<string, string>;
  };
}

app.post('/webhook/email', async (c) => {
  const env = c.env;

  // 1. Validate Resend webhook signature
  const signature = c.req.header('Resend-Signature');
  const rawBody = await c.req.text();

  if (!validateResendSignature(signature, rawBody, env.RESEND_WEBHOOK_SECRET)) {
    celenderLog.warn('Invalid Resend signature');
    return c.json({ error: 'Forbidden' }, 403);
  }

  const payload: ResendEmailPayload = JSON.parse(rawBody);

  // 2. Extract farm-out request ID from reply-to alias
  // Format: reply-{farmOutRequestId}@celander.app
  const toAddress = payload.data.to;
  const farmOutRequestId = extractFarmOutRequestId(toAddress);

  if (!farmOutRequestId) {
    celenderLog.warn('Could not extract farm-out ID from email', { to: toAddress });
    return c.json({ error: 'Invalid reply address' }, 400);
  }

  // 3. Find participant by email
  const participant = await findParticipantByEmail(env.CELANDER_DB, payload.data.from);

  if (!participant) {
    celenderLog.warn('Unknown email sender', { from: payload.data.from });
    return c.json({ error: 'Unknown sender' }, 400);
  }

  // 4. Get farm-out request and user timezone
  const farmOutRequest = await getFarmOutRequest(env.CELANDER_DB, farmOutRequestId);
  const user = await getUser(env.CELANDER_DB, farmOutRequest.userId);

  // 5. Queue for NLP processing
  const job: NLPJob = {
    id: crypto.randomUUID(),
    type: 'email',
    participantId: participant.id,
    farmOutRequestId: farmOutRequestId,
    rawText: payload.data.text || stripHtml(payload.data.html),
    timezone: user.timezone || 'America/New_York',
    receivedAt: new Date().toISOString(),
    priority: user.subscription === 'taco_club' ? 'high' : 'normal',
  };

  await env.CELANDER_QUEUE.send(job);

  celenderLog.info('Email queued for processing', {
    jobId: job.id,
    participantId: participant.id,
  });

  return c.json({ success: true });
});
```

---

### 2. NLP Queue (Durable Object)

**Purpose:** Manage NLP processing queue with rate limiting, prioritization, and batching.

**Why Durable Object?**

- Persistent state across requests
- Single-threaded execution (no race conditions)
- Geographic distribution (runs near users)
- WebSocket support for real-time updates

**Implementation:**

```typescript
// functions/durable-objects/nlp-queue.ts

import { DurableObject } from 'cloudflare:workers';

interface QueuedJob {
  job: NLPJob;
  addedAt: number;
  retryCount: number;
}

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

export class NLPQueueDO extends DurableObject {
  private highPriorityQueue: QueuedJob[] = [];
  private normalPriorityQueue: QueuedJob[] = [];
  private lowPriorityQueue: QueuedJob[] = [];
  private rateLimits: Map<string, RateLimitEntry> = new Map();
  private processing: boolean = false;

  // Rate limits per user per hour
  private static RATE_LIMITS = {
    free: 10,
    celander_sync: 50,
    taco_club: 200,
  };

  async enqueue(job: NLPJob): Promise<{ queued: boolean; position?: number; error?: string }> {
    // Check rate limit
    const rateLimitKey = `user:${job.participantId}`;
    const rateLimit = this.rateLimits.get(rateLimitKey);
    const now = Date.now();

    if (rateLimit && rateLimit.resetAt > now) {
      const limit = NLPQueueDO.RATE_LIMITS[job.priority === 'high' ? 'taco_club' : 'normal'];
      if (rateLimit.count >= limit) {
        return { queued: false, error: 'Rate limit exceeded. Try again later.' };
      }
      rateLimit.count++;
    } else {
      this.rateLimits.set(rateLimitKey, { count: 1, resetAt: now + 3600000 }); // 1 hour
    }

    // Add to appropriate queue
    const queuedJob: QueuedJob = { job, addedAt: now, retryCount: 0 };

    switch (job.priority) {
      case 'high':
        this.highPriorityQueue.push(queuedJob);
        break;
      case 'low':
        this.lowPriorityQueue.push(queuedJob);
        break;
      default:
        this.normalPriorityQueue.push(queuedJob);
    }

    // Trigger processing if not already running
    if (!this.processing) {
      this.ctx.waitUntil(this.processQueue());
    }

    const totalPosition =
      this.highPriorityQueue.length +
      this.normalPriorityQueue.length +
      this.lowPriorityQueue.length;

    return { queued: true, position: totalPosition };
  }

  private async processQueue(): Promise<void> {
    this.processing = true;

    while (this.hasJobs()) {
      const queuedJob = this.getNextJob();
      if (!queuedJob) break;

      try {
        await this.processJob(queuedJob);
      } catch (error) {
        // Retry logic with exponential backoff
        if (queuedJob.retryCount < 3) {
          queuedJob.retryCount++;
          const delay = Math.pow(2, queuedJob.retryCount) * 1000; // 2s, 4s, 8s
          await this.sleep(delay);
          this.normalPriorityQueue.push(queuedJob); // Re-queue with normal priority
        } else {
          // Max retries exceeded - log and notify
          console.error('NLP job failed after 3 retries', {
            jobId: queuedJob.job.id,
            error,
          });
          await this.notifyFailure(queuedJob.job);
        }
      }

      // Small delay between jobs to avoid overwhelming downstream services
      await this.sleep(100);
    }

    this.processing = false;
  }

  private hasJobs(): boolean {
    return (
      this.highPriorityQueue.length > 0 ||
      this.normalPriorityQueue.length > 0 ||
      this.lowPriorityQueue.length > 0
    );
  }

  private getNextJob(): QueuedJob | undefined {
    // Priority order: high > normal > low
    if (this.highPriorityQueue.length > 0) {
      return this.highPriorityQueue.shift();
    }
    if (this.normalPriorityQueue.length > 0) {
      return this.normalPriorityQueue.shift();
    }
    if (this.lowPriorityQueue.length > 0) {
      return this.lowPriorityQueue.shift();
    }
    return undefined;
  }

  private async processJob(queuedJob: QueuedJob): Promise<void> {
    const { job } = queuedJob;

    // Call NLP processor (separate worker)
    const response = await this.env.NLP_PROCESSOR.fetch(
      new Request('https://nlp-processor/process', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(job),
      })
    );

    if (!response.ok) {
      throw new Error(`NLP processor returned ${response.status}`);
    }

    const result = await response.json();

    // Forward to event processor
    await this.env.EVENT_PROCESSOR.fetch(
      new Request('https://event-processor/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...job,
          parsedEvents: result.parsedEvents,
          confidence: result.confidence,
        }),
      })
    );
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  private async notifyFailure(job: NLPJob): Promise<void> {
    // Send failure notification to user
    await this.env.NOTIFICATION_WORKER.fetch(
      new Request('https://notification-worker/failure', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: job.participantId,
          farmOutRequestId: job.farmOutRequestId,
          error: 'Could not parse your schedule response. Please try rephrasing.',
        }),
      })
    );
  }
}
```

---

### 3. NLP Processor Worker

**Purpose:** Parse natural language text into structured calendar events.

**Multi-Tier Approach (Cost Optimization):**

| Tier       | Method                          | Cost        | Accuracy | Use When                                  |
| ---------- | ------------------------------- | ----------- | -------- | ----------------------------------------- |
| **Tier 1** | Rule-Based Parser               | Free        | 60-70%   | Simple patterns ("Thursday 3pm dentist")  |
| **Tier 2** | Cloudflare Workers AI (Llama 3) | ~$0.001/req | 80-85%   | Complex patterns, Tier 1 confidence < 80% |
| **Tier 3** | External API (Claude)           | ~$0.01/req  | 95%+     | Tier 2 confidence < 70%, premium users    |

**Implementation:**

```typescript
// functions/workers/nlp-processor.ts

import { Ai } from '@cloudflare/ai';

interface Env {
  AI: Ai;
  ANTHROPIC_API_KEY: string;
}

interface ParsedEvent {
  title: string;
  start: string; // ISO 8601
  end: string;
  allDay: boolean;
  confidence: number;
  rawText: string;
  parsedBy: 'rule-based' | 'workers-ai' | 'claude';
}

interface NLPResult {
  parsedEvents: ParsedEvent[];
  overallConfidence: number;
  processingTime: number;
  tier: 1 | 2 | 3;
}

// ═══════════════════════════════════════════════════════════════════════════════
// TIER 1: RULE-BASED PARSER (FREE)
// ═══════════════════════════════════════════════════════════════════════════════

class RuleBasedParser {
  private static DAY_PATTERNS = {
    'monday|mon': 1,
    'tuesday|tue|tues': 2,
    'wednesday|wed': 3,
    'thursday|thu|thur|thurs': 4,
    'friday|fri': 5,
    'saturday|sat': 6,
    'sunday|sun': 0,
  };

  private static MONTH_PATTERNS = {
    'january|jan': 0,
    'february|feb': 1,
    'march|mar': 2,
    'april|apr': 3,
    may: 4,
    'june|jun': 5,
    'july|jul': 6,
    'august|aug': 7,
    'september|sep|sept': 8,
    'october|oct': 9,
    'november|nov': 10,
    'december|dec': 11,
  };

  private static TIME_PATTERNS = [
    // "3pm", "3:30pm", "3:30 pm"
    /(\d{1,2})(?::(\d{2}))?\s*(am|pm)/gi,
    // "15:00", "15:30"
    /(\d{1,2}):(\d{2})(?!\s*(am|pm))/gi,
    // "at 3", "at 3:30"
    /at\s+(\d{1,2})(?::(\d{2}))?/gi,
  ];

  private static EVENT_PATTERNS = [
    // "Feb 14 dinner 7pm" or "dinner Feb 14 7pm"
    /(?:(\w+)\s+(\d{1,2}))\s+(.+?)\s+(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)/gi,
    // "Thursday 3pm dentist" or "dentist Thursday 3pm"
    /(?:(monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tue|wed|thu|fri|sat|sun))\s+(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)\s+(.+)/gi,
    // "3pm-5pm meeting" (time range)
    /(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)\s*[-–to]+\s*(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)\s+(.+)/gi,
  ];

  parse(text: string, context: { timezone: string; currentDate: string }): ParsedEvent[] {
    const results: ParsedEvent[] = [];
    const lines = text
      .split(/[,\n;]+/)
      .map((l) => l.trim())
      .filter(Boolean);

    for (const line of lines) {
      const event = this.parseLine(line, context);
      if (event) {
        results.push(event);
      }
    }

    return results;
  }

  private parseLine(
    line: string,
    context: { timezone: string; currentDate: string }
  ): ParsedEvent | null {
    // Try each pattern
    for (const pattern of RuleBasedParser.EVENT_PATTERNS) {
      const match = pattern.exec(line);
      if (match) {
        return this.buildEvent(match, line, context);
      }
      pattern.lastIndex = 0; // Reset regex state
    }

    // Fallback: Try to extract any date/time mentions
    const dateTime = this.extractDateTime(line, context);
    if (dateTime) {
      const title = this.extractTitle(line, dateTime.rawTime);
      return {
        title: title || 'Event',
        start: dateTime.start,
        end: dateTime.end,
        allDay: false,
        confidence: title ? 0.7 : 0.5, // Lower confidence without clear title
        rawText: line,
        parsedBy: 'rule-based',
      };
    }

    return null;
  }

  private buildEvent(
    match: RegExpExecArray,
    line: string,
    context: { timezone: string; currentDate: string }
  ): ParsedEvent {
    // Implementation varies by pattern matched
    // This is a simplified version
    const dateTime = this.extractDateTime(line, context);
    const title = this.extractTitle(line, dateTime?.rawTime);

    return {
      title: title || 'Event',
      start: dateTime?.start || this.getDefaultDateTime(context),
      end: dateTime?.end || this.getDefaultEndTime(dateTime?.start, context),
      allDay: false,
      confidence: 0.8,
      rawText: line,
      parsedBy: 'rule-based',
    };
  }

  private extractDateTime(
    line: string,
    context: { timezone: string; currentDate: string }
  ): { start: string; end: string; rawTime: string } | null {
    // Extract time patterns
    for (const pattern of RuleBasedParser.TIME_PATTERNS) {
      const match = pattern.exec(line);
      if (match) {
        const hour = parseInt(match[1]);
        const minute = parseInt(match[2] || '0');
        const isPM = match[3]?.toLowerCase() === 'pm';

        let hour24 = hour;
        if (isPM && hour !== 12) hour24 += 12;
        if (!isPM && hour === 12) hour24 = 0;

        // Find date (day of week or specific date)
        const date = this.extractDate(line, context);

        const startDate = new Date(date);
        startDate.setHours(hour24, minute, 0, 0);

        const endDate = new Date(startDate);
        endDate.setHours(endDate.getHours() + 1); // Default 1 hour duration

        pattern.lastIndex = 0;
        return {
          start: startDate.toISOString(),
          end: endDate.toISOString(),
          rawTime: match[0],
        };
      }
      pattern.lastIndex = 0;
    }

    return null;
  }

  private extractDate(line: string, context: { timezone: string; currentDate: string }): string {
    const currentDate = new Date(context.currentDate);

    // Check for "next" prefix
    const hasNext = /next\s+/i.test(line);

    // Check for day of week
    for (const [pattern, dayNum] of Object.entries(RuleBasedParser.DAY_PATTERNS)) {
      const regex = new RegExp(`\\b(${pattern})\\b`, 'i');
      if (regex.test(line)) {
        const targetDay = dayNum as number;
        const currentDay = currentDate.getDay();
        let daysUntil = targetDay - currentDay;

        if (daysUntil <= 0 || hasNext) {
          daysUntil += 7;
        }

        const targetDate = new Date(currentDate);
        targetDate.setDate(targetDate.getDate() + daysUntil);
        return targetDate.toISOString().split('T')[0];
      }
    }

    // Check for "Feb 14" or "February 14" pattern
    for (const [pattern, monthNum] of Object.entries(RuleBasedParser.MONTH_PATTERNS)) {
      const regex = new RegExp(`\\b(${pattern})\\s+(\\d{1,2})\\b`, 'i');
      const match = regex.exec(line);
      if (match) {
        const day = parseInt(match[2]);
        const year = currentDate.getFullYear();
        return new Date(year, monthNum as number, day).toISOString().split('T')[0];
      }
    }

    // Default to today
    return context.currentDate;
  }

  private extractTitle(line: string, rawTime?: string): string {
    // Remove date/time patterns to get title
    let title = line;

    // Remove time patterns
    if (rawTime) {
      title = title.replace(rawTime, '');
    }

    // Remove day/month patterns
    for (const pattern of Object.keys(RuleBasedParser.DAY_PATTERNS)) {
      title = title.replace(new RegExp(`\\b(next\\s+)?(${pattern})\\b`, 'gi'), '');
    }
    for (const pattern of Object.keys(RuleBasedParser.MONTH_PATTERNS)) {
      title = title.replace(new RegExp(`\\b(${pattern})\\s+\\d{1,2}\\b`, 'gi'), '');
    }

    // Clean up
    title = title.replace(/\s+/g, ' ').trim();
    title = title.replace(/^[-–:,]\s*/, '').replace(/\s*[-–:,]$/, '');

    // Capitalize first letter
    if (title) {
      title = title.charAt(0).toUpperCase() + title.slice(1);
    }

    return title;
  }

  private getDefaultDateTime(context: { currentDate: string }): string {
    return new Date(context.currentDate + 'T12:00:00').toISOString();
  }

  private getDefaultEndTime(start: string | undefined, context: { currentDate: string }): string {
    if (start) {
      const endDate = new Date(start);
      endDate.setHours(endDate.getHours() + 1);
      return endDate.toISOString();
    }
    return new Date(context.currentDate + 'T13:00:00').toISOString();
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// TIER 2: CLOUDFLARE WORKERS AI (LLAMA 3)
// ═══════════════════════════════════════════════════════════════════════════════

class WorkersAIParser {
  constructor(private ai: Ai) {}

  async parse(
    text: string,
    context: { timezone: string; currentDate: string }
  ): Promise<ParsedEvent[]> {
    const prompt = this.buildPrompt(text, context);

    const response = await this.ai.run('@cf/meta/llama-3-8b-instruct', {
      messages: [
        {
          role: 'system',
          content: `You are a calendar event extractor. Extract events from text and return valid JSON only. Current date: ${context.currentDate}. Timezone: ${context.timezone}.`,
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      max_tokens: 1024,
      temperature: 0.1, // Low temperature for consistent parsing
    });

    try {
      const events = this.parseResponse(response.response);
      return events.map((e) => ({ ...e, parsedBy: 'workers-ai' as const }));
    } catch (error) {
      console.error('Workers AI parsing failed', error);
      return [];
    }
  }

  private buildPrompt(text: string, context: { timezone: string; currentDate: string }): string {
    return `Extract calendar events from this text and return a JSON array:

Text: "${text}"

Return format (JSON array only, no explanation):
[
  {
    "title": "event title",
    "start": "ISO 8601 datetime",
    "end": "ISO 8601 datetime",
    "allDay": false,
    "confidence": 0.0-1.0,
    "rawText": "original text snippet"
  }
]

Rules:
- Current date is ${context.currentDate}
- "Thursday" means the next Thursday from today
- "next Thursday" means the Thursday after that
- If no end time given, assume 1 hour duration
- If no specific time, use 12:00 PM
- Confidence should reflect how certain you are (0.9+ for explicit dates/times)

If no events found, return: []`;
  }

  private parseResponse(response: string): ParsedEvent[] {
    // Extract JSON from response (may have markdown code blocks)
    const jsonMatch = response.match(/\[[\s\S]*\]/);
    if (!jsonMatch) return [];

    const parsed = JSON.parse(jsonMatch[0]);
    return Array.isArray(parsed) ? parsed : [];
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// TIER 3: EXTERNAL API (CLAUDE) - FALLBACK
// ═══════════════════════════════════════════════════════════════════════════════

class ClaudeParser {
  constructor(private apiKey: string) {}

  async parse(
    text: string,
    context: { timezone: string; currentDate: string }
  ): Promise<ParsedEvent[]> {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': this.apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-3-5-sonnet-20241022',
        max_tokens: 1024,
        temperature: 0.1,
        messages: [
          {
            role: 'user',
            content: this.buildPrompt(text, context),
          },
        ],
      }),
    });

    if (!response.ok) {
      throw new Error(`Claude API error: ${response.status}`);
    }

    const result = await response.json();
    const content = result.content[0].text;

    try {
      const events = this.parseResponse(content);
      return events.map((e) => ({ ...e, parsedBy: 'claude' as const }));
    } catch (error) {
      console.error('Claude parsing failed', error);
      return [];
    }
  }

  private buildPrompt(text: string, context: { timezone: string; currentDate: string }): string {
    return `Extract calendar events from this text. Return ONLY a JSON array, no other text.

Text: "${text}"

Context:
- Current date: ${context.currentDate}
- Timezone: ${context.timezone}

Return format:
[
  {
    "title": "descriptive event title",
    "start": "2026-02-14T19:00:00-05:00",
    "end": "2026-02-14T21:00:00-05:00",
    "allDay": false,
    "confidence": 0.95,
    "rawText": "Feb 14 dinner 7pm"
  }
]

Rules:
- Parse all events mentioned, even vague ones
- Infer reasonable end times (dinner = 2 hours, meeting = 1 hour, dentist = 1 hour)
- Use high confidence (0.9+) for explicit dates/times
- Use lower confidence (0.6-0.8) for inferred details
- Return empty array [] if no events found`;
  }

  private parseResponse(response: string): ParsedEvent[] {
    const jsonMatch = response.match(/\[[\s\S]*\]/);
    if (!jsonMatch) return [];

    const parsed = JSON.parse(jsonMatch[0]);
    return Array.isArray(parsed) ? parsed : [];
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN PROCESSOR (TIERED APPROACH)
// ═══════════════════════════════════════════════════════════════════════════════

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method !== 'POST') {
      return new Response('Method not allowed', { status: 405 });
    }

    const startTime = Date.now();
    const job: NLPJob = await request.json();

    const context = {
      timezone: job.timezone,
      currentDate: new Date().toISOString().split('T')[0],
    };

    let result: NLPResult;

    // Tier 1: Rule-based parsing (free)
    const ruleBasedParser = new RuleBasedParser();
    const tier1Results = ruleBasedParser.parse(job.rawText, context);
    const tier1Confidence = this.calculateOverallConfidence(tier1Results);

    if (tier1Confidence >= 0.8) {
      result = {
        parsedEvents: tier1Results,
        overallConfidence: tier1Confidence,
        processingTime: Date.now() - startTime,
        tier: 1,
      };
    } else {
      // Tier 2: Workers AI (cheap)
      const workersAIParser = new WorkersAIParser(env.AI);
      const tier2Results = await workersAIParser.parse(job.rawText, context);
      const tier2Confidence = this.calculateOverallConfidence(tier2Results);

      if (tier2Confidence >= 0.7) {
        result = {
          parsedEvents: tier2Results,
          overallConfidence: tier2Confidence,
          processingTime: Date.now() - startTime,
          tier: 2,
        };
      } else {
        // Tier 3: Claude API (expensive, high accuracy)
        // Only use for premium users or when other tiers fail
        if (job.priority === 'high' || tier2Confidence < 0.5) {
          const claudeParser = new ClaudeParser(env.ANTHROPIC_API_KEY);
          const tier3Results = await claudeParser.parse(job.rawText, context);
          const tier3Confidence = this.calculateOverallConfidence(tier3Results);

          result = {
            parsedEvents: tier3Results,
            overallConfidence: tier3Confidence,
            processingTime: Date.now() - startTime,
            tier: 3,
          };
        } else {
          // Use Tier 2 results even with lower confidence
          result = {
            parsedEvents: tier2Results,
            overallConfidence: tier2Confidence,
            processingTime: Date.now() - startTime,
            tier: 2,
          };
        }
      }
    }

    return new Response(JSON.stringify(result), {
      headers: { 'Content-Type': 'application/json' },
    });
  },

  calculateOverallConfidence(events: ParsedEvent[]): number {
    if (events.length === 0) return 0;
    const sum = events.reduce((acc, e) => acc + e.confidence, 0);
    return sum / events.length;
  },
};
```

---

### 4. Event Processor Worker

**Purpose:** Create calendar events from parsed data, apply dependency rules, detect conflicts.

```typescript
// functions/workers/event-processor.ts

interface Env {
  CELANDER_R2: R2Bucket;
  CELANDER_DB: D1Database;
  NOTIFICATION_QUEUE: Queue<NotificationJob>;
}

interface EventProcessorInput {
  participantId: string;
  farmOutRequestId: string;
  parsedEvents: ParsedEvent[];
  confidence: number;
  timezone: string;
}

interface NotificationJob {
  type: 'calendar_invite' | 'conflict_alert' | 'confirmation';
  userId: string;
  participantId?: string;
  eventIds: string[];
  data: Record<string, unknown>;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method !== 'POST') {
      return new Response('Method not allowed', { status: 405 });
    }

    const input: EventProcessorInput = await request.json();

    // 1. Get farm-out request and user info
    const farmOutRequest = await this.getFarmOutRequest(env, input.farmOutRequestId);
    const user = await this.getUser(env, farmOutRequest.userId);
    const participant = await this.getParticipant(env, input.participantId);

    // 2. Create events
    const createdEvents: Event[] = [];

    for (const parsed of input.parsedEvents) {
      // Check if confidence is too low
      if (parsed.confidence < 0.6) {
        // Queue for manual review instead of auto-creating
        await this.queueForReview(env, parsed, input.farmOutRequestId);
        continue;
      }

      const event: Event = {
        id: crypto.randomUUID(),
        title: parsed.title,
        start: new Date(parsed.start),
        end: new Date(parsed.end),
        allDay: parsed.allDay,
        ownerId: input.participantId, // Participant owns their events
        createdBy: farmOutRequest.userId, // But user created via farm-out
        participants: [],
        type: 'personal',
        farmedOut: true,
        farmOutRequestId: input.farmOutRequestId,
        rsvps: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      // Save event
      await this.saveEvent(env, user.id, event);
      createdEvents.push(event);
    }

    // 3. Apply dependency rules
    const dependencyRules = await this.getDependencyRules(env, user.id);
    const dependencyEvents: Event[] = [];

    for (const event of createdEvents) {
      for (const rule of dependencyRules) {
        if (this.ruleApplies(rule, event, participant)) {
          const depEvent = this.createDependencyEvent(rule, event, user);
          await this.saveEvent(env, user.id, depEvent);
          dependencyEvents.push(depEvent);
        }
      }
    }

    // 4. Detect conflicts
    const allEvents = [...createdEvents, ...dependencyEvents];
    const existingEvents = await this.getUserEvents(env, user.id, {
      start: this.getMinDate(allEvents),
      end: this.getMaxDate(allEvents),
    });

    const conflicts = this.detectConflicts([...existingEvents, ...allEvents]);

    for (const conflict of conflicts) {
      await this.saveConflict(env, user.id, conflict);
    }

    // 5. Update farm-out request with response
    await this.updateFarmOutRequest(env, input.farmOutRequestId, {
      participantId: input.participantId,
      rawText: input.parsedEvents.map((e) => e.rawText).join(', '),
      parsedEvents: input.parsedEvents,
      confidence: input.confidence,
      processedAt: new Date(),
      status: 'processed',
    });

    // 6. Queue notifications
    // Calendar invite to participant
    await env.NOTIFICATION_QUEUE.send({
      type: 'calendar_invite',
      userId: user.id,
      participantId: input.participantId,
      eventIds: createdEvents.map((e) => e.id),
      data: {
        participantEmail: participant.email,
        participantPhone: participant.phone,
      },
    });

    // Conflict alerts to user
    if (conflicts.length > 0) {
      await env.NOTIFICATION_QUEUE.send({
        type: 'conflict_alert',
        userId: user.id,
        eventIds: conflicts.flatMap((c) => c.events),
        data: { conflicts },
      });
    }

    // Confirmation to user (new events created)
    await env.NOTIFICATION_QUEUE.send({
      type: 'confirmation',
      userId: user.id,
      participantId: input.participantId,
      eventIds: createdEvents.map((e) => e.id),
      data: {
        participantName: participant.name,
        eventCount: createdEvents.length,
        dependencyCount: dependencyEvents.length,
      },
    });

    return new Response(
      JSON.stringify({
        success: true,
        eventsCreated: createdEvents.length,
        dependenciesCreated: dependencyEvents.length,
        conflictsDetected: conflicts.length,
      }),
      {
        headers: { 'Content-Type': 'application/json' },
      }
    );
  },

  ruleApplies(rule: DependencyRule, event: Event, participant: Participant): boolean {
    // Check if the event owner matches the rule trigger
    if (rule.trigger.participantId !== participant.id) {
      return false;
    }

    // Check event type filter if specified
    if (rule.trigger.eventTypes && !rule.trigger.eventTypes.includes(event.type)) {
      return false;
    }

    return true;
  },

  createDependencyEvent(rule: DependencyRule, parentEvent: Event, user: User): Event {
    return {
      id: crypto.randomUUID(),
      title: rule.effect.title,
      start: parentEvent.start,
      end: parentEvent.end,
      allDay: parentEvent.allDay,
      ownerId: rule.effect.assignTo,
      createdBy: user.id,
      participants: rule.effect.participants,
      type: 'dependency',
      parentEventId: parentEvent.id,
      dependencyRule: {
        condition: rule.trigger.condition,
        affectedParticipants: rule.effect.participants,
      },
      farmedOut: false,
      rsvps: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  },

  detectConflicts(events: Event[]): Conflict[] {
    const conflicts: Conflict[] = [];

    // Sort by start time
    const sorted = events.sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());

    for (let i = 0; i < sorted.length; i++) {
      for (let j = i + 1; j < sorted.length; j++) {
        const eventA = sorted[i];
        const eventB = sorted[j];

        // Skip if different owners (not a conflict for the same user)
        if (eventA.ownerId !== eventB.ownerId) {
          continue;
        }

        // Check for overlap
        if (this.eventsOverlap(eventA, eventB)) {
          conflicts.push({
            id: crypto.randomUUID(),
            userId: eventA.ownerId,
            events: [eventA.id, eventB.id],
            type: 'overlap',
            severity:
              eventA.type === 'dependency' || eventB.type === 'dependency' ? 'warning' : 'error',
            status: 'pending',
            detectedAt: new Date(),
            updatedAt: new Date(),
          });
        }
      }
    }

    return conflicts;
  },

  eventsOverlap(a: Event, b: Event): boolean {
    const aStart = new Date(a.start).getTime();
    const aEnd = new Date(a.end).getTime();
    const bStart = new Date(b.start).getTime();
    const bEnd = new Date(b.end).getTime();

    return aStart < bEnd && aEnd > bStart;
  },

  // ... storage methods (saveEvent, getUser, etc.)
};
```

---

### 5. Notification Worker

**Purpose:** Send calendar invites, confirmations, reminders, and alerts.

```typescript
// functions/workers/notification-worker.ts

interface Env {
  RESEND_API_KEY: string;
  TWILIO_ACCOUNT_SID: string;
  TWILIO_AUTH_TOKEN: string;
  TWILIO_PHONE_NUMBER: string;
  CELANDER_R2: R2Bucket;
  CELANDER_DB: D1Database;
}

interface NotificationJob {
  type: 'calendar_invite' | 'conflict_alert' | 'confirmation' | 'reminder' | 'failure';
  userId: string;
  participantId?: string;
  eventIds: string[];
  data: Record<string, unknown>;
}

export default {
  async queue(batch: MessageBatch<NotificationJob>, env: Env): Promise<void> {
    for (const message of batch.messages) {
      try {
        await this.processNotification(message.body, env);
        message.ack();
      } catch (error) {
        console.error('Notification failed', { job: message.body, error });
        message.retry({ delaySeconds: 60 }); // Retry after 1 minute
      }
    }
  },

  async processNotification(job: NotificationJob, env: Env): Promise<void> {
    switch (job.type) {
      case 'calendar_invite':
        await this.sendCalendarInvite(job, env);
        break;
      case 'conflict_alert':
        await this.sendConflictAlert(job, env);
        break;
      case 'confirmation':
        await this.sendConfirmation(job, env);
        break;
      case 'reminder':
        await this.sendReminder(job, env);
        break;
      case 'failure':
        await this.sendFailureNotice(job, env);
        break;
    }
  },

  async sendCalendarInvite(job: NotificationJob, env: Env): Promise<void> {
    const participant = await this.getParticipant(env, job.participantId!);
    const events = await Promise.all(job.eventIds.map((id) => this.getEvent(env, job.userId, id)));

    // Generate .ics file for all events
    const icsContent = this.generateICS(events, participant);

    // Send via email if available
    if (participant.email) {
      await this.sendEmail(env, {
        to: participant.email,
        subject: `Calendar Update: ${events.length} event(s) added`,
        html: this.buildCalendarInviteHTML(events),
        attachments: [
          {
            filename: 'events.ics',
            content: Buffer.from(icsContent).toString('base64'),
            contentType: 'text/calendar; method=REQUEST',
          },
        ],
      });
    }

    // Send via SMS if no email or SMS preferred
    if (participant.phone && (!participant.email || participant.preferredContactMethod === 'sms')) {
      const gcalLinks = events.map((e) => this.generateGoogleCalendarLink(e));
      await this.sendSMS(env, {
        to: participant.phone,
        body: `Your events were added to the calendar. Add to your calendar: ${gcalLinks[0]}${events.length > 1 ? ` (+${events.length - 1} more)` : ''}`,
      });
    }
  },

  async sendConflictAlert(job: NotificationJob, env: Env): Promise<void> {
    const user = await this.getUser(env, job.userId);
    const conflicts = job.data.conflicts as Conflict[];

    // Send push notification to app (if user has it open)
    // For now, send email summary
    if (user.email) {
      await this.sendEmail(env, {
        to: user.email,
        subject: `Schedule Conflict Detected (${conflicts.length})`,
        html: this.buildConflictAlertHTML(conflicts, job.eventIds, env),
      });
    }
  },

  async sendConfirmation(job: NotificationJob, env: Env): Promise<void> {
    const user = await this.getUser(env, job.userId);
    const { participantName, eventCount, dependencyCount } = job.data;

    // In-app notification (via sync state)
    await this.createInAppNotification(env, job.userId, {
      type: 'events_added',
      title: `${participantName} responded`,
      body: `${eventCount} event(s) added${dependencyCount > 0 ? `, ${dependencyCount} dependency event(s) created` : ''}`,
      eventIds: job.eventIds,
    });
  },

  async sendReminder(job: NotificationJob, env: Env): Promise<void> {
    const participant = await this.getParticipant(env, job.participantId!);
    const farmOutRequest = job.data.farmOutRequest as FarmOutRequest;

    if (participant.phone) {
      await this.sendSMS(env, {
        to: participant.phone,
        body: `Reminder: ${farmOutRequest.message} Reply with your schedule!`,
      });
    } else if (participant.email) {
      await this.sendEmail(env, {
        to: participant.email,
        subject: `Reminder: Schedule Request`,
        html: `<p>Just a friendly reminder! ${farmOutRequest.message}</p><p>Reply to this email with your schedule.</p>`,
      });
    }
  },

  async sendFailureNotice(job: NotificationJob, env: Env): Promise<void> {
    const user = await this.getUser(env, job.userId);

    await this.createInAppNotification(env, job.userId, {
      type: 'parsing_failed',
      title: 'Could not parse response',
      body: job.data.error as string,
      action: 'manual_review',
    });
  },

  // ═══════════════════════════════════════════════════════════════════════════════
  // HELPER METHODS
  // ═══════════════════════════════════════════════════════════════════════════════

  generateICS(events: Event[], organizer: Participant): string {
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Celander//TACo//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:REQUEST',
    ];

    for (const event of events) {
      lines.push(
        'BEGIN:VEVENT',
        `UID:${event.id}@celander.app`,
        `DTSTAMP:${this.formatICSDate(new Date())}`,
        `DTSTART:${this.formatICSDate(event.start)}`,
        `DTEND:${this.formatICSDate(event.end)}`,
        `SUMMARY:${this.escapeICS(event.title)}`,
        event.description ? `DESCRIPTION:${this.escapeICS(event.description)}` : '',
        `ORGANIZER;CN=${organizer.name}:mailto:${organizer.email || 'noreply@celander.app'}`,
        'STATUS:CONFIRMED',
        'SEQUENCE:0',
        'END:VEVENT'
      );
    }

    lines.push('END:VCALENDAR');

    return lines.filter(Boolean).join('\r\n');
  },

  formatICSDate(date: Date | string): string {
    const d = new Date(date);
    return d
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d{3}/, '');
  },

  escapeICS(text: string): string {
    return text
      .replace(/\\/g, '\\\\')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,')
      .replace(/\n/g, '\\n');
  },

  generateGoogleCalendarLink(event: Event): string {
    const params = new URLSearchParams({
      action: 'TEMPLATE',
      text: event.title,
      dates: `${this.formatGCalDate(event.start)}/${this.formatGCalDate(event.end)}`,
      details: event.description || '',
    });

    return `https://calendar.google.com/calendar/render?${params.toString()}`;
  },

  formatGCalDate(date: Date | string): string {
    const d = new Date(date);
    return d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  },

  async sendEmail(
    env: Env,
    options: {
      to: string;
      subject: string;
      html: string;
      attachments?: Array<{
        filename: string;
        content: string;
        contentType: string;
      }>;
    }
  ): Promise<void> {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from: 'Celander <calendar@celander.app>',
        to: options.to,
        subject: options.subject,
        html: options.html,
        attachments: options.attachments,
      }),
    });

    if (!response.ok) {
      throw new Error(`Resend error: ${response.status}`);
    }
  },

  async sendSMS(env: Env, options: { to: string; body: string }): Promise<void> {
    const params = new URLSearchParams({
      From: env.TWILIO_PHONE_NUMBER,
      To: options.to,
      Body: options.body,
    });

    const response = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}/Messages.json`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Authorization: `Basic ${btoa(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`)}`,
        },
        body: params.toString(),
      }
    );

    if (!response.ok) {
      throw new Error(`Twilio error: ${response.status}`);
    }
  },

  buildCalendarInviteHTML(events: Event[]): string {
    return `
      <div style="font-family: system-ui, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #1a1410;">Your Events Have Been Added</h2>
        ${events
          .map(
            (event) => `
          <div style="background: #fff8f0; border-radius: 8px; padding: 16px; margin: 16px 0;">
            <h3 style="margin: 0 0 8px; color: #1a1410;">${event.title}</h3>
            <p style="margin: 0; color: #666;">
              ${new Date(event.start).toLocaleDateString('en-US', {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
              })}
              at
              ${new Date(event.start).toLocaleTimeString('en-US', {
                hour: 'numeric',
                minute: '2-digit',
              })}
            </p>
          </div>
        `
          )
          .join('')}
        <p style="color: #666;">
          The attached .ics file will add these events to your calendar.
        </p>
      </div>
    `;
  },

  buildConflictAlertHTML(conflicts: Conflict[], eventIds: string[], env: Env): string {
    return `
      <div style="font-family: system-ui, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #dc2626;">Schedule Conflicts Detected</h2>
        <p>We found ${conflicts.length} potential scheduling conflict(s):</p>
        ${conflicts
          .map(
            (conflict) => `
          <div style="background: #fef2f2; border: 1px solid #fecaca; border-radius: 8px; padding: 16px; margin: 16px 0;">
            <p style="margin: 0; font-weight: bold; color: #dc2626;">
              ${conflict.type === 'overlap' ? 'Time Overlap' : 'Dependency Conflict'}
            </p>
            <p style="margin: 8px 0 0; color: #666;">
              ${conflict.events.length} events overlap. Please review in Celander.
            </p>
          </div>
        `
          )
          .join('')}
        <a href="https://celander.app/conflicts" style="display: inline-block; background: #f59e0b; color: white; padding: 12px 24px; border-radius: 6px; text-decoration: none; margin-top: 16px;">
          Resolve Conflicts
        </a>
      </div>
    `;
  },

  async createInAppNotification(
    env: Env,
    userId: string,
    notification: {
      type: string;
      title: string;
      body: string;
      eventIds?: string[];
      action?: string;
    }
  ): Promise<void> {
    // Store notification in R2 for sync
    const key = `celander/${userId}/notifications/${crypto.randomUUID()}.json`;
    await env.CELANDER_R2.put(
      key,
      JSON.stringify({
        ...notification,
        createdAt: new Date().toISOString(),
        read: false,
      })
    );
  },
};
```

---

## Cost Comparison

### NLP Processing Options

| Approach                 | Cost/Request | Accuracy | Latency    | Pros                               | Cons                                    |
| ------------------------ | ------------ | -------- | ---------- | ---------------------------------- | --------------------------------------- |
| **Tier 1: Rule-Based**   | $0           | 60-70%   | <10ms      | Free, fast, no external deps       | Limited patterns, fails on complex text |
| **Tier 2: Workers AI**   | ~$0.001      | 80-85%   | 50-200ms   | Runs on edge, cheap, good accuracy | Less accurate than Claude               |
| **Tier 3: Claude API**   | ~$0.01       | 95%+     | 500-2000ms | Best accuracy, handles edge cases  | Expensive, external dependency, slower  |
| **Hybrid (Recommended)** | ~$0.002 avg  | 85-90%   | ~100ms avg | Best of all worlds                 | More complex code                       |

### Monthly Cost Estimates (1,000 Users)

**Assuming 10,000 SMS responses/month:**

| Component              | Free Tier            | Paid Tier (Hybrid)                              | Paid Tier (Claude Only) |
| ---------------------- | -------------------- | ----------------------------------------------- | ----------------------- |
| **NLP Processing**     | $0 (rule-based only) | $20 (80% rule-based, 15% Workers AI, 5% Claude) | $100 (100% Claude)      |
| **Workers AI**         | Included             | ~$10                                            | N/A                     |
| **Cloudflare Workers** | Free                 | Free                                            | Free                    |
| **R2 Storage**         | Free (10GB)          | ~$0.50                                          | ~$0.50                  |
| **D1 Database**        | Free (5M rows)       | Free                                            | Free                    |
| **Durable Objects**    | Free (10k/day)       | ~$5                                             | ~$5                     |
| **Queues**             | Free (1M/month)      | Free                                            | Free                    |
| **Total**              | **$0**               | **~$36/month**                                  | **~$106/month**         |

**Recommendation:** Use the hybrid tiered approach. It's 3x cheaper than Claude-only while achieving 85-90% accuracy.

---

## Wrangler Configuration

```toml
# wrangler.toml

name = "celander-workers"
main = "functions/index.ts"
compatibility_date = "2024-01-01"

# ═══════════════════════════════════════════════════════════════════════════════
# WORKERS
# ═══════════════════════════════════════════════════════════════════════════════

[[workers]]
name = "celander-ingest"
main = "functions/api/celander/ingest.ts"

[[workers]]
name = "celander-nlp-processor"
main = "functions/workers/nlp-processor.ts"

[[workers]]
name = "celander-event-processor"
main = "functions/workers/event-processor.ts"

[[workers]]
name = "celander-notification"
main = "functions/workers/notification-worker.ts"

# ═══════════════════════════════════════════════════════════════════════════════
# DURABLE OBJECTS
# ═══════════════════════════════════════════════════════════════════════════════

[[durable_objects.bindings]]
name = "NLP_QUEUE"
class_name = "NLPQueueDO"

[[migrations]]
tag = "v1"
new_classes = ["NLPQueueDO"]

# ═══════════════════════════════════════════════════════════════════════════════
# QUEUES
# ═══════════════════════════════════════════════════════════════════════════════

[[queues.producers]]
queue = "celander-nlp-queue"
binding = "CELANDER_QUEUE"

[[queues.consumers]]
queue = "celander-nlp-queue"
max_batch_size = 10
max_batch_timeout = 30
max_retries = 3
dead_letter_queue = "celander-dlq"

[[queues.producers]]
queue = "celander-notification-queue"
binding = "NOTIFICATION_QUEUE"

[[queues.consumers]]
queue = "celander-notification-queue"
max_batch_size = 10
max_batch_timeout = 10
max_retries = 3

# ═══════════════════════════════════════════════════════════════════════════════
# STORAGE
# ═══════════════════════════════════════════════════════════════════════════════

[[r2_buckets]]
binding = "CELANDER_R2"
bucket_name = "celander-data"
preview_bucket_name = "celander-data-preview"

[[kv_namespaces]]
binding = "CELANDER_KV"
id = "<kv-namespace-id>"
preview_id = "<preview-kv-namespace-id>"

[[d1_databases]]
binding = "CELANDER_DB"
database_name = "celander"
database_id = "<d1-database-id>"

# ═══════════════════════════════════════════════════════════════════════════════
# AI
# ═══════════════════════════════════════════════════════════════════════════════

[ai]
binding = "AI"

# ═══════════════════════════════════════════════════════════════════════════════
# ENVIRONMENT VARIABLES
# ═══════════════════════════════════════════════════════════════════════════════

[vars]
TACO_ENV = "production"

# Secrets (set via `wrangler secret put`)
# - TWILIO_ACCOUNT_SID
# - TWILIO_AUTH_TOKEN
# - TWILIO_PHONE_NUMBER
# - RESEND_API_KEY
# - RESEND_WEBHOOK_SECRET
# - ANTHROPIC_API_KEY (for Tier 3 fallback)
# - JWT_SECRET
```

---

## Database Schema (D1)

```sql
-- migrations/001_celander_init.sql

-- Participants (people who receive SMS/email but may not have Celander)
CREATE TABLE IF NOT EXISTS celander_participants (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT,
  phone_hash TEXT, -- SHA-256 hash of phone number
  has_celander_account INTEGER DEFAULT 0,
  user_id TEXT, -- If they signed up
  added_by TEXT NOT NULL, -- User who added them
  added_at TEXT NOT NULL,
  preferred_contact_method TEXT DEFAULT 'either', -- 'sms', 'email', 'either'
  trust_tier TEXT DEFAULT 'friends', -- 'family', 'friends', 'acquaintances'
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_participants_phone ON celander_participants(phone_hash);
CREATE INDEX idx_participants_email ON celander_participants(email);
CREATE INDEX idx_participants_added_by ON celander_participants(added_by);

-- Circles (Family, Friends, Groups)
CREATE TABLE IF NOT EXISTS celander_circles (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  emoji TEXT,
  owner_id TEXT NOT NULL,
  default_trust_tier TEXT DEFAULT 'friends',
  allow_farm_out INTEGER DEFAULT 1,
  allow_delegation INTEGER DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_circles_owner ON celander_circles(owner_id);

-- Circle Members (junction table)
CREATE TABLE IF NOT EXISTS celander_circle_members (
  circle_id TEXT NOT NULL,
  participant_id TEXT NOT NULL,
  added_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (circle_id, participant_id),
  FOREIGN KEY (circle_id) REFERENCES celander_circles(id) ON DELETE CASCADE,
  FOREIGN KEY (participant_id) REFERENCES celander_participants(id) ON DELETE CASCADE
);

-- Farm Out Requests
CREATE TABLE IF NOT EXISTS celander_farm_out_requests (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  circle_id TEXT,
  message TEXT NOT NULL,
  sent_via TEXT NOT NULL, -- 'sms', 'email', 'both'
  sent_at TEXT NOT NULL,
  status TEXT DEFAULT 'pending', -- 'pending', 'partial', 'complete', 'expired'
  expires_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_farm_out_user ON celander_farm_out_requests(user_id);
CREATE INDEX idx_farm_out_status ON celander_farm_out_requests(status);

-- Farm Out Recipients
CREATE TABLE IF NOT EXISTS celander_farm_out_recipients (
  id TEXT PRIMARY KEY,
  request_id TEXT NOT NULL,
  participant_id TEXT NOT NULL,
  contact_method TEXT NOT NULL, -- 'sms', 'email'
  delivered INTEGER DEFAULT 0,
  delivered_at TEXT,
  responded INTEGER DEFAULT 0,
  responded_at TEXT,
  FOREIGN KEY (request_id) REFERENCES celander_farm_out_requests(id) ON DELETE CASCADE,
  FOREIGN KEY (participant_id) REFERENCES celander_participants(id) ON DELETE CASCADE
);

CREATE INDEX idx_recipients_request ON celander_farm_out_recipients(request_id);

-- Dependency Rules
CREATE TABLE IF NOT EXISTS celander_dependency_rules (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  circle_id TEXT,
  name TEXT NOT NULL,
  description TEXT,
  trigger_condition TEXT NOT NULL, -- JSON
  effect_action TEXT NOT NULL, -- JSON
  enabled INTEGER DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_dependency_rules_user ON celander_dependency_rules(user_id);

-- Rate Limits (for NLP processing)
CREATE TABLE IF NOT EXISTS celander_rate_limits (
  user_id TEXT NOT NULL,
  period TEXT NOT NULL, -- 'hour', 'day', 'month'
  count INTEGER DEFAULT 0,
  reset_at TEXT NOT NULL,
  PRIMARY KEY (user_id, period)
);
```

---

## Monitoring & Observability

### Logging

```typescript
// functions/lib/celander-logger.ts

import { createLogger } from './logger';

export const celenderLog = createLogger('Celander');
export const nlpLog = createLogger('Celander:NLP');
export const eventLog = createLogger('Celander:Event');
export const notifyLog = createLogger('Celander:Notify');

// Usage:
celenderLog.info('SMS received', { from: phoneHash, length: body.length });
nlpLog.debug('Tier 1 parsing', { text: rawText, results: tier1Results.length });
eventLog.info('Events created', { count: 3, dependencies: 1 });
notifyLog.warn('SMS delivery failed', { error, retrying: true });
```

### Metrics (Cloudflare Analytics)

Track via Cloudflare Analytics Engine:

```typescript
// Emit metrics
env.ANALYTICS.writeDataPoint({
  blobs: ['nlp_processing'],
  doubles: [processingTime],
  indexes: [tier.toString()], // Tier 1, 2, or 3
});
```

Key metrics to track:

- **NLP tier distribution** (% Tier 1 vs 2 vs 3)
- **Parsing accuracy** (confidence scores)
- **Processing latency** (p50, p95, p99)
- **Queue depth** (jobs waiting)
- **SMS/email delivery rate**
- **Error rates** by component

---

## Security Considerations

### Phone Number Hashing

```typescript
async function hashPhone(phone: string): Promise<string> {
  // Normalize phone number first
  const normalized = phone.replace(/\D/g, '');

  // Use SHA-256 with salt
  const encoder = new TextEncoder();
  const data = encoder.encode(normalized + env.PHONE_HASH_SALT);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}
```

### Webhook Signature Validation

```typescript
// Twilio
function validateTwilioSignature(
  signature: string | null,
  url: string,
  params: Record<string, string>,
  authToken: string
): boolean {
  if (!signature) return false;

  // Sort params alphabetically and concatenate
  const data =
    url +
    Object.keys(params)
      .sort()
      .map((k) => k + params[k])
      .join('');

  const expected = crypto.createHmac('sha1', authToken).update(data).digest('base64');

  return signature === expected;
}

// Resend
function validateResendSignature(signature: string | null, body: string, secret: string): boolean {
  if (!signature) return false;

  const expected = crypto.createHmac('sha256', secret).update(body).digest('hex');

  return signature === expected;
}
```

---

## Next Steps

1. **Set up Cloudflare infrastructure:**
   - Create R2 bucket (`celander-data`)
   - Create D1 database (`celander`)
   - Create KV namespace (`celander-kv`)
   - Create Queues (`celander-nlp-queue`, `celander-notification-queue`)
   - Enable Workers AI

2. **Implement workers:**
   - Ingest worker (webhooks)
   - NLP processor (3-tier approach)
   - Event processor (dependencies, conflicts)
   - Notification worker (SMS, email, .ics)

3. **Set up external services:**
   - Twilio account + phone number
   - Configure Resend webhooks
   - (Optional) Anthropic API key for Tier 3

4. **Testing:**
   - Unit tests for rule-based parser
   - Integration tests for webhook flow
   - Load testing for queue performance

---

**Document Owner:** Erikk Shupp  
**Status:** Ready for Implementation
