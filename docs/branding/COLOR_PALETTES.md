# TACo Color Palettes - Brand Reference

**Quick Reference Guide for Canva, Marketing, and Development**

Last Updated: March 5, 2026

---

## TACo Core Brand (Marketing/Pricing)

**Dark Premium Theme**

| Token            | Hex       | Usage                            |
| ---------------- | --------- | -------------------------------- |
| Background       | `#0F0F1A` | Deep blue-black base             |
| Background Light | `#1A1A2E` | Elevated surfaces                |
| Accent Coral     | `#FF6B6B` | Primary brand color, human-first |
| Accent Yellow    | `#FFE66D` | Energy, innovation               |
| Accent Teal      | `#4ECDC4` | Trust, technology                |
| Purple           | `#9333EA` | Premium, collaboration           |
| Success Green    | `#10B981` | Growth, positive outcomes        |
| Text             | `#FAFAFA` | Off-white                        |

**Usage**: Homepage, pricing page, landing pages, marketing materials

**Fonts**:

- Brand: `'Shupp'`, `'Geist'`
- Body: `'Geist'`
- Mono: `'Geist Mono'`

---

## 1. Tempo (Brain Dump / Productivity)

**Dark Mode Focus System** - Inspired by Linear app, command-line interfaces

| Token      | Hex       | Usage                           |
| ---------- | --------- | ------------------------------- |
| Primary    | `#5E6AD2` | Linear purple - main actions    |
| Secondary  | `#6B7280` | Slate gray - secondary elements |
| Accent     | `#F59E0B` | Amber - active/focus states     |
| Background | `#0D0D0D` | Near black                      |
| Surface    | `#1A1A1A` | Elevated surface                |
| Text       | `#F9FAFB` | High contrast white             |
| Text Muted | `#9CA3AF` | Muted gray                      |
| Border     | `#2D2D2D` | Subtle borders                  |

**Task Status Colors**:

- Backlog: `#6B7280` (Gray)
- In Progress: `#5E6AD2` (Purple)
- Done: `#10B981` (Green)
- Cancelled: `#EF4444` (Red)

**Fonts**:

- Heading: `'Dosis'`
- Body/Subheading: `'Gafata'`

**Location**: `src/theme/tempo.ts`, `src/components/tempo/theme/tempo-design.ts`

---

## 2. Tenure (Job Search / Career)

**RIASEC Holland Codes System** - Dynamic duotone based on career personality

### Core RIASEC Colors (6-Color Identity)

| Type              | Color           | Hex       | Temperature |
| ----------------- | --------------- | --------- | ----------- |
| **Realistic**     | Neon Orange     | `#F97316` | Hot         |
| **Investigative** | Neon Purple     | `#8B5CF6` | Cool        |
| **Artistic**      | Hot Pink        | `#EC4899` | Hot         |
| **Social**        | Emerald Green   | `#10B981` | Cool        |
| **Enterprising**  | Electric Yellow | `#EAB308` | Hot         |
| **Conventional**  | Cyan            | `#06B6D4` | Cool        |

**Base Theme**:

- Background: `#0A0A0A` (Near black)
- Dark surfaces with RIASEC accent colors via gradients/glows

**Default Duotone** (no RIASEC profile):

- Primary: Purple `#8B5CF6`
- Secondary: Pink `#EC4899`

**Pipeline Status → RIASEC Mapping**:

- Saved → Conventional (Cyan)
- Applied → Enterprising (Yellow)
- Screening → Investigative (Purple)
- Interviewing → Social (Green)
- Offered → Artistic (Pink)
- Rejected → Realistic (Orange)

**Fonts**:

- Heading: `'Dosis'`
- Body: `'Gafata'`

**Location**: `src/components/tenure/pipeline/theme/riasec-colors.ts`, `src/components/tenure/pipeline/theme/liquid-tenure.ts`

---

## 3. PaperTrail (News Aggregator)

**Construction Paper Pop Design** - High contrast, bold, tactile

| Token             | Hex           | Usage                     |
| ----------------- | ------------- | ------------------------- |
| Primary           | `#000000`     | Pure black                |
| **Accent (STAR)** | **`#FFE500`** | **ELECTRIC YELLOW**       |
| Background        | `#F5F5F0`     | Warm paper white          |
| Surface           | `#FFFFFF`     | Clean white               |
| Text              | `#000000`     | Black ink                 |
| Text Muted        | `#525252`     | Dark gray (high contrast) |
| Border            | `#000000`     | Black borders (3px thick) |

**Yellow Scale**:
| Shade | Hex | Usage |
|-------|-----|-------|
| 200 (Glow) | `#FFF8A3` | Subtle highlight |
| 400 (Hot) | `#FFEA3D` | Bright accent |
| 500 (PRIMARY) | `#FFE500` | Main electric yellow |
| 700 (Deep) | `#CCB700` | Dark accent |

**Design Rules**:

- Zero border radius (sharp edges)
- Thick borders (2-3px)
- Hard shadows (no blur) - e.g., `6px 6px 0 #000000`
- BAM! aesthetic - caution tape energy

**Fonts**: `'Inter'` (all weights)

**Location**: `src/theme/papertrail.ts`

---

## 4. Nurture (Relationship Manager)

**Living Garden / Emerald Theme** - Biophilic, organic, glassomorphic

### Core Brand Colors

| Token            | Hex           | Usage                                  |
| ---------------- | ------------- | -------------------------------------- |
| **Primary**      | **`#059669`** | **Emerald 600** - growth, main actions |
| Primary Light    | `#10B981`     | Emerald 500 - hover states             |
| Primary Dark     | `#047857`     | Emerald 700 - active states            |
| **Secondary**    | **`#F59E0B`** | **Warm Amber** - contrast, energy      |
| Background Base  | `#0D1117`     | Warm dark (GitHub-style)               |
| Surface Elevated | `#161B22`     | Cards, elevated surfaces               |
| Text Primary     | `#F0FDF4`     | Emerald 50 - warm white                |
| Text Secondary   | `#A1A1AA`     | Zinc 400                               |
| Text Muted       | `#71717A`     | Zinc 500                               |

### Layer Color Spectrum (7 Layers - Relationship Proximity)

| Layer | Name              | Color       | Hex           | Usage                    |
| ----- | ----------------- | ----------- | ------------- | ------------------------ |
| 0     | **Loved Ones**    | Rose        | `#F43F5E`     | Closest relationships    |
| 1     | **Inner Circle**  | Amber       | `#F59E0B`     | Trusted confidants       |
| 2     | **Clan** (HOME)   | **Emerald** | **`#059669`** | Core community (PRIMARY) |
| 3     | **Tribe**         | Teal        | `#14B8A6`     | Extended network         |
| 4     | **Acquaintances** | Sky         | `#0EA5E9`     | Casual connections       |
| 5     | **Social Nebula** | Slate       | `#64748B`     | Weak ties                |
| 6     | **Graveyard**     | Zinc        | `#52525B`     | Archived/dormant         |

**Relationship Type Colors**:

- Family: `#E11D48` (Rose 600)
- Friend: `#0EA5E9` (Sky 500)
- Business: `#8B5CF6` (Violet 500)

**Design Features**:

- Glassomorphic surfaces with emerald tint
- Organic blob border radii
- Liquid motion animations
- Material 3 inspired

**Fonts**:

- Body: `'Hind Guntur'`, `'Inter'`
- Display/Headers: `'Sorts Mill Goudy'` (serif)
- Subheading: `'Kalam'` (handwritten organic)
- Mono: `'JetBrains Mono'`

**Location**: `src/components/nurture/theme/nurture-design.ts`

---

## 5. BrainGate (Chrome Extension / Sync Hub)

**Nightfall + Papermorphic Design**

### Core Brand Colors (Nightfall - Dark Theme)

| Token            | Hex           | Usage                            |
| ---------------- | ------------- | -------------------------------- |
| **Primary**      | **`#D84727`** | **Burnt Tangerine** - main brand |
| Primary Hover    | `#E85A3A`     | Hover state                      |
| **Secondary**    | **`#FFB30F`** | **Amber Flame** - accent         |
| **Success**      | **`#1D9E5C`** | **Turf Green** - positive        |
| Background       | `#0D0F0D`     | Deep charcoal                    |
| Surface          | `#151815`     | Paper warm                       |
| Surface Elevated | `#1C1F1C`     | Paper sepia                      |
| Border           | `#353835`     | Ink faint                        |
| Text Primary     | `#F0F4EF`     | Porcelain                        |
| Text Secondary   | `#E0E4DF`     | Ink dark                         |
| Text Muted       | `#808580`     | Ink light                        |

### Papermorphic Palette (Light Mode Cards)

| Token     | Hex                       | Usage              |
| --------- | ------------------------- | ------------------ |
| White     | `#FAFAFA`                 | Pure white surface |
| Cream     | `#F5F2E8`                 | Warm paper         |
| Warm      | `#FAF8F0`                 | Warm white variant |
| Shadow    | `rgba(0, 0, 0, 0.08)`     | Soft shadows       |
| Fold      | `rgba(0, 0, 0, 0.04)`     | Paper fold effect  |
| Ink       | `#1A1A2E`                 | Dark text          |
| Pencil    | `#6B7280`                 | Muted text         |
| Highlight | `rgba(216, 71, 39, 0.08)` | Primary tint       |

### Extended Accent Palette

| Color   | Hex       | Usage            |
| ------- | --------- | ---------------- |
| Indigo  | `#6366F1` | Feature accents  |
| Violet  | `#8B5CF6` | Premium features |
| Cyan    | `#06B6D4` | Info/neutral     |
| Emerald | `#10B981` | Success states   |
| Amber   | `#F59E0B` | Warning states   |
| Rose    | `#F43F5E` | Alert states     |

### Brand Gradients

```css
/* Hero */
linear-gradient(135deg, #D84727 0%, #FFB30F 50%, #1D9E5C 100%)

/* Hero Subtle */
linear-gradient(135deg, #D84727 0%, #E85A3A 100%)

/* Card Background */
linear-gradient(145deg, rgba(216, 71, 39, 0.06), rgba(255, 179, 15, 0.03))

/* Glow */
radial-gradient(ellipse at 50% 0%, rgba(216, 71, 39, 0.12), transparent 60%)

/* Paper */
linear-gradient(145deg, #FAFAFA, #F5F2E8)
```

**Fonts**:

- Brand: `'Shupp'`, `'DM Sans'`
- Heading/Body: `'Inter'`
- Mono: `'JetBrains Mono'`

**Location**: `src/components/brain-gate/BrainGateApp.tsx`, `src/components/brain-gate/marketing/tokens.ts`

---

## 6. Celander (Calendar - Liquid Theme)

**Fluid, Adaptive Design**

| Token      | Hex       | Usage         |
| ---------- | --------- | ------------- |
| Primary    | `#3B82F6` | Ocean blue    |
| Secondary  | `#06B6D4` | Cyan stream   |
| Accent     | `#8B5CF6` | Violet ripple |
| Background | `#F0F9FF` | Light sky     |
| Surface    | `#FFFFFF` | White         |
| Text       | `#0F172A` | Deep water    |
| Text Muted | `#64748B` | Misty gray    |
| Border     | `#E2E8F0` | Foam white    |

**Design Features**:

- Organic blob border radii
- Fluid animations
- Water ripple effects

**Fonts**:

- Heading: `'Dosis'`
- Body: `'Gafata'`

**Location**: `src/theme/liquid.ts`

---

## Quick App Identification by Primary Color

| App            | Primary Color       | Hex           | Vibe                |
| -------------- | ------------------- | ------------- | ------------------- |
| **TACo Core**  | Coral               | `#FF6B6B`     | Warm, human         |
| **Tempo**      | Purple              | `#5E6AD2`     | Focus, productivity |
| **Tenure**     | Dynamic (RIASEC)    | 6 colors      | Career personality  |
| **PaperTrail** | **ELECTRIC YELLOW** | **`#FFE500`** | Bold, attention     |
| **Nurture**    | Emerald             | `#059669`     | Growth, nature      |
| **BrainGate**  | Burnt Tangerine     | `#D84727`     | Premium, sync       |
| **Celander**   | Ocean Blue          | `#3B82F6`     | Flow, adaptive      |

---

## Color Accessibility Notes

**All apps maintain WCAG AA compliance (4.5:1 contrast minimum).**

- **Tempo**: 20:1 contrast on text (AAA)
- **PaperTrail**: Pure black on white (21:1, AAA)
- **Nurture**: Emerald primary tested against dark bg (AA+)
- **BrainGate**: High contrast text colors (AA+)

**Motion**: All animations respect `prefers-reduced-motion` media query.

---

## Usage Guidelines

### For Canva/Design Tools

1. **Create color palettes per app** using the hex codes above
2. **Use app primary colors** for main brand recognition
3. **Leverage gradients** for BrainGate and Tenure marketing
4. **Match font families** for consistency

### For Development

1. **Import theme files** from their respective locations
2. **Use design tokens** (don't hardcode colors)
3. **Reference this doc** when adding new features
4. **Maintain contrast ratios** when introducing new colors

### For Marketing

1. **TACo Core**: Use coral/teal/yellow trio
2. **Individual Apps**: Use app-specific primary colors
3. **Cross-App Materials**: Consider using TACo Core palette
4. **Premium Features**: BrainGate burnt tangerine, Nurture emerald

---

## Related Documentation

- **Implementation**: See `/src/theme/` and app-specific theme folders
- **Design System**: `docs/context_engineering/design/DESIGN_SYSTEM.md`
- **AI Agent Instructions**: `AGENTS.md`
- **Component Libraries**: Each app has UI component folders using these colors

---

**Maintained by**: Thoughtful App Co.  
**Contact**: For questions or updates, see `CONTRIBUTING.md`
