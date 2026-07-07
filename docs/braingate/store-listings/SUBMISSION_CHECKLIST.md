# Brain Gate Store Submission Checklist

> Master checklist for submitting Brain Gate to Chrome Web Store and Firefox Add-ons.

**See:** `CHROME_WEB_STORE.md` for Chrome-specific copy
**See:** `FIREFOX_ADDONS.md` for Firefox-specific copy

---

## Pre-Submission Requirements

### Extension Package

- [ ] Extension builds without errors
- [ ] `manifest.json` version number set correctly
- [ ] All permissions are minimal and justified
- [ ] No remote code loading
- [ ] Extension tested on Chrome (latest stable)
- [ ] Extension tested on Firefox (latest stable)

### Stripe Products (Blocker)

- [ ] `BRAIN_GATE_MONTHLY` test price ID created in Stripe
- [ ] `BRAIN_GATE_MONTHLY` live price ID created in Stripe
- [ ] `BRAIN_GATE_YEARLY` test price ID created in Stripe
- [ ] `BRAIN_GATE_YEARLY` live price ID created in Stripe
- [ ] Price IDs updated in `src/lib/stripe-prices.ts` (currently placeholders)

### Privacy Policy

- [x] Privacy policy live at `https://thoughtfulapp.co/privacy/`
- [x] Section 2.8 covers Brain Gate extension specifically
- [x] `<all_urls>` permission justified in policy
- [x] No-browsing-history statement explicit
- [x] Optional cloud sync clearly described as opt-in
- [x] Data types collected and not collected are enumerated

### Visual Assets

- [ ] Extension icon exported from `public/brain-gate/brain-gate-logo.svg`:
  - [ ] 128x128 PNG (Chrome)
  - [ ] 64x64 PNG (Firefox)
  - [ ] 48x48 PNG (Chrome toolbar)
  - [ ] 16x16 PNG (Chrome favicon)
- [ ] Screenshots captured (see `public/brain-gate/screenshots/README.md`):
  - [ ] `hero-puzzle-challenge.png` (1280x800) - Blocked site with puzzle
  - [ ] `settings-panel.png` (1280x800) - Category configuration
  - [ ] `usage-stats.png` (1280x800) - Analytics dashboard
  - [ ] `timed-access.png` (1280x800) - Timed access modal
- [ ] Screenshots compressed under 500KB each

### Store Listing Copy

- [x] Chrome Web Store listing written (`CHROME_WEB_STORE.md`)
- [x] Firefox Add-ons listing written (`FIREFOX_ADDONS.md`)

---

## Chrome Web Store Submission

### Developer Dashboard: https://chrome.google.com/webstore/devconsole

| Step | Action                                | Status |
| ---- | ------------------------------------- | ------ |
| 1    | Upload extension ZIP                  | [ ]    |
| 2    | **Store Listing tab**                 |        |
| 2a   | Set name, summary, description        | [ ]    |
| 2b   | Set category to "Productivity"        | [ ]    |
| 2c   | Upload icon (128x128)                 | [ ]    |
| 2d   | Upload screenshots (1280x800)         | [ ]    |
| 2e   | Upload promotional images (optional)  | [ ]    |
| 3    | **Privacy tab**                       |        |
| 3a   | Enter single purpose statement        | [ ]    |
| 3b   | Enter permission justifications       | [ ]    |
| 3c   | Complete data usage disclosures       | [ ]    |
| 3d   | Set privacy policy URL                | [ ]    |
| 4    | **Distribution tab**                  |        |
| 4a   | Set visibility to Public              | [ ]    |
| 4b   | Set regions to All                    | [ ]    |
| 5    | **Test Instructions tab**             |        |
| 5a   | Enter test instructions for reviewers | [ ]    |
| 6    | Click "Submit for Review"             | [ ]    |

### Expected Review Time

Chrome Web Store reviews typically take 1-3 business days. Extensions requesting `<all_urls>` may receive additional scrutiny. The permission justification and privacy policy should address reviewer concerns preemptively.

---

## Firefox Add-ons Submission

### Developer Hub: https://addons.mozilla.org/en-US/developers/

| Step | Action                        | Status |
| ---- | ----------------------------- | ------ |
| 1    | Upload extension ZIP (or XPI) | [ ]    |
| 2    | Set add-on name and slug      | [ ]    |
| 3    | Set summary and description   | [ ]    |
| 4    | Set categories and tags       | [ ]    |
| 5    | Upload icon (64x64)           | [ ]    |
| 6    | Upload screenshots            | [ ]    |
| 7    | Set privacy policy URL        | [ ]    |
| 8    | Enter reviewer notes          | [ ]    |
| 9    | Set homepage and support URLs | [ ]    |
| 10   | Enter version notes           | [ ]    |
| 11   | Submit for review             | [ ]    |

### Expected Review Time

Firefox Add-ons reviews are typically faster (hours to 1-2 days) for simple extensions. The `<all_urls>` permission and settings-lock behavior should be clearly explained in reviewer notes to avoid delays.

---

## Post-Submission

- [ ] Monitor Chrome review status in Developer Dashboard
- [ ] Monitor Firefox review status in Developer Hub
- [ ] Update `BrainGateApp.tsx` download links with actual store URLs once approved
- [ ] Update `public/brain-gate/screenshots/README.md` checklist items
- [ ] Test install from both stores on clean browser profiles
