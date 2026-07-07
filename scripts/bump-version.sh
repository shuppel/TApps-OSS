#!/bin/bash
# =============================================================================
# TACo Version Bump Script
# =============================================================================
# Bumps version number and creates git tag
#
# Usage:
#   ./scripts/bump-version.sh [major|minor|patch]
#
# Examples:
#   ./scripts/bump-version.sh patch    # 1.0.0 -> 1.0.1
#   ./scripts/bump-version.sh minor    # 1.0.0 -> 1.1.0
#   ./scripts/bump-version.sh major    # 1.0.0 -> 2.0.0
#
# This will:
#   1. Read current version from VERSION file
#   2. Increment specified part
#   3. Update VERSION file
#   4. Update src/lib/version.ts
#   5. Commit changes
#   6. Create git tag
#   7. Push to origin
# =============================================================================

set -e

BUMP_TYPE=${1:-patch}

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

print_error() { echo -e "${RED}❌ $1${NC}"; }
print_success() { echo -e "${GREEN}✅ $1${NC}"; }
print_info() { echo -e "${BLUE}ℹ️  $1${NC}"; }
print_warning() { echo -e "${YELLOW}⚠️  $1${NC}"; }

# Validate bump type
if [[ ! "$BUMP_TYPE" =~ ^(major|minor|patch)$ ]]; then
    print_error "Invalid bump type: $BUMP_TYPE"
    echo "Usage: $0 [major|minor|patch]"
    exit 1
fi

# Check for VERSION file
if [ ! -f "VERSION" ]; then
    print_error "VERSION file not found"
    exit 1
fi

# Read current version
CURRENT_VERSION=$(cat VERSION | tr -d '[:space:]')
print_info "Current version: $CURRENT_VERSION"

# Parse version
MAJOR=$(echo "$CURRENT_VERSION" | cut -d. -f1)
MINOR=$(echo "$CURRENT_VERSION" | cut -d. -f2)
PATCH=$(echo "$CURRENT_VERSION" | cut -d. -f3)

# Bump version
case $BUMP_TYPE in
    major)
        MAJOR=$((MAJOR + 1))
        MINOR=0
        PATCH=0
        ;;
    minor)
        MINOR=$((MINOR + 1))
        PATCH=0
        ;;
    patch)
        PATCH=$((PATCH + 1))
        ;;
esac

NEW_VERSION="$MAJOR.$MINOR.$PATCH"
print_info "New version: $NEW_VERSION"

# Confirm
read -p "Create version $NEW_VERSION? (y/N): " confirm
if [[ ! "$confirm" =~ ^[Yy]$ ]]; then
    print_warning "Cancelled"
    exit 0
fi

# Update VERSION file
echo "$NEW_VERSION" > VERSION
print_success "Updated VERSION file"

# Update src/lib/version.ts
if [ -f "src/lib/version.ts" ]; then
    sed -i "s/export const VERSION = '.*';/export const VERSION = '$NEW_VERSION';/" src/lib/version.ts
    print_success "Updated src/lib/version.ts"
fi

# Update package.json version
if [ -f "package.json" ]; then
    npm version "$NEW_VERSION" --no-git-tag-version 2>/dev/null || true
    print_success "Updated package.json"
fi

# Stage changes
git add VERSION src/lib/version.ts package.json 2>/dev/null || true

# Commit
git commit -m "chore(release): bump version to $NEW_VERSION"
print_success "Created commit"

# Create tag
git tag -a "v$NEW_VERSION" -m "Release v$NEW_VERSION"
print_success "Created git tag v$NEW_VERSION"

# Push
read -p "Push to origin? (y/N): " push_confirm
if [[ "$push_confirm" =~ ^[Yy]$ ]]; then
    git push origin main
    git push origin "v$NEW_VERSION"
    print_success "Pushed version $NEW_VERSION"
else
    print_warning "Changes committed locally but not pushed"
    print_info "Run 'git push origin main && git push origin v$NEW_VERSION' when ready"
fi

echo ""
print_success "Version bump complete!"
echo ""
echo "Next steps:"
echo "  1. Update CHANGELOG.md with release notes"
echo "  2. Create GitHub Release (if not auto-created)"
echo "  3. Deploy to production"
