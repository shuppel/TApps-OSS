# PaperTrail

**Personal news curation and article management for the modern web.**

PaperTrail helps you save articles from across the web, organize them intelligently, and surface the right content when you need it. Never lose a valuable article again.

---

## Quick Links

- **[Vision & Roadmap](./VISION.md)** - Core philosophy and feature roadmap
- **[Data Model](./DATA_MODEL.md)** - Entity relationships and storage
- **[Browser Extension](./EXTENSION.md)** - Extension architecture and development
- **[Sync Integration](./SYNC_INTEGRATION.md)** - Cross-device synchronization
- **[Content Extraction](./CONTENT_EXTRACTION.md)** - Article parsing and metadata

---

## Current Status

| Phase   | Status         | Focus                                    |
| ------- | -------------- | ---------------------------------------- |
| MVP     | ✅ Complete    | Basic save, search, and organize         |
| Phase 1 | 🚧 In Progress | Content extraction, browser extension v2 |
| Phase 2 | 📋 Planned     | AI auto-tagging, smart summaries         |
| Phase 3 | 📋 Planned     | Contextual suggestions, integrations     |

---

## Key Features

### Available Now (MVP)

- ✅ One-click article saving
- ✅ Full-text search across saved content
- ✅ Topic-based organization
- ✅ Reading list management
- ✅ Archive for finished articles

### Coming Soon (Phase 1 - Q2 2026)

- 🚧 Automatic content extraction
- 🚧 Reading time estimation
- 🚧 Duplicate detection
- 🚧 Mobile share sheet support
- 🚧 Bulk import from Pocket/Instapaper

---

## Tech Stack

- **Frontend:** SolidJS + TypeScript
- **Storage:** localStorage (MVP) → IndexedDB (future)
- **Sync:** Cloudflare R2 (premium feature)
- **Extension:** Manifest V3, content scripts
- **AI:** Claude API for tagging and summarization

---

## For Developers

### Project Structure

```
src/components/papertrail/
├── articles/          # Article list, cards, detail view
├── topics/            # Topic management and filtering
├── search/            # Search interface
├── reader/            # Article reading view
├── extension/         # Browser extension code
└── services/          # Article service, storage
```

### Getting Started

1. The PaperTrail app is integrated into the main TACo application
2. Navigate to `/papertrail` route to access
3. For extension development, see [EXTENSION.md](./EXTENSION.md)

---

## Related Apps

- **[Tempo](../tempo/VISION.md)** - Save articles to read during focus sessions
- **[Tenure](../tenure/VISION.md)** - Research companies and industry trends
- **[BrainGate](../braingate/VISION.md)** - "Read this later" from blocked sites

---

**Last Updated:** March 2026
