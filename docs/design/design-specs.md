# TACo Mobile Design Specification

**Version:** 1.0  
**Last Updated:** January 2026  
**Status:** Living Document

---

## Table of Contents

1. [Overview](#overview)
2. [Design Philosophy](#design-philosophy)
3. [Spacing System](#spacing-system)
4. [Color System](#color-system)
5. [Typography](#typography)
6. [Component Dimensions](#component-dimensions)
7. [Responsive Behavior](#responsive-behavior)
8. [Accessibility Guidelines](#accessibility-guidelines)
9. [Usage Examples](#usage-examples)
10. [Migration Guide](#migration-guide)

---

## Overview

This document defines the **mobile design system** for the TACo Tenure application. All tokens were extracted from a comprehensive audit of the existing codebase (January 2026) to standardize design patterns and eliminate inconsistencies.

### Goals

1. **Consistency** - Eliminate magic numbers and ad-hoc values
2. **Maintainability** - Centralize design decisions in one source of truth
3. **Accessibility** - Meet WCAG 2.1 AA guidelines for mobile
4. **Scalability** - Support future apps (Tempo, PaperTrail, Nurture)
5. **Developer Experience** - TypeScript types + clear semantic naming

### Token Location

All design tokens are defined in:

```
src/theme/mobile-tokens.ts
```

---

## Design Philosophy

### Mobile-First Approach

All designs start with mobile constraints, then progressively enhance for larger viewports:

```tsx
// ❌ DON'T: Desktop-first with mobile as afterthought
padding: isDesktop() ? '32px' : '16px';

// ✅ DO: Mobile-first with desktop enhancement
padding: isMobile()
  ? mobileTokens.spacing.containerPadding.mobile
  : mobileTokens.spacing.containerPadding.desktop;
```

### 8px Base Unit

All spacing derives from an **8px base unit** for mathematical harmony:

```
4px  = 0.5× base
8px  = 1× base
12px = 1.5× base
16px = 2× base
24px = 3× base
32px = 4× base
48px = 6× base
```

**Rationale:** 8px is divisible, scales well, and aligns with iOS/Android design systems.

### Semantic Over Arbitrary

Use **semantic tokens** (what it means) over **scale tokens** (what it is):

```tsx
// ❌ AVOID: Scale tokens require mental mapping
padding: mobileTokens.spacing.lg;

// ✅ PREFER: Semantic tokens communicate intent
padding: mobileTokens.spacing.containerPadding.mobile;
```

---

## Spacing System

### Scale Tokens

| Token         | Value | Use Case                  |
| ------------- | ----- | ------------------------- |
| `spacing.xs`  | 4px   | Micro spacing, tight gaps |
| `spacing.sm`  | 8px   | Related elements          |
| `spacing.md`  | 12px  | Standard UI spacing       |
| `spacing.lg`  | 16px  | Section spacing           |
| `spacing.xl`  | 24px  | Major sections            |
| `spacing.2xl` | 32px  | Large section breaks      |
| `spacing.3xl` | 48px  | Extra large spacing       |

### Semantic Tokens

| Token                      | Mobile | Desktop | Use Case                   |
| -------------------------- | ------ | ------- | -------------------------- |
| `spacing.containerPadding` | 16px   | 32px    | Page container padding     |
| `spacing.sectionGap`       | 24px   | 32px    | Gap between major sections |
| `spacing.cardPadding`      | 16px   | 24px    | Internal card padding      |

### Migration Rules

| Old Value | New Token           | Rationale              |
| --------- | ------------------- | ---------------------- |
| `6px`     | `spacing.sm` (8px)  | Standardize to scale   |
| `10px`    | `spacing.md` (12px) | Eliminate half-step    |
| `14px`    | `spacing.lg` (16px) | Use defined scale      |
| `20px`    | `spacing.xl` (24px) | Standardize large gaps |

---

## Color System

### Opacity Scale

Standardized RGBA opacity values for layering light-on-dark surfaces:

| Token                  | Value | Use Case                      |
| ---------------------- | ----- | ----------------------------- |
| `opacity.subtle`       | 0.03  | Barely visible backgrounds    |
| `opacity.light`        | 0.05  | Light surface lift            |
| `opacity.medium`       | 0.08  | Medium surfaces, hover states |
| `opacity.standard`     | 0.1   | Standard overlays             |
| `opacity.border`       | 0.12  | Border opacity                |
| `opacity.statusBg`     | 0.15  | Status badge backgrounds      |
| `opacity.statusBorder` | 0.3   | Status badge borders          |

### Surface Colors

Pre-composed RGBA surfaces for consistent layering:

```tsx
import { mobileTokens } from '@/theme/mobile-tokens';

const styles = {
  // Subtle card background
  background: mobileTokens.surfaces.subtle, // rgba(255, 255, 255, 0.03)

  // Light card lift
  backgroundLift: mobileTokens.surfaces.light, // rgba(255, 255, 255, 0.05)

  // Hover state
  backgroundHover: mobileTokens.surfaces.medium, // rgba(255, 255, 255, 0.08)
};
```

### Border Colors

```tsx
// Light borders (most common)
border: `1px solid ${mobileTokens.borders.light}`; // rgba(255, 255, 255, 0.08)

// Standard borders (mobile emphasis)
border: `1px solid ${mobileTokens.borders.standard}`; // rgba(255, 255, 255, 0.12)

// Theme-aware grey border
border: `1px solid ${mobileTokens.borders.grey}`; // #374151
```

### Color Best Practices

1. **Never hardcode RGBA values** - Use opacity tokens
2. **Use surface presets** for common backgrounds
3. **Prefer semantic status colors** from theme (success, error, etc.)
4. **Test contrast ratios** - Aim for 4.5:1 minimum (WCAG AA)

---

## Typography

### Font Families

| Token           | Value                                  | Use Case                     |
| --------------- | -------------------------------------- | ---------------------------- |
| `fonts.heading` | 'Playfair Display', Georgia, serif     | Page titles, section headers |
| `fonts.body`    | 'Space Grotesk', system-ui, sans-serif | Body text, UI elements       |
| `fonts.mono`    | 'SF Mono', Monaco, monospace           | Code, data (future)          |

**Rationale:**

- **Playfair Display:** Elegant serif for brand personality and hierarchy
- **Space Grotesk:** Modern sans-serif with excellent legibility
- **System fallbacks:** Performance + native feel

### Font Size Scale

| Token           | Value | Mobile Use Case     | Desktop Use Case            |
| --------------- | ----- | ------------------- | --------------------------- |
| `fontSize.xs`   | 11px  | Badges, stats       | Micro text                  |
| `fontSize.sm`   | 12px  | Captions            | Small labels                |
| `fontSize.base` | 14px  | Body text           | Body text                   |
| `fontSize.md`   | 15px  | Comfortable reading | Descriptions                |
| `fontSize.lg`   | 18px  | Section headers     | Subheadings                 |
| `fontSize.xl`   | 20px  | Large headers       | Section headers             |
| `fontSize.2xl`  | 24px  | Major headers       | Major headers               |
| `fontSize.3xl`  | 28px  | **Mobile hero**     | Large hero                  |
| `fontSize.4xl`  | 32px  | —                   | **Desktop section headers** |
| `fontSize.5xl`  | 48px  | —                   | **Desktop hero**            |

### Responsive Font Sizes

Use semantic responsive tokens for automatic scaling:

```tsx
// Page Title - scales 24px → 32px → 48px
fontSize: isMobile()
  ? mobileTokens.fontSize.pageTitle.mobile
  : isTablet()
    ? mobileTokens.fontSize.pageTitle.tablet
    : mobileTokens.fontSize.pageTitle.desktop;

// Section Title - scales 18px → 20px → 24px
fontSize: isMobile()
  ? mobileTokens.fontSize.sectionTitle.mobile
  : isTablet()
    ? mobileTokens.fontSize.sectionTitle.tablet
    : mobileTokens.fontSize.sectionTitle.desktop;
```

### Font Weights

| Token                 | Value | Use Case            |
| --------------------- | ----- | ------------------- |
| `fontWeight.normal`   | 400   | Regular body text   |
| `fontWeight.medium`   | 500   | Medium emphasis     |
| `fontWeight.semibold` | 600   | Subheadings, labels |
| `fontWeight.bold`     | 700   | Bold headings       |

### Line Heights

| Token                | Value | Use Case                          |
| -------------------- | ----- | --------------------------------- |
| `lineHeight.tight`   | 1     | Stat values, single-line headings |
| `lineHeight.snug`    | 1.25  | Multi-line headings               |
| `lineHeight.normal`  | 1.5   | Body text (default)               |
| `lineHeight.relaxed` | 1.6   | Comfortable long-form reading     |

### Typography Best Practices

1. **Always pair font family + size + weight**
2. **Use responsive semantic tokens** for titles/headers
3. **Increase base size on mobile** (14px) for readability
4. **Maintain hierarchy** - Don't skip scale steps
5. **Test with real content** - Lorem ipsum hides problems

---

## Component Dimensions

### Touch Targets

Following WCAG 2.1 AA (Level AA, Guideline 2.5.5):

| Token                      | Value    | Use Case                        |
| -------------------------- | -------- | ------------------------------- |
| `touchTargets.minimum`     | **44px** | Minimum accessible touch target |
| `touchTargets.comfortable` | 48px     | Comfortable, preferred size     |
| `touchTargets.large`       | 56px     | Large targets (navigation)      |

**Rule:** All interactive elements on mobile **must be ≥44px** in both dimensions.

```tsx
// ❌ FAILS WCAG AA
const buttonStyle = {
  width: '40px',
  height: '40px',
};

// ✅ PASSES WCAG AA
const buttonStyle = {
  width: mobileTokens.touchTargets.minimum, // 44px
  height: mobileTokens.touchTargets.minimum,
};
```

### Mobile Header

Standardized dimensions for consistent mobile navigation:

```tsx
import { mobileTokens } from '@/theme/mobile-tokens';

const headerStyle = {
  height: mobileTokens.mobileHeader.height, // 56px
  padding: mobileTokens.mobileHeader.padding, // 0 12px
  zIndex: mobileTokens.mobileHeader.zIndex, // 100
  background: mobileTokens.mobileHeader.background, // rgba(15, 15, 18, 0.95)
  backdropFilter: mobileTokens.mobileHeader.backdropBlur, // blur(12px)
};

const buttonStyle = {
  width: mobileTokens.mobileHeader.buttonSize, // 44px
  height: mobileTokens.mobileHeader.buttonSize, // 44px
  borderRadius: mobileTokens.mobileHeader.buttonRadius, // 10px
};
```

### Mobile Drawer

```tsx
const drawerStyle = {
  width: mobileTokens.mobileDrawer.width, // 280px
  maxWidth: mobileTokens.mobileDrawer.maxWidth, // 85vw
  zIndex: mobileTokens.mobileDrawer.panelZIndex, // 1000
};

const backdropStyle = {
  background: mobileTokens.mobileDrawer.backdropColor, // rgba(0, 0, 0, 0.6)
  backdropFilter: mobileTokens.mobileDrawer.backdropBlur, // blur(4px)
  zIndex: mobileTokens.mobileDrawer.backdropZIndex, // 999
};
```

---

## Responsive Behavior

### Breakpoints

| Token                 | Value  | Device Type    |
| --------------------- | ------ | -------------- |
| `breakpoints.mobile`  | 768px  | Mobile devices |
| `breakpoints.tablet`  | 1024px | Tablets        |
| `breakpoints.desktop` | 1280px | Desktop        |
| `breakpoints.wide`    | 1920px | Large desktop  |

### Usage with Media Queries

```tsx
// CSS-in-JS
const styles = {
  fontSize: mobileTokens.fontSize.base,

  [`@media (min-width: ${mobileTokens.breakpoints.tablet}px)`]: {
    fontSize: mobileTokens.fontSize.md,
  },

  [`@media (min-width: ${mobileTokens.breakpoints.desktop}px)`]: {
    fontSize: mobileTokens.fontSize.lg,
  },
};
```

### Usage with JavaScript

```tsx
import { useMobile } from '@/lib/use-mobile';
import { mobileTokens } from '@/theme/mobile-tokens';

const Component = () => {
  const isMobile = useMobile();

  return (
    <div
      style={{
        padding: isMobile()
          ? mobileTokens.spacing.containerPadding.mobile
          : mobileTokens.spacing.containerPadding.desktop,
      }}
    >
      {/* Content */}
    </div>
  );
};
```

---

## Accessibility Guidelines

### Color Contrast

**WCAG 2.1 AA Requirements:**

- Normal text (< 18px): **4.5:1** contrast ratio
- Large text (≥ 18px): **3:1** contrast ratio
- UI components/borders: **3:1** contrast ratio

**Test your colors:**

```bash
# Use online tools or browser extensions
https://webaim.org/resources/contrastchecker/
```

**Common Issues Found in Audit:**

- `rgba(255, 255, 255, 0.6)` on dark backgrounds may fail 4.5:1
- Status colors need verification against backgrounds

### Touch Targets

**Minimum Size:** 44×44px (WCAG 2.1 Level AA, 2.5.5)

```tsx
// ✅ Correct implementation
<button
  style={{
    minWidth: mobileTokens.touchTargets.minimum,
    minHeight: mobileTokens.touchTargets.minimum,
    padding: mobileTokens.spacing.md,
  }}
>
  Click Me
</button>
```

### Focus Indicators

**All interactive elements MUST have visible focus states:**

```tsx
const buttonStyle = {
  // Base styles
  padding: mobileTokens.spacing.md,
  borderRadius: mobileTokens.radii.md,

  // ✅ Required: Visible focus indicator
  ':focus-visible': {
    outline: '2px solid currentColor',
    outlineOffset: '2px',
  },
};
```

### Screen Reader Support

1. **Use semantic HTML** - `<button>`, `<nav>`, `<header>`
2. **Provide aria-labels** for icon-only buttons
3. **Use aria-current** for active navigation items
4. **Announce dynamic content** with aria-live regions

---

## Usage Examples

### Page Container

```tsx
import { useMobile } from '@/lib/use-mobile';
import { mobileTokens } from '@/theme/mobile-tokens';

export const PageContainer: Component<{ children: JSX.Element }> = (props) => {
  const isMobile = useMobile();

  return (
    <div
      style={{
        padding: isMobile()
          ? mobileTokens.spacing.containerPadding.mobile // 16px
          : mobileTokens.spacing.containerPadding.desktop, // 32px
        maxWidth: '1200px',
        margin: '0 auto',
      }}
    >
      {props.children}
    </div>
  );
};
```

### Card Component

```tsx
export const Card: Component<CardProps> = (props) => {
  const isMobile = useMobile();

  return (
    <div
      style={{
        padding: isMobile()
          ? mobileTokens.spacing.cardPadding.mobile // 16px
          : mobileTokens.spacing.cardPadding.desktop, // 24px
        background: mobileTokens.surfaces.light,
        border: `1px solid ${mobileTokens.borders.light}`,
        borderRadius: mobileTokens.radii.lg, // 12px
      }}
    >
      {props.children}
    </div>
  );
};
```

### Button with Touch Target

```tsx
export const Button: Component<ButtonProps> = (props) => {
  return (
    <button
      style={{
        minWidth: mobileTokens.touchTargets.minimum, // 44px
        minHeight: mobileTokens.touchTargets.minimum, // 44px
        padding: `${mobileTokens.spacing.md} ${mobileTokens.spacing.xl}`, // 12px 24px
        borderRadius: mobileTokens.radii.md, // 10px
        fontFamily: mobileTokens.fonts.body,
        fontSize: mobileTokens.fontSize.md, // 15px
        fontWeight: mobileTokens.fontWeight.semibold, // 600
        transition: `all ${mobileTokens.duration.fast} ${mobileTokens.easing.flow}`,

        ':focus-visible': {
          outline: '2px solid currentColor',
          outlineOffset: '2px',
        },
      }}
    >
      {props.children}
    </button>
  );
};
```

### Responsive Typography

```tsx
export const PageTitle: Component<{ children: string }> = (props) => {
  const isMobile = useMobile();

  return (
    <h1
      style={{
        fontFamily: mobileTokens.fonts.heading,
        fontSize: isMobile()
          ? mobileTokens.fontSize.pageTitle.mobile // 24px
          : mobileTokens.fontSize.pageTitle.desktop, // 48px
        fontWeight: mobileTokens.fontWeight.bold, // 700
        lineHeight: mobileTokens.lineHeight.tight, // 1
        marginBottom: mobileTokens.spacing.sectionGap.mobile, // 24px
      }}
    >
      {props.children}
    </h1>
  );
};
```

---

## Migration Guide

### Step 1: Import Tokens

```tsx
// Add to top of file
import { mobileTokens } from '@/theme/mobile-tokens';
```

### Step 2: Replace Magic Numbers

**Before:**

```tsx
<div style={{ padding: '32px', gap: '16px' }}>
```

**After:**

```tsx
<div style={{
  padding: mobileTokens.spacing.containerPadding.desktop,
  gap: mobileTokens.spacing.lg,
}}>
```

### Step 3: Make Responsive

**Before:**

```tsx
<div style={{ padding: '32px' }}>
```

**After:**

```tsx
const isMobile = useMobile();

<div style={{
  padding: isMobile()
    ? mobileTokens.spacing.containerPadding.mobile
    : mobileTokens.spacing.containerPadding.desktop,
}}>
```

### Step 4: Fix Touch Targets

**Before:**

```tsx
<button style={{ width: '40px', height: '40px' }}>
```

**After:**

```tsx
<button style={{
  minWidth: mobileTokens.touchTargets.minimum,  // 44px
  minHeight: mobileTokens.touchTargets.minimum,
}}>
```

### Common Replacements

| Old Value                  | New Token                          | Notes                   |
| -------------------------- | ---------------------------------- | ----------------------- |
| `'32px'`                   | `spacing.containerPadding.desktop` | Context: page padding   |
| `'16px'`                   | `spacing.containerPadding.mobile`  | Context: page padding   |
| `'24px'`                   | `spacing.sectionGap.mobile`        | Context: section gaps   |
| `'12px'`                   | `radii.lg`                         | Context: card borders   |
| `'10px'`                   | `radii.md`                         | Context: button borders |
| `'40px'` (button)          | `touchTargets.minimum` (44px)      | Accessibility fix       |
| `'rgba(255,255,255,0.05)'` | `surfaces.light`                   | Use preset              |
| `'rgba(255,255,255,0.12)'` | `borders.standard`                 | Use preset              |

---

## Enforcement

### Linting Rules (Future)

```js
// .eslintrc.js
rules: {
  // Disallow hardcoded spacing values
  'no-magic-numbers': ['warn', {
    ignore: [0, 1, 2, -1],
    enforceConst: true,
  }],

  // Require mobileTokens import for styled components
  'no-inline-styles': 'warn',
}
```

### Type Safety

All tokens are **strongly typed** with TypeScript:

```tsx
import { mobileTokens, type MobileTokens } from '@/theme/mobile-tokens';

// ✅ TypeScript will autocomplete and validate
const spacing: string = mobileTokens.spacing.lg;

// ❌ TypeScript will error
const invalid = mobileTokens.spacing.nonexistent;
```

---

## Changelog

### Version 1.0 (January 2026)

**Initial Release**

- Extracted tokens from comprehensive codebase audit
- Standardized spacing scale (eliminated 6px, 10px, 14px)
- Created opacity and surface color presets
- Added semantic responsive tokens
- Defined touch target minimums (WCAG AA)
- Increased button size from 40px → 44px
- Documented typography scale and responsive behavior

**Breaking Changes:**

- Button sizes increased from 40px to 44px
- Some spacing values changed (10px → 12px, 14px → 16px)

---

## Resources

- **Audit Report:** See `docs/design-audit-2026-01.md` for full analysis
- **WCAG 2.1 Guidelines:** https://www.w3.org/WAI/WCAG21/quickref/
- **Contrast Checker:** https://webaim.org/resources/contrastchecker/
- **Touch Target Size:** https://www.w3.org/WAI/WCAG21/Understanding/target-size.html

---

**Maintained by:** Design Systems Team  
**Questions?** Open an issue or reach out in #design-system channel
