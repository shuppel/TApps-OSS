# Request Feedback - UAT Test Plan

> End-to-end manual test plan for the 360 Feedback Request feature in Tenure/Prosper/Reviews.

**Key files:**

- `functions/api/feedback/` - Feedback request API endpoints
- `functions/api/feedback/yearly-count.ts` - D1-based free tier limit query
- `functions/api/prosper/snapshot/[cycleId].ts` - AI snapshot synthesis (Claude Haiku 4.5)
- `src/components/tenure/prosper/components/ReviewsView.tsx` - Cycle list, self-review, feedback collection, CRUD
- `src/components/tenure/prosper/components/SnapshotSection.tsx` - 360 Snapshot UI (progress, ratings, narrative)
- `src/components/tenure/prosper/components/FeedbackFormPage.tsx` - External feedback form (public)
- `migrations/0008_feedback_requests.sql` - Initial D1 schema
- `migrations/0010_feedback_add_client_source.sql` - Add 'client' source type

**Related:** `docs/design/DATA_MODEL.md`, `docs/core/FEATURE_GATING.md`

## Prerequisites

### Environment Setup

Before running these tests, ensure:

1. **D1 migrations applied:**

   ```bash
   # Local dev - Initial schema
   wrangler d1 execute taco-billing-staging --local --file=migrations/0008_feedback_requests.sql

   # Local dev - Add 'client' source type (required for client feedback)
   wrangler d1 execute taco-billing-staging --local --file=migrations/0010_feedback_add_client_source.sql
   ```

2. **Environment variables set in `.dev.vars`:**

   ```
   FEEDBACK_ENCRYPTION_SECRET=your-32-char-or-longer-secret-here
   RESEND_FEEDBACK_API_KEY=re_your_resend_feedback_key
   RESEND_FROM_EMAIL=Tenure <feedback@thoughtfulapp.co>
   FRONTEND_URL=http://localhost:5173
   ```

3. **Dev server running:**

   ```bash
   pnpm run dev
   ```

4. **User account requirements:**
   - Account A: Logged-in user WITH `tenure_extras` or `taco_club` subscription (the "requestor")
   - Account B (optional): Logged-in user WITHOUT premium subscription (for paywall tests)
   - A separate browser/incognito window for the "external reviewer" (no login needed)

### How to Verify D1 State

Use wrangler to inspect the local database:

```bash
# List all feedback requests
wrangler d1 execute taco-billing-staging --local --command "SELECT id, link_token, access_code, status, recipient_email, resend_count, expires_at FROM feedback_requests"

# List all feedback responses
wrangler d1 execute taco-billing-staging --local --command "SELECT id, feedback_request_id, submitter_name, is_anonymous, submitted_at FROM feedback_responses"

# Reset test data (if needed between test runs)
wrangler d1 execute taco-billing-staging --local --command "DELETE FROM feedback_responses; DELETE FROM feedback_requests;"
```

---

## Test Scenarios

### 1. Premium Gating (Paywall)

**Purpose:** Verify non-premium users are blocked and premium users can proceed.

| #   | Step                                                                 | Expected Result                                                     | Pass |
| --- | -------------------------------------------------------------------- | ------------------------------------------------------------------- | ---- |
| 1.1 | Log in as a user WITHOUT `tenure_extras` or `taco_club` subscription | User is logged in                                                   | [ ]  |
| 1.2 | Navigate to Tenure > Prosper > 360 Reviews                           | Reviews page loads                                                  | [ ]  |
| 1.3 | Create a review cycle (name, dates) and click into it                | Cycle detail view opens with Self-Review and External Feedback tabs | [ ]  |
| 1.4 | Click "External Feedback" tab                                        | Feedback Collection section loads                                   | [ ]  |
| 1.5 | Fill in source type and click "Generate Link"                        | Paywall modal opens showing Tenure Extras upgrade prompt            | [ ]  |
| 1.6 | Close paywall                                                        | Paywall dismisses, no request was created                           | [ ]  |
| 1.7 | Log in as a user WITH `tenure_extras` or `taco_club`                 | User is logged in with premium                                      | [ ]  |
| 1.8 | Repeat steps 1.2-1.4                                                 | Feedback Collection section loads                                   | [ ]  |
| 1.9 | Fill in source type and click "Generate Link"                        | Request succeeds - link copied to clipboard, success message shown  | [ ]  |

---

### 2. Create Feedback Request (Link Only - No Email)

**Purpose:** Verify creating a feedback request without sending email.

| #    | Step                                                         | Expected Result                                                                                                                                             | Pass |
| ---- | ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| 2.1  | Navigate to an existing review cycle > External Feedback tab | Feedback Collection section loads                                                                                                                           | [ ]  |
| 2.2  | Select source type "Peer"                                    | Source dropdown shows "Peer" selected                                                                                                                       | [ ]  |
| 2.3  | Leave Recipient Name and Email fields empty                  | Fields are empty                                                                                                                                            | [ ]  |
| 2.4  | Click "Generate Link" button                                 | Button shows "Sending..." briefly, then success                                                                                                             | [ ]  |
| 2.5  | Verify success toast: "Link copied to clipboard!"            | Green success banner appears below the form                                                                                                                 | [ ]  |
| 2.6  | Paste clipboard contents                                     | URL like `http://localhost:5173/feedback/XXXXXXXXXXX...` where the token is a long (~48 char) URL-safe hash                                                 | [ ]  |
| 2.7  | Verify the URL token is NOT the 6-digit code                 | URL contains a long hash, NOT the short access code                                                                                                         | [ ]  |
| 2.8  | Check the stats section                                      | "Requests Sent" counter incremented by 1                                                                                                                    | [ ]  |
| 2.9  | Verify the request card appears below stats                  | Card shows: Peer badge, Pending status (yellow), 6-digit access code (separate from URL), expiration date (30 days from now), "Link shared (no email)" text | [ ]  |
| 2.10 | Verify D1 state                                              | `feedback_requests` table has new row with `link_token` (long hash), `access_code` (6 chars), `status='pending'`, `recipient_email=NULL`, `sent_at=NULL`    | [ ]  |

---

### 3. Create Feedback Request (With Email)

**Purpose:** Verify creating a feedback request with email invitation.

| #    | Step                                                                          | Expected Result                                                                                                                                                                                                        | Pass |
| ---- | ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| 3.1  | Navigate to an existing review cycle > External Feedback tab                  | Section loads                                                                                                                                                                                                          | [ ]  |
| 3.2  | Select source type "Manager"                                                  | Dropdown shows "Manager"                                                                                                                                                                                               | [ ]  |
| 3.3  | Enter recipient name: "Jane Smith"                                            | Name field populated                                                                                                                                                                                                   | [ ]  |
| 3.4  | Enter recipient email: a valid email you control                              | Email field populated                                                                                                                                                                                                  | [ ]  |
| 3.5  | Verify button text changes to "Send Request"                                  | Button label is "Send Request" (not "Generate Link")                                                                                                                                                                   | [ ]  |
| 3.6  | Click "Send Request"                                                          | Button shows "Sending...", then success                                                                                                                                                                                | [ ]  |
| 3.7  | Verify success toast: "Link copied to clipboard! Email invitation also sent." | Green banner with email confirmation                                                                                                                                                                                   | [ ]  |
| 3.8  | Verify form fields reset                                                      | Name and email fields are cleared                                                                                                                                                                                      | [ ]  |
| 3.9  | Verify request card                                                           | Card shows: Manager badge, Sent status (blue), "Jane Smith" name, access code, expiration date                                                                                                                         | [ ]  |
| 3.10 | Check email inbox                                                             | Email received from `feedback@thoughtfulapp.co` with subject "Feedback Request for [Title] - [Cycle Name]"                                                                                                             | [ ]  |
| 3.11 | Verify email contents                                                         | Contains: greeting with recipient name, review cycle details, 6-digit access code in large purple text, "Open Feedback Form" button (URL uses long link token, NOT the 6-digit code), expiration date, Tenure branding | [ ]  |
| 3.12 | Click "Open Feedback Form" button in email                                    | Opens the feedback form URL in browser, shows "Enter Access Code" screen (NOT the form directly)                                                                                                                       | [ ]  |
| 3.13 | Verify D1 state                                                               | Row has `link_token` (long hash), `access_code` (6 chars), `status='sent'`, `recipient_email` set, `sent_at` set, `resend_count=0`                                                                                     | [ ]  |

**Note:** In local dev with `TACO_ENV=development`, emails are skipped. To test email delivery, temporarily set `TACO_ENV=staging` in `.dev.vars` and use a real Resend API key.

---

### 4. External Feedback Form - Two-Step Access & Display

**Purpose:** Verify the two-step access flow (link token + access code) and form rendering.

| #    | Step                                                                    | Expected Result                                                                                                                                                     | Pass |
| ---- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| 4.1  | Open the feedback URL from step 2 or 3 in an incognito/separate browser | Page loads without requiring login                                                                                                                                  | [ ]  |
| 4.2  | Verify header                                                           | Purple gradient header with "Performance Feedback" title and "via Tenure by Thoughtful App Co." subtitle                                                            | [ ]  |
| 4.3  | Verify "Enter Access Code" screen                                       | Shows: lock icon, "Enter Access Code" heading, description about 6-digit code from email, large monospace input field, "Unlock Form" button (disabled), helper text | [ ]  |
| 4.4  | Verify the form is NOT visible                                          | No feedback fields, ratings, or questions are shown -- only the code entry screen                                                                                   | [ ]  |
| 4.5  | Type an incorrect code (e.g., "ZZZZZZ") and click "Unlock Form"         | Error: "Invalid access code. Please check the code from your email."                                                                                                | [ ]  |
| 4.6  | Type the correct 6-digit access code from the email/request card        | Input auto-uppercases, filters to valid chars, limits to 6 chars                                                                                                    | [ ]  |
| 4.7  | Click "Unlock Form" (or press Enter)                                    | Button shows "Verifying...", then form loads with full context                                                                                                      | [ ]  |
| 4.8  | Verify context card                                                     | Shows requestor name/title (if provided), source label (e.g., "Providing Peer feedback for:"), cycle name, and period dates                                         | [ ]  |
| 4.9  | Verify "Your Information" section                                       | Contains: "Submit anonymously" checkbox, Name field, Email field, Relationship field                                                                                | [ ]  |
| 4.10 | Toggle "Submit anonymously" checkbox ON                                 | Name and Email fields hide; Relationship field remains                                                                                                              | [ ]  |
| 4.11 | Toggle "Submit anonymously" checkbox OFF                                | Name and Email fields reappear                                                                                                                                      | [ ]  |
| 4.12 | Verify "Skill Ratings" section                                          | 6 rating rows: Technical Skills, Communication, Leadership, Problem Solving, Collaboration, Initiative. Each has 5 clickable buttons (1-5)                          | [ ]  |
| 4.13 | Click a rating button (e.g., 4 on Communication)                        | Button highlights with purple border, label shows "Strong"                                                                                                          | [ ]  |
| 4.14 | Verify rating labels                                                    | 1-2: "Needs work", 3: "Adequate", 4: "Strong", 5: "Exceptional"                                                                                                     | [ ]  |
| 4.15 | Verify "Questions" section (if cycle has custom questions)              | Each question shown with text, required marker (\*) if applicable, textarea for response                                                                            | [ ]  |
| 4.16 | Verify "Overall Feedback" section                                       | Strengths (required _), Areas for Improvement (required _), Additional Comments (optional) - all textareas                                                          | [ ]  |
| 4.17 | Verify footer                                                           | "Tenure by Thoughtful App Co." link and footer text                                                                                                                 | [ ]  |
| 4.18 | Verify encryption notice                                                | "Your feedback is encrypted and will only be shared with the person who requested it." text below submit button                                                     | [ ]  |

---

### 5. External Feedback Form - Status Updates on Unlock

**Purpose:** Verify the request status updates when the reviewer successfully unlocks the form with the access code (NOT on initial page load).

| #   | Step                                                          | Expected Result                                                                                                 | Pass |
| --- | ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ---- |
| 5.1 | Before opening the form, verify request status in D1          | Status is 'pending' or 'sent'                                                                                   | [ ]  |
| 5.2 | Open the feedback URL in incognito browser                    | Code entry screen loads (NOT the form)                                                                          | [ ]  |
| 5.3 | Verify D1 state BEFORE entering access code                   | Status is STILL 'pending' or 'sent' — page load alone does NOT update status                                    | [ ]  |
| 5.4 | Enter the correct 6-digit access code and click "Unlock Form" | Form loads with decrypted context                                                                               | [ ]  |
| 5.5 | Verify D1 state AFTER successful unlock                       | `status` changed to `'viewed'`, `viewed_at` is set                                                              | [ ]  |
| 5.6 | Go back to the requestor's Reviews page and reload            | Request card now shows "Viewed" status (purple badge)                                                           | [ ]  |
| 5.7 | Stats section "Viewed" counter incremented                    | Viewed count increased by 1                                                                                     | [ ]  |
| 5.8 | Unlock the same form again (re-enter code)                    | Form loads; `viewed_at` is NOT overwritten (the SQL uses `WHERE viewed_at IS NULL` to preserve first-view time) | [ ]  |

---

### 6. External Feedback Form - Submit Feedback

**Purpose:** Verify the complete feedback submission flow (including two-factor unlock).

| #    | Step                                                             | Expected Result                                                                                                                                                       | Pass |
| ---- | ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| 6.1  | Open the feedback form URL in incognito browser                  | Code entry screen loads                                                                                                                                               | [ ]  |
| 6.1b | Enter the correct access code and click "Unlock Form"            | Form loads with decrypted context                                                                                                                                     | [ ]  |
| 6.2  | Fill in name: "Bob Reviewer"                                     | Name field populated                                                                                                                                                  | [ ]  |
| 6.3  | Fill in email: "bob@example.com"                                 | Email field populated                                                                                                                                                 | [ ]  |
| 6.4  | Fill in relationship: "Worked together on Project X"             | Relationship field populated                                                                                                                                          | [ ]  |
| 6.5  | Set ratings: Technical Skills=4, Communication=5, Leadership=3   | Ratings selected with appropriate labels                                                                                                                              | [ ]  |
| 6.6  | Answer any required custom questions                             | Textareas filled                                                                                                                                                      | [ ]  |
| 6.7  | Fill in Strengths: "Excellent communicator and technical leader" | Textarea filled                                                                                                                                                       | [ ]  |
| 6.8  | Fill in Areas for Improvement: "Could delegate more effectively" | Textarea filled                                                                                                                                                       | [ ]  |
| 6.9  | Fill in Additional Comments: "Great to work with overall"        | Textarea filled                                                                                                                                                       | [ ]  |
| 6.10 | Click "Submit Feedback"                                          | Button shows "Submitting...", then transitions to success page                                                                                                        | [ ]  |
| 6.11 | Verify success page                                              | Green checkmark icon, "Thank You!" heading, "Your feedback has been submitted successfully. You can close this page." message                                         | [ ]  |
| 6.12 | Verify D1 state - feedback_requests                              | `status='submitted'`, `submitted_at` is set                                                                                                                           | [ ]  |
| 6.13 | Verify D1 state - feedback_responses                             | New row with `submitter_name='Bob Reviewer'`, `is_anonymous=0`, `encrypted_response` is NOT empty, `encryption_iv` is set                                             | [ ]  |
| 6.14 | Navigate back to requestor's Reviews page                        | Request card shows "Submitted" status (green badge)                                                                                                                   | [ ]  |
| 6.15 | Verify response preview                                          | Shows "From: Bob Reviewer (Worked together on Project X)", Strengths section, Areas for Improvement section, Additional Comments section (all decrypted text visible) | [ ]  |
| 6.16 | Stats section "Responses" counter incremented                    | Response count increased by 1                                                                                                                                         | [ ]  |

---

### 7. Anonymous Feedback Submission

**Purpose:** Verify anonymous submission strips identity.

| #    | Step                                          | Expected Result                                                             | Pass |
| ---- | --------------------------------------------- | --------------------------------------------------------------------------- | ---- |
| 7.1  | Create a new feedback request and get the URL | URL obtained (long link token)                                              | [ ]  |
| 7.2  | Open URL in incognito browser                 | Code entry screen loads                                                     | [ ]  |
| 7.2b | Enter correct access code and unlock          | Form loads with context                                                     | [ ]  |
| 7.3  | Check "Submit anonymously" checkbox           | Name and Email fields disappear                                             | [ ]  |
| 7.4  | Fill in Strengths and Areas for Improvement   | Textareas filled                                                            | [ ]  |
| 7.5  | Click "Submit Feedback"                       | Submission succeeds with thank you page                                     | [ ]  |
| 7.6  | Verify D1 - feedback_responses                | `submitter_name=NULL`, `is_anonymous=1`                                     | [ ]  |
| 7.7  | Verify encrypted response data                | Decrypt and confirm `submitterName` and `submitterEmail` are undefined/null | [ ]  |
| 7.8  | View response in requestor's dashboard        | Shows "From: Anonymous", no name or email displayed                         | [ ]  |

---

### 8. Form Validation - External Form

**Purpose:** Verify client-side and server-side validation.

| #   | Step                                                                       | Expected Result                                                     | Pass |
| --- | -------------------------------------------------------------------------- | ------------------------------------------------------------------- | ---- |
| 8.1 | Open feedback URL, unlock with access code, leave ALL fields empty, Submit | Error: "Please provide at least strengths or areas for improvement" | [ ]  |
| 8.2 | Fill only Strengths (leave Areas for Improvement empty)                    | Submission succeeds (either one is sufficient)                      | [ ]  |
| 8.3 | Open a fresh form (new URL + unlock), fill only Areas for Improvement      | Submission succeeds                                                 | [ ]  |
| 8.4 | Open a fresh form with required custom questions (unlock first)            | Form loads with required (\*) markers                               | [ ]  |
| 8.5 | Leave a required question empty, fill strengths, click Submit              | Error: "Please answer the required question: '[question text]'"     | [ ]  |
| 8.6 | Fill the required question, click Submit                                   | Submission succeeds                                                 | [ ]  |

---

### 9. Two-Factor Access Validation & Edge Cases

**Purpose:** Verify invalid link tokens, invalid access codes, expired/submitted requests are handled correctly across both access factors.

#### Link Token Validation (Factor 1: URL)

| #   | Step                                                               | Expected Result                                                                                                           | Pass |
| --- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- | ---- |
| 9.1 | Visit `/feedback/SHORT` (token too short, < 20 chars)              | Error page: "Unable to Load" with "Invalid feedback link" (400)                                                           | [ ]  |
| 9.2 | Visit `/feedback/aaaa...` (long but non-existent token)            | Error page: "Unable to Load" with "Feedback request not found" (404)                                                      | [ ]  |
| 9.3 | Visit `/feedback/` (no token)                                      | Error or redirect (no crash)                                                                                              | [ ]  |
| 9.4 | Visit a valid link token AFTER feedback was already submitted      | Page shows "Thank You! Your feedback has been submitted successfully." (409 state, no code entry screen)                  | [ ]  |
| 9.5 | Manually set `expires_at` to a past date in D1, then visit the URL | Expired page: "Link Expired - This feedback request has expired. Please ask the person who sent it to resend a new link." | [ ]  |
| 9.6 | Verify D1 after expired visit                                      | Status updated to 'expired'                                                                                               | [ ]  |

#### Access Code Validation (Factor 2: Code Entry)

| #    | Step                                                                 | Expected Result                                                                                   | Pass |
| ---- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ---- |
| 9.7  | Open a valid link token, enter wrong code "ZZZZZZ", click Unlock     | Error: "Invalid access code. Please check the code from your email." — stays on code entry        | [ ]  |
| 9.8  | Enter a code shorter than 6 chars and click Unlock                   | Error: "Please enter a 6-character access code" — client-side validation, stays on code entry     | [ ]  |
| 9.9  | Type invalid characters (lowercase, 0, 1, I, O, special chars)       | Input auto-filters: uppercases letters, strips invalid chars from charset                         | [ ]  |
| 9.10 | Enter correct code on an expired request (expire in D1 between load) | Error: "This feedback request has expired. Please ask for a new link." — shows expired page (410) | [ ]  |
| 9.11 | Enter correct code on an already-submitted request                   | Error: "Feedback has already been submitted for this request." — shows submitted page (409)       | [ ]  |
| 9.12 | Enter correct code for a valid request                               | Form unlocks, context loads, status updates to 'viewed'                                           | [ ]  |

#### Cross-Factor Edge Cases

| #    | Step                                                                                    | Expected Result                                                                                     | Pass |
| ---- | --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ---- |
| 9.13 | Use a valid access code from Request A with the link token from Request B               | Code entry loads (valid token), but unlock fails with "Invalid access code" (codes are per-request) | [ ]  |
| 9.14 | Submit feedback with wrong access code in POST body (valid link token, valid form data) | 403 "Invalid access code" — submission rejected                                                     | [ ]  |
| 9.15 | Submit feedback with no access code in POST body                                        | 401 "Access code is required to submit feedback"                                                    | [ ]  |

---

### 10. Resend Functionality

**Purpose:** Verify the resend flow including regeneration of BOTH link token and access code for expired requests.

| #     | Step                                                                                                                | Expected Result                                                                                                      | Pass |
| ----- | ------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ---- |
| 10.1  | Create a feedback request with email                                                                                | Request created with Sent status                                                                                     | [ ]  |
| 10.2  | Note the current link token (URL) and access code                                                                   | Record both values for comparison                                                                                    | [ ]  |
| 10.3  | On the request card, click "Resend"                                                                                 | Button shows "Sending...", then success                                                                              | [ ]  |
| 10.4  | Verify new link copied to clipboard                                                                                 | Clipboard has feedback URL (same link token if not expired)                                                          | [ ]  |
| 10.5  | Verify D1 state                                                                                                     | `resend_count=1`, `last_resend_at` is set, `link_token` and `access_code` unchanged (not expired)                    | [ ]  |
| 10.6  | Check email inbox                                                                                                   | New email received with subject "Reminder: Feedback Request...", contains same link token URL and same access code   | [ ]  |
| 10.7  | Resend again (total 2 resends)                                                                                      | Success, `resend_count=2`                                                                                            | [ ]  |
| 10.8  | Manually expire the request in D1 (`UPDATE feedback_requests SET expires_at='2020-01-01T00:00:00Z' WHERE id='...'`) | Request is now expired                                                                                               | [ ]  |
| 10.9  | Click "Resend" on the expired request                                                                               | Success - NEW link token AND NEW access code generated, new expiration date (30 days from now), re-encrypted context | [ ]  |
| 10.10 | Verify the OLD link token URL no longer works                                                                       | Visit old URL: "Feedback request not found" (404) — old token no longer in DB                                        | [ ]  |
| 10.11 | Verify the OLD access code no longer works with new token                                                           | Enter old code on new URL: "Invalid access code"                                                                     | [ ]  |
| 10.12 | Verify the NEW link token + NEW access code work together                                                           | Visit new URL, enter new access code: form loads correctly                                                           | [ ]  |
| 10.13 | Resend until `resend_count=5`                                                                                       | Each resend works (counts 3-5)                                                                                       | [ ]  |
| 10.14 | Attempt resend #6                                                                                                   | Error: "Maximum resend limit (5) reached" (429)                                                                      | [ ]  |

---

### 11. Resend for Submitted Requests

**Purpose:** Verify resend is blocked after submission.

| #    | Step                                                              | Expected Result                                                    | Pass |
| ---- | ----------------------------------------------------------------- | ------------------------------------------------------------------ | ---- |
| 11.1 | Submit feedback for a request                                     | Status becomes "Submitted"                                         | [ ]  |
| 11.2 | On requestor dashboard, verify no "Resend" button                 | Only "Copy" and "Resend" buttons are hidden for submitted requests | [ ]  |
| 11.3 | Attempt API call `POST /api/feedback/{requestId}/resend` directly | Error: "Cannot resend - feedback has already been submitted" (409) | [ ]  |

---

### 12. Copy Link

**Purpose:** Verify copy link works for existing requests using the link token (NOT the access code).

| #    | Step                                                    | Expected Result                                                                                              | Pass |
| ---- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ---- |
| 12.1 | On a non-submitted request card, click "Copy" button    | Link copied to clipboard                                                                                     | [ ]  |
| 12.2 | Paste clipboard                                         | URL matches `{origin}/feedback/{linkToken}` where linkToken is a long (~48 char) hash (NOT the 6-digit code) | [ ]  |
| 12.3 | Open the copied URL                                     | Code entry screen loads (NOT the form directly)                                                              | [ ]  |
| 12.4 | Enter the 6-digit access code shown on the request card | Form unlocks and loads correctly                                                                             | [ ]  |

---

### 13. Encryption Verification

**Purpose:** Verify data is encrypted in D1 and decrypted correctly.

| #    | Step                                                                                        | Expected Result                                                                             | Pass |
| ---- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ---- |
| 13.1 | Create a feedback request                                                                   | Request created                                                                             | [ ]  |
| 13.2 | Query D1: `SELECT encrypted_context, encryption_iv FROM feedback_requests WHERE id='...'`   | `encrypted_context` is a base64 string (NOT readable JSON), `encryption_iv` is a hex string | [ ]  |
| 13.3 | Open the feedback URL and unlock with access code                                           | Form displays decrypted context: cycle name, period, questions, requestor name              | [ ]  |
| 13.4 | Submit feedback response                                                                    | Response submitted                                                                          | [ ]  |
| 13.5 | Query D1: `SELECT encrypted_response, encryption_iv FROM feedback_responses WHERE id='...'` | `encrypted_response` is a base64 string (NOT readable JSON)                                 | [ ]  |
| 13.6 | View response on requestor dashboard                                                        | Decrypted response visible: strengths, areas for improvement, ratings, comments             | [ ]  |

---

### 14. Multiple Feedback Requests per Cycle

**Purpose:** Verify multiple requests can coexist.

| #    | Step                                                   | Expected Result                                                | Pass |
| ---- | ------------------------------------------------------ | -------------------------------------------------------------- | ---- |
| 14.1 | Create feedback request #1 (Manager, with email)       | Request created with unique link token + access code           | [ ]  |
| 14.2 | Create feedback request #2 (Peer, link only)           | Request created with DIFFERENT unique link token + access code | [ ]  |
| 14.3 | Create feedback request #3 (Direct Report, with email) | Third request, third unique link token + access code           | [ ]  |
| 14.4 | Verify stats section                                   | "Requests Sent" shows 3                                        | [ ]  |
| 14.5 | Submit feedback for request #1                         | Success                                                        | [ ]  |
| 14.6 | Verify stats                                           | "Responses" shows 1, "Requests Sent" still 3                   | [ ]  |
| 14.7 | Submit feedback for request #3                         | Success                                                        | [ ]  |
| 14.8 | Verify stats                                           | "Responses" shows 2                                            | [ ]  |
| 14.9 | Verify request cards show correct statuses             | #1: Submitted, #2: Pending or Viewed, #3: Submitted            | [ ]  |

---

### 15. Cross-Cycle Isolation

**Purpose:** Verify feedback requests don't leak between review cycles.

| #    | Step                                              | Expected Result                                        | Pass |
| ---- | ------------------------------------------------- | ------------------------------------------------------ | ---- |
| 15.1 | Create Review Cycle A and add 2 feedback requests | 2 requests visible in Cycle A                          | [ ]  |
| 15.2 | Create Review Cycle B and add 1 feedback request  | 1 request visible in Cycle B                           | [ ]  |
| 15.3 | View Cycle A's External Feedback tab              | Only shows the 2 requests from Cycle A (not Cycle B's) | [ ]  |
| 15.4 | View Cycle B's External Feedback tab              | Only shows the 1 request from Cycle B                  | [ ]  |
| 15.5 | Stats in each cycle are independent               | Cycle A: 2 sent, Cycle B: 1 sent                       | [ ]  |

---

### 16. User Ownership Isolation

**Purpose:** Verify users can only see their own feedback requests.

| #    | Step                                                                                             | Expected Result                           | Pass |
| ---- | ------------------------------------------------------------------------------------------------ | ----------------------------------------- | ---- |
| 16.1 | As User A (premium), create a feedback request                                                   | Request created                           | [ ]  |
| 16.2 | As User B (premium, different account), create a review cycle                                    | Cycle created                             | [ ]  |
| 16.3 | As User B, try to access User A's cycle feedback via API: `GET /api/feedback/requests/{cycleId}` | Returns empty list (not User B's data)    | [ ]  |
| 16.4 | As User B, try to resend User A's request via API: `POST /api/feedback/{requestId}/resend`       | Error: "Feedback request not found" (404) | [ ]  |

---

### 17. Error Handling

**Purpose:** Verify graceful error handling for network/server failures.

| #    | Step                                                                          | Expected Result                                                | Pass |
| ---- | ----------------------------------------------------------------------------- | -------------------------------------------------------------- | ---- |
| 17.1 | Stop the dev server, then click "Generate Link"                               | Error message: "Network error. Please try again."              | [ ]  |
| 17.2 | Start the dev server, retry                                                   | Request succeeds                                               | [ ]  |
| 17.3 | Remove `FEEDBACK_ENCRYPTION_SECRET` from `.dev.vars`, restart, create request | Server error 500 (encryption fails), error message shown in UI | [ ]  |
| 17.4 | Submit feedback form with server stopped                                      | Error: "Network error. Please try again." on the feedback form | [ ]  |
| 17.5 | Invalid email in request form (e.g., "notanemail")                            | Server returns 400 error, displayed in UI                      | [ ]  |

---

### 18. UI/UX Polish

**Purpose:** Verify visual correctness and responsiveness.

| #    | Step                                                                       | Expected Result                                                        | Pass |
| ---- | -------------------------------------------------------------------------- | ---------------------------------------------------------------------- | ---- |
| 18.1 | View feedback form on mobile viewport (375px width)                        | Form is responsive, fields stack vertically, readable                  | [ ]  |
| 18.2 | View feedback form on desktop (1440px width)                               | Form is centered with max-width 640px, well-spaced                     | [ ]  |
| 18.3 | Verify form uses Tenure's Playfair Display heading font                    | Headings use serif font                                                | [ ]  |
| 18.4 | Verify form uses Space Grotesk body font                                   | Body text and inputs use sans-serif font                               | [ ]  |
| 18.5 | Verify purple gradient header matches Tenure branding (#9333EA to #7C3AED) | Gradient visible in header                                             | [ ]  |
| 18.6 | Submit button disabled state during submission                             | Button turns gray with "Submitting..." text, not clickable             | [ ]  |
| 18.7 | Rating button hover/selection states                                       | Selected button has purple border and light purple background          | [ ]  |
| 18.8 | Status badge colors are correct                                            | Pending=yellow, Sent=blue, Viewed=purple, Submitted=green, Expired=red | [ ]  |
| 18.9 | Access code display on request cards                                       | Monospace font, letter-spacing, readable                               | [ ]  |

---

### 19. Client Feedback Source

**Purpose:** Verify the 'client' source type with searchable company picker.

| #     | Step                                                           | Expected Result                                                                                 | Pass |
| ----- | -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ---- |
| 19.1  | Navigate to External Feedback tab                              | Feedback Collection section loads with source dropdown                                          | [ ]  |
| 19.2  | Click the source dropdown                                      | Options include: Manager, Peer, Direct Report, **Client**, Other                                | [ ]  |
| 19.3  | Select "Client" source type                                    | Client Company field appears below source dropdown (other sources don't show this)              | [ ]  |
| 19.4  | Click the Client Company field                                 | Searchable combobox dropdown opens showing companies from salary history and past review cycles | [ ]  |
| 19.5  | Type a partial company name (e.g., "Goo" for "Google")         | Dropdown filters to matching companies                                                          | [ ]  |
| 19.6  | Type a company name that doesn't exist (e.g., "NewClient Inc") | Dropdown shows "Add 'NewClient Inc'" option at bottom                                           | [ ]  |
| 19.7  | Click "Add 'NewClient Inc'"                                    | Company field populates with "NewClient Inc", dropdown closes                                   | [ ]  |
| 19.8  | Fill in recipient email and click "Send Request"               | Request created with source='client', client company stored in encrypted context                | [ ]  |
| 19.9  | View the request card                                          | Card shows "Client" badge (distinct color), company name displayed                              | [ ]  |
| 19.10 | Open feedback URL in incognito, unlock with code               | Form context shows "Providing Client feedback" with company name                                | [ ]  |
| 19.11 | Submit feedback as client                                      | Success; response appears on requestor dashboard with Client source badge                       | [ ]  |
| 19.12 | Verify D1 state                                                | `feedback_requests.source = 'client'`, `feedback_responses.source = 'client'`                   | [ ]  |

---

### 20. Self-Review Lock/Edit Mode

**Purpose:** Verify self-review completion locks the form and allows editing.

| #    | Step                                             | Expected Result                                                                   | Pass |
| ---- | ------------------------------------------------ | --------------------------------------------------------------------------------- | ---- |
| 20.1 | Navigate to a review cycle > Self-Review tab     | Self-review form loads with ratings and text fields                               | [ ]  |
| 20.2 | Fill in all ratings (1-5 for each skill)         | Ratings are selectable, labels update (Needs Work, Adequate, Strong, Exceptional) | [ ]  |
| 20.3 | Fill in Strengths and Areas for Improvement      | Text areas accept input                                                           | [ ]  |
| 20.4 | Click "Save & Mark Complete"                     | Form saves, button text changes                                                   | [ ]  |
| 20.5 | Verify lock state after completion               | All fields disabled/read-only, "Completed" badge appears with lock icon           | [ ]  |
| 20.6 | Verify "Edit Review" button appears              | Button visible below the locked form                                              | [ ]  |
| 20.7 | Click "Edit Review"                              | Form unlocks, fields become editable again                                        | [ ]  |
| 20.8 | Modify a rating and click "Save & Mark Complete" | Form re-locks with updated values                                                 | [ ]  |
| 20.9 | Navigate away and return to the cycle            | Lock state persists (completed reviews stay locked)                               | [ ]  |

---

### 21. 360 Snapshot Generation

**Purpose:** Verify AI-powered snapshot synthesis from self-review and external feedback.

| #     | Step                                                      | Expected Result                                                                             | Pass |
| ----- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ---- |
| 21.1  | Create a review cycle with completed self-review          | Self-review saved and locked                                                                | [ ]  |
| 21.2  | Request and receive at least 1 external feedback response | Response shows in External Feedback tab                                                     | [ ]  |
| 21.3  | Navigate to the "360 Snapshot" tab (or section)           | Snapshot section loads with progress timeline                                               | [ ]  |
| 21.4  | Verify progress timeline shows completed steps            | Self-Review (30%), Request Feedback (10%), Collect Responses (30%) steps highlighted        | [ ]  |
| 21.5  | Verify "Generate Snapshot" button is enabled              | Button clickable (minimum 1 response met)                                                   | [ ]  |
| 21.6  | Click "Generate Snapshot"                                 | Button shows "Generating...", loading indicator appears                                     | [ ]  |
| 21.7  | Wait for AI synthesis (~5-15 seconds)                     | Snapshot generates and displays                                                             | [ ]  |
| 21.8  | Verify aggregated ratings chart                           | Bar/radar chart showing averaged ratings across all sources (self + external)               | [ ]  |
| 21.9  | Verify AI narrative sections                              | Three sections: Strengths, Growth Areas, Overall Themes - each with AI-generated text       | [ ]  |
| 21.10 | Verify copy buttons on narrative sections                 | Each section has copy icon; clicking copies text to clipboard with success feedback         | [ ]  |
| 21.11 | Verify D1 state                                           | `feedback_requests` table unchanged; snapshot data saved to localStorage under review cycle | [ ]  |
| 21.12 | Reload page and verify snapshot persists                  | Snapshot data loads from localStorage, no re-generation needed                              | [ ]  |

---

### 22. 360 Snapshot Premium Gating

**Purpose:** Verify snapshot generation requires tenure_extras or taco_club.

| #    | Step                                                               | Expected Result                                          | Pass |
| ---- | ------------------------------------------------------------------ | -------------------------------------------------------- | ---- |
| 22.1 | Log in as non-premium user with completed self-review + 1 response | Cycle has minimum data for snapshot                      | [ ]  |
| 22.2 | Navigate to 360 Snapshot section                                   | Section loads, "Generate Snapshot" button visible        | [ ]  |
| 22.3 | Click "Generate Snapshot"                                          | Paywall modal opens showing Tenure Extras upgrade prompt | [ ]  |
| 22.4 | Close paywall                                                      | Paywall dismisses, no snapshot generated                 | [ ]  |
| 22.5 | Log in as premium user (tenure_extras or taco_club)                | User has premium access                                  | [ ]  |
| 22.6 | Click "Generate Snapshot"                                          | Snapshot generates successfully (no paywall)             | [ ]  |

---

### 23. 360 Snapshot Finalization

**Purpose:** Verify finalizing a snapshot locks the review cycle.

| #    | Step                                               | Expected Result                                                          | Pass |
| ---- | -------------------------------------------------- | ------------------------------------------------------------------------ | ---- |
| 23.1 | Generate a 360 Snapshot (premium user with data)   | Snapshot displays with ratings and narrative                             | [ ]  |
| 23.2 | Verify "Finalize Snapshot" button appears          | Button visible below snapshot content                                    | [ ]  |
| 23.3 | Click "Finalize Snapshot"                          | Confirmation prompt appears                                              | [ ]  |
| 23.4 | Confirm finalization                               | Snapshot finalized, cycle status changes to "finalized"                  | [ ]  |
| 23.5 | Verify cycle is now read-only                      | All tabs (Self-Review, External Feedback, Snapshot) show read-only state | [ ]  |
| 23.6 | Verify cycle card in list shows "Finalized" badge  | Green "Finalized" status badge on cycle list                             | [ ]  |
| 23.7 | Attempt to request new feedback on finalized cycle | Button disabled or error message: "Cycle is finalized"                   | [ ]  |

---

### 24. Review Cycle Management (CRUD)

**Purpose:** Verify cycle View/Edit, Duplicate, and Delete operations.

#### View/Edit

| #    | Step                                         | Expected Result                                          | Pass |
| ---- | -------------------------------------------- | -------------------------------------------------------- | ---- |
| 24.1 | On cycle list, click the ellipsis menu (...) | Dropdown opens with View/Edit, Duplicate, Delete options | [ ]  |
| 24.2 | Click "View/Edit"                            | Navigates to cycle detail view                           | [ ]  |
| 24.3 | Modify cycle name                            | Name field is editable (if cycle not finalized)          | [ ]  |
| 24.4 | Save changes                                 | Cycle updates, returns to list with new name             | [ ]  |

#### Duplicate

| #    | Step                                       | Expected Result                                              | Pass |
| ---- | ------------------------------------------ | ------------------------------------------------------------ | ---- |
| 24.5 | Click ellipsis menu > "Duplicate"          | Confirmation prompt or immediate duplicate                   | [ ]  |
| 24.6 | Verify new cycle created                   | New cycle appears in list with name "[Original Name] (Copy)" | [ ]  |
| 24.7 | Verify duplicated cycle has same questions | Custom questions copied from original                        | [ ]  |
| 24.8 | Verify duplicated cycle has fresh state    | No self-review, no feedback requests, status = "in_progress" | [ ]  |

#### Delete (3-Step Confirmation)

| #     | Step                                                    | Expected Result                                                          | Pass |
| ----- | ------------------------------------------------------- | ------------------------------------------------------------------------ | ---- |
| 24.9  | Click ellipsis menu > "Delete"                          | Delete confirmation modal opens                                          | [ ]  |
| 24.10 | Verify modal shows cycle name and warning               | "This will permanently delete [Cycle Name] and all associated feedback." | [ ]  |
| 24.11 | Verify "Delete" button is disabled initially            | Button grayed out, not clickable                                         | [ ]  |
| 24.12 | Type the exact cycle name in the confirmation input     | Input accepts text, validates against cycle name                         | [ ]  |
| 24.13 | Type incorrect name (typo)                              | Delete button remains disabled                                           | [ ]  |
| 24.14 | Type correct cycle name                                 | Checkbox becomes enabled                                                 | [ ]  |
| 24.15 | Check the "I understand this cannot be undone" checkbox | Delete button becomes enabled (red/danger styling)                       | [ ]  |
| 24.16 | Click "Delete Cycle"                                    | Cycle deleted, removed from list, success message shown                  | [ ]  |
| 24.17 | Verify D1 state                                         | Associated feedback_requests and feedback_responses deleted (CASCADE)    | [ ]  |
| 24.18 | Attempt to access deleted cycle URL directly            | 404 or redirect to cycles list                                           | [ ]  |

---

### 25. 5/Year Free Limit (Cross-Device via D1)

**Purpose:** Verify free tier request limit is enforced via D1 count query.

| #     | Step                                                                                                     | Expected Result                                                                          | Pass |
| ----- | -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ---- |
| 25.1  | Log in as non-premium user on Device A                                                                   | User logged in                                                                           | [ ]  |
| 25.2  | Verify counter shows "5 of 5 free requests remaining this year"                                          | Counter visible in External Feedback section                                             | [ ]  |
| 25.3  | Create 3 feedback requests                                                                               | Requests created, counter shows "2 of 5 remaining"                                       | [ ]  |
| 25.4  | Log in as same user on Device B (different browser/incognito)                                            | Same user account                                                                        | [ ]  |
| 25.5  | Check counter on Device B                                                                                | Counter shows "2 of 5 remaining" (synced from D1, not localStorage)                      | [ ]  |
| 25.6  | Create 2 more requests on Device B                                                                       | Requests created, counter shows "0 of 5 remaining"                                       | [ ]  |
| 25.7  | Refresh Device A and check counter                                                                       | Counter shows "0 of 5 remaining" (updated from D1)                                       | [ ]  |
| 25.8  | Attempt to create another request on either device                                                       | Paywall opens: "You've used your 5 free requests this year. Upgrade to Tenure Extras..." | [ ]  |
| 25.9  | Verify D1 count: `SELECT COUNT(*) FROM feedback_requests WHERE user_id=? AND created_at >= '2026-01-01'` | Count = 5                                                                                | [ ]  |
| 25.10 | Verify API endpoint `/api/feedback/yearly-count`                                                         | Returns `{ count: 5, year: 2026, limit: 5, remaining: 0, isPremium: false }`             | [ ]  |

---

### 26. Yearly Count API Endpoint

**Purpose:** Verify the `/api/feedback/yearly-count` endpoint.

| #    | Step                                                      | Expected Result                                                        | Pass |
| ---- | --------------------------------------------------------- | ---------------------------------------------------------------------- | ---- |
| 26.1 | Call `GET /api/feedback/yearly-count` without auth        | 401 Unauthorized                                                       | [ ]  |
| 26.2 | Call with valid auth token (non-premium user, 0 requests) | `{ count: 0, year: 2026, limit: 5, remaining: 5, isPremium: false }`   | [ ]  |
| 26.3 | Create 2 feedback requests, call again                    | `{ count: 2, year: 2026, limit: 5, remaining: 3, isPremium: false }`   | [ ]  |
| 26.4 | Call with premium user token                              | `{ count: N, year: 2026, limit: 5, remaining: null, isPremium: true }` | [ ]  |
| 26.5 | Manually insert a request from last year, call again      | Count excludes last year's request (only current year)                 | [ ]  |

---

## Quick Smoke Test (5 minutes)

For rapid validation that the core two-factor flow works:

1. **Create:** Log in with premium account > Prosper > Reviews > Create cycle > External Feedback > Fill email > "Send Request"
2. **Verify creation:** Link copied (long token URL, NOT the 6-digit code), request card appears with "Sent" badge showing both the link and the 6-digit access code, email received (if not local dev)
3. **Open link:** Paste URL in incognito browser > Code entry screen loads (lock icon, "Enter Access Code" heading)
4. **Unlock:** Enter the 6-digit access code from the request card/email > Click "Unlock Form" > Form loads with correct context (cycle name, questions, requestor info)
5. **Submit:** Fill strengths + areas for improvement > Submit > "Thank You!" page
6. **View response:** Back on requestor dashboard, card shows "Submitted" with decrypted response preview

If all 6 steps pass, the core feature is functional.

---

## 360 Snapshot Smoke Test (3 minutes)

For rapid validation of the AI synthesis feature:

1. **Setup:** Complete self-review + have at least 1 external feedback response
2. **Navigate:** Go to "360 Snapshot" tab/section
3. **Generate:** Click "Generate Snapshot" > Wait for AI (~5-15s)
4. **Verify:** Ratings chart displays, AI narrative shows Strengths/Growth Areas/Themes
5. **Copy:** Click copy icon on a narrative section > Paste elsewhere to confirm
6. **Finalize:** Click "Finalize Snapshot" > Confirm > Cycle shows "Finalized" badge

If all 6 steps pass, the 360 Snapshot feature is functional.

---

## Known Limitations

| Limitation                  | Details                                                                                                            |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Email delivery in local dev | Emails are skipped when `TACO_ENV=development`. Set to `staging` and use a real Resend key to test email delivery. |
| No real-time status updates | Requestor must refresh/revisit the page to see updated statuses (viewed, submitted). No WebSocket/SSE push.        |
| Browser clipboard API       | `navigator.clipboard.writeText()` requires HTTPS or localhost. Won't work on HTTP non-localhost origins.           |
| Date picker browser styling | The review cycle date inputs use native `<input type="date">` which has browser-default picker styling.            |
| Snapshot AI latency         | Claude Haiku 4.5 synthesis takes 5-15 seconds. No progress indicator beyond "Generating..." state.                 |
| Snapshot regeneration       | Once finalized, snapshot cannot be regenerated. User must create a new cycle to get fresh analysis.                |
| Client company autocomplete | Company list derives from salary history and past cycles; new companies must be typed manually.                    |
