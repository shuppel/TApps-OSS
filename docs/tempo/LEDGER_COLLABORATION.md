# Ledger Collaboration - PRD & Technical Specification

**Feature:** Ledger Collaboration (Project Sharing)  
**App:** Tempo  
**Version:** Draft v1.0  
**Date:** January 2026  
**Status:** Planning

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Product Requirements](#2-product-requirements)
3. [Architecture Design](#3-architecture-design)
4. [Database Schema](#4-database-schema)
5. [API Design](#5-api-design)
6. [Client Implementation](#6-client-implementation)
7. [Security & Access Control](#7-security--access-control)
8. [Offline Behavior](#8-offline-behavior)
9. [Implementation Plan](#9-implementation-plan)
10. [Open Questions](#10-open-questions)

---

## 1. Executive Summary

### Problem Statement

The Ledger is a powerful single-user accountability system, but modern work increasingly requires collaboration. Users want to:

- Share project progress with team members, managers, or stakeholders
- Get feedback on entries without granting full edit access
- Maintain a shared activity feed for accountability across participants

Currently, all Ledger data lives in localStorage on the owner's device with no path to multi-user access.

### Solution

Introduce a **"Published Project"** model that enables selective sharing:

- **Owner publishes a project** (a tag enriched with `type: 'project'`) to the server
- **Collaborators are invited** via email and can view project entries, stages, and activity
- **Comments sync across all participants** for real-time-ish discussion
- **Owner retains full control** - entries remain owner-editable, with read-only access for collaborators
- **Graceful degradation** - core Ledger functionality works offline; collaboration features require connectivity

### Key Differentiators

| Aspect         | Our Approach                                  | Alternative Approaches              |
| -------------- | --------------------------------------------- | ----------------------------------- |
| Data ownership | Owner's device is source of truth for entries | Full server storage (Notion, Asana) |
| Sync model     | Selective publish (projects only)             | Full sync (Evolu, Linear)           |
| Permissions    | Simple roles (owner/editor/viewer)            | Complex ACLs                        |
| Real-time      | Near-real-time polling (not WebSocket)        | Full real-time (expensive)          |

### Target Users

- Small teams (2-10 people) sharing project accountability
- Freelancers collaborating with clients on project status
- Managers tracking direct reports' recurring check-ins

---

## 2. Product Requirements

### 2.1 User Stories

#### Owner Stories

| ID  | As a...       | I want to...                              | So that...                              |
| --- | ------------- | ----------------------------------------- | --------------------------------------- |
| O-1 | Project owner | Publish a project for collaboration       | Others can view my progress             |
| O-2 | Project owner | Invite collaborators by email             | Specific people get access              |
| O-3 | Project owner | Choose collaborator roles (viewer/editor) | I control who can comment vs just view  |
| O-4 | Project owner | See all activity across the project       | I have full visibility of collaboration |
| O-5 | Project owner | Revoke collaborator access                | I maintain security when needed         |
| O-6 | Project owner | Unpublish a project                       | I can make it private again             |
| O-7 | Project owner | See which entries are shared              | I know what collaborators can see       |

#### Collaborator Stories

| ID  | As a...               | I want to...                    | So that...                      |
| --- | --------------------- | ------------------------------- | ------------------------------- |
| C-1 | Invited collaborator  | Accept a project invitation     | I can access the shared project |
| C-2 | Collaborator          | View project entries and stages | I understand project status     |
| C-3 | Collaborator          | Add comments on entries         | I can provide feedback          |
| C-4 | Collaborator          | See the activity feed           | I know what's happening         |
| C-5 | Collaborator          | See other collaborators         | I know who else has access      |
| C-6 | Collaborator (editor) | Move entries between stages     | I can help manage the board     |
| C-7 | Collaborator          | Leave a project                 | I can remove myself from access |

### 2.2 Feature Scope

#### In Scope (v1)

- Publish/unpublish projects to enable collaboration
- Email-based invitation system
- Three roles: owner, editor, viewer
- Server-side comment storage and sync
- Activity feed aggregating all project events
- Collaborator management (invite, change role, revoke)
- View shared projects in a dedicated "Shared with me" section

#### Out of Scope (v1)

- Real-time presence (who's viewing now)
- Entry-level sharing (only project-level)
- Offline comment creation (comments require connectivity)
- Push notifications for activity
- File/attachment sharing
- @-mentioning collaborators in comments
- Nested comments on shared projects (flat only)

### 2.3 Pricing Model

Ledger Collaboration is included with **Tempo Pro** (`tempo_extras`) or **TACo Club**. The only additional cost is for collaborator seats.

| Subscription | Collaboration Access | Notes                                     |
| ------------ | -------------------- | ----------------------------------------- |
| Tempo Pro    | Included             | Comes with project collaboration features |
| TACo Club    | Included             | Unlimited seats                           |
| Free tier    | Not available        | Requires Tempo Pro                        |

**Seat Pricing:**

| Seats                | Price                   |
| -------------------- | ----------------------- |
| 4 collaborator seats | Included with Tempo Pro |
| Additional seats     | $30/seat/year           |

**Seat Model:**

- Tempo Pro includes 4 collaborator seats (beyond the owner)
- Each active collaborator (status: 'accepted') consumes a seat
- Pending invitations do not consume seats
- Additional seat packs available: 5, 10, or 25 seats
- TACo Club members have unlimited seats

---

## 3. Architecture Design

### 3.1 High-Level Data Flow

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              OWNER'S DEVICE                                  │
│                                                                              │
│  ┌──────────────────────────────────────────────────────────────────────┐   │
│  │                        localStorage                                    │   │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐                   │   │
│  │  │   Entries   │  │  Relations  │  │  Comments   │  (local)          │   │
│  │  └─────────────┘  └─────────────┘  └─────────────┘                   │   │
│  │                                                                        │   │
│  │  tempo_ledger key (source of truth for entries)                       │   │
│  └──────────────────────────────────────────────────────────────────────┘   │
│                              │                                               │
│                              ▼                                               │
│  ┌──────────────────────────────────────────────────────────────────────┐   │
│  │                   CollaborationService                                │   │
│  │                                                                        │   │
│  │  - publishProject(tag)     → POST /api/ledger/projects/publish        │   │
│  │  - syncProjectData(tag)    → PUT  /api/ledger/projects/:tag/data      │   │
│  │  - addComment(tag, text)   → POST /api/ledger/projects/:tag/comments  │   │
│  │  - getActivity(tag)        → GET  /api/ledger/projects/:tag/activity  │   │
│  └──────────────────────────────────────────────────────────────────────┘   │
│                              │                                               │
└──────────────────────────────┼───────────────────────────────────────────────┘
                               │
                               ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│                        CLOUDFLARE WORKERS API                                 │
│                                                                               │
│  /api/ledger/projects/publish           - Enable collaboration               │
│  /api/ledger/projects/:tag/data         - Sync project snapshot              │
│  /api/ledger/projects/:tag/invite       - Invite collaborator                │
│  /api/ledger/projects/:tag/comments     - CRUD comments                      │
│  /api/ledger/projects/:tag/activity     - Get activity feed                  │
│  /api/ledger/projects/:tag/collaborators - Manage access                     │
│                                                                               │
└──────────────────────────────┬───────────────────────────────────────────────┘
                               │
          ┌────────────────────┼────────────────────┐
          ▼                    ▼                    ▼
┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐
│   AUTH_DB (D1)  │  │  BILLING_DB(D1) │  │  COLLAB_DB (D1) │
│                 │  │                 │  │                 │
│  users          │  │  subscriptions  │  │  collab_projects│
│  (existing)     │  │  collab_seats   │  │  project_collabs│
│                 │  │  (new)          │  │  project_comments│
│                 │  │                 │  │  project_snapshots│
│                 │  │                 │  │  activity_log    │
└─────────────────┘  └─────────────────┘  └─────────────────┘
```

### 3.2 Data Location Strategy

| Data Type        | Owner's Device  | Server             | Notes                                  |
| ---------------- | --------------- | ------------------ | -------------------------------------- |
| Entries          | Source of truth | Read-only snapshot | Server copy is stale until owner syncs |
| Relations        | Source of truth | Read-only snapshot | Included in project snapshot           |
| Entry Comments   | Source of truth | Not synced         | Local comments stay local              |
| Project Comments | N/A             | Source of truth    | Collaborative comments live on server  |
| Stages           | Source of truth | Read-only snapshot | Kanban structure synced                |
| Entry Positions  | Source of truth | Read-only snapshot | Board positions synced                 |
| Collaborators    | N/A             | Source of truth    | Access control is server-side          |
| Activity         | N/A             | Source of truth    | Aggregated on server                   |

### 3.3 Sync Strategy

```
┌────────────────────────────────────────────────────────────────────────────┐
│                         PROJECT SYNC FLOW (Owner)                           │
├────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  1. Owner enables collaboration on project tag "q1-launch"                  │
│     └─► POST /api/ledger/projects/publish                                   │
│         { tag: "q1-launch", name: "Q1 Product Launch" }                     │
│                                                                             │
│  2. Server creates collab_projects record, returns project_id               │
│                                                                             │
│  3. Owner's device sends initial snapshot                                   │
│     └─► PUT /api/ledger/projects/q1-launch/data                            │
│         {                                                                   │
│           entries: [...],      // All entries with this tag                 │
│           relations: [...],    // Relations between these entries           │
│           stages: [...],       // Project stages                            │
│           positions: [...],    // Entry positions on board                  │
│           tagMetadata: {...},  // Project metadata                          │
│           snapshotVersion: 1,  // Incremented on each sync                  │
│           checksum: "abc123"   // For conflict detection                    │
│         }                                                                   │
│                                                                             │
│  4. Subsequent syncs triggered by:                                          │
│     - Entry update (debounced 30s, like existing sync)                      │
│     - Tab blur (immediate)                                                  │
│     - Manual "Sync Now" button                                              │
│                                                                             │
└────────────────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────────────────┐
│                       PROJECT PULL FLOW (Collaborator)                      │
├────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  1. Collaborator opens shared project                                       │
│     └─► GET /api/ledger/projects/q1-launch                                 │
│                                                                             │
│  2. Server returns:                                                         │
│     {                                                                       │
│       project: { tag, name, ownerId, ownerEmail, ... },                    │
│       snapshot: { entries, relations, stages, positions, ... },            │
│       comments: [...],         // Server-side collaborative comments       │
│       collaborators: [...],    // Who has access                           │
│       myRole: "editor",        // Caller's role                            │
│       lastUpdated: "2026-01-24T..."                                        │
│     }                                                                       │
│                                                                             │
│  3. Collaborator's device stores in memory (not localStorage)               │
│     - Shared projects are read-only, no local persistence                   │
│                                                                             │
│  4. Polling for updates:                                                    │
│     - Every 30s: GET /api/ledger/projects/q1-launch/activity?since=...     │
│     - If snapshot changed: re-fetch full project                            │
│                                                                             │
└────────────────────────────────────────────────────────────────────────────┘
```

### 3.4 Integration with Existing Sync

The collaboration system operates **independently** from the existing R2-based sync:

```
┌─────────────────────────────────────────────────────────────────────────┐
│                     EXISTING TEMPO SYNC (R2)                             │
│                                                                          │
│  - Syncs ALL Tempo data to R2 for the same user across devices          │
│  - Uses tempo_ledger key from localStorage                               │
│  - Single-user, full data dump                                           │
│  - Conflict resolution: user chooses local or remote                     │
│                                                                          │
│  Files: src/lib/sync/tempo-sync.ts, SyncManager.ts                      │
│  Storage: R2 sync/{userId}/tempo/current.json                           │
└─────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────┐
│                     NEW COLLABORATION SYNC (D1)                          │
│                                                                          │
│  - Syncs ONLY published project data to D1 for multi-user access        │
│  - Triggered when owner has collaboration enabled on a project          │
│  - Multi-user, selective project data                                    │
│  - Conflict resolution: owner always wins                                │
│                                                                          │
│  Files: src/lib/collaboration/CollaborationService.ts (new)             │
│  Storage: D1 COLLAB_DB project_snapshots table                          │
└─────────────────────────────────────────────────────────────────────────┘

                    Both can run simultaneously:
                    - R2 sync: device-to-device for owner
                    - D1 collab: owner-to-collaborators for published projects
```

---

## 4. Database Schema

### 4.1 New Database: COLLAB_DB (D1)

Create a new D1 database for collaboration data, separate from AUTH_DB and BILLING_DB.

**Migration file:** `migrations/collab/0001_collab_schema.sql`

```sql
-- =============================================================================
-- COLLAB_DB Schema - Ledger Collaboration
-- =============================================================================

-- Published collaborative projects
CREATE TABLE IF NOT EXISTS collab_projects (
  id TEXT PRIMARY KEY,                    -- UUID
  tag TEXT NOT NULL,                      -- Project tag (e.g., "q1-launch")
  name TEXT NOT NULL,                     -- Display name
  description TEXT,                       -- Optional description
  owner_id TEXT NOT NULL,                 -- User ID from AUTH_DB
  owner_email TEXT NOT NULL,              -- Denormalized for display

  -- Status
  status TEXT NOT NULL DEFAULT 'active',  -- active, archived, deleted
  is_public INTEGER DEFAULT 0,            -- Future: public read-only links

  -- Timestamps
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  archived_at INTEGER,

  -- Constraints
  UNIQUE(owner_id, tag)                   -- One project per tag per owner
);

CREATE INDEX idx_collab_projects_owner ON collab_projects(owner_id);
CREATE INDEX idx_collab_projects_tag ON collab_projects(tag);
CREATE INDEX idx_collab_projects_status ON collab_projects(status);

-- Project collaborators (access control)
CREATE TABLE IF NOT EXISTS project_collaborators (
  id TEXT PRIMARY KEY,                    -- UUID
  project_id TEXT NOT NULL,               -- FK to collab_projects
  user_id TEXT,                           -- FK to AUTH_DB users (null until accepted)
  email TEXT NOT NULL,                    -- Invitation email

  -- Role and status
  role TEXT NOT NULL DEFAULT 'viewer',    -- owner, editor, viewer
  status TEXT NOT NULL DEFAULT 'pending', -- pending, accepted, declined, revoked

  -- Invitation tracking
  invited_by TEXT NOT NULL,               -- User ID who sent invite
  invite_token TEXT UNIQUE,               -- For accepting invitation
  invite_expires_at INTEGER,              -- Token expiration

  -- Timestamps
  invited_at INTEGER NOT NULL,
  accepted_at INTEGER,
  revoked_at INTEGER,

  -- Constraints
  FOREIGN KEY (project_id) REFERENCES collab_projects(id) ON DELETE CASCADE,
  UNIQUE(project_id, email)               -- One invite per email per project
);

CREATE INDEX idx_project_collaborators_project ON project_collaborators(project_id);
CREATE INDEX idx_project_collaborators_user ON project_collaborators(user_id);
CREATE INDEX idx_project_collaborators_email ON project_collaborators(email);
CREATE INDEX idx_project_collaborators_token ON project_collaborators(invite_token);

-- Project data snapshots (owner-synced)
CREATE TABLE IF NOT EXISTS project_snapshots (
  id TEXT PRIMARY KEY,                    -- UUID
  project_id TEXT NOT NULL,               -- FK to collab_projects

  -- Snapshot data (JSON blobs)
  entries_json TEXT NOT NULL,             -- Serialized entries array
  relations_json TEXT,                    -- Serialized relations array
  stages_json TEXT,                       -- Serialized stages array
  positions_json TEXT,                    -- Serialized positions array
  tag_metadata_json TEXT,                 -- Serialized tag metadata

  -- Versioning
  version INTEGER NOT NULL DEFAULT 1,
  checksum TEXT NOT NULL,                 -- SHA-256 for conflict detection

  -- Timestamps
  synced_at INTEGER NOT NULL,
  synced_by_device TEXT,                  -- Device ID that synced

  -- Constraints
  FOREIGN KEY (project_id) REFERENCES collab_projects(id) ON DELETE CASCADE,
  UNIQUE(project_id)                      -- One current snapshot per project
);

CREATE INDEX idx_project_snapshots_project ON project_snapshots(project_id);

-- Server-side collaborative comments
CREATE TABLE IF NOT EXISTS project_comments (
  id TEXT PRIMARY KEY,                    -- UUID
  project_id TEXT NOT NULL,               -- FK to collab_projects
  entry_id TEXT,                          -- Optional: comment on specific entry
  parent_id TEXT,                         -- For nested replies (one level)

  -- Content
  content TEXT NOT NULL,

  -- Author
  author_id TEXT NOT NULL,                -- User ID
  author_email TEXT NOT NULL,             -- Denormalized
  author_name TEXT,                       -- Display name

  -- Timestamps
  created_at INTEGER NOT NULL,
  updated_at INTEGER,
  deleted_at INTEGER,                     -- Soft delete

  -- Constraints
  FOREIGN KEY (project_id) REFERENCES collab_projects(id) ON DELETE CASCADE,
  FOREIGN KEY (parent_id) REFERENCES project_comments(id) ON DELETE CASCADE
);

CREATE INDEX idx_project_comments_project ON project_comments(project_id);
CREATE INDEX idx_project_comments_entry ON project_comments(entry_id);
CREATE INDEX idx_project_comments_author ON project_comments(author_id);
CREATE INDEX idx_project_comments_created ON project_comments(created_at DESC);

-- Activity log for project feed
CREATE TABLE IF NOT EXISTS project_activity (
  id TEXT PRIMARY KEY,                    -- UUID
  project_id TEXT NOT NULL,               -- FK to collab_projects

  -- Activity details
  type TEXT NOT NULL,                     -- See ActivityType enum below
  actor_id TEXT NOT NULL,                 -- User who performed action
  actor_email TEXT NOT NULL,              -- Denormalized
  actor_name TEXT,                        -- Display name

  -- Context
  entry_id TEXT,                          -- Related entry (if applicable)
  entry_name TEXT,                        -- Denormalized entry name
  comment_id TEXT,                        -- Related comment (if applicable)
  metadata_json TEXT,                     -- Additional context as JSON

  -- Timestamps
  created_at INTEGER NOT NULL,

  -- Constraints
  FOREIGN KEY (project_id) REFERENCES collab_projects(id) ON DELETE CASCADE
);

CREATE INDEX idx_project_activity_project ON project_activity(project_id);
CREATE INDEX idx_project_activity_created ON project_activity(created_at DESC);
CREATE INDEX idx_project_activity_type ON project_activity(type);

-- =============================================================================
-- Activity Types:
-- - project_published: Owner enabled collaboration
-- - project_updated: Owner synced new data
-- - collaborator_invited: New collaborator invited
-- - collaborator_joined: Collaborator accepted invite
-- - collaborator_left: Collaborator left or was removed
-- - comment_added: New comment on project or entry
-- - entry_stage_changed: Entry moved between stages (by editor)
-- =============================================================================
```

### 4.2 BILLING_DB Extension

Add collaborator seat tracking to BILLING_DB.

**Migration file:** `migrations/0005_collab_seats.sql`

```sql
-- =============================================================================
-- Collaborator Seats - BILLING_DB Extension
-- =============================================================================

-- Seat allocations for collaboration
CREATE TABLE IF NOT EXISTS collaborator_seats (
  id TEXT PRIMARY KEY,                    -- UUID
  user_id TEXT NOT NULL,                  -- Owner's user ID
  subscription_id TEXT,                   -- FK to subscriptions (if seat-based sub)

  -- Seat allocation
  total_seats INTEGER NOT NULL DEFAULT 1, -- Purchased seats (owner counts as 1)
  used_seats INTEGER NOT NULL DEFAULT 0,  -- Currently used (accepted collabs)

  -- Timestamps
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX idx_collaborator_seats_user ON collaborator_seats(user_id);
CREATE INDEX idx_collaborator_seats_sub ON collaborator_seats(subscription_id);

-- Seat purchase history
CREATE TABLE IF NOT EXISTS seat_purchases (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  stripe_payment_id TEXT,
  seats_added INTEGER NOT NULL,
  price_cents INTEGER NOT NULL,
  purchased_at INTEGER NOT NULL
);

CREATE INDEX idx_seat_purchases_user ON seat_purchases(user_id);
```

### 4.3 TypeScript Schema Types

**File:** `src/schemas/collaboration.schema.ts`

```typescript
import { z } from 'zod';

// =============================================================================
// LEDGER COLLABORATION - Shared Type Definitions
// =============================================================================

// -----------------------------------------------------------------------------
// Enums
// -----------------------------------------------------------------------------

export const CollaboratorRoleSchema = z.enum(['owner', 'editor', 'viewer']);
export type CollaboratorRole = z.infer<typeof CollaboratorRoleSchema>;

export const CollaboratorStatusSchema = z.enum(['pending', 'accepted', 'declined', 'revoked']);
export type CollaboratorStatus = z.infer<typeof CollaboratorStatusSchema>;

export const ProjectStatusSchema = z.enum(['active', 'archived', 'deleted']);
export type ProjectStatus = z.infer<typeof ProjectStatusSchema>;

export const ActivityTypeSchema = z.enum([
  'project_published',
  'project_updated',
  'collaborator_invited',
  'collaborator_joined',
  'collaborator_left',
  'comment_added',
  'entry_stage_changed',
]);
export type ActivityType = z.infer<typeof ActivityTypeSchema>;

// -----------------------------------------------------------------------------
// Core Types
// -----------------------------------------------------------------------------

export const CollabProjectSchema = z.object({
  id: z.string(),
  tag: z.string(),
  name: z.string(),
  description: z.string().optional(),
  ownerId: z.string(),
  ownerEmail: z.string(),
  status: ProjectStatusSchema,
  isPublic: z.boolean().default(false),
  createdAt: z.string(),
  updatedAt: z.string(),
  archivedAt: z.string().optional(),
});
export type CollabProject = z.infer<typeof CollabProjectSchema>;

export const ProjectCollaboratorSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  userId: z.string().optional(),
  email: z.string(),
  role: CollaboratorRoleSchema,
  status: CollaboratorStatusSchema,
  invitedBy: z.string(),
  invitedAt: z.string(),
  acceptedAt: z.string().optional(),
  revokedAt: z.string().optional(),
});
export type ProjectCollaborator = z.infer<typeof ProjectCollaboratorSchema>;

export const ProjectCommentSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  entryId: z.string().optional(),
  parentId: z.string().optional(),
  content: z.string(),
  authorId: z.string(),
  authorEmail: z.string(),
  authorName: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string().optional(),
  isDeleted: z.boolean().default(false),
});
export type ProjectComment = z.infer<typeof ProjectCommentSchema>;

export const ProjectActivitySchema = z.object({
  id: z.string(),
  projectId: z.string(),
  type: ActivityTypeSchema,
  actorId: z.string(),
  actorEmail: z.string(),
  actorName: z.string().optional(),
  entryId: z.string().optional(),
  entryName: z.string().optional(),
  commentId: z.string().optional(),
  metadata: z.record(z.unknown()).optional(),
  createdAt: z.string(),
});
export type ProjectActivity = z.infer<typeof ProjectActivitySchema>;

// -----------------------------------------------------------------------------
// Snapshot Types (for syncing project data)
// -----------------------------------------------------------------------------

export const ProjectSnapshotSchema = z.object({
  entries: z.array(z.unknown()), // LedgerEntry[]
  relations: z.array(z.unknown()), // LedgerRelation[]
  stages: z.array(z.unknown()), // ProjectStage[]
  positions: z.array(z.unknown()), // EntryProjectPosition[]
  tagMetadata: z.unknown(), // TagMetadata
  version: z.number(),
  checksum: z.string(),
  syncedAt: z.string(),
});
export type ProjectSnapshot = z.infer<typeof ProjectSnapshotSchema>;

// -----------------------------------------------------------------------------
// API Request/Response Types
// -----------------------------------------------------------------------------

export const PublishProjectRequestSchema = z.object({
  tag: z.string().min(1).max(50),
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
});
export type PublishProjectRequest = z.infer<typeof PublishProjectRequestSchema>;

export const InviteCollaboratorRequestSchema = z.object({
  email: z.string().email(),
  role: CollaboratorRoleSchema.exclude(['owner']),
  message: z.string().max(500).optional(),
});
export type InviteCollaboratorRequest = z.infer<typeof InviteCollaboratorRequestSchema>;

export const AddCommentRequestSchema = z.object({
  content: z.string().min(1).max(5000),
  entryId: z.string().optional(),
  parentId: z.string().optional(),
});
export type AddCommentRequest = z.infer<typeof AddCommentRequestSchema>;

export const SyncProjectDataRequestSchema = z.object({
  entries: z.array(z.unknown()),
  relations: z.array(z.unknown()),
  stages: z.array(z.unknown()),
  positions: z.array(z.unknown()),
  tagMetadata: z.unknown(),
  checksum: z.string(),
});
export type SyncProjectDataRequest = z.infer<typeof SyncProjectDataRequestSchema>;

// Full project response (for collaborators)
export const GetProjectResponseSchema = z.object({
  project: CollabProjectSchema,
  snapshot: ProjectSnapshotSchema,
  comments: z.array(ProjectCommentSchema),
  collaborators: z.array(ProjectCollaboratorSchema),
  myRole: CollaboratorRoleSchema,
  lastActivity: z.string(),
  canEdit: z.boolean(),
  canComment: z.boolean(),
  canInvite: z.boolean(),
});
export type GetProjectResponse = z.infer<typeof GetProjectResponseSchema>;
```

---

## 5. API Design

### 5.1 Endpoint Overview

| Method | Endpoint                                         | Description                          | Auth Required | Role         |
| ------ | ------------------------------------------------ | ------------------------------------ | ------------- | ------------ |
| POST   | `/api/ledger/projects/publish`                   | Publish project for collaboration    | Yes           | Owner        |
| DELETE | `/api/ledger/projects/:tag`                      | Unpublish/delete project             | Yes           | Owner        |
| GET    | `/api/ledger/projects/:tag`                      | Get project data (for collaborators) | Yes           | Any          |
| PUT    | `/api/ledger/projects/:tag/data`                 | Sync project snapshot                | Yes           | Owner        |
| POST   | `/api/ledger/projects/:tag/invite`               | Invite collaborator                  | Yes           | Owner        |
| POST   | `/api/ledger/projects/:tag/invite/accept`        | Accept invitation                    | Yes           | Invitee      |
| DELETE | `/api/ledger/projects/:tag/collaborators/:email` | Remove collaborator                  | Yes           | Owner        |
| PATCH  | `/api/ledger/projects/:tag/collaborators/:email` | Update collaborator role             | Yes           | Owner        |
| GET    | `/api/ledger/projects/:tag/comments`             | Get comments                         | Yes           | Any          |
| POST   | `/api/ledger/projects/:tag/comments`             | Add comment                          | Yes           | Editor+      |
| DELETE | `/api/ledger/projects/:tag/comments/:id`         | Delete comment                       | Yes           | Author/Owner |
| GET    | `/api/ledger/projects/:tag/activity`             | Get activity feed                    | Yes           | Any          |
| GET    | `/api/ledger/shared`                             | List projects shared with me         | Yes           | Any          |

### 5.2 Endpoint Specifications

#### POST /api/ledger/projects/publish

Enable collaboration on a project tag.

**File:** `functions/api/ledger/projects/publish.ts`

```typescript
// Request
interface PublishProjectRequest {
  tag: string; // Project tag from Ledger
  name: string; // Display name
  description?: string; // Optional description
}

// Response (201 Created)
interface PublishProjectResponse {
  success: true;
  project: {
    id: string;
    tag: string;
    name: string;
    ownerId: string;
    status: 'active';
    createdAt: string;
  };
}

// Error Responses
// 400: Invalid request (missing tag/name)
// 401: Not authenticated
// 402: Subscription required (no tempo_extras or taco_club)
// 409: Project already published
```

#### GET /api/ledger/projects/:tag

Get full project data including snapshot, comments, and collaborators.

**File:** `functions/api/ledger/projects/[tag].ts`

```typescript
// Response (200 OK)
interface GetProjectResponse {
  success: true;
  project: CollabProject;
  snapshot: {
    entries: LedgerEntry[];
    relations: LedgerRelation[];
    stages: ProjectStage[];
    positions: EntryProjectPosition[];
    tagMetadata: TagMetadata;
    version: number;
    syncedAt: string;
  };
  comments: ProjectComment[];
  collaborators: ProjectCollaborator[];
  myRole: 'owner' | 'editor' | 'viewer';
  lastActivity: string;

  // Permission flags
  canEdit: boolean; // Can move entries (editor+)
  canComment: boolean; // Can add comments (editor+)
  canInvite: boolean; // Can invite others (owner only)
  canDelete: boolean; // Can delete project (owner only)
}

// Error Responses
// 401: Not authenticated
// 403: No access to this project
// 404: Project not found
```

#### PUT /api/ledger/projects/:tag/data

Sync project data snapshot from owner's device.

**File:** `functions/api/ledger/projects/[tag]/data.ts`

```typescript
// Request
interface SyncProjectDataRequest {
  entries: LedgerEntry[]; // All entries with this tag
  relations: LedgerRelation[]; // Relations between these entries
  stages: ProjectStage[]; // Kanban stages
  positions: EntryProjectPosition[]; // Entry positions
  tagMetadata: TagMetadata; // Project metadata
  checksum: string; // SHA-256 of serialized data
}

// Response (200 OK)
interface SyncProjectDataResponse {
  success: true;
  version: number; // Incremented version
  syncedAt: string; // Server timestamp
}

// Error Responses
// 400: Invalid data format
// 401: Not authenticated
// 403: Not the owner
// 404: Project not found
// 409: Checksum mismatch (stale data)
```

#### POST /api/ledger/projects/:tag/invite

Invite a collaborator to the project.

**File:** `functions/api/ledger/projects/[tag]/invite.ts`

```typescript
// Request
interface InviteCollaboratorRequest {
  email: string; // Collaborator's email
  role: 'editor' | 'viewer'; // Access level
  message?: string; // Optional invite message
}

// Response (201 Created)
interface InviteCollaboratorResponse {
  success: true;
  collaborator: {
    id: string;
    email: string;
    role: string;
    status: 'pending';
    invitedAt: string;
  };
  inviteUrl: string; // URL to accept invitation
}

// Error Responses
// 400: Invalid email or role
// 401: Not authenticated
// 402: No available seats (need to purchase more)
// 403: Not the owner
// 404: Project not found
// 409: Already invited
```

#### POST /api/ledger/projects/:tag/comments

Add a comment to the project.

**File:** `functions/api/ledger/projects/[tag]/comments.ts`

```typescript
// Request
interface AddCommentRequest {
  content: string; // Comment text (1-5000 chars)
  entryId?: string; // Optional: comment on specific entry
  parentId?: string; // Optional: reply to another comment
}

// Response (201 Created)
interface AddCommentResponse {
  success: true;
  comment: ProjectComment;
}

// Error Responses
// 400: Invalid content
// 401: Not authenticated
// 403: Not allowed to comment (viewer role)
// 404: Project, entry, or parent comment not found
```

#### GET /api/ledger/projects/:tag/activity

Get activity feed for the project.

**File:** `functions/api/ledger/projects/[tag]/activity.ts`

```typescript
// Query Parameters
// ?since=2026-01-24T00:00:00Z  - Only activities after this timestamp
// ?limit=50                    - Max items (default 50, max 200)
// ?types=comment_added,entry_stage_changed - Filter by type

// Response (200 OK)
interface GetActivityResponse {
  success: true;
  activities: ProjectActivity[];
  hasMore: boolean;
  nextCursor?: string;
}
```

#### GET /api/ledger/shared

List all projects shared with the current user.

**File:** `functions/api/ledger/shared.ts`

```typescript
// Response (200 OK)
interface GetSharedProjectsResponse {
  success: true;
  projects: Array<{
    project: CollabProject;
    myRole: 'editor' | 'viewer';
    lastActivity: string;
    unreadCount: number; // Activities since last view
  }>;
}
```

### 5.3 Authentication & Authorization

All endpoints require JWT authentication via the existing auth system.

```typescript
// Authorization middleware pattern
async function requireProjectAccess(
  request: Request,
  env: Env,
  requiredRole: CollaboratorRole[]
): Promise<{ userId: string; role: CollaboratorRole } | Response> {
  // 1. Validate JWT
  const auth = await validateToken(request, env);
  if (!auth.valid) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
  }

  // 2. Check project access
  const tag = getTagFromPath(request);
  const access = await getProjectAccess(env.COLLAB_DB, tag, auth.userId);

  if (!access) {
    return new Response(JSON.stringify({ error: 'Project not found' }), { status: 404 });
  }

  if (!requiredRole.includes(access.role)) {
    return new Response(JSON.stringify({ error: 'Insufficient permissions' }), { status: 403 });
  }

  return { userId: auth.userId, role: access.role };
}
```

---

## 6. Client Implementation

### 6.1 New Service: CollaborationService

**File:** `src/lib/collaboration/CollaborationService.ts`

```typescript
/**
 * CollaborationService - Client-side collaboration orchestration
 *
 * Manages project publishing, collaborator invites, and server sync
 * for the Ledger collaboration feature.
 */

import { authFetch } from '../auth';
import { logger } from '../logger';
import { LedgerService } from '../../components/tempo/ledger/services/ledger.service';
import type {
  CollabProject,
  ProjectCollaborator,
  ProjectComment,
  ProjectActivity,
  ProjectSnapshot,
  GetProjectResponse,
} from '../../schemas/collaboration.schema';

const log = logger.create('CollaborationService');

// Debounce timer for project sync
let syncDebounceTimer: ReturnType<typeof setTimeout> | null = null;
const SYNC_DEBOUNCE_MS = 30000; // 30 seconds, same as regular sync

export class CollaborationService {
  // =========================================================================
  // PROJECT PUBLISHING
  // =========================================================================

  /**
   * Publish a project for collaboration.
   * Creates the server-side project and performs initial data sync.
   */
  static async publishProject(
    tag: string,
    name: string,
    description?: string
  ): Promise<CollabProject> {
    log.info('Publishing project for collaboration', { tag, name });

    // 1. Create project on server
    const response = await authFetch('/api/ledger/projects/publish', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tag, name, description }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(error.error || `Failed to publish: ${response.status}`);
    }

    const result = await response.json();
    const project = result.project as CollabProject;

    // 2. Mark tag as collaborative in local storage
    await LedgerService.updateTagMetadata(tag, {
      isCollaborative: true,
      collaborativeProjectId: project.id,
    });

    // 3. Initial data sync
    await this.syncProjectData(tag);

    log.info('Project published successfully', { projectId: project.id });
    return project;
  }

  /**
   * Unpublish a project, removing collaboration access.
   */
  static async unpublishProject(tag: string): Promise<void> {
    log.info('Unpublishing project', { tag });

    const response = await authFetch(`/api/ledger/projects/${encodeURIComponent(tag)}`, {
      method: 'DELETE',
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(error.error || 'Failed to unpublish');
    }

    // Remove collaborative flag from local storage
    await LedgerService.updateTagMetadata(tag, {
      isCollaborative: false,
      collaborativeProjectId: undefined,
    });

    log.info('Project unpublished');
  }

  // =========================================================================
  // DATA SYNC
  // =========================================================================

  /**
   * Sync project data to server (owner only).
   * Called after local changes to collaborative projects.
   */
  static async syncProjectData(tag: string): Promise<void> {
    log.debug('Syncing project data', { tag });

    // Gather all data for this project
    const entries = await LedgerService.getEntriesByTag(tag);
    const tagMetadata = await LedgerService.getTagMetadata(tag);
    const positions = await LedgerService.getProjectPositions(tag);

    // Get relations between these entries
    const entryIds = new Set(entries.map((e) => e.id));
    const storage = JSON.parse(localStorage.getItem('tempo_ledger') || '{}');
    const relations = (storage.relations || []).filter(
      (r: any) => entryIds.has(r.sourceId) && entryIds.has(r.targetId)
    );

    // Compute checksum
    const payload = {
      entries,
      relations,
      stages: tagMetadata?.stages || [],
      positions: Array.from(positions.values()).flat(),
      tagMetadata,
    };
    const checksum = await this.computeChecksum(payload);

    const response = await authFetch(`/api/ledger/projects/${encodeURIComponent(tag)}/data`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, checksum }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(error.error || 'Sync failed');
    }

    log.debug('Project data synced');
  }

  /**
   * Schedule a debounced sync for a collaborative project.
   * Call this when local data changes.
   */
  static scheduleSyncForProject(tag: string): void {
    if (syncDebounceTimer) {
      clearTimeout(syncDebounceTimer);
    }

    syncDebounceTimer = setTimeout(() => {
      syncDebounceTimer = null;
      this.syncProjectData(tag).catch((error) => {
        log.error('Scheduled sync failed', error);
      });
    }, SYNC_DEBOUNCE_MS);
  }

  /**
   * Force immediate sync (e.g., on tab blur).
   */
  static async forceSyncAllCollaborativeProjects(): Promise<void> {
    if (syncDebounceTimer) {
      clearTimeout(syncDebounceTimer);
      syncDebounceTimer = null;
    }

    const projects = await LedgerService.getProjects();
    const collaborativeProjects = projects.filter((p) => p.isCollaborative);

    for (const project of collaborativeProjects) {
      try {
        await this.syncProjectData(project.name);
      } catch (error) {
        log.error('Force sync failed for project', { tag: project.name, error });
      }
    }
  }

  // =========================================================================
  // COLLABORATOR MANAGEMENT
  // =========================================================================

  /**
   * Invite a collaborator to a project.
   */
  static async inviteCollaborator(
    tag: string,
    email: string,
    role: 'editor' | 'viewer',
    message?: string
  ): Promise<ProjectCollaborator> {
    log.info('Inviting collaborator', { tag, email, role });

    const response = await authFetch(`/api/ledger/projects/${encodeURIComponent(tag)}/invite`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, role, message }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(error.error || 'Failed to invite');
    }

    const result = await response.json();
    return result.collaborator;
  }

  /**
   * Remove a collaborator from a project.
   */
  static async removeCollaborator(tag: string, email: string): Promise<void> {
    const response = await authFetch(
      `/api/ledger/projects/${encodeURIComponent(tag)}/collaborators/${encodeURIComponent(email)}`,
      { method: 'DELETE' }
    );

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(error.error || 'Failed to remove collaborator');
    }
  }

  /**
   * Accept a project invitation.
   */
  static async acceptInvitation(tag: string, token: string): Promise<void> {
    const response = await authFetch(
      `/api/ledger/projects/${encodeURIComponent(tag)}/invite/accept`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      }
    );

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(error.error || 'Failed to accept invitation');
    }
  }

  // =========================================================================
  // SHARED PROJECT ACCESS (COLLABORATOR VIEW)
  // =========================================================================

  /**
   * Get a shared project's data (for collaborators).
   */
  static async getSharedProject(tag: string): Promise<GetProjectResponse> {
    const response = await authFetch(`/api/ledger/projects/${encodeURIComponent(tag)}`);

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(error.error || 'Failed to fetch project');
    }

    return response.json();
  }

  /**
   * Get all projects shared with the current user.
   */
  static async getSharedProjects(): Promise<
    Array<{
      project: CollabProject;
      myRole: 'editor' | 'viewer';
      lastActivity: string;
    }>
  > {
    const response = await authFetch('/api/ledger/shared');

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(error.error || 'Failed to fetch shared projects');
    }

    const result = await response.json();
    return result.projects;
  }

  // =========================================================================
  // COMMENTS
  // =========================================================================

  /**
   * Add a comment to a shared project.
   */
  static async addComment(
    tag: string,
    content: string,
    entryId?: string,
    parentId?: string
  ): Promise<ProjectComment> {
    const response = await authFetch(`/api/ledger/projects/${encodeURIComponent(tag)}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content, entryId, parentId }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(error.error || 'Failed to add comment');
    }

    const result = await response.json();
    return result.comment;
  }

  /**
   * Delete a comment.
   */
  static async deleteComment(tag: string, commentId: string): Promise<void> {
    const response = await authFetch(
      `/api/ledger/projects/${encodeURIComponent(tag)}/comments/${commentId}`,
      { method: 'DELETE' }
    );

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(error.error || 'Failed to delete comment');
    }
  }

  // =========================================================================
  // ACTIVITY FEED
  // =========================================================================

  /**
   * Get activity feed for a project.
   */
  static async getActivity(
    tag: string,
    options?: { since?: string; limit?: number; types?: string[] }
  ): Promise<ProjectActivity[]> {
    const params = new URLSearchParams();
    if (options?.since) params.set('since', options.since);
    if (options?.limit) params.set('limit', options.limit.toString());
    if (options?.types) params.set('types', options.types.join(','));

    const response = await authFetch(
      `/api/ledger/projects/${encodeURIComponent(tag)}/activity?${params}`
    );

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(error.error || 'Failed to fetch activity');
    }

    const result = await response.json();
    return result.activities;
  }

  // =========================================================================
  // UTILITIES
  // =========================================================================

  private static async computeChecksum(data: unknown): Promise<string> {
    const json = JSON.stringify(data);
    const encoder = new TextEncoder();
    const dataBuffer = encoder.encode(json);
    const hashBuffer = await crypto.subtle.digest('SHA-256', dataBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }
}
```

### 6.2 Integration with LedgerService

Modify `LedgerService` to trigger collaboration sync when entries change.

**File:** `src/components/tempo/ledger/services/ledger.service.ts` (additions)

```typescript
import { CollaborationService } from '../../../../lib/collaboration/CollaborationService';

// Add to saveStorage function:
function saveStorage(storage: LedgerStorage): void {
  try {
    storage.lastUpdated = new Date().toISOString();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(storage));
    notifyTempoDataChanged();

    // NEW: Trigger collaboration sync for any collaborative projects
    scheduleCollaborativeSync(storage);
  } catch (error) {
    log.error('Failed to save ledger storage', error);
    throw new Error('Failed to save ledger data');
  }
}

// NEW: Check for collaborative projects and schedule sync
function scheduleCollaborativeSync(storage: LedgerStorage): void {
  const collaborativeProjects = (storage.tagMetadata || []).filter(
    (t) => t.type === 'project' && t.isCollaborative
  );

  for (const project of collaborativeProjects) {
    CollaborationService.scheduleSyncForProject(project.name);
  }
}
```

### 6.3 New Components

#### SharedProjectsView

**File:** `src/components/tempo/ledger/SharedProjectsView.tsx`

Lists all projects shared with the current user.

```typescript
// Component structure
<SharedProjectsView>
  <SharedProjectsList>
    <SharedProjectCard
      project={...}
      myRole="editor"
      lastActivity="2026-01-24T..."
      onClick={() => navigate(`/tempo/ledger/shared/${tag}`)}
    />
  </SharedProjectsList>
</SharedProjectsView>
```

#### SharedProjectDetail

**File:** `src/components/tempo/ledger/SharedProjectDetail.tsx`

Read-only view of a shared project for collaborators.

```typescript
// Component structure
<SharedProjectDetail>
  <ProjectHeader>
    <ProjectName />
    <OwnerInfo />
    <MyRole />
  </ProjectHeader>

  <ProjectKanban
    stages={...}
    entries={...}
    positions={...}
    readOnly={myRole === 'viewer'}
    onMoveEntry={/* only for editors */}
  />

  <CollaboratorsList
    collaborators={...}
    showInviteButton={myRole === 'owner'}
  />

  <ProjectActivityFeed
    activities={...}
    onLoadMore={...}
  />

  <ProjectComments
    comments={...}
    onAddComment={/* only for editors */}
    onDeleteComment={...}
  />
</SharedProjectDetail>
```

#### CollaborationSettings

**File:** `src/components/tempo/ledger/modals/CollaborationSettingsModal.tsx`

Modal for managing collaboration settings on a project.

```typescript
// Component structure
<CollaborationSettingsModal>
  <Toggle
    label="Enable Collaboration"
    checked={project.isCollaborative}
    onChange={handleToggle}
  />

  <Show when={project.isCollaborative}>
    <CollaboratorsList>
      <CollaboratorRow
        collaborator={...}
        onChangeRole={...}
        onRemove={...}
      />
    </CollaboratorsList>

    <InviteForm
      onInvite={handleInvite}
      availableSeats={...}
    />

    <SyncStatus
      lastSynced={...}
      onSyncNow={...}
    />
  </Show>
</CollaborationSettingsModal>
```

### 6.4 Routing Changes

Add routes for shared project views:

```typescript
// In Tempo router
<Route path="/tempo/ledger/shared" component={SharedProjectsView} />
<Route path="/tempo/ledger/shared/:tag" component={SharedProjectDetail} />
<Route path="/tempo/ledger/invite/:tag/:token" component={AcceptInvitationView} />
```

### 6.5 TagAggregatorView Changes

Modify the existing project view to support collaboration:

```typescript
// In TagAggregatorView.tsx

// Add collaboration indicator
<Show when={tagMetadata()?.isCollaborative}>
  <CollaborationBadge />
  <Button onClick={() => setShowCollabSettings(true)}>
    Manage Collaboration
  </Button>
</Show>

// Add collaboration settings modal
<CollaborationSettingsModal
  isOpen={showCollabSettings()}
  onClose={() => setShowCollabSettings(false)}
  project={tagMetadata()}
/>
```

---

## 7. Security & Access Control

### 7.1 Authentication Flow

```
┌────────────────────────────────────────────────────────────────────────────┐
│                         AUTHENTICATION FLOW                                 │
├────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  1. User authenticates via existing TACo auth (magic link)                 │
│     └─► JWT stored in localStorage                                          │
│                                                                             │
│  2. All collaboration API calls include JWT                                 │
│     └─► Authorization: Bearer <token>                                       │
│                                                                             │
│  3. Server validates JWT and checks project access                         │
│     └─► validateToken() → userId                                            │
│     └─► getProjectAccess(userId, tag) → role                               │
│                                                                             │
│  4. Access granted based on role                                           │
│     └─► owner: full access                                                  │
│     └─► editor: read + comment + move entries                              │
│     └─► viewer: read only                                                   │
│                                                                             │
└────────────────────────────────────────────────────────────────────────────┘
```

### 7.2 Role-Based Permissions

| Action                      | Owner | Editor | Viewer |
| --------------------------- | ----- | ------ | ------ |
| View project data           | Yes   | Yes    | Yes    |
| View comments               | Yes   | Yes    | Yes    |
| View activity               | Yes   | Yes    | Yes    |
| View collaborators          | Yes   | Yes    | Yes    |
| Add comments                | Yes   | Yes    | No     |
| Move entries between stages | Yes   | Yes    | No     |
| Edit entries                | Yes   | No     | No     |
| Create entries              | Yes   | No     | No     |
| Delete entries              | Yes   | No     | No     |
| Invite collaborators        | Yes   | No     | No     |
| Remove collaborators        | Yes   | No     | No     |
| Change collaborator roles   | Yes   | No     | No     |
| Unpublish project           | Yes   | No     | No     |
| Delete project              | Yes   | No     | No     |

### 7.3 Data Isolation

```typescript
// All queries include user access check
async function getProjectForUser(
  db: D1Database,
  tag: string,
  userId: string
): Promise<{ project: CollabProject; role: CollaboratorRole } | null> {
  // Check if owner
  const ownerProject = await db
    .prepare('SELECT * FROM collab_projects WHERE tag = ? AND owner_id = ?')
    .bind(tag, userId)
    .first();

  if (ownerProject) {
    return { project: ownerProject, role: 'owner' };
  }

  // Check if collaborator
  const collab = await db
    .prepare(
      `
      SELECT cp.*, pc.role 
      FROM collab_projects cp
      JOIN project_collaborators pc ON pc.project_id = cp.id
      WHERE cp.tag = ? AND pc.user_id = ? AND pc.status = 'accepted'
    `
    )
    .bind(tag, userId)
    .first();

  if (collab) {
    return { project: collab, role: collab.role };
  }

  return null;
}
```

### 7.4 Invitation Security

```typescript
// Invitation tokens
interface InvitationToken {
  projectId: string;
  email: string;
  role: CollaboratorRole;
  expiresAt: number; // 7 days from creation
}

// Token generation (server-side)
function generateInviteToken(): string {
  return crypto.randomUUID() + '-' + crypto.randomUUID();
}

// Token validation
async function validateInviteToken(
  db: D1Database,
  token: string,
  userEmail: string
): Promise<boolean> {
  const invite = await db
    .prepare(
      `
      SELECT * FROM project_collaborators 
      WHERE invite_token = ? 
        AND email = ?
        AND status = 'pending'
        AND invite_expires_at > ?
    `
    )
    .bind(token, userEmail.toLowerCase(), Date.now())
    .first();

  return !!invite;
}
```

### 7.5 Rate Limiting

| Endpoint       | Limit | Window   |
| -------------- | ----- | -------- |
| POST /publish  | 10    | 1 hour   |
| POST /invite   | 50    | 1 hour   |
| PUT /data      | 60    | 1 minute |
| POST /comments | 30    | 1 minute |
| GET /activity  | 120   | 1 minute |

---

## 8. Offline Behavior

### 8.1 Owner Offline Capabilities

| Feature              | Offline | Notes                    |
| -------------------- | ------- | ------------------------ |
| View local entries   | Yes     | Full localStorage access |
| Edit entries         | Yes     | Changes queue for sync   |
| Create entries       | Yes     | Changes queue for sync   |
| View stages/kanban   | Yes     | Local data               |
| Move entries         | Yes     | Changes queue for sync   |
| View local comments  | Yes     | Only local comments      |
| Add comments         | No      | Requires server          |
| Invite collaborators | No      | Requires server          |
| View collaborators   | Cached  | Last known list          |

### 8.2 Collaborator Offline Capabilities

| Feature              | Offline | Notes                |
| -------------------- | ------- | -------------------- |
| View cached project  | Yes     | If previously loaded |
| View cached comments | Yes     | Last fetched         |
| Add comments         | No      | Requires server      |
| Move entries         | No      | Requires server      |
| View activity        | Cached  | Last fetched         |

### 8.3 Offline Queue for Comments

Comments are server-only, but we can provide a better UX:

```typescript
interface QueuedComment {
  id: string; // Temporary local ID
  projectTag: string;
  content: string;
  entryId?: string;
  parentId?: string;
  createdAt: string;
  status: 'queued' | 'sending' | 'failed';
}

// Store queued comments in localStorage
const COMMENT_QUEUE_KEY = 'tempo_collab_comment_queue';

function queueComment(comment: Omit<QueuedComment, 'id' | 'status'>): QueuedComment {
  const queued: QueuedComment = {
    ...comment,
    id: `local-${crypto.randomUUID()}`,
    status: 'queued',
  };

  const queue = getCommentQueue();
  queue.push(queued);
  localStorage.setItem(COMMENT_QUEUE_KEY, JSON.stringify(queue));

  return queued;
}

// Process queue when online
async function processCommentQueue(): Promise<void> {
  if (!navigator.onLine) return;

  const queue = getCommentQueue();
  const remaining: QueuedComment[] = [];

  for (const comment of queue) {
    try {
      comment.status = 'sending';
      await CollaborationService.addComment(
        comment.projectTag,
        comment.content,
        comment.entryId,
        comment.parentId
      );
      // Success - don't add to remaining
    } catch (error) {
      comment.status = 'failed';
      remaining.push(comment);
    }
  }

  localStorage.setItem(COMMENT_QUEUE_KEY, JSON.stringify(remaining));
}

// Listen for online event
window.addEventListener('online', processCommentQueue);
```

### 8.4 Conflict Resolution

Since the owner's device is always source of truth for entries:

```
┌────────────────────────────────────────────────────────────────────────────┐
│                         CONFLICT SCENARIOS                                  │
├────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  SCENARIO 1: Owner edits while offline, then syncs                         │
│  └─► Owner's data wins - server snapshot updated                           │
│                                                                             │
│  SCENARIO 2: Editor moves entry while owner offline                        │
│  └─► Move is recorded on server                                             │
│  └─► When owner syncs, owner's position data overwrites                    │
│  └─► Editor's move is lost (owner is source of truth)                      │
│                                                                             │
│  SCENARIO 3: Two editors move same entry simultaneously                    │
│  └─► Last write wins (entries are owner-controlled anyway)                 │
│                                                                             │
│  SCENARIO 4: Comment posted while offline                                  │
│  └─► Queued locally, sent when online                                       │
│  └─► Server assigns final timestamp                                         │
│                                                                             │
│  DESIGN DECISION: Owner data always wins for entries/positions             │
│  This keeps the model simple and preserves local-first ownership           │
│                                                                             │
└────────────────────────────────────────────────────────────────────────────┘
```

---

## 9. Implementation Plan

### Phase 1: Database & API Foundation

**Estimated effort:** 2-3 days

| Task                                | File(s)                                       | Complexity |
| ----------------------------------- | --------------------------------------------- | ---------- |
| Create COLLAB_DB schema migration   | `migrations/collab/0001_collab_schema.sql`    | Low        |
| Create BILLING_DB seats migration   | `migrations/0005_collab_seats.sql`            | Low        |
| Add TypeScript schema types         | `src/schemas/collaboration.schema.ts`         | Low        |
| Create auth middleware for projects | `functions/lib/collab-middleware.ts`          | Medium     |
| Implement POST /publish endpoint    | `functions/api/ledger/projects/publish.ts`    | Medium     |
| Implement PUT /data endpoint        | `functions/api/ledger/projects/[tag]/data.ts` | Medium     |
| Implement GET /projects/:tag        | `functions/api/ledger/projects/[tag].ts`      | Medium     |

### Phase 2: Owner Flows (Publish, Invite, Manage)

**Estimated effort:** 3-4 days

| Task                                          | File(s)                                              | Complexity |
| --------------------------------------------- | ---------------------------------------------------- | ---------- |
| Create CollaborationService                   | `src/lib/collaboration/CollaborationService.ts`      | Medium     |
| Integrate with LedgerService (sync trigger)   | `ledger.service.ts`                                  | Low        |
| Implement POST /invite endpoint               | `functions/api/ledger/projects/[tag]/invite.ts`      | Medium     |
| Implement collaborator management endpoints   | `functions/api/ledger/projects/[tag]/collaborators/` | Medium     |
| Create CollaborationSettingsModal             | `src/components/tempo/ledger/modals/`                | Medium     |
| Add collaboration toggle to TagAggregatorView | `TagAggregatorView.tsx`                              | Low        |
| Add feature gate: canUseLedgerCollab()        | `src/lib/feature-gates.ts`                           | Low        |

### Phase 3: Collaborator Flows (Accept, View, Comment)

**Estimated effort:** 3-4 days

| Task                                     | File(s)                                                | Complexity |
| ---------------------------------------- | ------------------------------------------------------ | ---------- |
| Implement invitation acceptance endpoint | `functions/api/ledger/projects/[tag]/invite/accept.ts` | Medium     |
| Implement GET /shared endpoint           | `functions/api/ledger/shared.ts`                       | Low        |
| Create SharedProjectsView                | `src/components/tempo/ledger/SharedProjectsView.tsx`   | Medium     |
| Create SharedProjectDetail               | `src/components/tempo/ledger/SharedProjectDetail.tsx`  | High       |
| Create AcceptInvitationView              | `src/components/tempo/ledger/AcceptInvitationView.tsx` | Low        |
| Implement comment endpoints              | `functions/api/ledger/projects/[tag]/comments.ts`      | Medium     |
| Create ProjectComments component         | `src/components/tempo/ledger/ProjectComments.tsx`      | Medium     |

### Phase 4: Activity Feed & Polish

**Estimated effort:** 2-3 days

| Task                                 | File(s)                                               | Complexity |
| ------------------------------------ | ----------------------------------------------------- | ---------- |
| Implement activity logging           | `functions/lib/activity-logger.ts`                    | Medium     |
| Implement GET /activity endpoint     | `functions/api/ledger/projects/[tag]/activity.ts`     | Low        |
| Create ProjectActivityFeed component | `src/components/tempo/ledger/ProjectActivityFeed.tsx` | Medium     |
| Add polling for updates              | `CollaborationService.ts`                             | Low        |
| Offline comment queue                | `src/lib/collaboration/comment-queue.ts`              | Medium     |
| Add "Shared with me" to Tempo nav    | `Tempo.tsx`                                           | Low        |
| Error handling & edge cases          | Various                                               | Medium     |

### Total Estimated Effort

| Phase     | Days      | Focus                   |
| --------- | --------- | ----------------------- |
| Phase 1   | 2-3       | Backend foundation      |
| Phase 2   | 3-4       | Owner experience        |
| Phase 3   | 3-4       | Collaborator experience |
| Phase 4   | 2-3       | Activity & polish       |
| **Total** | **10-14** | Full feature            |

### Dependencies

```
Phase 1 ──► Phase 2 ──► Phase 3 ──► Phase 4
              │              │
              └──────────────┴─── Can run in parallel after Phase 1
```

---

## 10. Open Questions

### Technical Decisions

| Question                               | Options                     | Recommendation                                           |
| -------------------------------------- | --------------------------- | -------------------------------------------------------- |
| Real-time vs polling for activity?     | WebSocket / SSE / Polling   | **Polling (30s)** - simpler, cheaper, sufficient for MVP |
| Separate COLLAB_DB or extend AUTH_DB?  | Separate / Combined         | **Separate** - cleaner separation of concerns            |
| How long to keep activity history?     | 30 days / 90 days / Forever | **90 days** - balance storage vs usefulness              |
| Should editors see entry edit history? | Yes / No                    | **No (v1)** - only owner can see full timeline           |

### Product Decisions

| Question                                                | Options                            | Current Thinking                              |
| ------------------------------------------------------- | ---------------------------------- | --------------------------------------------- |
| Should collaborators see each other's cursors/presence? | Yes / No                           | **No (v1)** - complexity not worth it for MVP |
| Can viewers leave comments, or only editors?            | Viewers can comment / Editors only | **Editors only** - cleaner permission model   |
| Should invitations expire?                              | Yes (7 days) / No                  | **Yes (7 days)** - security best practice     |
| Email notifications for invites?                        | Yes / No                           | **Yes** - required for good UX                |
| Email notifications for activity?                       | Yes (daily digest) / No            | **No (v1)** - can add later                   |

### Pricing Decisions

| Question                                | Options                         | Current Thinking                               |
| --------------------------------------- | ------------------------------- | ---------------------------------------------- |
| Should Tempo Pro include collaboration? | Yes / No                        | **Yes** - included with Tempo Pro subscription |
| How many seats included with Tempo Pro? | 2 / 4 / Unlimited               | **4 seats** - reasonable for small teams       |
| Additional seat pricing?                | Per-seat / Tier-based           | **Per-seat** ($30/seat/year)                   |
| TACo Club collaboration limits?         | Unlimited / 10 seats / 25 seats | **Unlimited** - club is premium                |

### Future Considerations

- **Entry-level sharing:** Allow sharing individual entries without full project
- **Public read-only links:** Share project status with non-TaCo users
- **Real-time presence:** Show who's viewing the project now
- **Push notifications:** Mobile/desktop notifications for activity
- **File attachments:** Allow sharing files on entries/comments
- **@-mentions:** Mention collaborators in comments

---

## Related Documentation

- [The Ledger PRD](./THE_LEDGER.md) - Core Ledger feature documentation
- [Sync Architecture](../core/SYNC_ARCHITECTURE.md) - Existing R2 sync system
- [Feature Gating](../core/FEATURE_GATING.md) - Subscription checks
- [Auth System](../auth/UNIFIED_AUTH.md) - JWT authentication

---

**Document Version:** 1.0  
**Last Updated:** January 24, 2026  
**Author:** TACo Engineering
