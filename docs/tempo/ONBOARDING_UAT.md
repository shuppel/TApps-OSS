# Tempo Onboarding — UAT Plan

> Test every walkthrough, milestone, and premium teaser in the Tempo onboarding system. Use an incognito/private browser window for each test run so localStorage starts fresh.

**Key files:** `src/components/tempo/onboarding/tempo-onboarding-config.ts`, `src/components/tempo/onboarding/TempoOnboardingProvider.tsx`

---

## Prerequisites

- App running locally (`pnpm dev`)
- Incognito/private browser window (clean localStorage)
- No login required (onboarding is client-side only)

---

## 1. Walkthrough Modal Prompts

Each view should show a modal lightbox (backdrop blur, centered card) on **first visit**. Dismissing it should prevent it from appearing again on subsequent visits.

| #   | View              | Route                     | Expected Behavior                                                        | Pass |
| --- | ----------------- | ------------------------- | ------------------------------------------------------------------------ | ---- |
| 1.1 | Queue             | `#/tempo/queue`           | Modal asks "Want a quick tour of the Queue?" with Accept/Dismiss buttons | [ ]  |
| 1.2 | Sessions list     | `#/tempo/sessions`        | Modal asks about Sessions tour                                           | [ ]  |
| 1.3 | Ledger            | `#/tempo/ledger`          | Modal asks about Ledger tour                                             | [ ]  |
| 1.4 | Brain Dump        | `#/tempo/brain-dump`      | Modal asks about Brain Dump tour                                         | [ ]  |
| 1.5 | Your Tempo        | `#/tempo/your-tempo`      | Modal asks about Insights tour                                           | [ ]  |
| 1.6 | Active session    | `#/tempo/sessions/{date}` | Modal asks about Session tour (create a session first)                   | [ ]  |
| 1.7 | Re-visit any view | Any above                 | Modal does NOT reappear after dismissal                                  | [ ]  |

---

## 2. Spotlight Walkthrough Sequences

Accept each walkthrough modal and verify the spotlight overlay steps. Each step should highlight the correct UI element with a tooltip.

### 2.1 Queue Walkthrough (9 steps)

| Step | Target           | Tooltip Title      | Element Highlighted  |
| ---- | ---------------- | ------------------ | -------------------- |
| 1    | Quick Add input  | Capture Tasks      | Task input bar       |
| 2    | Priority button  | Set Priority       | Priority selector    |
| 3    | Frog toggle      | Eat the Frog       | Frog toggle button   |
| 4    | Tags button      | Organize with Tags | Tags button          |
| 5    | Sort control     | Sort Your Way      | Sort dropdown/button |
| 6    | Group By control | Group Tasks        | Group-by selector    |
| 7    | View toggle      | Switch Views       | List/board toggle    |
| 8    | Filter control   | Filter Tasks       | Filter button        |
| 9    | Import button    | Import Tasks       | Import button        |

- [ ] All 9 steps render with correct highlight and tooltip
- [ ] Next/Back navigation works on each step
- [ ] Dismissing mid-sequence marks walkthrough complete
- [ ] Final step shows "Done" instead of "Next"

### 2.2 Sessions List Walkthrough (3 steps)

| Step | Target             | Tooltip Title   |
| ---- | ------------------ | --------------- |
| 1    | New Session button | Start a Session |
| 2    | Filter bar         | Filter Sessions |
| 3    | Session list       | Your Sessions   |

- [ ] All 3 steps render correctly
- [ ] Navigation works

### 2.3 Active Session Walkthrough (4 steps)

| Step | Target          | Tooltip Title    |
| ---- | --------------- | ---------------- |
| 1    | Session header  | Session Overview |
| 2    | Active timer    | Focus Timer      |
| 3    | Calendar widget | Plan Your Day    |
| 4    | Timeline        | Session Timeline |

- [ ] All 4 steps render correctly
- [ ] Only triggers inside an active session, not the sessions list

### 2.4 Ledger Walkthrough (9 steps)

| Step | Target               | Tooltip Title     |
| ---- | -------------------- | ----------------- |
| 1    | Create Entry button  | Create Entries    |
| 2    | Search bar           | Search Everything |
| 3    | Type filters         | Filter by Type    |
| 4    | View toggle          | Change Layout     |
| 5    | Sort control         | Sort Entries      |
| 6    | Compositions section | Compositions      |
| 7    | Collections section  | Collections       |
| 8    | Pinned tags          | Pinned Tags       |
| 9    | Import button        | Import Data       |

- [ ] All 9 steps render correctly
- [ ] Navigation works

### 2.5 Brain Dump Walkthrough (4 steps)

| Step | Target          | Tooltip Title   |
| ---- | --------------- | --------------- |
| 1    | Text input      | Brain Dump      |
| 2    | Voice button    | Voice Capture   |
| 3    | Analyze button  | AI Analysis     |
| 4    | Pull from Queue | Pull from Queue |

- [ ] All 4 steps render correctly

### 2.6 Your Tempo Walkthrough (5 steps)

| Step | Target           | Tooltip Title    |
| ---- | ---------------- | ---------------- |
| 1    | Summary card     | Your Summary     |
| 2    | Trends section   | Trends           |
| 3    | Debriefs section | Session Debriefs |
| 4    | Accomplishments  | Accomplishments  |
| 5    | Weekly report    | Weekly Report    |

- [ ] All 5 steps render correctly

---

## 3. Contextual Hints (Empty State)

These appear as inline hint cards when a view has no data.

| #   | Context        | Trigger                   | Expected                        |
| --- | -------------- | ------------------------- | ------------------------------- |
| 3.1 | Empty Queue    | No tasks in queue         | Hint card with guidance appears |
| 3.2 | Empty Sessions | No sessions created       | Hint card appears               |
| 3.3 | Empty Ledger   | No ledger entries         | Hint card appears               |
| 3.4 | Hint dismissal | Click dismiss on any hint | Hint disappears permanently     |

---

## 4. Milestones & Toasts

Milestones fire a toast notification on first achievement. Each should fire exactly once.

| #   | Milestone          | Trigger Action            | Expected Toast            |
| --- | ------------------ | ------------------------- | ------------------------- |
| 4.1 | First Task         | Add 1 task to queue       | Celebration toast         |
| 4.2 | Five Tasks         | Add 5th task              | Toast                     |
| 4.3 | First Session      | Complete 1 session        | Toast                     |
| 4.4 | Three Sessions     | Complete 3rd session      | Toast                     |
| 4.5 | First Debrief      | Complete 1 debrief        | Toast                     |
| 4.6 | Ten Tasks Complete | Complete 10th task        | Toast                     |
| 4.7 | No repeat          | Repeat any trigger action | Toast does NOT fire again |

---

## 5. Premium Teasers

Premium spotlights appear organically after the user has engaged with the feature area.

| #   | Feature            | Trigger                                  | Expected                                  |
| --- | ------------------ | ---------------------------------------- | ----------------------------------------- |
| 5.1 | Session AI         | After completing a session               | Premium teaser card for AI debrief        |
| 5.2 | Weekly Reports     | After visiting Your Tempo multiple times | Premium teaser for weekly reports         |
| 5.3 | Sync               | After using app across milestones        | Premium teaser for sync                   |
| 5.4 | Already subscribed | User has subscription                    | Teaser does NOT appear for owned features |

---

## 6. Progress Beacon (Settings)

| #   | Test                  | Expected                                        |
| --- | --------------------- | ----------------------------------------------- |
| 6.1 | Open Settings sidebar | "Help & Tips" toggle visible                    |
| 6.2 | Toggle off            | All onboarding suppressed (no modals, no hints) |
| 6.3 | Toggle on             | Onboarding re-enabled (incomplete items resume) |

---

## 7. Persistence & Recovery

| #   | Test                                          | Expected                                                  |
| --- | --------------------------------------------- | --------------------------------------------------------- |
| 7.1 | Refresh page mid-walkthrough                  | State preserved, doesn't re-prompt completed walkthroughs |
| 7.2 | Close and reopen browser                      | Completed walkthroughs stay completed                     |
| 7.3 | `localStorage.removeItem('tempo_onboarding')` | Full onboarding resets — all modals re-trigger            |

---

## 8. Edge Cases

| #   | Test                           | Expected                                   |
| --- | ------------------------------ | ------------------------------------------ |
| 8.1 | Rapid tab switching            | No duplicate modals, no stale spotlights   |
| 8.2 | Resize window during spotlight | Spotlight repositions correctly            |
| 8.3 | Scroll during spotlight        | Spotlight follows target element           |
| 8.4 | Target element not in DOM      | Spotlight gracefully skips step (no crash) |
| 8.5 | Click outside spotlight        | Does NOT dismiss (must use buttons)        |
| 8.6 | Keyboard Escape                | Dismisses spotlight/modal                  |

---

## Sign-Off

| Role      | Name | Date | Status |
| --------- | ---- | ---- | ------ |
| Developer |      |      |        |
| QA / UAT  |      |      |        |
