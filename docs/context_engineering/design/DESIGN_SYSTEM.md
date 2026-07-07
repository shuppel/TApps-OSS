# Thoughtful App Co. - Design Specifications

## Overview

Multiple distinct design systems for the TACo app suite under one brand umbrella.

**📚 For complete color palette reference**: See [COLOR_PALETTES.md](../../COLOR_PALETTES.md)

---

## Apps in the TACo Suite

1. **Tempo** - Brain dump & productivity (Dark purple/amber)
2. **Tenure** - Job search & career (RIASEC 6-color system)
3. **PaperTrail** - News aggregator (Black/electric yellow)
4. **Nurture** - Relationship manager (Emerald/organic)
5. **BrainGate** - Chrome extension/sync (Burnt tangerine/amber)
6. **Celander** - Calendar (Ocean blue/liquid)

---

## 1. NURTURE - Living Garden Design System

### Design Philosophy

_"Nature flows, technology grows"_

A biophilic, glassomorphic design language that evokes growth, cultivation, and natural connection. Emerald primary with warm earth tones represents the nurturing of relationships.

### Typography

| Element    | Font               | Weight | Size |
| ---------- | ------------------ | ------ | ---- |
| Display    | Sorts Mill Goudy   | 400    | 48px |
| Heading    | Sorts Mill Goudy   | 400    | 30px |
| Subheading | Kalam              | 400    | 24px |
| Body       | Hind Guntur, Inter | 400    | 16px |
| Caption    | Hind Guntur        | 500    | 12px |

**Rationale**: Serif for elegance (Sorts Mill Goudy), handwritten organic feel (Kalam), clean readable sans (Hind Guntur).

### Color Palette

| Token      | Hex                       | Usage                              |
| ---------- | ------------------------- | ---------------------------------- |
| Primary    | `#059669`                 | Emerald 600 - growth, main actions |
| Secondary  | `#F59E0B`                 | Warm Amber - contrast, energy      |
| Background | `#0D1117`                 | Warm dark (GitHub-style)           |
| Surface    | `#161B22`                 | Elevated surfaces                  |
| Text       | `#F0FDF4`                 | Emerald 50 - warm white            |
| Text Muted | `#71717A`                 | Zinc 500 - secondary text          |
| Border     | `rgba(5, 150, 105, 0.18)` | Glass borders                      |

**Implementation**: `src/components/nurture/theme/nurture-design.ts`

### Spacing Scale

```
xs: 4px   | sm: 8px   | md: 16px
lg: 24px  | xl: 40px  | xxl: 64px
```

### Border Radius

| Token   | Value                               | Usage            |
| ------- | ----------------------------------- | ---------------- |
| sm      | 8px                                 | Small elements   |
| md      | 16px                                | Buttons, inputs  |
| lg      | 24px                                | Cards            |
| organic | `60% 40% 50% 50% / 40% 50% 50% 60%` | Decorative blobs |

### Shadows

- **sm**: `0 2px 8px rgba(45, 90, 69, 0.08)` - subtle lift
- **md**: `0 8px 24px rgba(45, 90, 69, 0.12)` - hover states
- **lg**: `0 16px 48px rgba(45, 90, 69, 0.16)` - FAB, modals

### Key Components

- **Contact Cards**: Organic blob backgrounds, growth stage icons (seedling → flourishing)
- **FAB**: 64px diameter, gradient fill, positioned for thumb reach
- **Stats Grid**: Gradient backgrounds derived from growth colors

### Accessibility Notes

- All text meets WCAG AA 4.5:1 contrast
- Organic animations respect `prefers-reduced-motion`
- Touch targets minimum 44px

### Layer Color Spectrum (Relationship Proximity)

7 layers from intimate to distant:

| Layer | Name          | Color   | Hex       | Temperature |
| ----- | ------------- | ------- | --------- | ----------- |
| 0     | Loved Ones    | Rose    | `#F43F5E` | Warmest     |
| 1     | Inner Circle  | Amber   | `#F59E0B` | Warm        |
| 2     | Clan (HOME)   | Emerald | `#059669` | Balance     |
| 3     | Tribe         | Teal    | `#14B8A6` | Cool        |
| 4     | Acquaintances | Sky     | `#0EA5E9` | Cooler      |
| 5     | Social Nebula | Slate   | `#64748B` | Distant     |
| 6     | Graveyard     | Zinc    | `#52525B` | Archived    |

**Design Features**:

- Glassomorphic surfaces with emerald tint
- Organic blob border radii: `60% 40% 50% 50% / 40% 50% 50% 60%`
- Liquid motion animations with natural physics
- Material 3 inspired tonal surfaces

---

## 2. TENURE - RIASEC Career System

### Design Philosophy

_"Dynamic identity based on career personality"_

Uses Holland Codes (RIASEC) to create personalized duotone color schemes that reflect user's career interests.

### The RIASEC 6-Color System

**Core Identity Colors**:

| Type          | Color           | Hex       | Temperature | Traits                     |
| ------------- | --------------- | --------- | ----------- | -------------------------- |
| Realistic     | Neon Orange     | `#F97316` | Hot         | Practical, hands-on        |
| Investigative | Neon Purple     | `#8B5CF6` | Cool        | Analytical, intellectual   |
| Artistic      | Hot Pink        | `#EC4899` | Hot         | Creative, expressive       |
| Social        | Emerald Green   | `#10B981` | Cool        | Helping, interpersonal     |
| Enterprising  | Electric Yellow | `#EAB308` | Hot         | Persuasive, leadership     |
| Conventional  | Cyan            | `#06B6D4` | Cool        | Organized, detail-oriented |

### Duotone System

- **User with RIASEC profile**: Top 2 types determine primary/secondary colors
- **Default** (no profile): Purple (#8B5CF6) + Pink (#EC4899)
- **Complementary pairing**: Realistic↔Investigative, Artistic↔Social, etc.
- **Adjacent pairing**: For subtle harmony (same temperature)

### Base Theme

- Background: `#0A0A0A` (near black)
- Surfaces: Dark with RIASEC accent glows and gradients
- Typography: Dosis (headings), Gafata (body)

### Pipeline Status Colors

Each status maps to a RIASEC type:

| Status       | RIASEC Type   | Color  |
| ------------ | ------------- | ------ |
| Saved        | Conventional  | Cyan   |
| Applied      | Enterprising  | Yellow |
| Screening    | Investigative | Purple |
| Interviewing | Social        | Green  |
| Offered      | Artistic      | Pink   |
| Rejected     | Realistic     | Orange |

**Implementation**: `src/components/tenure/pipeline/theme/riasec-colors.ts`

---

## 3. PAPERTRAIL - Construction Paper Pop

### Design Philosophy

_"BAM! Bold, tactile, attention-demanding news"_

High contrast black/white with ELECTRIC YELLOW accents. Feels like construction paper you could peel off the screen.

### Color Palette

| Token      | Hex           | Usage                      |
| ---------- | ------------- | -------------------------- |
| Primary    | `#000000`     | Pure black                 |
| **Accent** | **`#FFE500`** | **ELECTRIC YELLOW (STAR)** |
| Background | `#F5F5F0`     | Warm paper white           |
| Surface    | `#FFFFFF`     | Clean white                |
| Text       | `#000000`     | Black ink                  |
| Border     | `#000000`     | BLACK borders (3px thick)  |

### Yellow Scale

- 200: `#FFF8A3` (Glow)
- 400: `#FFEA3D` (Hot)
- **500**: **`#FFE500`** (PRIMARY)
- 700: `#CCB700` (Deep)

### Design Rules

- **Zero border radius** - sharp edges only
- **Thick borders** - 2-3px, no wimpy lines
- **Hard shadows** - no blur, e.g., `6px 6px 0 #000000`
- **Bold typography** - Inter 700-900 weight

**Implementation**: `src/theme/papertrail.ts`

---

## 5. BRAINGATE - Nightfall + Papermorphic Sync

### Design Philosophy

_"Premium sync bridge between devices"_

Combines dark Nightfall theme with light Papermorphic cards for a versatile, premium extension experience.

### Typography

| Element | Font           | Weight | Size |
| ------- | -------------- | ------ | ---- |
| Brand   | Shupp, DM Sans | 600    | 24px |
| Heading | Inter          | 600    | 20px |
| Body    | Inter          | 400    | 16px |
| Mono    | JetBrains Mono | 400    | 14px |

### Color Palette (Nightfall - Dark)

| Token       | Hex           | Usage                      |
| ----------- | ------------- | -------------------------- |
| **Primary** | **`#D84727`** | **Burnt Tangerine (STAR)** |
| Secondary   | `#FFB30F`     | Amber Flame                |
| Success     | `#1D9E5C`     | Turf Green                 |
| Background  | `#0D0F0D`     | Deep charcoal              |
| Surface     | `#151815`     | Paper warm                 |
| Text        | `#F0F4EF`     | Porcelain                  |
| Border      | `#353835`     | Ink faint                  |

### Papermorphic Palette (Light Mode)

| Token     | Hex                       | Usage        |
| --------- | ------------------------- | ------------ |
| White     | `#FAFAFA`                 | Pure white   |
| Cream     | `#F5F2E8`                 | Warm paper   |
| Shadow    | `rgba(0, 0, 0, 0.08)`     | Soft shadows |
| Highlight | `rgba(216, 71, 39, 0.08)` | Primary tint |

### Brand Gradients

```css
/* Hero */
linear-gradient(135deg, #D84727 0%, #FFB30F 50%, #1D9E5C 100%)

/* Card */
linear-gradient(145deg, rgba(216, 71, 39, 0.06), rgba(255, 179, 15, 0.03))
```

**Implementation**: `src/components/brain-gate/marketing/tokens.ts`

---

## 6. CELANDER - Liquid Flow Calendar

### Design Philosophy

_"Fluid, adaptive time management"_

Water-inspired design with organic animations and flowing interactions.

### Color Palette

| Token      | Hex       | Usage         |
| ---------- | --------- | ------------- |
| Primary    | `#3B82F6` | Ocean blue    |
| Secondary  | `#06B6D4` | Cyan stream   |
| Accent     | `#8B5CF6` | Violet ripple |
| Background | `#F0F9FF` | Light sky     |
| Text       | `#0F172A` | Deep water    |

**Implementation**: `src/theme/liquid.ts`

---

## Shared Patterns

### Tooltip Rendering (MANDATORY)

**ALL tooltips MUST use SolidJS Portal.** This is a project-wide requirement.

```typescript
import { Portal } from 'solid-js/web';

<Portal>
  <Show when={showTooltip()}>
    <div style={{ position: 'fixed', left: `${x}px`, top: `${y}px`, 'z-index': 10000 }}>
      {/* Tooltip content */}
    </div>
  </Show>
</Portal>
```

**Why:** Parent containers with `transform`, `filter`, or `overflow: hidden` break `position: fixed`. Portal renders at document root, escaping these issues.

**Full documentation:** See [TOOLTIP_POSITIONING.md](./TOOLTIP_POSITIONING.md)

### Fitt's Law Optimizations

1. **Touch targets**: Minimum 44px, primary actions 64px
2. **FAB positioning**: Bottom-right corner (thumb zone on mobile)
3. **Full-width buttons**: On mobile breakpoints
4. **Tab navigation**: Large hit areas with generous padding

### Responsive Breakpoints

```css
--bp-sm: 640px;
--bp-md: 768px;
--bp-lg: 1024px;
--bp-xl: 1280px;
```

### Animation Timing

```css
--ease-bounce: cubic-bezier(0.34, 1.56, 0.64, 1);
--ease-smooth: cubic-bezier(0.4, 0, 0.2, 1);
--duration-fast: 150ms;
--duration-normal: 300ms;
--duration-slow: 500ms;
```

### Icon System

**Company-Level Icon Standard: Doodle Icons**

For **all Thoughtful App Co. company-level features** (admin, user management, billing, auth, marketing pages, investors page, footer, etc.), use the **Doodle Icons** system.

**Implementation:** `src/components/common/DoodleIcons.tsx`

**Design Philosophy:**

- Hand-drawn, sketchy aesthetic that reflects TACo's human-first, artistic approach
- Consistent stroke width (1.5px) with organic, imperfect lines
- Subtle accent strokes for authenticity
- Inspired by [Khushmeen's Doodle Icons](https://khushmeen.com/icons.html)

**Available Icons:**

| Icon              | Use Case                                  | Typical Color      |
| ----------------- | ----------------------------------------- | ------------------ |
| `DoodleHeart`     | Human Good, Community, Love               | `#FF6B6B` (Coral)  |
| `DoodleShield`    | Local-First, Privacy, Security            | `#4ECDC4` (Teal)   |
| `DoodleSparkle`   | Anti-Dark Patterns, Good Design, Magic    | `#FFE66D` (Yellow) |
| `DoodlePeople`    | Open Contribution, Community, Team        | `#9333EA` (Purple) |
| `DoodleLightbulb` | Ideas, Innovation, Learning               | `#4ECDC4` (Teal)   |
| `DoodleRocket`    | Launch, Progress, Growth                  | `#FFE66D` (Yellow) |
| `DoodlePhone`     | Phone as Server, Mobile-First             | `#4ECDC4` (Teal)   |
| `DoodlePalette`   | Design, Artistic, Creativity              | `#FF6B6B` (Coral)  |
| `DoodleCompass`   | Blue Ocean, Direction, Strategy           | `#4ECDC4` (Teal)   |
| `DoodleHandshake` | Partnership, Sponsors, Collaboration      | `#FF6B6B` (Coral)  |
| `DoodleCode`      | Open Source, Development                  | `#9333EA` (Purple) |
| `DoodleLeaf`      | Growth, Natural Lifecycle, Sustainability | `#10B981` (Green)  |

**Usage:**

```tsx
import { DoodleHeart, DoodleShield } from '@/components/common/DoodleIcons';

// Standard usage
<DoodleHeart size={24} color="#FF6B6B" />

// With custom props
<DoodleShield
  size={32}
  color="#4ECDC4"
  style={{ opacity: 0.8 }}
  class="custom-class"
/>
```

**Props Interface:**

- `size?: number` - Icon dimensions (default: 24)
- `color?: string` - Stroke color (default: currentColor)
- `style?: JSX.CSSProperties` - Custom inline styles
- `class?: string` - CSS class name

**Where to Use:**

- ✅ Homepage footer (Philosophy section)
- ✅ Investors page (Key Initiatives)
- ✅ Pricing page (company features)
- ✅ Auth flows (login, signup, verification)
  - `LoginModal`: DoodleShield for security, DoodleSparkle for "magic link" success
  - `Paywall`: DoodleRocket for upgrades, DoodleShield for backup/sync
- ✅ User account/billing pages
- ✅ Admin panels
- ✅ Marketing/landing pages
- ✅ Documentation headers

**Where NOT to Use:**

- ❌ Individual app interfaces (Tempo, Tenure, Nurture, etc. have their own icon systems)
- ❌ App-specific features (use app's design system icons)

**Color Palette:**

Match TACo brand colors:

- **Coral** `#FF6B6B` - Warm, human, community
- **Teal** `#4ECDC4` - Trust, security, technology
- **Yellow** `#FFE66D` - Innovation, energy, creativity
- **Purple** `#9333EA` - Premium, collaboration, open source
- **Green** `#10B981` - Growth, sustainability, success

**Accessibility:**

- Minimum size: 18px for UI elements, 24px for prominent features
- Always provide meaningful context (aria-label or visible text)
- Ensure sufficient color contrast (4.5:1 minimum)

---

## 4. TEMPO - Premium Dark Time-Management System

### Design Philosophy

_"Rhythm for work. Clarity through focus."_

A premium dark mode design system optimized for extended work sessions and task management. Combines modern glass-morphic aesthetics with high-contrast accessibility.

### Typography

| Element       | Font       | Weight | Size |
| ------------- | ---------- | ------ | ---- |
| Heading 2XL   | Geist      | 600    | 24px |
| Heading Large | Geist      | 500    | 16px |
| Body          | Geist      | 400    | 14px |
| Caption       | Geist      | 400    | 12px |
| Monospace     | Geist Mono | 400    | 14px |

**Rationale**: Geist (variable font) for modern, precise readability. Geist Mono for task input and code-like content.

### Color Palette

| Token      | Hex       | Usage               | Contrast   |
| ---------- | --------- | ------------------- | ---------- |
| Background | `#0D0D0D` | Near black          | -          |
| Surface    | `#1A1A1A` | Elevated surface    | -          |
| Primary    | `#5E6AD2` | Linear purple       | 4.5:1 ✓ AA |
| Secondary  | `#6B7280` | Slate gray          | -          |
| Accent     | `#F59E0B` | Amber (active)      | -          |
| Text       | `#F9FAFB` | High contrast white | 20:1 ✓ AAA |
| Text Muted | `#9CA3AF` | Muted gray          | 4.8:1 ✓ AA |
| Border     | `#2D2D2D` | Subtle borders      | -          |

### Task Status Colors

| Status      | Hex       | Usage            |
| ----------- | --------- | ---------------- |
| Backlog     | `#6B7280` | Gray             |
| In Progress | `#5E6AD2` | Purple (primary) |
| Done        | `#10B981` | Green            |
| Cancelled   | `#EF4444` | Red              |

### Spacing Scale

```
xs: 4px    | sm: 8px    | md: 12px
lg: 16px   | xl: 20px   | 2xl: 24px | 3xl: 32px
```

### Border Radius

| Token | Value  | Usage                   |
| ----- | ------ | ----------------------- |
| sm    | 6px    | Small elements, buttons |
| md    | 8px    | Input fields            |
| lg    | 12px   | Cards, panels           |
| full  | 9999px | Badges, pills           |

### Shadows

- **sm**: `0 1px 2px rgba(0, 0, 0, 0.2)` - subtle depth
- **md**: `0 4px 6px rgba(0, 0, 0, 0.3)` - hover lift
- **lg**: `0 10px 15px rgba(0, 0, 0, 0.4)` - modals, emphasis

### Transitions

- **fast**: `0.15s cubic-bezier(0.4, 0, 0.2, 1)` - quick interactions
- **normal**: `0.2s cubic-bezier(0.4, 0, 0.2, 1)` - standard movement
- **slow**: `0.3s cubic-bezier(0.4, 0, 0.2, 1)` - deliberate reveal

### Key Components

#### Buttons

Five semantic variants:

- **Default (Primary)**: Full-color action buttons with hover darkening
- **Secondary**: Muted background for secondary actions
- **Outline**: Bordered variant for tertiary actions
- **Ghost**: Text-only with transparent background
- **Icon**: Icon-only buttons for compact UI

Size variants: `default` (36px), `sm` (32px), `lg` (40px), `icon` (36px)

#### Cards

Glass-morphic containers with:

- Semi-transparent background (`#1A1A24`)
- Subtle 1px border in `#2A2A3A`
- Soft shadow for depth
- Padding: 24px (header/footer), responsive content

Subcomponents:

- `CardHeader`: Flex column with 6px gap
- `CardTitle`: 24px semibold with letter-spacing
- `CardDescription`: Muted, secondary text
- `CardContent`: Flush with header/footer
- `CardFooter`: Flex row with padding

#### Badges

Status indicators with 4 variants:

- **Default**: Primary color background
- **Secondary**: Muted background
- **Destructive**: Red background for errors
- **Outline**: Bordered variant

Responsive padding: 6px 12px with rounded pill shape.

#### Input/Textarea

- Inline style borders in secondary color
- Focus ring in primary color
- Monospace font for textarea (task input)
- Disabled state: reduced opacity with `pointer-events: none`

#### Progress Bars

Visual task completion indicator

- Full-width container with rounded track
- Foreground bar updates dynamically
- Color indicates status (primary/frog)

### Responsive Design

| Breakpoint | Width          | Behavior                                   |
| ---------- | -------------- | ------------------------------------------ |
| Desktop    | > 1024px       | 2-column grid (1.5fr content, 1fr sidebar) |
| Tablet     | 768px - 1024px | Single column, stack sidebar below         |
| Mobile     | < 768px        | Full-width, reduced padding                |
| Compact    | < 640px        | Minimal padding (12px), compact spacing    |

### Accessibility

- **WCAG AA Compliant**: All interactive elements meet 4.5:1 minimum contrast
- **WCAG AAA Compliant**: Primary destructive and frog colors achieve 6:1+
- **Motion Respect**: All animations respect `prefers-reduced-motion` media query
- **Keyboard Navigation**: Full keyboard support with visible focus states
- **Touch Targets**: Minimum 36px for buttons, 44px preferred

### Implementation Details

**Design System Location**: `src/components/tempo/theme/tempo-design.ts`

- Centralized token definitions (colors, typography, spacing, radius, shadows)
- Component preset styles (buttons, cards, badges, inputs)
- No external CSS framework—pure inline styles via Solid.js

**UI Components**: `src/components/tempo/ui/`

- Modular, reusable components with mergeProps/splitProps
- Full TypeScript support with JSX.ButtonHTMLAttributes extension
- Variant system for semantic meaning and visual feedback

**Global Styles**: `src/index.tsx`

- Font-face declarations for Geist and Geist Mono
- Global resets and normalization
- Animation definitions (@keyframes)
- Responsive media query handling

### Design Tokens Export

All tokens are exported via TypeScript for type-safe usage:

```typescript
// Tempo
import { tempoDesign, tempoComponents } from '@/components/tempo/theme/tempo-design';

// Tenure (RIASEC)
import { riasecColors, getDuotoneColors } from '@/components/tenure/pipeline/theme/riasec-colors';

// Nurture
import { nurtureDesign, nurtureComponents } from '@/components/nurture/theme/nurture-design';

// PaperTrail
import { papertrail, yellowScale } from '@/theme/papertrail';

// BrainGate
import { mktTokens } from '@/components/brain-gate/marketing/tokens';

// Celander
import { liquid, liquidGradients } from '@/theme/liquid';
```

---

## App Color Quick Reference

| App        | Primary Color       | Hex           | Vibe            |
| ---------- | ------------------- | ------------- | --------------- |
| TACo Core  | Coral               | `#FF6B6B`     | Warm, human     |
| Tempo      | Purple              | `#5E6AD2`     | Focus, minimal  |
| Tenure     | Dynamic (RIASEC)    | 6 colors      | Career identity |
| PaperTrail | **ELECTRIC YELLOW** | **`#FFE500`** | **Bold, BAM!**  |
| Nurture    | Emerald             | `#059669`     | Growth, organic |
| BrainGate  | Burnt Tangerine     | `#D84727`     | Premium sync    |
| Celander   | Ocean Blue          | `#3B82F6`     | Fluid, adaptive |

---

## Theme TypeScript Interface

```typescript
interface Theme {
  name: string;
  colors: {
    primary: string;
    secondary: string;
    accent: string;
    background: string;
    surface: string;
    text: string;
    textMuted: string;
    border: string;
  };
  fonts: {
    body: string;
    heading: string;
  };
  spacing: {
    xs: string;
    sm: string;
    md: string;
    lg: string;
    xl: string;
    xxl: string;
  };
  radii: {
    sm: string;
    md: string;
    lg: string;
    organic: string;
  };
  shadows: {
    sm: string;
    md: string;
    lg: string;
  };
}
```
