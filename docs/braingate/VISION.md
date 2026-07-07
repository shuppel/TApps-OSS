# BrainGate Vision Document

**App:** BrainGate (Browser Extension)  
**Version:** 1.0 Vision  
**Date:** March 2026  
**Status:** Living Document

---

## The Promise

**BrainGate is a browser extension that blocks distracting and harmful content with progressive friction, creating space for mindful choices.**

Whether you're fighting pornography addiction, escaping social media loops, or simply reclaiming focus time - BrainGate puts deliberate barriers between impulse and action.

> **Block Distractions. Build Better Habits.**

BrainGate combines content blocking with cognitive challenges, requiring users to solve puzzles before accessing blocked content. This isn't about absolute restriction - it's about creating friction that gives your rational mind time to catch up with impulse.

---

## The Problem We Solve

### The Impulse-Action Gap

Modern browsers enable instant gratification. One click, one impulse, and you're deep in content you'll regret. Traditional blockers fail because:

| Challenge                 | Traditional Blockers       | BrainGate's Answer                          |
| ------------------------- | -------------------------- | ------------------------------------------- |
| **Too easy to disable**   | One toggle, instant access | 50-character manual code, 5-minute cooldown |
| **Binary blocking**       | All or nothing             | Progressive friction with difficulty levels |
| **No accountability**     | Silent failures            | Usage analytics and streak tracking         |
| **Single device**         | Each browser separate      | Cloud sync across all devices               |
| **Impulsive workarounds** | Quick settings access      | Settings locked behind deliberate friction  |

### Who BrainGate Serves

1. **Recovery Communities** - Those fighting pornography addiction who need external barriers while building internal resolve.

2. **Focus Seekers** - Knowledge workers who lose hours to social media and entertainment sites during work hours.

3. **Parents & Guardians** - Protecting family devices with friction-based filtering that's harder to circumvent than parental controls.

4. **Digital Minimalists** - People intentionally reducing screen time and mindless browsing.

5. **Students** - Blocking entertainment during study sessions with time-limited access windows.

---

## Core Philosophy

### 1. Progressive Friction, Not Absolute Blocks

BrainGate doesn't make content impossible to access - it makes access **deliberate**. The goal is to insert a cognitive pause between impulse and action.

```
Impulse → Blocked Page → Puzzle Challenge → Deliberate Choice
                              ↓
                        Time to Reconsider
                              ↓
                        Often: Close Tab
```

**Difficulty Levels:**

| Level       | Puzzle Type                         | Time Required  | Purpose                             |
| ----------- | ----------------------------------- | -------------- | ----------------------------------- |
| **Low**     | Simple math (12 + 7)                | ~5 seconds     | Minimal friction, awareness trigger |
| **Medium**  | Multi-step math (17 × 8)            | ~15 seconds    | Moderate pause, most users          |
| **High**    | Complex problems, typing challenges | ~30-60 seconds | Significant barrier, recovery mode  |
| **Maximum** | Long codes, multiple puzzles        | 2+ minutes     | Near-absolute block                 |

### 2. The 50-Character Code Philosophy

To change BrainGate settings or uninstall the extension, users must:

1. Log into their TACo account on the web
2. Request a one-time unlock code
3. **Manually type all 50 characters** into the extension

The code is:

- Rendered on a canvas (cannot be copied)
- Single-use and expires in 15 minutes
- Rate-limited to 3 requests per hour

**Why so extreme?**

This isn't about preventing access - it's about ensuring any settings change is **completely deliberate**. You can't impulsively disable BrainGate in a moment of weakness. The friction gives you time to reconsider.

### 3. Categories, Not URLs

BrainGate blocks by category, not individual URLs. This prevents whack-a-mole blocking and covers new sites automatically.

**Blocking Categories:**

| Category          | Examples                               | Default          |
| ----------------- | -------------------------------------- | ---------------- |
| **Adult Content** | Pornography, explicit material         | Blocked (High)   |
| **Social Media**  | Twitter/X, Facebook, Instagram, TikTok | Blocked (Medium) |
| **Entertainment** | YouTube, Netflix, Twitch, Reddit       | Blocked (Low)    |
| **News/Media**    | News sites, aggregators                | Optional         |
| **Gaming**        | Gaming sites, forums                   | Optional         |
| **Shopping**      | Amazon, eBay, retail sites             | Optional         |

### 4. Question Bank (Extras)

BrainGate Extras subscribers unlock the Question Bank — a system where solving questions earns temporary access to blocked content. This turns blocking friction into productive engagement:

- Customizable question pools (test prep, trivia, professional development)
- Configurable difficulty and time limits
- Progress tracking across sessions

### 5. URL-Specific Allowances (Extras)

Not all content on a blocked domain is distracting. Extras subscribers can create URL-specific allowances:

- Allow a specific Reddit thread while blocking Reddit overall
- Permit a work-related Twitter account while blocking the feed
- Whitelist educational YouTube channels while blocking entertainment

### 6. Advanced Blocking (Extras)

Go beyond domain-level blocking with granular rules:

- Block specific subreddits (e.g., r/gaming) while allowing others (e.g., r/learnprogramming)
- Block specific Twitter/X accounts or feeds
- Custom URL pattern matching for fine-grained control

### 7. Sync Across Devices

BrainGate settings sync via TACo account:

- Same categories blocked everywhere
- Unified difficulty settings
- Shared unlock codes (one code works on all devices)
- Cross-device analytics

---

## The User Journey

### Installation Flow

```
1. Install extension from Chrome/Firefox store
2. Extension starts blocking immediately (default categories)
3. Prompted to create/connect TACo account
4. Settings sync from cloud (if existing user)
5. Extension is now locked - requires code to modify
```

### Daily Usage

```
1. User browses normally
2. Attempts to visit blocked site
3. Blocked page appears with puzzle
4. User either:
   a) Solves puzzle → 5-minute access window → Timer expires
   b) Closes tab → Continues productive work
5. Usage logged for analytics
```

### Settings Change Flow

```
1. User wants to change settings
2. Opens extension popup → "Unlock Settings"
3. Redirected to TACo web app
4. Logs in, requests unlock code
5. Receives 50-character canvas code (non-copyable)
6. Manually types code into extension
7. Settings unlock for 5 minutes
8. Makes changes, settings re-lock automatically
```

---

## Technical Architecture

### Extension Components

```
┌─────────────────────────────────────────────────────┐
│                  BROWSER EXTENSION                   │
├─────────────────────────────────────────────────────┤
│                                                     │
│  ┌─────────────┐    ┌─────────────┐    ┌─────────┐ │
│  │  Background │    │   Content   │    │  Popup  │ │
│  │   Worker    │◄──►│   Scripts   │    │   UI    │ │
│  └──────┬──────┘    └─────────────┘    └────┬────┘ │
│         │                                    │      │
│         │ Settings/Auth                      │      │
│         │                                    │      │
│         ▼                                    ▼      │
│  ┌─────────────────────────────────────────────┐   │
│  │              Local Storage                   │   │
│  │  (categories, difficulty, session state)    │   │
│  └─────────────────────────────────────────────┘   │
│         │                                          │
└─────────│──────────────────────────────────────────┘
          │
          │ Sync API
          ▼
┌─────────────────────────────────────────────────────┐
│                   TACO CLOUD                         │
├─────────────────────────────────────────────────────┤
│  /api/brain-gate/sync - Settings sync              │
│  /api/brain-gate/request-deletion-code - Unlock    │
│  /api/brain-gate/validate-code - Code verification │
└─────────────────────────────────────────────────────┘
```

### Blocking Flow

```
User navigates to URL
        │
        ▼
Content Script checks URL against category rules
        │
        ├── Not blocked → Allow navigation
        │
        └── Blocked → Inject block page
                           │
                           ▼
                    Display puzzle
                           │
                ┌──────────┴──────────┐
                │                     │
                ▼                     ▼
         Correct answer         Wrong/Skip
                │                     │
                ▼                     │
        Grant 5-min access            │
        Set timer                     │
        Allow navigation              │
                                      ▼
                              Stay on block page
```

---

## Success Metrics

### For Users

1. **Reduced time on blocked sites** - Measurable decrease in daily minutes
2. **Increased puzzle abandonment** - Users closing tabs instead of solving
3. **Streak maintenance** - Days without accessing blocked content
4. **Test prep progress** - Questions answered, scores improving

### For BrainGate

1. **Installation retention** - Users keeping extension installed 30+ days
2. **Premium conversion** - Free users upgrading for test prep
3. **Sync adoption** - Users connecting TACo accounts
4. **Support tickets** - Low volume indicates good UX friction (intentional, not frustrating)

---

## Competitive Positioning

| Tool              | Approach                | BrainGate's Differentiation                          |
| ----------------- | ----------------------- | ---------------------------------------------------- |
| **BlockSite**     | Simple URL blocking     | BrainGate adds cognitive friction, not just blocks   |
| **Cold Turkey**   | Scheduled blocking      | BrainGate is always-on with deliberate bypass        |
| **Freedom**       | Cross-platform blocking | BrainGate focuses on browser with deeper integration |
| **Covenant Eyes** | Accountability partner  | BrainGate is self-accountability with friction       |
| **uBlock Origin** | Ad/content blocking     | BrainGate is behavior modification, not filtering    |

**BrainGate's unique position:** The only blocker designed around cognitive friction and deliberate access, with test prep integration that makes blocked attempts productive.

---

## Pricing

| Plan          | Price    | Features                              |
| ------------- | -------- | ------------------------------------- |
| **Free**      | $0       | Basic blocking, 3 categories, no sync |
| **TACo Club** | Included | Free with TACo Club membership        |

### BrainGate Extras ($3/mo or $28/yr)

BrainGate Extras unlocks the full feature set:

| Feature                     | Description                                                            |
| --------------------------- | ---------------------------------------------------------------------- |
| **Question Bank**           | Earn temporary access by answering questions (test prep, trivia, etc.) |
| **URL-Specific Allowances** | Allow specific URLs within blocked domains (e.g., one Reddit thread)   |
| **Advanced Blocking**       | Block at granular level: specific subreddits, Twitter accounts, etc.   |
| **Cross-Device Sync**       | Sync block rules and settings across all devices via TACo account      |
| **Priority Support**        | Direct support channel for BrainGate issues                            |

**Free with TACo Club membership** — no separate purchase needed.

---

## The Vision Statement

> **BrainGate: Friction for Freedom.**
>
> Block distractions. Build better habits.
>
> Every puzzle solved is a moment of deliberate choice.

---

## Related Documentation

- [Data Model](./DATA_MODEL.md) - Extension storage and entities
- [Sync Integration](./SYNC_INTEGRATION.md) - Cloud sync architecture
- [TACo Integration](../core/SYNC_ARCHITECTURE.md) - Overall sync system

---

## Document History

| Date       | Author      | Change                  |
| ---------- | ----------- | ----------------------- |
| March 2026 | Vision Team | Initial vision document |

---

_This is a living document. As BrainGate evolves, so does this vision._
