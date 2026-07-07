# Ledger Collaboration - Build Specification

**Spec Document:** [LEDGER_COLLABORATION.md](./LEDGER_COLLABORATION.md)  
**Status:** Ready for Implementation  
**Human Checkpoints:** After each phase

---

## Pre-Build Checklist

Before starting, the agent MUST verify:

- [ ] Read and understand `docs/tempo/LEDGER_COLLABORATION.md` (the PRD/tech-spec)
- [ ] Read and understand `docs/tempo/THE_LEDGER.md` (existing Ledger implementation)
- [ ] Read and understand `docs/core/SYNC_ARCHITECTURE.md` (existing sync patterns)
- [ ] Verify codebase compiles: `pnpm run validate`

---

## Reference Files (Read These First)

### Patterns to Follow

| Pattern                | Reference File                                            | Why                                         |
| ---------------------- | --------------------------------------------------------- | ------------------------------------------- |
| API endpoint structure | `functions/api/sync/tempo/push.ts`                        | Shows auth, error handling, response format |
| Auth middleware        | `functions/lib/auth-middleware.ts`                        | How to validate JWT and get user            |
| Sync helpers           | `functions/lib/sync-helpers.ts`                           | Checksum, versioning patterns               |
| Feature gates          | `src/lib/feature-gates.ts`                                | How to check subscriptions                  |
| Client service         | `src/components/tempo/ledger/services/ledger.service.ts`  | Service class pattern                       |
| D1 database queries    | `functions/api/billing/credits.ts`                        | D1 query patterns                           |
| Zod schemas            | `src/schemas/ledger.schema.ts`                            | Schema definition patterns                  |
| Modal components       | `src/components/tempo/ledger/modals/CreateEntryModal.tsx` | Modal UI patterns                           |
| List components        | `src/components/tempo/ledger/components/LedgerList.tsx`   | List UI patterns                            |

### Existing Code to Integrate With

| File                                                           | Integration Point                   |
| -------------------------------------------------------------- | ----------------------------------- |
| `src/components/tempo/ledger/services/ledger.service.ts`       | Add collaboration sync trigger      |
| `src/components/tempo/ledger/components/TagAggregatorView.tsx` | Add collaboration UI                |
| `src/lib/feature-gates.ts`                                     | Add `canUseLedgerCollab()` function |
| `src/index.tsx`                                                | Add routes for shared projects      |

---

## Phase 1: Database & Schema Foundation

### 1.1 Create Zod Schema Types

**File to create:** `src/schemas/collaboration.schema.ts`

**Requirements:**

- Define all types from Section 4.3 of LEDGER_COLLABORATION.md
- Export: `CollaboratorRoleSchema`, `CollaboratorStatusSchema`, `ProjectStatusSchema`, `ActivityTypeSchema`
- Export: `CollabProjectSchema`, `ProjectCollaboratorSchema`, `ProjectCommentSchema`, `ProjectActivitySchema`, `ProjectSnapshotSchema`
- Export API request/response schemas: `PublishProjectRequestSchema`, `InviteCollaboratorRequestSchema`, `AddCommentRequestSchema`, `SyncProjectDataRequestSchema`, `GetProjectResponseSchema`
- Follow patterns in `src/schemas/ledger.schema.ts`

**Acceptance Criteria:**

- [ ] All types from spec Section 4.3 are defined
- [ ] Types are exported and can be imported
- [ ] `pnpm run type-check` passes

### 1.2 Create Database Migration - COLLAB_DB

**File to create:** `migrations/collab/0001_initial_schema.sql`

**Requirements:**

- Create tables from Section 4.1 of LEDGER_COLLABORATION.md:
  - `collab_projects` - Published projects
  - `project_collaborators` - Access control
  - `project_snapshots` - Owner-synced data
  - `project_comments` - Server-side comments
  - `project_activity` - Activity log
- Include all indexes from the spec
- Use INTEGER for timestamps (Unix epoch)

**Acceptance Criteria:**

- [ ] SQL is valid (no syntax errors)
- [ ] All tables from spec are created
- [ ] All indexes from spec are created

### 1.3 Create Database Migration - BILLING_DB Extension

**File to create:** `migrations/0005_collab_seats.sql`

**Requirements:**

- Create `collaborator_seats` table
- Create `seat_purchases` table
- Follow patterns in existing migrations

**Acceptance Criteria:**

- [ ] SQL is valid
- [ ] Tables match spec Section 4.2

### 1.4 Add Feature Gate

**File to modify:** `src/lib/feature-gates.ts`

**Requirements:**

- Add `canUseLedgerCollab()` function
- Check for `tempo_extras` or `taco_club` subscription
- Return `FeatureGateResult` with appropriate reason if not allowed
- Follow patterns of existing `canUseTenureSync()` function

**Acceptance Criteria:**

- [ ] Function exported and callable
- [ ] Returns `{ allowed: true }` for `tempo_extras` subscribers
- [ ] Returns `{ allowed: true }` for `taco_club` subscribers
- [ ] Returns `{ allowed: false, reason: "..." }` for free users

---

## CHECKPOINT 1: Human Review

**Stop here and verify with human:**

- [ ] Schema types compile correctly
- [ ] Migrations look correct
- [ ] Feature gate works as expected
- Run `pnpm run validate`

---

## Phase 2: Core API Endpoints

### 2.1 Create Collaboration Middleware

**File to create:** `functions/lib/collab-middleware.ts`

**Requirements:**

- Export `validateProjectAccess(request, env, tag, requiredRoles[])` function
- Validates JWT (use existing `validateAuth`)
- Checks user has access to the project with required role
- Returns `{ userId, userEmail, role }` or error Response
- Reference: `functions/lib/auth-middleware.ts` for patterns

**Acceptance Criteria:**

- [ ] Validates authentication
- [ ] Checks project access in COLLAB_DB
- [ ] Returns appropriate error codes (401, 403, 404)

### 2.2 Create POST /api/ledger/projects/publish

**File to create:** `functions/api/ledger/projects/publish.ts`

**Requirements:**

- Validate auth and `tempo_extras` subscription
- Accept `{ tag, name, description? }` body
- Create record in `collab_projects` table
- Return created project
- Log activity: `project_published`
- Reference: Spec Section 5.2

**Acceptance Criteria:**

- [ ] Creates project in database
- [ ] Returns 402 if no subscription
- [ ] Returns 409 if project already published
- [ ] Activity logged

### 2.3 Create PUT /api/ledger/projects/[tag]/data.ts

**File to create:** `functions/api/ledger/projects/[tag]/data.ts`

**Requirements:**

- Only owner can call this
- Accept snapshot data (entries, relations, stages, positions, tagMetadata, checksum)
- Store in `project_snapshots` table (upsert)
- Increment version
- Log activity: `project_updated`

**Acceptance Criteria:**

- [ ] Only owner can push data
- [ ] Snapshot stored correctly
- [ ] Version incremented
- [ ] Activity logged

### 2.4 Create GET /api/ledger/projects/[tag].ts

**File to create:** `functions/api/ledger/projects/[tag]/index.ts`

**Requirements:**

- Any collaborator can call this
- Return full project data: project, snapshot, comments, collaborators, myRole, permissions
- Reference: Spec Section 5.2 GetProjectResponse

**Acceptance Criteria:**

- [ ] Returns all required fields
- [ ] Respects role-based visibility
- [ ] Returns 404 for non-existent projects
- [ ] Returns 403 for non-collaborators

### 2.5 Create POST /api/ledger/projects/[tag]/invite.ts

**File to create:** `functions/api/ledger/projects/[tag]/invite.ts`

**Requirements:**

- Only owner can invite
- Check seat availability (4 included, check for additional)
- Create `project_collaborators` record with status='pending'
- Generate invite token (UUID)
- Set expiration (7 days)
- Log activity: `collaborator_invited`
- Return collaborator record and invite URL

**Acceptance Criteria:**

- [ ] Only owner can invite
- [ ] Seat check works
- [ ] Token generated and stored
- [ ] Returns 402 if no seats available

### 2.6 Create POST /api/ledger/projects/[tag]/invite/accept.ts

**File to create:** `functions/api/ledger/projects/[tag]/invite/accept.ts`

**Requirements:**

- Validate invite token
- Check token not expired
- Check email matches authenticated user
- Update collaborator status to 'accepted'
- Set user_id
- Increment used_seats in BILLING_DB
- Log activity: `collaborator_joined`

**Acceptance Criteria:**

- [ ] Token validation works
- [ ] Expiration check works
- [ ] Email match enforced
- [ ] Seat count updated

---

## CHECKPOINT 2: Human Review

**Stop here and verify with human:**

- [ ] Test publish endpoint manually
- [ ] Test invite flow manually
- [ ] Test data sync endpoint manually
- [ ] Check database records are created correctly
- Run `pnpm run validate`

---

## Phase 3: Client-Side Service

### 3.1 Create CollaborationService

**File to create:** `src/lib/collaboration/CollaborationService.ts`

**Requirements:**

- Static class with methods from Spec Section 6.1
- Use `authFetch` for API calls (from `src/lib/auth.ts`)
- Use logger (create namespace: `collaboration`)
- Implement:
  - `publishProject(tag, name, description?)`
  - `unpublishProject(tag)`
  - `syncProjectData(tag)` - gathers data from LedgerService, computes checksum, pushes
  - `scheduleSyncForProject(tag)` - debounced 30s
  - `forceSyncAllCollaborativeProjects()`
  - `inviteCollaborator(tag, email, role, message?)`
  - `removeCollaborator(tag, email)`
  - `acceptInvitation(tag, token)`
  - `getSharedProject(tag)`
  - `getSharedProjects()`
  - `addComment(tag, content, entryId?, parentId?)`
  - `deleteComment(tag, commentId)`
  - `getActivity(tag, options?)`
- Reference: `src/lib/sync/SyncManager.ts` for debounce patterns

**Acceptance Criteria:**

- [ ] All methods implemented
- [ ] Uses authFetch correctly
- [ ] Debounce works for sync
- [ ] Error handling with logger

### 3.2 Integrate with LedgerService

**File to modify:** `src/components/tempo/ledger/services/ledger.service.ts`

**Requirements:**

- In `saveStorage()`, after saving, check for collaborative projects
- If any project has `isCollaborative: true`, call `CollaborationService.scheduleSyncForProject(tag)`
- Add `isCollaborative` and `collaborativeProjectId` to `TagMetadataSchema` in ledger.schema.ts

**Acceptance Criteria:**

- [ ] Collaborative projects trigger sync
- [ ] Non-collaborative projects don't trigger sync
- [ ] Schema updated

### 3.3 Create index.ts Export

**File to create:** `src/lib/collaboration/index.ts`

**Requirements:**

- Export CollaborationService
- Export any hooks if created

---

## CHECKPOINT 3: Human Review

**Stop here and verify with human:**

- [ ] CollaborationService methods work
- [ ] LedgerService integration works
- [ ] Sync triggers correctly on data change
- Run `pnpm run validate`

---

## Phase 4: Owner UI

### 4.1 Create CollaborationSettingsModal

**File to create:** `src/components/tempo/ledger/modals/CollaborationSettingsModal.tsx`

**Requirements:**

- Props: `isOpen`, `onClose`, `projectTag`, `tagMetadata`
- Toggle to enable/disable collaboration
- When enabling: calls `CollaborationService.publishProject()`
- When disabling: calls `CollaborationService.unpublishProject()` with confirmation
- List of current collaborators with role badges
- Remove collaborator button (with confirmation)
- Invite section: email input, role dropdown, invite button
- Sync status: last synced time, "Sync Now" button
- Feature gate: show Paywall if not subscribed
- Reference: `src/components/tempo/ledger/modals/TagEnrichmentModal.tsx` for modal patterns

**Acceptance Criteria:**

- [ ] Toggle works
- [ ] Invite flow works
- [ ] Remove collaborator works
- [ ] Paywall shows for free users
- [ ] Follows existing modal patterns

### 4.2 Add Collaboration Section to TagAggregatorView

**File to modify:** `src/components/tempo/ledger/components/TagAggregatorView.tsx`

**Requirements:**

- For project tags, add "Collaboration" section in header/settings area
- Show collaboration badge if `isCollaborative`
- "Manage Collaboration" button opens CollaborationSettingsModal
- If collaborative, show collaborator count

**Acceptance Criteria:**

- [ ] Collaboration UI visible for projects
- [ ] Modal opens correctly
- [ ] Badge shows collaborative status

---

## CHECKPOINT 4: Human Review

**Stop here and verify with human:**

- [ ] Enable collaboration on a project
- [ ] Invite a collaborator
- [ ] See collaborator in list
- [ ] Remove collaborator
- Run `pnpm run validate`

---

## Phase 5: Collaborator UI

### 5.1 Create SharedProjectsView

**File to create:** `src/components/tempo/ledger/SharedProjectsView.tsx`

**Requirements:**

- Fetch shared projects: `CollaborationService.getSharedProjects()`
- List view with project cards
- Each card shows: project name, owner email, my role badge, last activity
- Click navigates to `/tempo/ledger/shared/:tag`
- Empty state if no shared projects
- Reference: `LedgerList.tsx` for list patterns

**Acceptance Criteria:**

- [ ] Lists all shared projects
- [ ] Cards show correct info
- [ ] Navigation works
- [ ] Empty state displays

### 5.2 Create SharedProjectDetail

**File to create:** `src/components/tempo/ledger/SharedProjectDetail.tsx`

**Requirements:**

- Route: `/tempo/ledger/shared/:tag`
- Fetch project: `CollaborationService.getSharedProject(tag)`
- Show project header with owner info, my role
- Show kanban board (read-only for viewers, movable for editors)
- Show collaborators list
- Show activity feed
- Show comments section (add comment for editors only)
- Polling: refresh every 30s for new activity
- Reference: `TagAggregatorView.tsx` for layout, existing tab components

**Acceptance Criteria:**

- [ ] Displays project correctly
- [ ] Role-based permissions work
- [ ] Comments work for editors
- [ ] Polling refreshes data

### 5.3 Create AcceptInvitationView

**File to create:** `src/components/tempo/ledger/AcceptInvitationView.tsx`

**Requirements:**

- Route: `/tempo/ledger/invite/:tag/:token`
- If not logged in: show login prompt, preserve URL for redirect
- If logged in: call `CollaborationService.acceptInvitation(tag, token)`
- On success: redirect to `/tempo/ledger/shared/:tag`
- On error: show appropriate message (expired, already used, email mismatch)

**Acceptance Criteria:**

- [ ] Login redirect works
- [ ] Accept flow works
- [ ] Error handling works

### 5.4 Add Routes

**File to modify:** `src/index.tsx`

**Requirements:**

- Add route: `/tempo/ledger/shared` -> `SharedProjectsView`
- Add route: `/tempo/ledger/shared/:tag` -> `SharedProjectDetail`
- Add route: `/tempo/ledger/invite/:tag/:token` -> `AcceptInvitationView`

**Acceptance Criteria:**

- [ ] All routes work
- [ ] Navigation between views works

### 5.5 Add "Shared with me" to Tempo Navigation

**File to modify:** Find Tempo nav component (likely in `src/components/tempo/Tempo.tsx` or similar)

**Requirements:**

- Add "Shared" link in Ledger section of nav
- Show badge with count of shared projects (if any)

**Acceptance Criteria:**

- [ ] Nav link visible
- [ ] Badge shows count

---

## CHECKPOINT 5: Human Review

**Stop here and verify with human:**

- [ ] Full invite flow works end-to-end
- [ ] Collaborator can view shared project
- [ ] Editor can add comments
- [ ] Viewer cannot add comments
- Run `pnpm run validate`

---

## Phase 6: Comments & Activity

### 6.1 Create Comment Endpoints

**File to create:** `functions/api/ledger/projects/[tag]/comments.ts`

**Requirements:**

- GET: Return all comments for project (with optional entryId filter)
- POST: Add comment (editor+ only)
- Reference: Spec Section 5.2

**File to create:** `functions/api/ledger/projects/[tag]/comments/[id].ts`

**Requirements:**

- DELETE: Delete comment (author or owner only)

**Acceptance Criteria:**

- [ ] CRUD operations work
- [ ] Role checks enforced
- [ ] Activity logged

### 6.2 Create Activity Endpoint

**File to create:** `functions/api/ledger/projects/[tag]/activity.ts`

**Requirements:**

- GET with query params: `since`, `limit`, `types`
- Return paginated activity list
- Reference: Spec Section 5.2

**Acceptance Criteria:**

- [ ] Pagination works
- [ ] Filtering works
- [ ] Returns correct activity types

### 6.3 Create GET /api/ledger/shared

**File to create:** `functions/api/ledger/shared.ts`

**Requirements:**

- Return all projects where user is a collaborator
- Include: project info, myRole, lastActivity, unreadCount

**Acceptance Criteria:**

- [ ] Returns correct projects
- [ ] Excludes owned projects
- [ ] Only accepted collaborations

---

## CHECKPOINT 6: Final Human Review

**Full end-to-end testing:**

- [ ] Owner can publish project
- [ ] Owner can invite collaborators
- [ ] Collaborator receives invite (check email or direct URL)
- [ ] Collaborator can accept invite
- [ ] Collaborator can view project
- [ ] Editor can add comments
- [ ] Activity feed updates
- [ ] Sync works when owner makes changes
- [ ] Collaborator sees updated data
- [ ] Owner can revoke access
- [ ] Collaborator loses access

**Run final validation:**

```bash
pnpm run validate
```

---

## Post-Build Tasks

After all phases complete:

1. **Update documentation:**
   - Add collaboration to `docs/tempo/THE_LEDGER.md` Section 6.3
   - Update `AGENTS.md` if new patterns introduced

2. **Add to feature-gates documentation:**
   - Document `canUseLedgerCollab()` in `docs/core/FEATURE_GATING.md`

3. **Test subscription gating:**
   - Verify free users see paywall
   - Verify Tempo Pro users can collaborate
   - Verify TACo Club users have unlimited seats

---

## Troubleshooting

### Common Issues

| Issue                | Check                                        |
| -------------------- | -------------------------------------------- |
| 401 on API calls     | JWT expired or missing                       |
| 403 on publish       | User doesn't have `tempo_extras`             |
| 402 on invite        | No seats available                           |
| Sync not triggering  | Check `isCollaborative` flag on tag metadata |
| Comments not showing | Check entryId filter, check role permissions |

### Debug Logging

Enable debug mode in browser:

```javascript
localStorage.setItem('debug', 'true');
location.reload();
```

Check collaboration logs with namespace `collaboration`.
