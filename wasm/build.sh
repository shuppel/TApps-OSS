#!/bin/bash

# Build script for TACo WASM library
# Usage: ./build.sh [OPTIONS]
#
# Options:
#   --dev              Build in development mode (no optimizations)
#   --no-wasm-opt      Skip wasm-opt optimization (release builds only)
#   --wasm-opt-level   Optimization level: O1, O2, O3, O4, Os, Oz (default: Oz)
#   --clean            Clean previous builds before building
#   --help             Show this help message

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# Default settings
DEV_MODE=false
WASM_OPT_ENABLED=true
WASM_OPT_LEVEL="Oz"
CLEAN_BUILD=false

# Show help
show_help() {
    head -n 12 "$0" | tail -n 10 | sed 's/^# //'
    exit 0
}

# Parse arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        --dev)
            DEV_MODE=true
            WASM_OPT_ENABLED=false
            shift
            ;;
        --no-wasm-opt)
            WASM_OPT_ENABLED=false
            shift
            ;;
        --wasm-opt-level)
            WASM_OPT_LEVEL="$2"
            shift 2
            ;;
        --clean)
            CLEAN_BUILD=true
            shift
            ;;
        --help)
            show_help
            ;;
        *)
            echo -e "${RED}Unknown option: $1${NC}"
            echo "Run with --help for usage information"
            exit 1
            ;;
    esac
done

# Print build mode info
if [ "$DEV_MODE" = true ]; then
    echo -e "${YELLOW}Building in DEVELOPMENT mode (no optimizations)${NC}"
else
    echo -e "${GREEN}Building in RELEASE mode${NC}"
    if [ "$WASM_OPT_ENABLED" = true ]; then
        echo -e "${CYAN}  wasm-opt: enabled (level: -${WASM_OPT_LEVEL})${NC}"
    else
        echo -e "${YELLOW}  wasm-opt: disabled${NC}"
    fi
fi

# Check for required tools
check_tool() {
    if ! command -v "$1" &> /dev/null; then
        echo -e "${RED}Error: $1 is not installed${NC}"
        exit 1
    fi
}

# Check for wasm-opt (optional but recommended for release)
check_wasm_opt() {
    if command -v wasm-opt &> /dev/null; then
        echo -e "${GREEN}  wasm-opt: found ($(wasm-opt --version | head -n1))${NC}"
        return 0
    else
        echo -e "${YELLOW}  wasm-opt: not found (install binaryen for additional optimizations)${NC}"
        echo -e "${YELLOW}    Debian/Ubuntu: sudo apt-get install binaryen${NC}"
        echo -e "${YELLOW}    macOS: brew install binaryen${NC}"
        echo -e "${YELLOW}    Or download from: https://github.com/WebAssembly/binaryen/releases${NC}"
        return 1
    fi
}

echo ""
echo "Checking dependencies..."
check_tool cargo
check_tool wasm-pack
check_tool wasm-bindgen

# Check for a C compiler (gcc preferred on Linux, clang on macOS)
if command -v gcc &> /dev/null; then
    echo -e "${GREEN}  gcc: found ($(gcc --version | head -n1))${NC}"
elif command -v clang &> /dev/null; then
    echo -e "${GREEN}  clang: found ($(clang --version | head -n1))${NC}"
else
    echo -e "${RED}Error: No C compiler found (gcc or clang required for dependencies)${NC}"
    exit 1
fi

if [ "$WASM_OPT_ENABLED" = true ] && [ "$DEV_MODE" = false ]; then
    if ! check_wasm_opt; then
        echo ""
        echo -e "${YELLOW}Warning: wasm-opt not found. Continuing without additional optimization.${NC}"
        WASM_OPT_ENABLED=false
    fi
fi

# Clean previous builds if requested
if [ "$CLEAN_BUILD" = true ]; then
    echo ""
    echo "Cleaning previous builds..."
    rm -rf pkg/
    cargo clean
fi

# Build each crate
CRATES=(
    "taco-core"
    "taco-text"
    "taco-compress"
    "taco-pdf"
    "taco-search"
    "taco-sync"
)

# Create pkg directory if it doesn't exist
mkdir -p pkg

# Track total sizes for summary
declare -A SIZE_BEFORE
declare -A SIZE_AFTER

# Get file size in bytes
get_size_bytes() {
    if [[ "$OSTYPE" == "darwin"* ]]; then
        # macOS
        stat -f%z "$1" 2>/dev/null || echo "0"
    else
        # Linux
        stat -c%s "$1" 2>/dev/null || echo "0"
    fi
}

# Get human-readable size
get_size_human() {
    du -h "$1" 2>/dev/null | cut -f1 || echo "0B"
}

# Optimize WASM file with wasm-opt
optimize_wasm() {
    local input_file="$1"
    local output_file="$2"
    local crate="$3"
    
    if [ "$WASM_OPT_ENABLED" = false ] || [ "$DEV_MODE" = true ]; then
        return 0
    fi
    
    local size_before size_after
    size_before=$(get_size_bytes "$input_file")
    SIZE_BEFORE[$crate]=$size_before
    
    echo -e "${BLUE}  Optimizing ${crate}_bg.wasm with wasm-opt -${WASM_OPT_LEVEL}...${NC}"
    
    # Run wasm-opt with aggressive optimizations
    # -O4 is maximum optimization, -Oz optimizes for size
    # Enable bulk memory and mutable globals for modern browsers
    if wasm-opt -${WASM_OPT_LEVEL} \
        --enable-bulk-memory \
        --enable-mutable-globals \
        --strip-debug \
        --strip-producers \
        --strip-target-features \
        "$input_file" \
        -o "$output_file" 2>/dev/null; then
        
        size_after=$(get_size_bytes "$output_file")
        SIZE_AFTER[$crate]=$size_after
        
        # Calculate savings
        if [ "$size_before" -gt 0 ] && [ "$size_after" -gt 0 ]; then
            local savings=$((size_before - size_after))
            local percent=$((savings * 100 / size_before))
            local savings_human
            
            # Format savings
            if [ "$savings" -gt 1048576 ]; then
                savings_human="$(echo "scale=2; $savings/1048576" | bc 2>/dev/null || echo "$((savings/1048576))")MB"
            elif [ "$savings" -gt 1024 ]; then
                savings_human="$(echo "scale=1; $savings/1024" | bc 2>/dev/null || echo "$((savings/1024))")KB"
            else
                savings_human="${savings}B"
            fi
            
            echo -e "${GREEN}    ✓ Saved ${savings_human} (${percent}%)${NC}"
        fi
        
        # Replace original with optimized
        mv "$output_file" "$input_file"
        return 0
    else
        echo -e "${YELLOW}    ⚠ wasm-opt failed for ${crate}, using unoptimized build${NC}"
        rm -f "$output_file"
        SIZE_AFTER[$crate]=$size_before
        return 1
    fi
}

# Build function
build_crate() {
    local crate=$1
    echo ""
    echo -e "${GREEN}Building ${crate}...${NC}"
    
    local out_dir="pkg/${crate}"
    local wasm_file="${out_dir}/${crate}_bg.wasm"
    local opt_temp="${out_dir}/${crate}_bg.wasm.opt"
    
    # Export CC for C dependencies (zstd-sys, etc.) that need a C compiler.
    # Prefer gcc on Fedora/Linux systems; clang on macOS.
    if command -v gcc &> /dev/null; then
        export CC=gcc
    elif command -v clang &> /dev/null; then
        export CC=clang
    fi
    
    local build_status=0
    
    if [ "$DEV_MODE" = true ]; then
        wasm-pack build --dev --target web --out-dir "$out_dir" "crates/${crate}" || build_status=1
    else
        # Release build with wasm-release profile (maximum size optimization)
        # Note: LTO disabled via RUSTFLAGS because it conflicts with rlib crate-type
        # (workspace deps need rlib, but LTO only works with cdylib/executable).
        # LTO is still applied via wasm-opt and wasm-pack profile settings.
        RUSTFLAGS="-C opt-level=z -C codegen-units=1" \
        wasm-pack build --release --target web --out-dir "$out_dir" "crates/${crate}" || build_status=1
    fi
    
    if [ $build_status -ne 0 ]; then
        echo -e "${RED}  ✗ ${crate} build failed${NC}"
        return 1
    fi
    
    # Optimize with wasm-opt (release mode only)
    if [ "$DEV_MODE" = false ] && [ -f "$wasm_file" ]; then
        optimize_wasm "$wasm_file" "$opt_temp" "$crate"
    fi
    
    # Create index.js for clean imports
    if [ -f "${out_dir}/${crate}.js" ]; then
        cat > "${out_dir}/index.js" << EOF
import * as wasm from "./${crate}.js";
export default wasm;
export * from "./${crate}.js";
EOF
    fi
    
    echo -e "${GREEN}  ✓ ${crate} built successfully${NC}"
}

# Build all crates
echo ""
echo "Building crates..."
BUILD_ERRORS=0
for crate in "${CRATES[@]}"; do
    build_crate "$crate" || {
        echo -e "${YELLOW}  ⚠ ${crate} build failed — continuing with remaining crates${NC}"
        BUILD_ERRORS=$((BUILD_ERRORS + 1))
    }
done

if [ $BUILD_ERRORS -gt 0 ]; then
    echo ""
    echo -e "${YELLOW}Warning: $BUILD_ERRORS crate(s) failed to build${NC}"
    echo -e "${YELLOW}Skipped crates will use JavaScript fallbacks${NC}"
fi

# Generate combined TypeScript definitions
echo ""
echo "Generating TypeScript definitions..."
cat > pkg/index.d.ts << 'EOF'
/**
 * TACo WASM Library
 * 
 * A collection of high-performance WASM modules for:
 * - Core utilities and types
 * - Text processing (tokenization, TF-IDF, similarity)
 * - Compression (zstd, brotli, gzip)
 * - PDF text extraction
 * - Full-text search
 * - Data synchronization and diff/patch
 */

export * from './taco_core/taco_core';
export * from './taco_text/taco_text';
export * from './taco_compress/taco_compress';
export * from './taco_pdf/taco_pdf';
export * from './taco_search/taco_search';
export * from './taco_sync/taco_sync';
EOF

# Create a combined index.js for convenience
cat > pkg/index.js << 'EOF'
/**
 * TACo WASM Library
 */

export * from './taco_core/taco_core.js';
export * from './taco_text/taco_text.js';
export * from './taco_compress/taco_compress.js';
export * from './taco_pdf/taco_pdf.js';
export * from './taco_search/taco_search.js';
export * from './taco_sync/taco_sync.js';
EOF

# Create README in pkg
cat > pkg/README.md << 'EOF'
# TACo WASM Library

High-performance WebAssembly modules for the TACo application suite.

## Modules

- **taco-core**: Core types, error handling, and utilities
- **taco-text**: Text processing, tokenization, TF-IDF, similarity metrics
- **taco-compress**: Data compression (zstd, brotli, gzip)
- **taco-pdf**: PDF text extraction
- **taco-search**: Full-text search engine
- **taco-sync**: Data synchronization, diff/patch, conflict resolution

## Usage

```javascript
// Import specific modules
import { TextProcessor } from '@taco/wasm/text';
import { Validator } from '@taco/wasm/validate';
import { SearchIndex } from '@taco/wasm/search';

// Use the modules
const processor = new TextProcessor();
const keywords = processor.extractKeywords("Your text here", 10);
```

See the main README for detailed documentation.
EOF

# Calculate and display sizes
echo ""
echo -e "${GREEN}═══════════════════════════════════════════════════════════${NC}"
echo -e "${GREEN}                    BUILD COMPLETE${NC}"
echo -e "${GREEN}═══════════════════════════════════════════════════════════${NC}"
echo ""

# Calculate total sizes
total_before=0
total_after=0

printf "${CYAN}%-20s %12s %12s %10s${NC}\n" "Crate" "Before" "After" "Savings"
echo "───────────────────────────────────────────────────────────"

for crate in "${CRATES[@]}"; do
    wasm_file="pkg/${crate}/${crate}_bg.wasm"
    if [ -f "$wasm_file" ]; then
        size_human=$(get_size_human "$wasm_file")
        
        if [ "$DEV_MODE" = false ] && [ -n "${SIZE_BEFORE[$crate]}" ] && [ -n "${SIZE_AFTER[$crate]}" ]; then
            before_human=$(numfmt --to=iec "${SIZE_BEFORE[$crate]}" 2>/dev/null || echo "${SIZE_BEFORE[$crate]}B")
            
            if [ "${SIZE_BEFORE[$crate]}" -gt 0 ]; then
                savings=$((SIZE_BEFORE[$crate] - SIZE_AFTER[$crate]))
                percent=$((savings * 100 / SIZE_BEFORE[$crate]))
                
                total_before=$((total_before + SIZE_BEFORE[$crate]))
                total_after=$((total_after + SIZE_AFTER[$crate]))
                
                printf "%-20s %12s %12s %9d%%\n" \
                    "$crate" \
                    "$before_human" \
                    "$size_human" \
                    "$percent"
            else
                printf "%-20s %12s %12s %10s\n" "$crate" "-" "$size_human" "-"
            fi
        else
            printf "%-20s %12s %12s %10s\n" "$crate" "-" "$size_human" "-"
        fi
    fi
done

echo "───────────────────────────────────────────────────────────"

# Show total savings if we have optimization data
if [ "$DEV_MODE" = false ] && [ "$WASM_OPT_ENABLED" = true ] && [ $total_before -gt 0 ]; then
    total_savings=$((total_before - total_after))
    total_percent=$((total_savings * 100 / total_before))
    
    total_before_human=$(numfmt --to=iec $total_before 2>/dev/null || echo "${total_before}B")
    total_after_human=$(numfmt --to=iec $total_after 2>/dev/null || echo "${total_after}B")
    total_savings_human=$(numfmt --to=iec $total_savings 2>/dev/null || echo "${total_savings}B")
    
    printf "${GREEN}%-20s %12s %12s %9d%%${NC}\n" \
        "TOTAL" \
        "$total_before_human" \
        "$total_after_human" \
        "$total_percent"
    echo ""
    echo -e "${GREEN}Total size reduction: ${total_savings_human} (${total_percent}%)${NC}"
fi

echo ""
echo -e "Output directory: ${CYAN}pkg/${NC}"
echo ""

if [ "$DEV_MODE" = true ]; then
    echo -e "${YELLOW}Note: Development build - no optimizations applied.${NC}"
    echo -e "      Run without --dev for optimized release build."
else
    if [ "$WASM_OPT_ENABLED" = true ]; then
        echo -e "${GREEN}Optimizations applied:${NC}"
        echo "  - Rust: opt-level=z, codegen-units=1"
        echo "  - wasm-opt: -${WASM_OPT_LEVEL} --enable-bulk-memory --enable-mutable-globals"
    else
        echo -e "${YELLOW}Note: wasm-opt optimizations skipped.${NC}"
        echo -e "      Install binaryen for additional ~10-30% size reduction."
    fi
fi

echo ""
echo "To test in a browser:"
echo "  cd pkg/<crate-name> && python3 -m http.server 8000"
echo ""
