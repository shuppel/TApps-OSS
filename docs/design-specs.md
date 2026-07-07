# TACo Brand Design System Specification

## Project

- **Application:** `apps/www` — Thoughtful App Co. landing site (www.thoughtfulapp.co)
- **Framework:** SolidJS + TanStack Router + Vite
- **Platform:** Desktop + mobile web
- **Date:** 2026-06-26
- **Status:** Active (derived from code audit + design.xml rubric)

## Rationale

This document was created because the existing `apps/www` landing page was "vibe-coded": all styles were inline, colors were hardcoded, emojis were used as icons, the `isMobile` signal was duplicated in five components, and no shared design system was applied. The project already contains a rich `@shared/ui` token system, but it was built for mobile apps (light theme) and does not match the dark, gradient-forward brand aesthetic of the public site. Rather than force the existing mobile tokens onto the marketing site, we extracted the patterns already in use and normalized them into a dedicated CSS custom-property token system for `www`.

## Typography

| Category | Font | Rationale |
|----------|------|-----------|
| **Primary / Body** | `'Geist', system-ui, -apple-system, sans-serif` | Already in use via `index.html` @font-face. Geist is a modern, legible sans-serif with a wide weight range (100–900). It is self-hosted (single WOFF), so it does not depend on external font services. |
| **Display / Headings** | `'Shupp', 'Geist', system-ui, sans-serif` | Custom brand display face (Shupp.otf, self-hosted). Used for the hero headline and major section headings to give the brand a distinctive, human voice. Falls back to Geist if the file is unavailable. |
| **Monospace** | `'SF Mono', 'Monaco', 'Menlo', monospace` | Reserved for code/data. Not currently used on the marketing site, but defined for consistency. |

### Type Scale

The scale is based on a **16px baseline** with a **1.25 major-third ratio** (4 / 3). Using `rem` units keeps the page accessible to browser font-size preferences.

| Token | Size | Usage |
|-------|------|-------|
| `--taco-text-xs` | `0.75rem` (12px) | Footers, captions, legal text |
| `--taco-text-sm` | `0.875rem` (14px) | Body secondary, card descriptions |
| `--taco-text-base` | `1rem` (16px) | Default body text |
| `--taco-text-lg` | `1.125rem` (18px) | Lead paragraphs, subheadings |
| `--taco-text-xl` | `1.25rem` (20px) | Small section headings |
| `--taco-text-2xl` | `1.5rem` (24px) | Section headings (mobile) |
| `--taco-text-3xl` | `2rem` (32px) | Section headings (desktop) |
| `--taco-text-4xl` | `2.5rem` (40px) | Hero subheadline (mobile) |
| `--taco-text-5xl` | `3rem` (48px) | Hero subheadline (desktop) |
| `--taco-text-hero` | `clamp(2.5rem, 6vw, 4rem)` | Hero gradient headline |

### Font Weights

| Token | Value | Usage |
|-------|-------|-------|
| `--taco-fw-normal` | 400 | Body text |
| `--taco-fw-medium` | 500 | Buttons, links |
| `--taco-fw-semibold` | 600 | Subheadings, card titles |
| `--taco-fw-bold` | 700 | Section headings, hero text |

### Line Heights

| Token | Value | Usage |
|-------|-------|-------|
| `--taco-lh-tight` | 1.1 | Hero headline |
| `--taco-lh-snug` | 1.25 | Headings |
| `--taco-lh-normal` | 1.5 | Body |
| `--taco-lh-relaxed` | 1.65 | Long-form paragraphs |

### Letter Spacing

| Token | Value | Usage |
|-------|-------|-------|
| `--taco-ls-tight` | -0.02em | Hero headline, display text |
| `--taco-ls-normal` | 0 | Body text |
| `--taco-ls-wide` | 0.06em | Uppercase labels, nav |
| `--taco-ls-wider` | 0.1em | Eyebrow / brand wordmark |

## Colors

The brand palette is built around three primaries: coral, yellow, and teal. These are used as gradients because the brand positioning is "warm, human, alive" — flat corporate colors would feel wrong for a mission-driven AI venture lab.

### Brand Primaries

| Token | Hex | Role |
|-------|-----|------|
| `--taco-coral` | `#FF6B6B` | Primary accent, CTAs, Codexify arm |
| `--taco-yellow` | `#FFE66D` | Secondary accent, Humans Only FM arm, highlights |
| `--taco-teal` | `#4ECDC4` | Tertiary accent, TACo Apps arm, trust/safety signals |
| `--taco-purple` | `#9333EA` | Studio/identity accent (Thoughtful App Co arm) |

### Background

| Token | Value | Role |
|-------|-------|------|
| `--taco-bg-base` | `#0A0A0F` | Body background (fallback) |
| `--taco-bg-gradient` | `linear-gradient(180deg, #0F0F1A 0%, #1A1A2E 50%, #16213E 100%)` | Page gradient already proven in current design |
| `--taco-surface-1` | `rgba(255, 255, 255, 0.02)` | Subtle card surface |
| `--taco-surface-2` | `rgba(255, 255, 255, 0.04)` | Hover / elevated surface |
| `--taco-surface-3` | `rgba(255, 255, 255, 0.08)` | Buttons, chips, controls |

### Text (opacity scale on white over dark)

| Token | Value | Usage | Approx. Contrast vs. `#0A0A0F` |
|-------|-------|-------|-------------------------------|
| `--taco-text` | `rgba(255, 255, 255, 0.95)` | Headings, primary text | ~17.5:1 |
| `--taco-text-secondary` | `rgba(255, 255, 255, 0.70)` | Body paragraphs | ~7.6:1 |
| `--taco-text-muted` | `rgba(255, 255, 255, 0.55)` | Descriptions, secondary | ~4.6:1 (AA large) |
| `--taco-text-faint` | `rgba(255, 255, 255, 0.40)` | Subtle labels | ~3.1:1 (do not use for body) |
| `--taco-text-disabled` | `rgba(255, 255, 255, 0.30)` | Disabled / footer legal | ~2.3:1 (decorative only) |

### Border

| Token | Value | Usage |
|-------|-------|-------|
| `--taco-border-1` | `rgba(255, 255, 255, 0.06)` | Default card borders |
| `--taco-border-2` | `rgba(255, 255, 255, 0.12)` | Hover borders, dividers |
| `--taco-border-3` | `rgba(255, 255, 255, 0.18)` | Focus rings, active controls |

### Gradient

| Token | Value |
|-------|-------|
| `--taco-gradient` | `linear-gradient(135deg, #FF6B6B 0%, #FFE66D 50%, #4ECDC4 100%)` |

This gradient is used for the hero headline, the primary CTA, and the TACo logo. It is the signature brand gradient and should not be altered.

### Semantic Colors

For accessibility, semantic colors are kept consistent with the existing `@shared/ui` semantic color system:

| Meaning | Base | Light | Dark |
|---------|------|-------|------|
| Success | `#10B981` | `#34D399` | `#059669` |
| Warning | `#F59E0B` | `#FBBF24` | `#D97706` |
| Error | `#EF4444` | `#F87171` | `#DC2626` |
| Info | `#3B82F6` | `#60A5FA` | `#2563EB` |

## Spacing

Base unit: **8px**. All spacing values are multiples of 8 or 4 (for micro gaps) to produce a clean, predictable rhythm.

| Token | Value | Usage |
|-------|-------|-------|
| `--taco-space-1` | `4px` | Micro gaps |
| `--taco-space-2` | `8px` | Tight gaps |
| `--taco-space-3` | `12px` | Button gaps, related icons |
| `--taco-space-4` | `16px` | Card padding (mobile), grid gaps |
| `--taco-space-5` | `20px` | Large button padding, internal section gaps |
| `--taco-space-6` | `24px` | Card padding (desktop) |
| `--taco-space-8` | `32px` | Section padding (mobile) |
| `--taco-space-10` | `40px` | Section padding (desktop) |
| `--taco-space-12` | `48px` | Major section breaks |
| `--taco-space-16` | `64px` | Hero top padding |
| `--taco-space-20` | `80px` | Extra large hero/footer gaps |

### Container Widths

| Token | Value | Usage |
|-------|-------|-------|
| `--taco-container-sm` | `640px` | Text-heavy sections (Mission, How We Think) |
| `--taco-container-md` | `800px` | Standard content sections |
| `--taco-container-lg` | `1000px` | Card grids (Philosophy, Four Arms) |
| `--taco-container-xl` | `1200px` | Footer |

## Components

### Border Radius

| Token | Value | Usage |
|-------|-------|-------|
| `--taco-radius-sm` | `8px` | Buttons, small cards |
| `--taco-radius-md` | `12px` | Cards, panels |
| `--taco-radius-lg` | `16px` | Hero cards, large panels |
| `--taco-radius-xl` | `24px` | Hero background containers |
| `--taco-radius-pill` | `9999px` | Pills, badges |

### Shadows

| Token | Value | Usage |
|-------|-------|-------|
| `--taco-shadow-sm` | `0 2px 8px rgba(0, 0, 0, 0.15)` | Subtle card lift |
| `--taco-shadow-md` | `0 4px 16px rgba(0, 0, 0, 0.2)` | Primary button hover |
| `--taco-shadow-lg` | `0 8px 32px rgba(0, 0, 0, 0.3)` | Elevated panels |
| `--taco-shadow-glow` | `0 4px 20px rgba(255, 107, 107, 0.25)` | Primary CTA glow |

### Transitions

| Token | Value | Usage |
|-------|-------|-------|
| `--taco-transition-fast` | `150ms cubic-bezier(0.4, 0, 0.2, 1)` | Hover, focus |
| `--taco-transition-normal` | `250ms cubic-bezier(0.4, 0, 0.2, 1)` | Cards, buttons |
| `--taco-transition-slow` | `400ms cubic-bezier(0.4, 0, 0.2, 1)` | Large reveals |

### Z-Index

| Token | Value | Usage |
|-------|-------|-------|
| `--taco-z-base` | 1 | Content above background |
| `--taco-z-sticky` | 100 | Sticky nav |
| `--taco-z-overlay` | 1000 | Modals, overlays |

## Iconography

The site replaces all emoji usage with inline SVG icons. The icons are drawn to a **1.5px stroke**, **24×24 viewBox**, and **2px rounded caps** — matching the visual weight of Lucide/Phosphor Regular. No icon library is installed because the set is small and stable; this avoids a runtime dependency and keeps bundle size minimal.

| Icon | Replaces | Meaning |
|------|----------|---------|
| `TargetIcon` | 🎯 | Mission / human good |
| `ZapIcon` | ⚡ | Ephemeral / fast |
| `SmartphoneIcon` | 📱 | Phone as server |
| `BotIcon` | 🤖 | AI as analog activator |
| `WavesIcon` | 🌊 | New bundle / marketplace |
| `LockIcon` | 🔒 | Local-first / privacy |
| `SproutIcon` | 🌱 | Blue oceans / growth |
| `ShieldBanIcon` | 🚫 | Never enshitify / anti-extract |
| `ChartIcon` | 📊 | Codexify / data |
| `TacoIcon` | 🌮 | TACo Apps (also logo) |
| `MicIcon` | 🎙️ | Humans Only FM / media |
| `BuildingIcon` | 🏢 | Thoughtful App Co / studio |
| `MailIcon` | ✉️ | Contact CTA |
| `ExternalLinkIcon` | ↗ | External link indicator |
| `MenuIcon` | ☰ | Mobile nav toggle |
| `XIcon` | ✕ | Close mobile menu |

## Accessibility Notes

1. All text on dark backgrounds meets **WCAG AA** for large text (18px+ or 14px bold) and most body text. `--taco-text-disabled` at 30% opacity is reserved for decorative copyright text only.
2. All icon-only buttons/anchors have `aria-label` and visible text where possible.
3. Focus states use a `2px` outline with `--taco-border-3` and a `2px` offset.
4. The `prefers-reduced-motion` media query pauses WebGL background animations (Strands, SideRays) and disables the `translateY` hover lift.
5. Heading hierarchy: `h1` for brand wordmark/hero, `h2` for section titles, `h3` for card titles, `h4` for philosophy sub-sections, `h5` for footer column labels.

## Migration Notes

- The previous `isMobile()` SolidJS signal is removed entirely. Responsiveness is handled by CSS media queries and `clamp()`.
- All inline `onMouseEnter`/`onMouseLeave` hover handlers are removed. Hover/focus states are CSS-driven.
- All hardcoded hex/RGBA colors are removed from component code.
- All emoji characters are removed from component code and replaced with `<Icon>` components.
- The `taco-ui` mobile/light tokens remain untouched for the mobile apps; they are not imported by `www` to avoid theme collisions.

## Grading Target (from design.xml rubric)

| Criterion | Current | Target | Path |
|-----------|---------|--------|------|
| Color Palette | D | B | Tokenize all colors, document rationale, maintain brand gradient. |
| Layout & Grid | C | B | Consolidate to 4 container widths, add sticky nav, consistent section padding. |
| Typography | D | B | Define type scale, use clamp for fluid sizing, keep Geist. |
| Hierarchy & Navigation | D | A | Add sticky nav with section anchors, clear heading hierarchy. |
| Accessibility | D | B | Remove emojis, add focus states, respect prefers-reduced-motion. |
| Redundancy | F | A | Shared components, no duplicated isMobile, no duplicated partner cards. |
| Spacing & Alignment | D | B | 8px base spacing scale, consistent rhythm. |
| Iconography | F | A | Replace all emojis with SVG icons. |

## Files

- `apps/www/src/styles/tokens.css` — generated CSS custom properties from this spec
- `apps/www/src/components/Icons.tsx` — SVG icon library
- `apps/www/src/components/Button.tsx` — tokenized buttons
- `apps/www/src/components/Card.tsx` — tokenized cards
- `apps/www/src/components/SectionHeading.tsx` — tokenized section heading
- `apps/www/src/components/NavBar.tsx` — sticky navigation
- `apps/www/src/components/Strands.tsx` — SolidJS port of React Bits Strands
- `apps/www/src/components/SideRays.tsx` — SolidJS port of React Bits SideRays
- `apps/www/src/components/Footer.tsx` — refactored footer
- `apps/www/src/pages/PartnersPage.tsx` — refactored partners page
- `apps/www/src/App.tsx` — refactored landing page
- `apps/www/src/main.tsx` — imports tokens.css, route wrapper refactored

