# TACo WASM Library

High-performance WebAssembly modules for the TACo application suite, written in Rust.

## Overview

This workspace provides a collection of WASM modules designed to offload CPU-intensive operations from JavaScript to Rust, providing better performance and reliability for:

- Text processing and analysis
- Data compression
- PDF text extraction
- Full-text search
- Data synchronization

## Architecture

The WASM library is organized into focused crates:

| Crate | Purpose | Size (gzipped) |
|-------|---------|----------------|
| `taco-core` | Core types, errors, utilities | ~15KB |
| `taco-text` | Tokenization, TF-IDF, similarity | ~45KB |
| `taco-compress` | zstd, brotli, gzip compression | ~50KB |
| `taco-pdf` | PDF text extraction | ~80KB |
| `taco-search` | Full-text search engine | ~35KB |
| `taco-sync` | Diff/patch, conflict resolution | ~30KB |

## Quick Start

### Building

```bash
# Install dependencies
npm install

# Build all crates (release mode)
npm run build

# Build in development mode
npm run build:dev

# Clean and rebuild
npm run clean && npm run build
```

### Testing

```bash
# Run tests in headless Chrome
npm test

# Run tests in Node.js
npm run test:node
```

## Usage Examples

### Text Processing

```javascript
import { TextProcessor, TextUtils } from '@taco/wasm/text';

// Initialize processor
const processor = new TextProcessor();

// Extract keywords
const keywords = processor.extractKeywords(
  "Machine learning is transforming how we build software applications",
  5
);
// Returns: [{ term: "machine", score: 0.25, frequency: 1 }, ...]

// Calculate similarity between two texts
const similarity = TextUtils.calculateSimilarity(
  "machine learning algorithms",
  "deep learning models",
  "cosine"
);

// Tokenize text
const tokens = processor.tokenize("Hello, world!");
// Returns: [{ text: "hello", position: 0 }, { text: "world", position: 1 }]
```

### Compression

```javascript
import { Compressor, CompressionUtils, CompressionAlgorithm } from '@taco/wasm/compress';

// Create compressor with specific algorithm
const compressor = Compressor.withOptions(CompressionAlgorithm.Zstd, 3);

// Compress data
const text = "Large text content to compress...";
const compressed = compressor.compress(new TextEncoder().encode(text));

// Decompress
const decompressed = compressor.decompress(compressed);
const restored = new TextDecoder().decode(decompressed);

// String compression with base64 output
const compressedB64 = CompressionUtils.compressString(
  text, 
  CompressionAlgorithm.Brotli, 
  6
);

const restored = CompressionUtils.decompressString(
  compressedB64, 
  CompressionAlgorithm.Brotli
);
```

### PDF Extraction

```javascript
import { PdfExtractor, PdfUtils } from '@taco/wasm/pdf';

// Create extractor
const extractor = new PdfExtractor();

// Set options
extractor.maxPages = 10;

// Extract from ArrayBuffer
const pdfBuffer = await fetch('document.pdf').then(r => r.arrayBuffer());
const pdfBytes = new Uint8Array(pdfBuffer);

const result = extractor.extractText(pdfBytes);

if (result.success) {
  console.log("Full text:", result.text);
  console.log("Pages:", result.pages.length);
  console.log("Metadata:", result.metadata);
}

// Extract specific pages
const pageResult = extractor.extractPages(pdfBytes, [1, 3, 5]);

// Check if data is valid PDF
const isValid = PdfUtils.isValidPdf(pdfBytes);
```

### Search

```javascript
import { SearchIndex, QueryBuilder } from '@taco/wasm/search';

// Create search index
const index = new SearchIndex();

// Add documents
index.addDocument("1", "Introduction to Rust", "Rust is a systems programming language...");
index.addDocument("2", "WebAssembly Basics", "WebAssembly allows running code at native speed...");
index.addDocumentWithFields("3", "Title", "Content", { category: "tech", tags: "rust,wasm" });

// Simple search
const results = index.search("rust programming", 10);
// Returns: [{ documentId: "1", score: 2.5, highlights: ["rust"] }, ...]

// Structured queries
const query = QueryBuilder.and([
  QueryBuilder.term("rust", "content"),
  QueryBuilder.term("webassembly", "content")
]);

const results = index.searchQuery(query, 10);

// Fuzzy search
const fuzzyQuery = QueryBuilder.fuzzy("programing", 2, "content");
const results = index.searchQuery(fuzzyQuery, 10);
```

### Data Synchronization

```javascript
import { DiffEngine, SyncEngine, ResolutionStrategy, SyncUtils } from '@taco/wasm/sync';

// Calculate diff between two objects
const oldData = { name: "John", age: 30, city: "NYC" };
const newData = { name: "John", age: 31, city: "NYC", country: "USA" };

const diff = DiffEngine.diff(oldData, newData);
// Returns: { ops: [...], additions: 1, removals: 0, modifications: 1 }

// Apply diff to original
const patched = DiffEngine.patch(oldData, diff);

// Three-way merge with conflict resolution
const base = { name: "John", age: 30 };
const local = { name: "John", age: 31 };  // Local change
const remote = { name: "Jane", age: 30 };  // Remote change

const syncEngine = new SyncEngine(ResolutionStrategy.Merge);
const result = syncEngine.merge(base, local, remote);

if (result.status === "success") {
  console.log("Merged:", result);
  // { name: "Jane", age: 31 }
} else {
  console.log("Error:", result.error);
}

// Detect conflicts
const conflicts = syncEngine.detectConflicts(base, local, remote);
// [{ path: "name", type: "concurrentModification", ... }]

// Generate sync ID
const syncId = SyncUtils.generateSyncId();
```

## Crate Documentation

### taco-core

Core types and utilities shared across all crates:

- `VersionInfo`: Version management
- `TacoError`: Error types
- `TimestampUtils`: Unix timestamp utilities
- `JsUtils`: JavaScript interop helpers

### taco-text

Text processing and analysis:

- `TextProcessor`: Main text processing interface
- `Tokenizer`: Word/sentence tokenization
- `KeywordExtractor`: TF-IDF based keyword extraction
- `TfidfVectorizer`: Document vectorization
- `SimilarityCalculator`: Jaccard, Cosine, Dice, Overlap, Levenshtein

### taco-compress

Data compression:

- `Compressor`: Main compression interface
- `CompressionAlgorithm.Zstd`: Fast compression with good ratio
- `CompressionAlgorithm.Brotli`: Maximum compression
- `CompressionAlgorithm.Gzip`: Widely compatible
- `CompressionUtils`: String compression helpers

### taco-pdf

PDF text extraction:

- `PdfExtractor`: Main extraction interface
- Extract text from specific pages or all pages
- Metadata extraction (title, author, etc.)
- Multi-page document support

### taco-search

Full-text search:

- `SearchIndex`: Inverted index for fast search
- `QueryBuilder`: Structured query construction
- Query types: Term, Phrase, Prefix, AND, OR, NOT, Fuzzy
- TF-IDF relevance scoring

### taco-sync

Data synchronization:

- `DiffEngine`: JSON diff/patch operations
- `SyncEngine`: Three-way merge with conflict resolution
- `ResolutionStrategy`: LocalWins, RemoteWins, Merge, Timestamp, Manual
- `SyncUtils`: Hashing, ID generation

## Performance

All modules are optimized for WebAssembly:

- Zero-cost abstractions from Rust
- Minimal memory allocations
- Efficient string handling
- SIMD where supported
- Lazy loading of modules

## Development

### Project Structure

```
wasm/
├── Cargo.toml          # Workspace configuration
├── package.json        # NPM package config
├── build.sh            # Build script
├── README.md           # This file
└── crates/
    ├── taco-core/
    │   ├── Cargo.toml
    │   └── src/lib.rs
    ├── taco-text/
    │   ├── Cargo.toml
    │   └── src/
    │       ├── lib.rs
    │       ├── keywords.rs
    │       └── similarity.rs
    ├── taco-compress/
    │   ├── Cargo.toml
    │   └── src/lib.rs
    ├── taco-pdf/
    │   ├── Cargo.toml
    │   └── src/lib.rs
    ├── taco-search/
    │   ├── Cargo.toml
    │   └── src/lib.rs
    └── taco-sync/
        ├── Cargo.toml
        └── src/lib.rs
```

### Adding a New Crate

1. Create directory `crates/taco-newcrate/`
2. Add `Cargo.toml` with dependencies
3. Add `src/lib.rs` with wasm-bindgen exports
4. Add to workspace `Cargo.toml` members list
5. Update `build.sh` to include the new crate
6. Add export to `package.json`

### Testing

Each crate includes unit tests:

```rust
#[cfg(test)]
mod tests {
    use super::*;
    
    #[test]
    fn test_feature() {
        // Test code
    }
}
```

Run with: `cargo test` or `wasm-pack test --headless --chrome`

## Browser Support

- Chrome 80+
- Firefox 78+
- Safari 14+
- Edge 80+

Requires WebAssembly support and ES6 modules.

## License

MIT OR Apache-2.0

## Contributing

See the main TACo repository for contribution guidelines.