# Brain Gate - Chrome Web Store Listing

> Copy-paste reference for the Chrome Web Store Developer Dashboard submission.

**Key files:** `public/brain-gate/screenshots/README.md`, `public/privacy-policy.md` (Section 2.8)
**Related:** `docs/braingate/VISION.md`, `docs/braingate/store-listings/FIREFOX_ADDONS.md`

---

## Store Listing Tab

### Extension Name

```
Brain Gate - Block Distractions, Build Better Habits
```

### Summary (132 chars max)

```
Block distracting sites with puzzle-based friction. Solve a challenge to access blocked content. Reclaim your focus.
```

### Description (16,000 chars max)

```
Brain Gate blocks distracting and harmful websites using progressive friction - not hard blocks, but deliberate cognitive pauses that give your rational mind time to catch up with impulse.

HOW IT WORKS

When you visit a blocked site, Brain Gate replaces the page with a puzzle challenge. Solve the puzzle to get a short timed-access window. Close the tab to stay focused. Either way, the choice is yours - deliberate and intentional.

BLOCKING CATEGORIES
- Adult Content - Block pornography and explicit material (default: enabled, high friction)
- Social Media - Block Twitter/X, Facebook, Instagram, TikTok, and more (default: enabled, medium friction)
- Entertainment - Block YouTube, Netflix, Twitch, Reddit, and more (default: enabled, low friction)
- News & Media - Optionally block news sites and aggregators
- Gaming - Optionally block gaming sites and forums
- Shopping - Optionally block retail sites like Amazon and eBay

DIFFICULTY LEVELS
- Low: Simple math problems (~5 seconds). A brief awareness trigger.
- Medium: Multi-step arithmetic (~15 seconds). Enough friction for most people.
- High: Complex problems and typing challenges (~30-60 seconds). Serious barrier for recovery mode.
- Maximum: Long codes and multiple puzzles (2+ minutes). Near-absolute block.

Each category can be set to a different difficulty level. Block social media at Medium but adult content at Maximum.

SETTINGS PROTECTION

Brain Gate is designed to resist impulsive changes. To modify settings, you must:
1. Log into your TACo account at thoughtfulapp.co
2. Request a one-time 50-character unlock code
3. Manually type the full code into the extension (no copy-paste)
4. Settings unlock for 5 minutes, then re-lock automatically

This ensures every settings change is completely deliberate - not something you do in a moment of weakness.

PREMIUM TEST PREP (Alpha)

Subscribers can replace generic math puzzles with real exam prep questions:
- SAT/ACT - Math, Reading, Writing practice
- LSAT/GMAT - Logic and reasoning problems
- MCAT - Science and critical analysis
- Advanced Math - Calculus, Linear Algebra, Graph Theory

Every blocked site attempt becomes productive study time. 21 question banks, 1,050+ questions across 6 exam categories.

CLOUD SYNC (Premium)

Connect a TACo account to sync your settings across all devices:
- Same categories blocked everywhere
- Unified difficulty settings
- Cross-device analytics
- Settings changes sync automatically

PRIVACY FIRST

- All blocking happens locally on your device
- Brain Gate does NOT collect your browsing history
- Brain Gate does NOT read page content - it only checks URLs against category rules
- Full URLs are NEVER transmitted to servers
- Only aggregate statistics (e.g., "blocked 5 social media sites today") sync to cloud if you opt in
- No third-party services, no analytics beacons, no telemetry
- Extension storage is sandboxed and encrypted by Chrome

Full privacy policy: https://thoughtfulapp.co/privacy/ (see Section 2.8 for extension-specific details)

WHO IS BRAIN GATE FOR?
- People in recovery from pornography addiction who need external barriers
- Knowledge workers losing hours to social media during work
- Students blocking entertainment during study sessions
- Parents adding friction-based filtering to family devices
- Anyone intentionally reducing screen time and mindless browsing

PRICING
- Free: Basic blocking with 3 categories, no cloud sync
- Monthly ($3/mo): All categories, cloud sync, analytics
- Annual ($28/yr): All features plus priority support
- Free with TACo Club or Lifetime membership

Brain Gate is made by Thoughtful App Co. - the team behind Tempo, Tenure, and other local-first productivity apps. Your data stays on your device unless you choose otherwise.

Block distractions. Build better habits. Every puzzle solved is a moment of deliberate choice.
```

### Category

```
Productivity
```

### Language

```
English
```

---

## Privacy Tab

### Single Purpose

```
Brain Gate blocks distracting and harmful websites by replacing them with cognitive puzzle challenges, creating deliberate friction between impulse and action to help users build better browsing habits.
```

### Permission Justification: `<all_urls>`

```
Brain Gate requires access to all URLs to check every page navigation against the user's configured blocking categories (Adult Content, Social Media, Entertainment, News, Gaming, Shopping). Category-based blocking is open-ended - new sites appear constantly, so the extension must evaluate every URL to determine if it matches a blocked category. This permission is used exclusively for URL matching and block-page injection. Brain Gate does not read page content, modify non-blocked pages, or collect any data from sites the user visits.
```

### Permission Justification: `storage`

```
Brain Gate uses chrome.storage.local to persist user settings (blocking categories, difficulty levels, custom domain lists, UI preferences) and a rolling 30-day log of blocked attempts (stored locally only, never transmitted). chrome.storage.session stores temporary access grants and active puzzle state, automatically cleared when the browser closes. No user browsing history is stored.
```

### Permission Justification: `tabs` (if applicable)

```
Brain Gate uses the tabs permission to detect when a user navigates to a URL that matches a blocked category, so it can inject the puzzle challenge page. It does not read tab content or track browsing history.
```

### Are you using remote code?

```
No
```

### Data Usage Disclosures

**Does this extension collect or use any of the following data types?**

| Data Type                           | Collected? | Notes                                                                                                                                                                                             |
| ----------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Personally identifiable information | No         |                                                                                                                                                                                                   |
| Health information                  | No         |                                                                                                                                                                                                   |
| Financial and payment information   | No         |                                                                                                                                                                                                   |
| Authentication information          | Yes        | JWT token for TACo account link (stored locally in chrome.storage.local, used only for API auth)                                                                                                  |
| Personal communications             | No         |                                                                                                                                                                                                   |
| Location                            | No         |                                                                                                                                                                                                   |
| Web history                         | No         | Brain Gate does NOT collect browsing history. It checks URLs against blocking rules in real time but does not record or transmit browsing history.                                                |
| User activity                       | Yes        | Aggregate blocked-attempt counts per category (e.g., "5 social media blocks") stored locally. Only aggregate stats sync to server if user opts into cloud sync. Full URLs never leave the device. |
| Website content                     | No         | Brain Gate does not read, scan, or analyze page content.                                                                                                                                          |

**Certification:**

```
I certify that Brain Gate's data use disclosures are accurate and complete. Brain Gate stores all user data locally in sandboxed extension storage. If the user opts into cloud sync (paid feature), only category settings and aggregate usage statistics are transmitted to Thoughtful App Co. servers over HTTPS. Full URLs, browsing history, and page content are never transmitted.
```

### Privacy Policy URL

```
https://thoughtfulapp.co/privacy/
```

---

## Distribution Tab

### Visibility

```
Public
```

### Regions

```
All regions
```

### Pricing

```
Free (premium features available via external subscription at thoughtfulapp.co)
```

---

## Test Instructions Tab

### Test Instructions for Reviewers

```
Brain Gate works immediately after installation with default settings (Adult Content, Social Media, and Entertainment categories enabled).

TO TEST BASIC BLOCKING:
1. Install the extension
2. Navigate to twitter.com, reddit.com, or youtube.com
3. The page should be replaced with a puzzle challenge (e.g., "What is 17 x 8?")
4. Enter the correct answer to receive a timed access window (default: 5 minutes)
5. After the access window expires, the site will be blocked again on next visit

TO TEST PUZZLE ABANDONMENT:
1. Navigate to a blocked site
2. When the puzzle appears, close the tab instead of solving it
3. This is the intended primary user flow - friction causes reconsideration

SETTINGS ARE LOCKED BY DESIGN:
- Settings changes require a 50-character unlock code from the TACo web app
- This is intentional anti-circumvention design, not a bug
- For review purposes, the extension works fully with default settings

NO ACCOUNT REQUIRED:
- All blocking features work without creating a TACo account
- Account connection is only needed for cloud sync (premium feature)

The extension does not require any special test accounts or credentials for core functionality testing.
```

---

## Images

### Extension Icon

- **128x128**: Use `public/brain-gate/brain-gate-logo.svg` (export to PNG at 128x128)
- **48x48**: Same logo, exported at 48x48
- **16x16**: Same logo, exported at 16x16

### Screenshots (1280x800 or 640x400, minimum 1, maximum 5)

**See:** `public/brain-gate/screenshots/README.md` for detailed capture guide.

| #   | Filename                    | Content                                          | Status       |
| --- | --------------------------- | ------------------------------------------------ | ------------ |
| 1   | `hero-puzzle-challenge.png` | Browser showing blocked site with puzzle overlay | Not captured |
| 2   | `settings-panel.png`        | Extension popup showing category configuration   | Not captured |
| 3   | `usage-stats.png`           | Analytics dashboard showing progress             | Not captured |
| 4   | `timed-access.png`          | Timed access granted modal with countdown        | Not captured |

### Promotional Images (optional but recommended)

| Size     | Purpose                | Content                                                              |
| -------- | ---------------------- | -------------------------------------------------------------------- |
| 440x280  | Small promotional tile | Brain Gate logo + "Block Distractions. Build Better Habits." tagline |
| 920x680  | Large promotional tile | Logo + tagline + puzzle challenge visual                             |
| 1400x560 | Marquee (if featured)  | Full hero composition with logo, tagline, and puzzle screenshot      |

---

## Listing Quality Checklist

- [ ] Extension name under 45 characters
- [ ] Summary under 132 characters
- [ ] Description covers all features, permissions, and privacy details
- [ ] Category set to Productivity
- [ ] Single purpose statement is clear and concise
- [ ] All permission justifications explain WHY the permission is needed
- [ ] Data usage disclosures are accurate (web history = No)
- [ ] Privacy policy URL points to live page with Brain Gate section
- [ ] Test instructions explain how to verify core functionality
- [ ] At least 1 screenshot uploaded (1280x800 or 640x400)
- [ ] Extension icon at 128x128 PNG
- [ ] No placeholder text in any field
