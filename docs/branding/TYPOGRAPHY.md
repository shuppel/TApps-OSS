# TACo Typography System

**Complete typography reference for all TACo apps**

Last Updated: March 5, 2026

---

## Table of Contents

1. [Global Font Setup](#global-font-setup)
2. [Font Files & Licensing](#font-files--licensing)
3. [Typography by App](#typography-by-app)
4. [Type Scales](#type-scales)
5. [Font Weights](#font-weights)
6. [Line Heights](#line-heights)
7. [Usage Guidelines](#usage-guidelines)
8. [Accessibility](#accessibility)

---

## Global Font Setup

### Core Fonts (Loaded Globally)

Three fonts are loaded globally in `src/index.tsx` for all TACo apps:

| Font           | Type                  | Weights | Format | Usage                                 |
| -------------- | --------------------- | ------- | ------ | ------------------------------------- |
| **Geist**      | Sans-serif (Variable) | 100-900 | WOFF   | Primary UI, body text, headings       |
| **Geist Mono** | Monospace (Variable)  | 100-900 | WOFF   | Code, tasks, timestamps, data         |
| **Shupp**      | Display/Brand         | 400     | OTF    | Brand wordmarks, hero text, marketing |

### Font Loading Configuration

```css
/* Geist Sans - Variable Font */
@font-face {
  font-family: 'Geist';
  src: url('/fonts/GeistVF.woff') format('woff');
  font-weight: 100 900;
  font-display: swap;
  font-style: normal;
}

/* Geist Mono - Variable Font */
@font-face {
  font-family: 'Geist Mono';
  src: url('/fonts/GeistMonoVF.woff') format('woff');
  font-weight: 100 900;
  font-display: swap;
  font-style: normal;
}

/* Shupp - Brand Font */
@font-face {
  font-family: 'Shupp';
  src: url('/fonts/Shupp.otf') format('opentype');
  font-weight: 400;
  font-display: swap;
  font-style: normal;
}
```

**Location**: `/public/fonts/`

- `GeistVF.woff` (66KB)
- `GeistMonoVF.woff` (68KB)
- `Shupp.otf` (81KB)

**Total font weight**: ~215KB (efficient variable fonts)

---

## Font Files & Licensing

### Geist & Geist Mono

**Source**: [Vercel Geist Font](https://vercel.com/font)  
**License**: Open Font License (OFL)  
**Type**: Variable fonts (single file, all weights)  
**Designed by**: Vercel Design Team  
**Optimized for**: Screen reading, code, UI

**Characteristics**:

- High x-height for readability
- Crisp rendering at small sizes
- Neutral, professional appearance
- Variable weight axis (smooth transitions)

### Shupp

**Type**: Custom brand font  
**License**: Proprietary (TACo exclusive)  
**Designed for**: Brand identity, marketing, wordmarks  
**Weight**: 400 (Regular) only

**Characteristics**:

- Distinctive brand personality
- Hand-crafted letterforms
- Use sparingly for impact (not for body text)

---

## Typography by App

### TACo Core Brand / Homepage

**Font Stack**:

```typescript
fontFamily: "'Shupp', 'DM Sans', system-ui, sans-serif";
```

**Usage**:

- **Shupp**: Brand wordmark, hero headlines, "ThoughtfulApp Co."
- **Fallback to DM Sans**: If Shupp not loaded (unlikely)
- **System fallback**: Native OS sans-serif

**Where**:

- Homepage hero sections
- Navigation branding
- Footer branding
- Marketing pages

---

### Tempo (Brain Dump / Productivity)

**Theme**: `src/components/tempo/theme/tempo-design.ts`

**Font Stack**:

```typescript
typography: {
  fontFamily: "'Geist', 'DM Sans', system-ui, -apple-system, sans-serif",
  monoFamily: "'Geist Mono', 'Monaco', 'Menlo', monospace",
}
```

**Usage**:
| Element | Font | Weight | Size | Line Height |
|---------|------|--------|------|-------------|
| Hero Headlines | Geist | 700 | 48px (4xl) | 1.2 (tight) |
| Section Headings | Geist | 600 | 24px (2xl) | 1.2 (tight) |
| Subheadings | Geist | 500 | 16px (lg) | 1.2 (tight) |
| Body Text | Geist | 400 | 14px (base) | 1.5 (normal) |
| Small Text | Geist | 400 | 13px (sm) | 1.5 (normal) |
| Tiny Text | Geist | 400 | 12px (xs) | 1.5 (normal) |
| Task Input | Geist Mono | 400 | 14px (base) | 1.7 (relaxed) |
| Timestamps | Geist Mono | 400 | 12px (xs) | 1.2 (tight) |
| Code Blocks | Geist Mono | 400 | 14px (base) | 1.7 (relaxed) |

**Why Geist**:

- Clean, modern aesthetic matching dark mode
- Excellent readability at small sizes (task lists)
- Variable weight for precise hierarchy
- Matches productivity tool aesthetic (Linear, Notion)

**Why Geist Mono**:

- Perfect for task input (feels like plain text)
- Monospace aligns data (timestamps, durations)
- Code-like aesthetic for power users

---

### Tenure (Job Search / Career)

**Theme**: `src/theme/maximalist.ts`

**Font Stack**:

```typescript
fonts: {
  heading: "'Dosis', system-ui, sans-serif",
  subheading: "'Gafata', Georgia, serif",
  body: "'Gafata', Georgia, serif",
}
```

**⚠️ Note**: Dosis and Gafata are **not currently loaded**. They fall back to system fonts.

**Intended Usage**:
| Element | Font | Purpose |
|---------|------|---------|
| Large Headings | Dosis | Bold, geometric sans-serif for impact |
| Subheadings | Gafata | Elegant serif for sophistication |
| Body Text | Gafata | Readable serif for professionalism |
| Fallback | Georgia | Classic serif fallback |

**Current Reality** (fallback behavior):

- Headings: System sans-serif (probably San Francisco on Mac, Segoe UI on Windows)
- Body/Subheadings: Georgia (loaded on all systems)

**TODO**: Add Dosis and Gafata font files or replace with loaded alternatives

**Suggested Fix**:

- Option 1: Add Dosis + Gafata to `/public/fonts/` and load in `index.tsx`
- Option 2: Use Geist (heading) + Georgia (body) - already loaded
- Option 3: Use Inter (heading) + Crimson Pro (body) - industry standard

---

### Nurture (Relationship Manager)

**Theme**: `src/components/nurture/theme/nurture-design.ts`

**Font Stack**:

```typescript
fontFamily: {
  primary: "'Hind Guntur', 'Inter', system-ui, -apple-system, sans-serif",
  display: "'Sorts Mill Goudy', 'Georgia', serif",
  subheading: "'Kalam', 'Comic Sans MS', cursive",
  mono: "'JetBrains Mono', 'Monaco', 'Menlo', monospace",
}
```

**⚠️ Note**: Hind Guntur, Sorts Mill Goudy, Kalam, and JetBrains Mono are **not currently loaded**. They fall back.

**Intended Usage**:
| Element | Font | Purpose |
|---------|------|---------|
| Display/Headers | Sorts Mill Goudy | Elegant serif for warmth |
| Subheadings | Kalam | Handwritten organic feel |
| Body Text | Hind Guntur | Clean readable sans |
| Data/Code | JetBrains Mono | Developer-friendly mono |

**Current Reality** (fallback behavior):

- Display: Georgia (serif fallback)
- Subheading: Comic Sans MS (cursive fallback - not ideal!)
- Body: Inter or system sans-serif
- Mono: Monaco or Menlo (Mac), Consolas (Windows)

**TODO**: Load these fonts or update to use Geist

**Suggested Fix**:

- Option 1: Add Hind Guntur + Sorts Mill Goudy + Kalam to `/public/fonts/`
- Option 2: Use Geist (body) + Georgia (display) + Geist Mono (already loaded)
- Option 3: Use Google Fonts CDN for these specific fonts

---

### BrainGate (Chrome Extension / Sync)

**Theme**: `src/components/brain-gate/marketing/tokens.ts` + `src/components/brain-gate/BrainGateApp.tsx`

**Font Stack**:

```typescript
fonts: {
  brand: "'Shupp', 'DM Sans', system-ui, sans-serif",
  heading: "'Inter', 'Helvetica Neue', Helvetica, Arial, system-ui, sans-serif",
  body: "'Inter', 'Helvetica Neue', Helvetica, Arial, system-ui, sans-serif",
  mono: "'JetBrains Mono', 'SF Mono', 'Fira Code', 'Consolas', monospace",
}
```

**⚠️ Note**: Inter and JetBrains Mono are **not currently loaded**. They fall back to Helvetica Neue/Consolas.

**Intended Usage**:
| Element | Font | Weight | Size |
|---------|------|--------|------|
| Brand Logo Text | Shupp | 700 | 24px |
| Headlines | Inter | 600 | 20px |
| Body Text | Inter | 400 | 16px |
| Code/API Keys | JetBrains Mono | 400 | 14px |

**Current Reality**:

- Brand: **Shupp** (loaded ✓)
- Heading/Body: Helvetica Neue (Mac) or Arial (Windows) - clean fallback
- Mono: SF Mono (Mac) or Consolas (Windows)

**Suggested Fix**:

- Option 1: Load Inter (23KB variable font) for consistency
- Option 2: Use Geist instead (already loaded, very similar to Inter)
- Option 3: Keep current fallbacks (they work well)

---

### PaperTrail (News Aggregator)

**Theme**: `src/theme/papertrail.ts`

**Font Stack**:

```typescript
fonts: {
  heading: "'Inter', 'Helvetica Neue', 'Arial', sans-serif",
  subheading: "'Inter', 'Helvetica Neue', 'Arial', sans-serif",
  body: "'Inter', 'Helvetica Neue', 'Arial', sans-serif",
}
```

**⚠️ Note**: Inter is **not currently loaded**. Falls back to Helvetica Neue.

**Intended Usage**:
| Element | Font | Weight | Use Case |
|---------|------|--------|----------|
| Headlines (Banner) | Inter | 900 | UPPERCASE, bold impact |
| Headlines (Regular) | Inter | 800 | Large news headlines |
| Subheadlines | Inter | 700 | Article sections |
| Lead Text | Inter | 500 | First paragraph |
| Body Text | Inter | 400 | Article content |
| Labels | Inter | 700 | Category tags, metadata (UPPERCASE) |
| Captions | Inter | 500 | Image captions, bylines |

**Type Scale** (PaperTrail specific):

```typescript
banner: { size: '56px', weight: 900, lineHeight: 1.0, letterSpacing: '-0.03em', textTransform: 'uppercase' }
headline: { size: '36px', weight: 800, lineHeight: 1.1, letterSpacing: '-0.02em' }
subheadline: { size: '24px', weight: 700, lineHeight: 1.2, letterSpacing: '-0.01em' }
lead: { size: '20px', weight: 500, lineHeight: 1.5, letterSpacing: '0' }
body: { size: '16px', weight: 400, lineHeight: 1.6, letterSpacing: '0' }
label: { size: '13px', weight: 700, lineHeight: 1.3, letterSpacing: '0.08em', textTransform: 'uppercase' }
caption: { size: '12px', weight: 500, lineHeight: 1.4, letterSpacing: '0.02em' }
timestamp: { size: '11px', weight: 600, lineHeight: 1.3, letterSpacing: '0.06em', textTransform: 'uppercase' }
```

**Current Reality**:

- Helvetica Neue (Mac) or Arial (Windows) - acceptable newspaper aesthetic

**Suggested Fix**:

- **Option 1**: Load Inter (perfect for news - BBC, NYT use Inter)
- **Option 2**: Use Geist (already loaded, similar to Inter)
- **Keep current**: Helvetica Neue works for newspaper aesthetic

---

### Pricing Page

**Theme**: `src/components/pricing/tokens.ts`

**Font Stack**:

```typescript
fonts: {
  body: "'Geist', system-ui, sans-serif",
  brand: "'Shupp', 'Geist', system-ui, sans-serif",
  mono: "'Geist Mono', monospace",
}
```

**Usage**:

- **Geist**: All UI, pricing cards, feature lists (loaded ✓)
- **Shupp**: "TACo" brand mentions, hero text (loaded ✓)
- **Geist Mono**: API limits, technical specs (loaded ✓)

**Status**: ✅ All fonts loaded, no fallbacks needed

---

## Type Scales

### Tempo Type Scale

| Name   | Size | Usage                  |
| ------ | ---- | ---------------------- |
| `xs`   | 12px | Tiny labels, metadata  |
| `sm`   | 13px | Small text, captions   |
| `base` | 14px | Body text, UI elements |
| `md`   | 15px | Emphasized body        |
| `lg`   | 16px | Subheadings            |
| `xl`   | 18px | Section headers        |
| `2xl`  | 24px | Page headings          |
| `3xl`  | 36px | Hero headings          |
| `4xl`  | 48px | Large hero text        |

**Ratio**: ~1.2x (minor third scale)

---

### Nurture Type Scale

| Name   | Size            | Usage              |
| ------ | --------------- | ------------------ |
| `xs`   | 12px (0.75rem)  | Captions, metadata |
| `sm`   | 14px (0.875rem) | Small body text    |
| `base` | 16px (1rem)     | Body text          |
| `lg`   | 18px (1.125rem) | Large body         |
| `xl`   | 20px (1.25rem)  | Subheadings        |
| `2xl`  | 24px (1.5rem)   | Section headers    |
| `3xl`  | 30px (1.875rem) | Page headers       |
| `4xl`  | 36px (2.25rem)  | Large headers      |
| `5xl`  | 48px (3rem)     | Hero only          |

**Ratio**: ~1.25x (major third scale / golden ratio inspired)

---

### PaperTrail Type Scale

(See table in PaperTrail section above - 8 levels from 11px to 56px)

**Ratio**: Custom newspaper hierarchy

---

## Font Weights

### Standard Weights (Geist, Inter, etc.)

| Name          | Value | Usage                            |
| ------------- | ----- | -------------------------------- |
| **Normal**    | 400   | Body text, paragraphs, default   |
| **Medium**    | 500   | Emphasized text, labels, buttons |
| **Semibold**  | 600   | Subheadings, card titles         |
| **Bold**      | 700   | Headings, strong emphasis        |
| **Extrabold** | 800   | Large headlines (PaperTrail)     |
| **Black**     | 900   | Banner headlines (PaperTrail)    |

### Geist Variable Weights

**Available**: 100-900 (full spectrum)

**Recommended**:

- 300: Light (use sparingly)
- 400: Body text
- 500: Medium emphasis
- 600: Subheadings
- 700: Headings

**Avoid**: 100-200 (too thin for dark backgrounds), 800-900 (too heavy except for display)

---

## Line Heights

### Tempo Line Heights

| Name      | Value | Usage                        |
| --------- | ----- | ---------------------------- |
| `tight`   | 1.2   | Headlines, large text        |
| `normal`  | 1.5   | UI elements, labels, buttons |
| `relaxed` | 1.7   | Long-form text, task input   |

### Nurture Line Heights

| Name      | Value | Usage            |
| --------- | ----- | ---------------- |
| `tight`   | 1.1   | H1 (hero)        |
| `snug`    | 1.2   | H2               |
| `heading` | 1.3   | H3, H4           |
| `normal`  | 1.4   | Captions, labels |
| `relaxed` | 1.5   | Body small       |
| `loose`   | 1.6   | Body text        |

### General Guidelines

- **Headlines**: 1.0-1.2 (tight for visual impact)
- **UI Text**: 1.3-1.5 (normal for readability)
- **Body/Long-form**: 1.5-1.7 (loose for comfortable reading)
- **Monospace**: 1.7+ (extra space for code blocks)

---

## Usage Guidelines

### When to Use Each Font

| Scenario                  | Font Choice        | Reason                     |
| ------------------------- | ------------------ | -------------------------- |
| **Brand wordmark**        | Shupp              | Distinctive brand identity |
| **UI/App interfaces**     | Geist              | Clean, modern, readable    |
| **Body text (marketing)** | Geist              | Professional, neutral      |
| **Code/tasks/data**       | Geist Mono         | Monospace alignment        |
| **Formal documents**      | Georgia (fallback) | Serif professionalism      |
| **Headlines (impact)**    | Geist Bold (700)   | Strong hierarchy           |

### Font Pairing Rules

**✅ DO**:

- Geist (heading) + Geist (body) - Monochromatic (Tempo)
- Shupp (brand) + Geist (UI) - Brand + neutral
- Geist (sans) + Georgia (serif) - Classic pairing
- Geist Mono (code) + Geist (UI) - Same family

**❌ DON'T**:

- Mix more than 2-3 font families per app
- Use Shupp for body text (display font only)
- Use Comic Sans MS (current Nurture fallback - fix this!)
- Use decorative fonts for long-form reading

---

### Font Loading Best Practices

**Current Setup** (Good):

```html
<link rel="preload" href="/fonts/GeistVF.woff" as="font" type="font/woff" crossorigin />
<link rel="preload" href="/fonts/GeistMonoVF.woff" as="font" type="font/woff" crossorigin />
<link rel="preload" href="/fonts/Shupp.otf" as="font" type="font/opentype" crossorigin />
```

**Benefits**:

- `font-display: swap` prevents invisible text (FOIT)
- Variable fonts = fewer HTTP requests
- Total 215KB = acceptable for modern web

**To Add** (for missing fonts):

- Option 1: Load from Google Fonts CDN (easiest)
- Option 2: Self-host WOFF2 files (best performance)
- Option 3: Update themes to use existing fonts (no overhead)

---

## Accessibility

### WCAG Contrast Requirements

**Font size affects required contrast**:

| Font Size | Weight      | Minimum Contrast |
| --------- | ----------- | ---------------- |
| < 18px    | Any         | 4.5:1 (AA)       |
| < 14px    | Bold        | 4.5:1 (AA)       |
| ≥ 18px    | Any         | 3:1 (AA Large)   |
| ≥ 14px    | Bold (700+) | 3:1 (AA Large)   |

**Tempo Examples** (dark mode):

- `#FAFAFA` text on `#0A0A0F` bg = 19.6:1 ✓ (AAA)
- `#707080` muted on `#0A0A0F` bg = 7.2:1 ✓ (AAA)
- `#5E6AD2` primary on `#0A0A0F` bg = 5.8:1 ✓ (AA)

**PaperTrail Examples** (light mode):

- `#000000` text on `#FFFFFF` bg = 21:1 ✓ (AAA)
- `#525252` muted on `#F5F5F0` bg = 5.9:1 ✓ (AA)

### Font Size Minimums

**WCAG Recommendations**:

- **Body text**: 16px minimum (1rem)
- **Small text**: 14px minimum (0.875rem)
- **Labels/captions**: 12px absolute minimum

**TACo Apps**:

- Tempo: 14px base (acceptable for dark UI)
- Nurture: 16px base (ideal)
- PaperTrail: 16px base (ideal for reading)

### Readability Guidelines

**Line Length**:

- Optimal: 50-75 characters per line
- Maximum: 90 characters per line
- Too long = hard to track line breaks
- Too short = disrupts reading flow

**Paragraph Spacing**:

- 1.5em-2em between paragraphs
- Use line height OR margin (not both excessively)

**Letter Spacing**:

- Headlines: -0.02em to -0.03em (tighter, more impact)
- Body: 0 (default tracking)
- ALL CAPS: +0.05em to +0.08em (looser, more readable)
- Monospace: 0 (fixed-width benefits from default)

---

## Font Loading Strategy

### Current Status

| Font                 | Loaded? | Apps Using                           | Status                       |
| -------------------- | ------- | ------------------------------------ | ---------------------------- |
| **Geist**            | ✅ Yes  | Tempo, Pricing, BrainGate (fallback) | Production ready             |
| **Geist Mono**       | ✅ Yes  | Tempo, Pricing                       | Production ready             |
| **Shupp**            | ✅ Yes  | All (brand)                          | Production ready             |
| **Dosis**            | ❌ No   | Tenure (heading)                     | Falls back to system sans    |
| **Gafata**           | ❌ No   | Tenure (body)                        | Falls back to Georgia        |
| **Hind Guntur**      | ❌ No   | Nurture (body)                       | Falls back to Inter/system   |
| **Sorts Mill Goudy** | ❌ No   | Nurture (display)                    | Falls back to Georgia        |
| **Kalam**            | ❌ No   | Nurture (subheading)                 | Falls back to Comic Sans ⚠️  |
| **JetBrains Mono**   | ❌ No   | Nurture, BrainGate (code)            | Falls back to system mono    |
| **Inter**            | ❌ No   | BrainGate, PaperTrail                | Falls back to Helvetica Neue |

### Recommendations

#### Quick Fix (Use Existing Fonts)

Update theme files to use already-loaded fonts:

**Tenure** (`src/theme/maximalist.ts`):

```typescript
fonts: {
  heading: "'Geist', system-ui, sans-serif",  // Instead of Dosis
  subheading: "'Georgia', serif",              // Keep fallback
  body: "'Georgia', serif",                    // Keep fallback
}
```

**Nurture** (`src/components/nurture/theme/nurture-design.ts`):

```typescript
fontFamily: {
  primary: "'Geist', system-ui, sans-serif",    // Instead of Hind Guntur
  display: "'Georgia', serif",                   // Keep fallback
  subheading: "'Geist', system-ui, sans-serif",  // Instead of Kalam (NO Comic Sans!)
  mono: "'Geist Mono', monospace",               // Instead of JetBrains Mono
}
```

**BrainGate/PaperTrail**:

```typescript
heading: "'Geist', system-ui, sans-serif",  // Instead of Inter
body: "'Geist', system-ui, sans-serif",     // Instead of Inter
```

**Benefits**:

- Zero font loading overhead
- Consistent cross-app typography
- Geist is excellent for all use cases

#### Proper Fix (Load Missing Fonts)

Add Google Fonts or self-hosted WOFF2 files:

**For Tenure**:

```html
<link rel="preload" href="/fonts/Dosis-VF.woff2" as="font" type="font/woff2" crossorigin />
<link rel="preload" href="/fonts/Gafata-Regular.woff2" as="font" type="font/woff2" crossorigin />
```

**For Nurture**:

```html
<link rel="preload" href="/fonts/HindGuntur-VF.woff2" as="font" type="font/woff2" crossorigin />
<link
  rel="preload"
  href="/fonts/SortsMillGoudy-Regular.woff2"
  as="font"
  type="font/woff2"
  crossorigin
/>
<link rel="preload" href="/fonts/Kalam-Regular.woff2" as="font" type="font/woff2" crossorigin />
```

**For BrainGate/PaperTrail**:

```html
<link rel="preload" href="/fonts/Inter-VF.woff2" as="font" type="font/woff2" crossorigin />
```

---

## Quick Reference

### Font Stack by App

| App            | Heading            | Body          | Mono             | Brand |
| -------------- | ------------------ | ------------- | ---------------- | ----- |
| **TACo Core**  | Shupp              | Geist         | -                | Shupp |
| **Tempo**      | Geist              | Geist         | Geist Mono       | -     |
| **Tenure**     | Dosis\*            | Gafata\*      | -                | -     |
| **Nurture**    | Sorts Mill Goudy\* | Hind Guntur\* | JetBrains Mono\* | -     |
| **BrainGate**  | Inter\*            | Inter\*       | JetBrains Mono\* | Shupp |
| **PaperTrail** | Inter\*            | Inter\*       | -                | -     |
| **Pricing**    | Geist              | Geist         | Geist Mono       | Shupp |

`*` = Not loaded, uses fallback

### Loaded Fonts (Production Ready)

- ✅ **Geist** (66KB) - Sans-serif, 100-900 weights
- ✅ **Geist Mono** (68KB) - Monospace, 100-900 weights
- ✅ **Shupp** (81KB) - Display/Brand, 400 weight

**Total**: 215KB

---

## Resources

- **Geist Font**: https://vercel.com/font
- **Font Files**: `/public/fonts/`
- **Font Loading**: `src/index.tsx` (lines 28-53)
- **WCAG Contrast Checker**: https://webaim.org/resources/contrastchecker/
- **Variable Fonts Guide**: https://web.dev/variable-fonts/

---

**Questions?** See `docs/COLOR_PALETTES.md` for color pairing  
**Last Updated**: March 5, 2026  
**Version**: 1.0
