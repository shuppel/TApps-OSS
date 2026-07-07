# taco-sync

> **Open-source sync engine for local-first applications.**
> 
> *Phase 1: JSON document sync (today) → Phase 2: Graph-based reactive sync (roadmap)*

[![License: Apache-2.0](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](LICENSE)
[![Open Source](https://img.shields.io/badge/Open%20Source-%E2%9D%A4-brightgreen)](#contributing)
[![WebAssembly](https://img.shields.io/badge/WebAssembly-ready-purple)](https://webassembly.org)
[![Rust](https://img.shields.io/badge/Rust-1.75%2B-orange)](https://rust-lang.org)

**taco-sync** is an open-source Rust/WebAssembly library that provides **reactive, offline-first data synchronization** for web applications. We believe sync should be a solved problem—a commoditized primitive that every developer can use without vendor lock-in.

**Current status**: Production-ready document sync (JSON-based, path-addressable units).  
**Roadmap**: Evolving toward graph-based reactive sync with partial replication and relational integrity.

---

## Why Open Source?

Sync infrastructure is too important to be proprietary. We're building taco-sync as a **community-owned, standards-adjacent** alternative to:

- Vendor-locked SaaS sync (Firebase, Supabase Realtime)
- Closed-source mobile sync (Couchbase, Mongo Realm)
- VC-funded but unproven startups (risk of acquisition/shutdown)

**Our commitment:**
- ✅ Apache 2.0 license (permissive, enterprise-friendly)
- ✅ No CLA required (your contributions remain yours)
- ✅ Transparent governance (GitHub issues, public roadmap)
- ✅ Spec-first development (protocol documented, interoperable)

---

## Vision: From Documents to Graphs

Most sync engines today (including ours) treat data as documents—self-contained JSON blobs that sync as units. This works for many apps, but breaks down for:

- **Relational data** (users → posts → comments with foreign key integrity)
- **Partial subscriptions** (sync only posts where `author_id = current_user`)
- **Live queries** ("notify me when unread count > 10")

**Phase 2** (2026-2027): Graph-based reactive sync

```
Today (Phase 1):          Tomorrow (Phase 2):
┌─────────────────┐       ┌──────────────────────────┐
│  JSON Document  │       │      Sync Graph          │
│  {              │       │  ┌─────┐  ┌─────┐       │
│    "users": {}, │       │  │User │──│Post │       │
│    "posts": {} │       │  └──┬──┘  └──┬──┘       │
│  }              │       │     │        │          │
└─────────────────┘       │     └────────┘          │
                          │                          │
Sync granularity:         │ Sync granularity:        │
Whole document            │ Graph edges + nodes       │
                          │                          │
Conflict resolution:      │ Conflict resolution:     │
Last-write-wins           │ CRDTs + causal ordering  │
                          │                          │
                          │ Query model:             │
                          │ Live, reactive GraphQL   │
                          └──────────────────────────┘
```

**What this means for you:**
- **Today**: Use taco-sync for apps with document-shaped data (notes, tasks, profiles)
- **Migration path**: Phase 2 will be backward-compatible. Documents will map to graph subgraphs.
- **Future**: Drop-in reactive queries, partial sync, and relational integrity.

---

## Quick Start

### 1. Install

```bash
npm install @thoughtful/taco-sync
# or
yarn add @thoughtful/taco-sync
# or
pnpm add @thoughtful/taco-sync
```

### 2. Initialize

```typescript
import { getTacoSyncEngine } from '@thoughtful/taco-sync';

const engine = getTacoSyncEngine(userId, deviceId);
await engine.init();
```

### 3. Read & Write

```typescript
// Write — automatically synced
engine.write('tasks', [{ id: 1, title: 'Build sync engine' }]);

// Read — instant, from local IndexedDB
const tasks = engine.read('tasks');

// Subscribe to changes
engine.onChange('tasks', (path, value) => {
  console.log('Tasks updated:', value);
});
```

### 4. Handle Conflicts

```typescript
engine.onStatusChange((state) => {
  if (state.status === 'conflict') {
    // Automatic merge with configurable strategy
    engine.resolveConflict('tasks', 'merge');
  }
});
```

See [examples/](examples/) for React, SolidJS, Vue, and Vanilla JS integrations.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│  Your Application                                           │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐         │
│  │   React/    │  │   SolidJS/  │  │    Vue/     │         │
│  │   Preact    │  │   Solid     │  │   Vanilla   │         │
│  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘         │
│         │                │                │                  │
│         └────────────────┼────────────────┘                  │
│                          │                                   │
│  ┌───────────────────────┴───────────────────────┐           │
│  │         TacoSyncEngine (WASM/TS)              │           │
│  │  ┌─────────────────────────────────────────┐  │           │
│  │  │         Document Graph (Phase 1)        │  │           │
│  │  │    units: { 'tasks': [...], ... }       │  │           │
│  │  └─────────────────────────────────────────┘  │           │
│  │                    │                          │           │
│  │  ┌─────────────────┴─────────────────┐      │           │
│  │  │    Delta Encoding (DiffEngine)      │      │           │
│  │  │    Only changed fields transmitted   │      │           │
│  │  └─────────────────────────────────────┘      │           │
│  │                    │                          │           │
│  │  ┌─────────────────┴─────────────────┐      │           │
│  │  │    Conflict Resolution (SyncEngine)  │      │           │
│  │  │    Three-way merge, multiple strategies│      │           │
│  │  └─────────────────────────────────────┘      │           │
│  └───────────────────────────────────────────────┘           │
│                          │                                   │
│  ┌───────────────────────┴───────────────────────┐           │
│  │         Storage Layer                         │           │
│  │  ┌─────────────┐  ┌─────────────────────────┐ │           │
│  │  │  IndexedDB │  │  Encrypted Blob (R2/S3) │ │           │
│  │  │  (local)   │  │  (cloud, E2E encrypted) │ │           │
│  │  └─────────────┘  └─────────────────────────┘ │           │
│  └───────────────────────────────────────────────┘           │
│                          │                                   │
│  ┌───────────────────────┴───────────────────────┐           │
│  │         Sync Protocol (HTTP/WebSocket)        │           │
│  │  POST /meta  → what changed?                   │           │
│  │  POST /pull  → download deltas                   │           │
│  │  POST /push  → upload changes                   │           │
│  │  POST /sub   → subscribe to queries (Phase 2) │           │
│  └───────────────────────────────────────────────┘           │
└─────────────────────────────────────────────────────────────┘
```

### Key Concepts

| Concept | Phase 1 (Today) | Phase 2 (Roadmap) |
|---------|-----------------|-------------------|
| **Unit** | Path-addressable JSON slice (e.g., `tasks`) | Graph node or edge with type |
| **Sync granularity** | Document units (whole object or delta) | Graph traversal (sync related nodes) |
| **Conflict resolution** | Three-way merge with strategies | CRDTs for commutative ops, causal ordering for sequential |
| **Query model** | Read path, reactive subscriptions | Live GraphQL with partial subscriptions |
| **Integrity** | Checksums, tombstones | Foreign key constraints, causal consistency |

---

## Comparison: Where taco-sync Fits

| Engine | Model | License | Self-Host | Graph/Rx |
|--------|-------|---------|-----------|----------|
| **taco-sync** (Phase 1) | Document units | Apache 2.0 | ✅ | ⚠️ (roadmap) |
| **taco-sync** (Phase 2) | Reactive graph | Apache 2.0 | ✅ | ✅ |
| Firebase Realtime | Document tree | Proprietary | ❌ | ⚠️ (limited) |

| PowerSync | Reactive SQL | BSL/Apache | ⚠️ (licensed) | ✅ (SQLite-based) |
| Supabase Realtime | Postgres CDC | Apache 2.0 | ✅ | ⚠️ (table-level) |
| Couchbase Lite | Document | Proprietary | ⚠️ (licensed) | ❌ |
| Automerge | CRDT document | MIT | ✅ | ❌ |
| Yjs | CRDT text/binary | MIT | ✅ | ❌ |

**Choose taco-sync if:**
- You want an open-source, community-governed sync primitive
- You're building in Rust/TypeScript and want WASM performance
- You need E2E encryption with self-hosted or S3-compatible storage
- You want to migrate from document → graph sync without switching engines

**Choose Yjs/Automerge if:**
- You're building collaborative text editing (taco-sync focuses on structured data)
- You want pure CRDTs without server coordination

---

## Technical Deep Dive

### WASM Primitives

For low-level control, use the Rust/WASM API directly:

```rust
use taco_sync::{DiffEngine, SyncEngine, ResolutionStrategy};

// Compute delta between two JSON values
let diff = DiffEngine::diff_json(&old_state, &new_state)?;
// Returns RFC 6902 JSON Patch

// Three-way merge with conflict detection
let engine = SyncEngine::new(ResolutionStrategy::Merge);
let result = engine.merge_json(&base, &local, &remote)?;
```

### Phase 2 Preview: Graph Types (WIP)

```rust
// Planned Phase 2 API
use taco_sync::graph::{GraphEngine, Node, Edge, Query};

let graph = GraphEngine::new();

// Define schema
graph.define_node::<User>();
graph.define_node::<Post>();
graph.define_edge::<Authored>();

// Reactive query: sync only current user's posts + comments
let subscription = graph.subscribe(Query::new()
  .node::<User>().where_eq("id", current_user_id)
  .edge::<Authored>().out()
  .node::<Post>()
  .edge::<Comment>().in()
  .watch());

// Changes to subscribed subgraph auto-sync
graph.on_change(subscription, |delta| {
  // Apply delta to local store
});
```

**Implementation notes:**
- Graph engine will layer atop existing document sync (migration, not replacement)
- Causal consistency via vector clocks (not wall-clock timestamps)
- Partial sync via query-defined subgraph materialization

---

## Development

### Building

```bash
git clone https://github.com/Thoughtful-App-Co/taco-sync.git
cd taco-sync/wasm/crates/taco-sync
wasm-pack build --profile wasm-release
```

### Testing

```bash
# Rust unit tests
cargo test

# TypeScript integration tests
pnpm test:run src/test/wasm-sync-*.test.ts

# Full validation
pnpm run validate
```

### Project Structure

```
taco-sync/
├── wasm/crates/taco-sync/    # Rust/WASM core
│   ├── src/lib.rs            # wasm_bindgen exports
│   ├── src/diff_engine.rs    # Delta encoding
│   ├── src/sync_engine.rs    # Three-way merge
│   └── src/graph.rs          # Phase 2: Graph engine (WIP)
├── src/lib/sync/             # TypeScript wrappers
│   ├── sync-engine.ts        # High-level API
│   ├── sync-storage.ts       # IDB persistence
│   └── sync-protocol.ts      # HTTP sync client
├── docs/
│   ├── core/SYNC_ARCHITECTURE.md
│   └── PHASE2_ROADMAP.md     # Graph sync design docs
└── examples/                 # React, SolidJS, Vue, Vanilla
```

---

## Roadmap

### Phase 1: Production-Ready Document Sync ✅
- [x] Delta encoding (only changed fields sync)
- [x] Three-way merge with configurable strategies
- [x] E2E encryption (AES-256-GCM)
- [x] Tombstone support (soft-delete prevents resurrection)
- [x] IndexedDB persistence with quota recovery
- [x] TypeScript/React/SolidJS/Vue bindings
- [ ] Spec documentation (v1.0 protocol freeze)
- [ ] Community server implementations (Go, Python)

### Phase 2: Graph-Based Reactive Sync 🚧
- [ ] Graph schema definition DSL
- [ ] Causal consistency (vector clocks)
- [ ] Partial sync (subscribe to query-defined subgraph)
- [ ] Live queries (reactive GraphQL subset)
- [ ] Foreign key integrity constraints
- [ ] CRDT foundation for commutative operations
- [ ] Migration path: document units → graph nodes

### Phase 3: Ecosystem 🌱
- [ ] Server implementations in multiple languages
- [ ] WebSocket transport (currently HTTP polling)
- [ ] Peer-to-peer sync (WebRTC)
- [ ] Admin dashboard
- [ ] Hosted cloud option (revenue to fund development)

---

## Contributing

We welcome contributors! Areas where help is needed:

- **Rust/WASM**: Diff engine optimization, graph engine implementation
- **TypeScript**: Framework bindings (Svelte, Angular), developer tooling
- **Documentation**: Protocol spec, API docs, tutorials
- **Server**: Alternative implementations (Go, Python, Deno)
- **Testing**: Edge case hunting, performance benchmarking

See [CONTRIBUTING.md](CONTRIBUTING.md) for:
- Code of Conduct
- Development setup
- Pull request process
- Commit message conventions

**No CLA required.** Your contributions remain your intellectual property, licensed to the project under Apache 2.0.

### Community

- 💬 [Discussions](https://github.com/Thoughtful-App-Co/TACo/discussions)
- 🐛 [Issues](https://github.com/Thoughtful-App-Co/TACo/issues)
- 📧 [team@thoughtfulapp.co](mailto:team@thoughtfulapp.co) (sponsors/commercial support)

---

## License

Apache License 2.0 — see [LICENSE](LICENSE)

```
Copyright 2026 Thoughtful App Co. and contributors

Licensed under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License.
You may obtain a copy of the License at

    http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software
distributed under the License is distributed on an "AS IS" BASIS,
WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
See the License for the specific language governing permissions and
limitations under the License.
```

**Commercial support** available from Thoughtful App Co. for enterprise users needing SLAs, custom development, or migration assistance.

---

## Acknowledgments

Inspired by the work of:
- [Automerge](https://automerge.org/) — CRDT research and implementation
- [Yjs](https://yjs.dev/) — collaborative editing primitives
- [RFC 6902](https://tools.ietf.org/html/rfc6902) — JSON Patch standard

---

*Built with ❤️ by the TACo team and contributors.*
