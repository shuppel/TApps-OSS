# Brain Gate - Firefox Add-ons (AMO) Listing

> Copy-paste reference for the Firefox Add-ons Developer Hub (addons.mozilla.org) submission.

**Key files:** `public/brain-gate/screenshots/README.md`, `public/privacy-policy.md` (Section 2.8)
**Related:** `docs/braingate/VISION.md`, `docs/braingate/store-listings/CHROME_WEB_STORE.md`

---

## Basic Information

### Add-on Name

```
Brain Gate - Block Distractions, Build Better Habits
```

### Add-on URL (slug)

```
brain-gate
```

Result: `https://addons.mozilla.org/en-US/firefox/addon/brain-gate/`

### Summary (250 chars max)

```
Block distracting sites with puzzle-based friction. When you visit a blocked site, solve a cognitive challenge to access it - or close the tab and stay focused. Reclaim your browsing habits.
```

### Description (no hard limit, supports HTML subset)

```
<b>Brain Gate</b> blocks distracting and harmful websites using progressive friction - not hard blocks, but deliberate cognitive pauses that give your rational mind time to catch up with impulse.

<b>How It Works</b>

When you visit a blocked site, Brain Gate replaces the page with a puzzle challenge. Solve the puzzle to get a short timed-access window. Close the tab to stay focused. Either way, the choice is yours - deliberate and intentional.

<b>Blocking Categories</b>
<ul>
<li><b>Adult Content</b> - Block pornography and explicit material (default: enabled, high friction)</li>
<li><b>Social Media</b> - Block Twitter/X, Facebook, Instagram, TikTok, and more (default: enabled, medium friction)</li>
<li><b>Entertainment</b> - Block YouTube, Netflix, Twitch, Reddit, and more (default: enabled, low friction)</li>
<li><b>News & Media</b> - Optionally block news sites and aggregators</li>
<li><b>Gaming</b> - Optionally block gaming sites and forums</li>
<li><b>Shopping</b> - Optionally block retail sites like Amazon and eBay</li>
</ul>

<b>Difficulty Levels</b>
<ul>
<li><b>Low:</b> Simple math problems (~5 seconds). A brief awareness trigger.</li>
<li><b>Medium:</b> Multi-step arithmetic (~15 seconds). Enough friction for most people.</li>
<li><b>High:</b> Complex problems and typing challenges (~30-60 seconds). Serious barrier for recovery mode.</li>
<li><b>Maximum:</b> Long codes and multiple puzzles (2+ minutes). Near-absolute block.</li>
</ul>

Each category can be set to a different difficulty level. Block social media at Medium but adult content at Maximum.

<b>Settings Protection</b>

Brain Gate resists impulsive changes. To modify settings, you must:
<ol>
<li>Log into your TACo account at thoughtfulapp.co</li>
<li>Request a one-time 50-character unlock code</li>
<li>Manually type the full code into the extension (no copy-paste)</li>
<li>Settings unlock for 5 minutes, then re-lock automatically</li>
</ol>

Every settings change is completely deliberate - not something done in a moment of weakness.

<b>Premium Test Prep (Alpha)</b>

Subscribers can replace generic math puzzles with real exam prep questions from SAT, ACT, LSAT, GMAT, MCAT, and advanced math. 21 question banks with 1,050+ questions. Every blocked site attempt becomes productive study time.

<b>Cloud Sync (Premium)</b>

Connect a TACo account to sync settings across all your devices. Same categories blocked everywhere, unified difficulty settings, and cross-device analytics.

<b>Privacy First</b>
<ul>
<li>All blocking happens locally on your device</li>
<li>Brain Gate does NOT collect your browsing history</li>
<li>Brain Gate does NOT read page content</li>
<li>Full URLs are NEVER transmitted to servers</li>
<li>No third-party services, no analytics beacons, no telemetry</li>
<li>Extension storage is sandboxed and encrypted by Firefox</li>
</ul>

Full privacy policy: https://thoughtfulapp.co/privacy/

<b>Pricing</b>
<ul>
<li>Free: Basic blocking, 3 categories, no cloud sync</li>
<li>Monthly ($3/mo): All categories, cloud sync, analytics</li>
<li>Annual ($28/yr): All features plus priority support</li>
<li>Free with TACo Club or Lifetime membership</li>
</ul>

Brain Gate is made by Thoughtful App Co. - your data stays on your device unless you choose otherwise.

<i>Block distractions. Build better habits. Every puzzle solved is a moment of deliberate choice.</i>
```

### Categories

```
Primary: Privacy & Security
Secondary: Other
```

Note: Firefox AMO does not have a "Productivity" category. "Privacy & Security" is the closest fit since Brain Gate is a content-blocking tool. Alternative: "Other" as primary if reviewers push back.

### Tags (up to 20)

```
blocker, focus, productivity, distraction, content-blocker, self-control, study, test-prep, habit, mindfulness, pornography-blocker, social-media-blocker, puzzle, friction, recovery, digital-wellness, screen-time, parental-controls, website-blocker, discipline
```

### Homepage URL

```
https://thoughtfulapp.co/braingate
```

### Support URL

```
mailto:launch@thoughtfulapp.co
```

### Support Email

```
launch@thoughtfulapp.co
```

---

## Privacy Information

### Privacy Policy URL

```
https://thoughtfulapp.co/privacy/
```

### Add-on Privacy Information (shown to reviewers)

```
Brain Gate is a local-first content blocking extension. Here is exactly how it handles data:

WHAT IS STORED LOCALLY (never leaves the device):
- Blocking category settings and difficulty preferences (browser.storage.local)
- Blocked attempt log with full URLs (rolling 30-day window, local only)
- Active session state: temporary access grants, puzzle state (browser.storage.session, cleared on browser close)
- TACo account link token (if user connects an account)

WHAT IS TRANSMITTED (only if user opts into cloud sync):
- Category settings (which categories are enabled, difficulty levels)
- Aggregate usage statistics (e.g., "blocked 5 social media sites today")
- Authentication token for TACo API (JWT over HTTPS)
- Unlock code validation requests (50-char code hash sent to server for verification)

WHAT IS NEVER COLLECTED OR TRANSMITTED:
- Browsing history (Brain Gate checks URLs locally but does not record or transmit non-blocked URLs)
- Page content (Brain Gate only examines the URL/domain, never reads page content)
- Keystrokes or form data
- Device fingerprints or identifiers
- Telemetry or analytics data

The <all_urls> permission is required because Brain Gate must check every navigation against category blocking rules. Categories are open-ended (e.g., "all social media sites"), so the extension cannot use a static host permission list. This permission is used exclusively for URL matching and block-page injection.

The storage permission is used to persist settings and the local blocked-attempt log across browser sessions.

Full privacy policy with extension-specific details: https://thoughtfulapp.co/privacy/ (Section 2.8)
```

---

## Reviewer Notes / Approval Notes

```
Brain Gate is a content blocking extension that uses cognitive friction (puzzles) instead of hard blocks.

CORE FUNCTIONALITY:
1. Content scripts check every URL against user-configured category blocking rules
2. Matching URLs are replaced with a puzzle challenge page
3. Correct puzzle answers grant a timed access window (default 5 minutes)
4. All blocking logic runs locally - no server requests for blocking decisions

SETTINGS ARE INTENTIONALLY LOCKED:
Settings changes require a 50-character unlock code obtained from the TACo web app (thoughtfulapp.co). This is a core design feature for users who want to prevent impulsive settings changes (e.g., people in recovery from pornography addiction). This is NOT a dark pattern or anti-user design - it is the primary value proposition.

NO ACCOUNT REQUIRED:
All blocking features work without creating a TACo account. Account connection is optional and only needed for cloud sync (premium feature).

REMOTE CODE:
This extension does not load or execute any remote code. All scripts are bundled in the extension package.

TESTING:
1. Install the extension
2. Navigate to twitter.com, reddit.com, or youtube.com
3. The page will be replaced with a puzzle challenge
4. Solve the puzzle or close the tab

No test account or special credentials needed for core functionality.
```

---

## Images

### Add-on Icon

- **64x64 PNG** (required)
- Use `public/brain-gate/brain-gate-logo.svg` exported at 64x64

### Screenshots (minimum 0, recommended 3-5)

**See:** `public/brain-gate/screenshots/README.md` for detailed capture guide.

AMO supports screenshots in any reasonable resolution. Recommended: 1280x800.

| #   | Filename                    | Caption                                                      | Status       |
| --- | --------------------------- | ------------------------------------------------------------ | ------------ |
| 1   | `hero-puzzle-challenge.png` | "Brain Gate blocks distracting sites with puzzle challenges" | Not captured |
| 2   | `settings-panel.png`        | "Configure blocking categories and difficulty levels"        | Not captured |
| 3   | `usage-stats.png`           | "Track your progress with usage analytics"                   | Not captured |
| 4   | `timed-access.png`          | "Solve the puzzle for a timed access window"                 | Not captured |

---

## Version Notes (for first release)

```
Initial release of Brain Gate for Firefox.

- Block distracting sites across 6 categories (Adult, Social Media, Entertainment, News, Gaming, Shopping)
- 4 difficulty levels from simple math to complex multi-step challenges
- Timed access windows after solving puzzles
- Settings protection via 50-character unlock codes
- Optional TACo account connection for cloud sync
- Premium test prep with 1,050+ questions from SAT, ACT, LSAT, GMAT, MCAT (Alpha)
- All data stored locally by default - privacy-first design
```

---

## Firefox-Specific Considerations

### Manifest V2 vs V3

Firefox supports both Manifest V2 and V3. If submitting with MV2:

- Use `browser.storage` instead of `chrome.storage`
- `background.scripts` instead of `background.service_worker`
- `browser_action` instead of `action`

If submitting with MV3:

- Firefox MV3 support is stable as of Firefox 109+
- Use `browser.storage` API (Firefox polyfills `chrome.*` namespace)

### Permission Strings

Firefox displays permission prompts differently than Chrome. Key permissions the user will see:

| Permission   | Firefox Prompt Text                 |
| ------------ | ----------------------------------- |
| `<all_urls>` | "Access your data for all websites" |
| `storage`    | (no prompt - automatically granted) |
| `tabs`       | "Access browser tabs"               |

The `<all_urls>` prompt is the most sensitive. The description and privacy policy should clearly explain why this is needed before the user encounters the install prompt.

---

## Submission Checklist

- [ ] Add-on name under 50 characters
- [ ] Summary under 250 characters
- [ ] Description covers features, permissions, and privacy
- [ ] Category set (Privacy & Security or Other)
- [ ] Tags added (up to 20)
- [ ] Privacy policy URL set to https://thoughtfulapp.co/privacy/
- [ ] Reviewer notes explain settings lock behavior
- [ ] Reviewer notes confirm no remote code
- [ ] Icon uploaded at 64x64 PNG
- [ ] At least 1 screenshot uploaded
- [ ] Version notes written for initial release
- [ ] Source code submitted (if requested by reviewer for obfuscated builds)
- [ ] Homepage and support URLs set
