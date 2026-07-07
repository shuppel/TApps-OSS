# PaperTrail

> **Your personal news curator. Save articles, track topics, surface what matters.**

PaperTrail is TACo's news aggregation and article management system. It helps users save articles from across the web, organize them by topic, and surface the most relevant content when they need it.

---

## Vision

**The Problem:** The modern web produces more content than any human can consume. Bookmarks get lost, open tabs multiply endlessly, and valuable insights disappear into the void.

**The Solution:** PaperTrail acts as your external memory for the web. Save articles with one click, automatically extract key information, and resurface relevant content based on your current context and interests.

**Core Philosophy:**

- **Capture without friction** - Save articles faster than you can lose them
- **Organize automatically** - Let AI categorize and tag your content
- **Surface intelligently** - Show the right article at the right time
- **Own your data** - Your reading history is yours, not locked in a platform

---

## Current State (MVP)

### Implemented Features

| Feature            | Status  | Description                            |
| ------------------ | ------- | -------------------------------------- |
| **Article Saving** | ✅ Live | Browser extension and manual URL entry |
| **Basic Storage**  | ✅ Live | localStorage with article metadata     |
| **Topic Tagging**  | ✅ Live | User-defined categories and auto-tags  |
| **Search**         | ✅ Live | Full-text search across saved articles |
| **Reading List**   | ✅ Live | Queue of unread articles               |
| **Archive**        | ✅ Live | Long-term storage for read articles    |

### Current Limitations

- No automatic article fetching (requires manual save)
- Basic topic detection (no AI-powered categorization yet)
- No cross-device sync (local only)
- No content extraction (relies on external metadata)
- No reading time estimates
- No duplicate detection

---

## Roadmap

### Phase 1: Foundation (Q2 2026) - In Progress

**Goal:** Make saving and retrieving articles effortless.

| Feature                        | Priority | Description                                       |
| ------------------------------ | -------- | ------------------------------------------------- |
| **Browser Extension v2**       | High     | One-click save with automatic metadata extraction |
| **Article Content Extraction** | High     | Parse article content, not just URLs              |
| **Reading Time Estimation**    | Medium   | Calculate and display reading time                |
| **Duplicate Detection**        | Medium   | Warn when saving already-archived content         |
| **Bulk Import**                | Low      | Import from Pocket, Instapaper, bookmarks         |
| **Mobile Share Sheet**         | Medium   | Save from iOS/Android share menus                 |

**Success Metrics:**

- 50+ articles saved per active user
- < 3 second save-to-read latency
- 80% of saves include full content extraction

---

### Phase 2: Intelligence (Q3 2026)

**Goal:** Automatically organize and surface relevant content.

| Feature                | Priority | Description                                       |
| ---------------------- | -------- | ------------------------------------------------- |
| **AI Auto-Tagging**    | High     | Automatically categorize articles by topic        |
| **Smart Summaries**    | High     | AI-generated article summaries                    |
| **Related Articles**   | Medium   | "You might also like" based on reading history    |
| **Reading Insights**   | Medium   | Stats: reading velocity, topic distribution       |
| **Trending Topics**    | Low      | Surface rising themes in your archive             |
| **Sentiment Analysis** | Low      | Tag articles by tone (optimistic, critical, etc.) |

**Success Metrics:**

- 90% auto-tag accuracy (user-validated)
- 30% click-through on related articles
- Users discover 5+ "forgotten" articles weekly

---

### Phase 3: Contextual Awareness (Q4 2026)

**Goal:** Surface the right content at the right time.

| Feature                    | Priority | Description                                          |
| -------------------------- | -------- | ---------------------------------------------------- |
| **Contextual Suggestions** | High     | Suggest relevant articles based on current activity  |
| **Reading Reminders**      | Medium   | "You saved this 3 months ago, still relevant?"       |
| **Spaced Repetition**      | Medium   | Resurface important concepts for retention           |
| **Project Integration**    | Medium   | Link articles to Tenure job searches, Tempo projects |
| **Daily Digest**           | Low      | Curated daily reading list based on goals            |

**Success Metrics:**

- 40% of sessions include a contextual suggestion
- 20% increase in archive revisitation
- Cross-app integrations used by 30% of multi-app users

---

### Phase 4: Collaboration (2027)

**Goal:** Share knowledge and discover collectively.

| Feature                 | Priority | Description                          |
| ----------------------- | -------- | ------------------------------------ |
| **Shared Collections**  | Medium   | Create and share article collections |
| **Team Knowledge Base** | Medium   | Shared reading lists for teams       |
| **Expert Curation**     | Low      | Follow curators on specific topics   |
| **Discussion Threads**  | Low      | Comment and discuss saved articles   |
| **Social Discovery**    | Low      | See what colleagues are reading      |

**Success Metrics:**

- 100+ shared collections created
- 25% of users follow at least one curator
- Team features adopted by 10+ organizations

---

### Phase 5: Advanced Features (Future)

**Exploratory features for future consideration:**

| Feature                 | Description                          | Status   |
| ----------------------- | ------------------------------------ | -------- |
| **Audio Playback**      | Text-to-speech for articles          | Research |
| **Offline Reading**     | Download articles for offline access | Planned  |
| **PDF Support**         | Save and search PDF documents        | Backlog  |
| **Video Transcripts**   | Save and search video content        | Backlog  |
| **Research Mode**       | Academic paper management            | Backlog  |
| **Citation Extraction** | Auto-extract references from papers  | Backlog  |

---

## Technical Architecture

### Data Model

```typescript
interface Article {
  id: string;
  url: string;
  title: string;
  author?: string;
  publishDate?: Date;
  savedDate: Date;
  content?: string; // Extracted article text
  summary?: string; // AI-generated summary
  readingTimeMinutes?: number;
  topics: string[]; // User + AI tags
  source: 'extension' | 'manual' | 'import';
  status: 'unread' | 'reading' | 'read' | 'archived';
  isFavorite: boolean;
  notes?: string; // User annotations
  metadata: {
    description?: string;
    imageUrl?: string;
    siteName?: string;
    favicon?: string;
  };
}

interface Topic {
  name: string;
  color: string;
  articleCount: number;
  autoGenerated: boolean;
}

interface ReadingSession {
  articleId: string;
  startTime: Date;
  endTime?: Date;
  scrollProgress: number;
  completed: boolean;
}
```

### Storage

- **Primary:** localStorage for MVP (5-10MB limit)
- **Future:** IndexedDB for larger archives
- **Sync:** Cloudflare R2 (premium feature, like other TACo apps)

### Browser Extension

- **Manifest V3** compliant
- **Permissions:** `activeTab`, `storage`, `contextMenus`
- **Content Script:** Article content extraction
- **Background:** Save operations, sync

### AI Integration

- **Auto-tagging:** Claude API for topic classification
- **Summarization:** Extractive + abstractive summaries
- **Related content:** Embedding-based similarity

---

## Premium Features (PaperTrail Extras)

| Feature           | Free       | Extras       |
| ----------------- | ---------- | ------------ |
| Article limit     | 500        | Unlimited    |
| AI auto-tagging   | 50/month   | Unlimited    |
| Full-text search  | Recent 100 | Full archive |
| Cross-device sync | ❌         | ✅           |
| API access        | ❌         | ✅           |
| Team collections  | ❌         | ✅           |

**Pricing:** TBD (likely $5-8/month)

---

## Integrations

### TACo Ecosystem

| App           | Integration                 | Use Case                                   |
| ------------- | --------------------------- | ------------------------------------------ |
| **Tenure**    | Link to job applications    | Research companies, prepare for interviews |
| **Tempo**     | Add to session reading list | Read during focus sessions                 |
| **BrainGate** | "Read this later" shortcut  | Save from blocked sites for later          |

### External Services

| Service        | Integration        | Status  |
| -------------- | ------------------ | ------- |
| **Pocket**     | Import/export      | Planned |
| **Instapaper** | Import             | Planned |
| **Readwise**   | Export highlights  | Backlog |
| **Notion**     | Export to database | Backlog |
| **Obsidian**   | Markdown export    | Backlog |

---

## User Stories

### Primary Personas

**1. The Researcher (Alex)**

- Grad student researching multiple topics
- Needs to save 20+ papers/articles weekly
- Wants automatic organization by topic
- Pain point: Articles scattered across bookmarks, tabs, emails

**2. The Professional (Jordan)**

- Product manager staying current on industry trends
- Saves articles during commute, reads on weekends
- Needs summaries for quick triage
- Pain point: Never returns to saved articles

**3. The Curator (Morgan)**

- Newsletter writer collecting sources
- Organizes articles into themed collections
- Shares reading lists with audience
- Pain point: No easy way to share annotated collections

---

## Success Metrics

### Phase 1 Targets

| Metric                    | Target      |
| ------------------------- | ----------- |
| Articles saved/user/month | 20+         |
| Save-to-read time         | < 3 seconds |
| Content extraction rate   | 80%+        |
| 7-day retention           | 40%+        |

### Phase 2 Targets

| Metric               | Target          |
| -------------------- | --------------- |
| Auto-tag acceptance  | 85%+            |
| Archive revisits     | 2x baseline     |
| Summary usage        | 60% of articles |
| Time to find article | < 10 seconds    |

### Phase 3 Targets

| Metric                      | Target                 |
| --------------------------- | ---------------------- |
| Contextual suggestion CTR   | 25%+                   |
| Cross-app integration usage | 30% of multi-app users |
| Reading velocity increase   | 20%                    |

---

## Related Documentation

- [Data Model](./DATA_MODEL.md) - Detailed entity relationships
- [Browser Extension](./EXTENSION.md) - Extension architecture
- [API Integration](./API.md) - External service integrations
- [Sync Integration](./SYNC_INTEGRATION.md) - Cross-device sync
- [Content Extraction](./CONTENT_EXTRACTION.md) - Article parsing

---

**Last Updated:** March 2026  
**Status:** MVP Live, Phase 1 In Progress  
**Owner:** TACo Product Team
