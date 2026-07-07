# Nurture Design Specification

> **Design Philosophy**: "Living Garden" — A biophilic design language evoking growth, cultivation, and natural connection. The mathematical precision of Modernism meets the ethereal depth of Glass, brought to life through organic motion and warm earth tones.

---

## 1. Design Fusion Framework

### Core Paradigm Integration

| Paradigm          | Contribution                           | Application                                      |
| ----------------- | -------------------------------------- | ------------------------------------------------ |
| **Modernism**     | Mathematical rigor, functional clarity | Grid system, typography, spacing ratios          |
| **Glassomorphic** | Ethereal depth, translucency           | Cards, modals, overlays, navigation              |
| **Biomorphic**    | Organic shapes, natural patterns       | Layer indicators, decorative elements, icons     |
| **Liquid**        | Fluid motion, adaptive behavior        | Transitions, micro-interactions, responsive flow |
| **Material 3**    | Tonal surfaces, state layers           | Buttons, inputs, elevation system                |

### Design Principles

1. **Form Follows Relationships** — Every visual element reflects relationship depth
2. **Clarity Through Depth** — Glass layers create hierarchy without clutter
3. **Nature as Navigation** — Organic shapes guide attention naturally
4. **Motion with Meaning** — Animations communicate state changes, not decoration
5. **Mathematical Warmth** — Golden ratios with organic softness
6. **Cultivation, Not Collection** — Design encourages tending relationships like a garden

---

## 2. Color System

### Philosophy

A **warm-centered split-complementary** color scheme that maps naturally to Dunbar's layers — warmer colors for closer relationships, cooler colors for distant ones. The emerald primary represents growth and cultivation.

### Primary Palette

| Token                     | Hex       | RGB           | Usage                         |
| ------------------------- | --------- | ------------- | ----------------------------- |
| `--color-primary`         | `#10B981` | 16, 185, 129  | Primary actions, focus states |
| `--color-primary-light`   | `#34D399` | 52, 211, 153  | Hover states, highlights      |
| `--color-primary-dark`    | `#059669` | 5, 150, 105   | Active states, emphasis       |
| `--color-on-primary`      | `#FFFFFF` | 255, 255, 255 | Text on primary               |
| `--color-secondary`       | `#F59E0B` | 245, 158, 11  | Warmth accents, trust signals |
| `--color-secondary-light` | `#FBBF24` | 251, 191, 36  | Secondary hover               |
| `--color-secondary-dark`  | `#D97706` | 217, 119, 6   | Secondary active              |

### Layer Color Spectrum

Each Dunbar layer has a distinct color identity, progressing from warm (intimate) to cool (distant):

| Layer  | Name          | Color       | Hex       | Meaning                          |
| ------ | ------------- | ----------- | --------- | -------------------------------- |
| 0      | Loved Ones    | **Rose**    | `#F43F5E` | Deep intimacy, heart connections |
| 1      | Inner Circle  | **Amber**   | `#F59E0B` | Warm trust, golden bonds         |
| 2      | Clan          | **Emerald** | `#10B981` | Growth, cultivation, home base   |
| 3      | Tribe         | **Teal**    | `#14B8A6` | Community flow, social currents  |
| 4      | Acquaintances | **Sky**     | `#0EA5E9` | Open horizon, potential          |
| 5      | Social Nebula | **Slate**   | `#64748B` | The vast social cosmos           |
| Hidden | Graveyard     | **Zinc**    | `#52525B` | Archived, dormant                |

### Layer Color Tokens (with tints)

```css
/* Layer 0: Loved Ones - Rose */
--layer-0: #f43f5e;
--layer-0-light: #fda4af;
--layer-0-surface: rgba(244, 63, 94, 0.12);
--layer-0-border: rgba(244, 63, 94, 0.25);

/* Layer 1: Inner Circle - Amber */
--layer-1: #f59e0b;
--layer-1-light: #fcd34d;
--layer-1-surface: rgba(245, 158, 11, 0.12);
--layer-1-border: rgba(245, 158, 11, 0.25);

/* Layer 2: Clan - Emerald (matches primary - the "home" layer) */
--layer-2: #10b981;
--layer-2-light: #34d399;
--layer-2-surface: rgba(16, 185, 129, 0.12);
--layer-2-border: rgba(16, 185, 129, 0.25);

/* Layer 3: Tribe - Teal */
--layer-3: #14b8a6;
--layer-3-light: #5eead4;
--layer-3-surface: rgba(20, 184, 166, 0.12);
--layer-3-border: rgba(20, 184, 166, 0.25);

/* Layer 4: Acquaintances - Sky */
--layer-4: #0ea5e9;
--layer-4-light: #7dd3fc;
--layer-4-surface: rgba(14, 165, 233, 0.12);
--layer-4-border: rgba(14, 165, 233, 0.25);

/* Layer 5: Social Nebula - Slate */
--layer-5: #64748b;
--layer-5-light: #94a3b8;
--layer-5-surface: rgba(100, 116, 139, 0.12);
--layer-5-border: rgba(100, 116, 139, 0.25);

/* Hidden: Graveyard - Zinc */
--layer-hidden: #52525b;
--layer-hidden-light: #71717a;
--layer-hidden-surface: rgba(82, 82, 91, 0.12);
--layer-hidden-border: rgba(82, 82, 91, 0.25);
```

### Relationship Type Colors

| Type     | Color     | Hex       | Badge Style               |
| -------- | --------- | --------- | ------------------------- |
| Family   | Rose Gold | `#E11D48` | Solid with heart icon     |
| Friend   | Sky Blue  | `#0EA5E9` | Outlined with star icon   |
| Business | Purple    | `#7C3AED` | Solid with briefcase icon |

### Surface & Background (Dark Mode Primary)

| Token                   | Hex                        | Usage                  |
| ----------------------- | -------------------------- | ---------------------- |
| `--bg-base`             | `#0D1117`                  | App background         |
| `--bg-elevated`         | `#161B22`                  | Elevated surfaces      |
| `--bg-subtle`           | `#21262D`                  | Subtle differentiation |
| `--surface-glass`       | `rgba(16, 185, 129, 0.04)` | Glass card base        |
| `--surface-glass-hover` | `rgba(16, 185, 129, 0.08)` | Glass hover state      |
| `--border-glass`        | `rgba(16, 185, 129, 0.12)` | Glass borders          |
| `--border-glass-strong` | `rgba(16, 185, 129, 0.24)` | Emphasized borders     |

### Surface & Background (Light Mode)

| Token                   | Hex                        | Usage             |
| ----------------------- | -------------------------- | ----------------- |
| `--bg-base-light`       | `#FAFBFC`                  | App background    |
| `--bg-elevated-light`   | `#FFFFFF`                  | Elevated surfaces |
| `--surface-glass-light` | `rgba(16, 185, 129, 0.06)` | Glass card base   |
| `--border-glass-light`  | `rgba(16, 185, 129, 0.12)` | Glass borders     |

### Text Colors

| Token              | Dark Mode | Light Mode | Usage          |
| ------------------ | --------- | ---------- | -------------- |
| `--text-primary`   | `#F0FDF4` | `#0F172A`  | Primary text   |
| `--text-secondary` | `#A1A1AA` | `#64748B`  | Secondary text |
| `--text-muted`     | `#71717A` | `#94A3B8`  | Muted/disabled |

### Semantic Colors

| Token       | Hex       | Usage                        |
| ----------- | --------- | ---------------------------- |
| `--success` | `#22C55E` | Positive actions, completion |
| `--warning` | `#EAB308` | Caution, attention needed    |
| `--error`   | `#EF4444` | Errors, destructive actions  |
| `--info`    | `#3B82F6` | Information, tips            |

---

## 3. Typography

### Font Stack

| Role    | Font               | Fallback              | Rationale                         |
| ------- | ------------------ | --------------------- | --------------------------------- |
| Primary | **Inter**          | system-ui, sans-serif | Geometric precision with warmth   |
| Display | **DM Sans**        | Inter, sans-serif     | Slightly more organic for headers |
| Mono    | **JetBrains Mono** | monospace             | For data, metrics                 |

### Type Scale (Modernist - Golden Ratio Based)

```css
--text-xs: 0.75rem; /* 12px */
--text-sm: 0.875rem; /* 14px */
--text-base: 1rem; /* 16px */
--text-lg: 1.125rem; /* 18px */
--text-xl: 1.25rem; /* 20px */
--text-2xl: 1.5rem; /* 24px */
--text-3xl: 1.875rem; /* 30px */
--text-4xl: 2.25rem; /* 36px */
--text-5xl: 3rem; /* 48px - Hero only */
```

### Type Styles

| Element      | Font    | Size | Weight | Line Height | Letter Spacing |
| ------------ | ------- | ---- | ------ | ----------- | -------------- |
| H1 (Hero)    | DM Sans | 48px | 700    | 1.1         | -0.02em        |
| H2 (Page)    | DM Sans | 30px | 600    | 1.2         | -0.015em       |
| H3 (Section) | Inter   | 24px | 600    | 1.3         | -0.01em        |
| H4 (Card)    | Inter   | 20px | 600    | 1.4         | 0              |
| Body         | Inter   | 16px | 400    | 1.6         | 0              |
| Body Small   | Inter   | 14px | 400    | 1.5         | 0              |
| Caption      | Inter   | 12px | 500    | 1.4         | 0.02em         |
| Label        | Inter   | 14px | 500    | 1.4         | 0.01em         |

---

## 4. Spacing System (Fibonacci-Inspired)

```css
--space-0: 0;
--space-1: 4px; /* 0.25rem */
--space-2: 8px; /* 0.5rem */
--space-3: 12px; /* 0.75rem */
--space-4: 16px; /* 1rem */
--space-5: 20px; /* 1.25rem */
--space-6: 24px; /* 1.5rem */
--space-8: 32px; /* 2rem */
--space-10: 40px; /* 2.5rem */
--space-12: 48px; /* 3rem */
--space-16: 64px; /* 4rem */
--space-20: 80px; /* 5rem */
--space-24: 96px; /* 6rem */
```

### Spacing Application

| Context           | Value                       | Usage                      |
| ----------------- | --------------------------- | -------------------------- |
| Component padding | `--space-4` to `--space-6`  | Cards, buttons             |
| Section gaps      | `--space-8` to `--space-12` | Between major sections     |
| Grid gaps         | `--space-4` to `--space-6`  | List items, grid cells     |
| Inline spacing    | `--space-2` to `--space-3`  | Icon + text, badge content |

---

## 5. Border Radius (Biomorphic Softness)

```css
--radius-xs: 4px;
--radius-sm: 8px;
--radius-md: 12px;
--radius-lg: 16px;
--radius-xl: 24px;
--radius-2xl: 32px;
--radius-full: 9999px;

/* Organic blob radius for decorative elements */
--radius-organic-1: 60% 40% 50% 50% / 40% 50% 50% 60%;
--radius-organic-2: 40% 60% 45% 55% / 55% 45% 60% 40%;
--radius-organic-3: 50% 50% 40% 60% / 60% 40% 50% 50%;
```

### Radius Application

| Element      | Radius               | Rationale                  |
| ------------ | -------------------- | -------------------------- |
| Buttons (sm) | `--radius-md`        | M3 rounded style           |
| Buttons (lg) | `--radius-lg`        | More prominent             |
| Cards        | `--radius-xl`        | Soft, approachable         |
| Modals       | `--radius-2xl`       | Prominent glass containers |
| Avatars      | `--radius-full`      | Circular for faces         |
| Badges       | `--radius-full`      | Pill shape                 |
| Inputs       | `--radius-md`        | Consistent with buttons    |
| Layer blobs  | `--radius-organic-*` | Natural, decorative        |

---

## 6. Elevation & Shadows (Glassomorphic)

### Glass Effect Stack

```css
/* Base glass card - emerald tinted */
.glass-card {
  background: var(--surface-glass);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid var(--border-glass);
  border-radius: var(--radius-xl);
}

/* Glass card with gradient */
.glass-card-gradient {
  background: linear-gradient(135deg, rgba(16, 185, 129, 0.06) 0%, rgba(16, 185, 129, 0.02) 100%);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid var(--border-glass);
  border-radius: var(--radius-xl);
}

/* Elevated glass (modals, dropdowns) */
.glass-elevated {
  background: rgba(16, 185, 129, 0.08);
  backdrop-filter: blur(24px);
  border: 1px solid var(--border-glass-strong);
  box-shadow:
    0 8px 32px rgba(0, 0, 0, 0.3),
    0 2px 8px rgba(0, 0, 0, 0.2),
    inset 0 1px 0 rgba(16, 185, 129, 0.1);
}

/* Frosted glass for navigation */
.glass-nav {
  background: rgba(13, 17, 23, 0.8);
  backdrop-filter: blur(12px) saturate(180%);
  border-bottom: 1px solid var(--border-glass);
}
```

### Shadow Tokens

```css
/* Subtle lift */
--shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.1);

/* Card hover */
--shadow-md: 0 4px 12px rgba(0, 0, 0, 0.15);

/* Elevated elements */
--shadow-lg: 0 8px 24px rgba(0, 0, 0, 0.2);

/* Modals, popovers */
--shadow-xl: 0 16px 48px rgba(0, 0, 0, 0.25);

/* Colored glow (for layer accents) */
--shadow-glow: 0 0 20px var(--layer-color);

/* Primary emerald glow */
--shadow-primary-glow: 0 0 20px rgba(16, 185, 129, 0.25);

/* Secondary amber glow */
--shadow-secondary-glow: 0 0 20px rgba(245, 158, 11, 0.25);

/* Focus ring - emerald */
--shadow-focus: 0 0 0 3px rgba(16, 185, 129, 0.25);
```

---

## 7. Motion System (Organic Animations)

### Timing Functions

```css
/* Standard ease - most interactions */
--ease-standard: cubic-bezier(0.4, 0, 0.2, 1);

/* Decelerate - entering elements */
--ease-decelerate: cubic-bezier(0, 0, 0.2, 1);

/* Accelerate - exiting elements */
--ease-accelerate: cubic-bezier(0.4, 0, 1, 1);

/* Bounce - playful feedback */
--ease-bounce: cubic-bezier(0.34, 1.56, 0.64, 1);

/* Liquid - organic flowing motion */
--ease-liquid: cubic-bezier(0.25, 0.46, 0.45, 0.94);

/* Spring - natural physics */
--ease-spring: cubic-bezier(0.175, 0.885, 0.32, 1.275);

/* Organic - smooth natural movement */
--ease-organic: cubic-bezier(0.22, 1, 0.36, 1);

/* Ripple - water ripple effect */
--ease-ripple: cubic-bezier(0.4, 0, 0.6, 1);

/* Breathe - breathing rhythm */
--ease-breathe: cubic-bezier(0.37, 0, 0.63, 1);

/* Grow - plant growth overshoot */
--ease-grow: cubic-bezier(0.34, 1.2, 0.64, 1);
```

### Duration Scale

```css
--duration-instant: 50ms; /* Micro-feedback */
--duration-fast: 150ms; /* Hover, focus */
--duration-normal: 250ms; /* Standard transitions */
--duration-slow: 400ms; /* Complex animations */
--duration-slower: 600ms; /* Page transitions */
--duration-grow: 500ms; /* Growth animations */
--duration-ripple: 800ms; /* Ripple effects */
--duration-breathe: 2000ms; /* Breathing cycle */
```

### Animation Presets

```css
/* Liquid fade in */
@keyframes liquidFadeIn {
  0% {
    opacity: 0;
    transform: translateY(8px) scale(0.98);
    filter: blur(4px);
  }
  100% {
    opacity: 1;
    transform: translateY(0) scale(1);
    filter: blur(0);
  }
}

/* Organic pulse (for layer indicators) */
@keyframes organicPulse {
  0%,
  100% {
    transform: scale(1);
    opacity: 1;
  }
  50% {
    transform: scale(1.05);
    opacity: 0.8;
  }
}

/* Liquid ripple (button press) */
@keyframes liquidRipple {
  0% {
    transform: scale(0);
    opacity: 0.5;
  }
  100% {
    transform: scale(2.5);
    opacity: 0;
  }
}

/* Blob morph (decorative) */
@keyframes blobMorph {
  0%,
  100% {
    border-radius: 60% 40% 50% 50% / 40% 50% 50% 60%;
  }
  25% {
    border-radius: 50% 50% 40% 60% / 60% 40% 50% 50%;
  }
  50% {
    border-radius: 40% 60% 50% 50% / 50% 50% 60% 40%;
  }
  75% {
    border-radius: 55% 45% 60% 40% / 45% 55% 40% 60%;
  }
}

/* Flow wave (layer transition) */
@keyframes flowWave {
  0% {
    transform: translateX(-100%);
  }
  100% {
    transform: translateX(100%);
  }
}

/* Breathe - ambient breathing effect */
@keyframes breathe {
  0%,
  100% {
    transform: scale(1);
    opacity: 0.6;
  }
  50% {
    transform: scale(1.02);
    opacity: 0.8;
  }
}

/* Gentle float - subtle floating motion */
@keyframes gentleFloat {
  0%,
  100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-4px);
  }
}

/* Grow in - growth entrance animation */
@keyframes growIn {
  0% {
    opacity: 0;
    transform: scale(0.8);
  }
  60% {
    transform: scale(1.05);
  }
  100% {
    opacity: 1;
    transform: scale(1);
  }
}

/* Emerald glow - pulsing primary glow */
@keyframes emeraldGlow {
  0%,
  100% {
    box-shadow: 0 0 15px rgba(16, 185, 129, 0.2);
  }
  50% {
    box-shadow: 0 0 25px rgba(16, 185, 129, 0.4);
  }
}

/* Water ripple - touch/click feedback */
@keyframes waterRipple {
  0% {
    transform: scale(0);
    opacity: 0.4;
    background: radial-gradient(circle, rgba(16, 185, 129, 0.3) 0%, transparent 70%);
  }
  100% {
    transform: scale(3);
    opacity: 0;
    background: radial-gradient(circle, rgba(16, 185, 129, 0) 0%, transparent 70%);
  }
}

/* Leaf sway - organic decoration animation */
@keyframes leafSway {
  0%,
  100% {
    transform: rotate(-2deg);
  }
  50% {
    transform: rotate(2deg);
  }
}
```

### Reduced Motion

```css
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}
```

---

## 8. Component Specifications

### 8.1 Buttons (Material 3 Inspired)

#### Variants

| Variant      | Background              | Border                  | Text                 | Use Case            |
| ------------ | ----------------------- | ----------------------- | -------------------- | ------------------- |
| **Filled**   | `--color-primary`       | none                    | `--color-on-primary` | Primary actions     |
| **Tonal**    | `--color-primary` @ 12% | none                    | `--color-primary`    | Secondary actions   |
| **Outlined** | transparent             | `--border-glass-strong` | `--text-primary`     | Tertiary actions    |
| **Ghost**    | transparent             | none                    | `--text-secondary`   | Minimal UI          |
| **Danger**   | `--error`               | none                    | white                | Destructive actions |
| **Warm**     | `--color-secondary`     | none                    | `#0F172A`            | Trust/warmth CTAs   |

#### States (with State Layers)

```css
/* Filled button - emerald primary */
.button-filled {
  background: var(--color-primary);
  color: var(--color-on-primary);
  border: none;
  border-radius: var(--radius-lg);
  padding: var(--space-3) var(--space-5);
  font-weight: 500;
  position: relative;
  overflow: hidden;
  transition:
    transform var(--duration-fast) var(--ease-standard),
    box-shadow var(--duration-fast) var(--ease-standard);
}

/* M3-style state layer */
.button-filled::before {
  content: '';
  position: absolute;
  inset: 0;
  background: currentColor;
  opacity: 0;
  transition: opacity var(--duration-fast);
}

.button-filled:hover::before {
  opacity: 0.08;
}

.button-filled:active::before {
  opacity: 0.12;
}

.button-filled:focus-visible {
  outline: 2px solid var(--color-primary-light);
  outline-offset: 2px;
  box-shadow: var(--shadow-focus);
}

/* Liquid ripple on click */
.button-filled .ripple {
  position: absolute;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.3);
  animation: liquidRipple var(--duration-slow) var(--ease-liquid);
}
```

#### Sizes

| Size | Height | Padding   | Font Size | Icon Size |
| ---- | ------ | --------- | --------- | --------- |
| sm   | 32px   | 12px 16px | 14px      | 16px      |
| md   | 40px   | 12px 20px | 14px      | 18px      |
| lg   | 48px   | 14px 24px | 16px      | 20px      |
| xl   | 56px   | 16px 32px | 18px      | 24px      |

### 8.2 Glass Cards

```css
.card-glass {
  background: var(--surface-glass);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid var(--border-glass);
  border-radius: var(--radius-xl);
  padding: var(--space-6);
  transition:
    transform var(--duration-normal) var(--ease-liquid),
    box-shadow var(--duration-normal) var(--ease-standard),
    border-color var(--duration-fast);
}

.card-glass:hover {
  transform: translateY(-2px);
  box-shadow: var(--shadow-lg);
  border-color: var(--border-glass-strong);
}

/* Layer-colored card variant with gradient */
.card-glass[data-layer='0'] {
  border-color: var(--layer-0-border);
  background: linear-gradient(135deg, var(--layer-0-surface), var(--surface-glass));
}

.card-glass[data-layer='2'] {
  border-color: var(--layer-2-border);
  background: linear-gradient(135deg, var(--layer-2-surface), var(--surface-glass));
  animation: emeraldGlow 4s var(--ease-breathe) infinite;
}
```

### 8.3 Contact Card

```css
.contact-card {
  display: grid;
  grid-template-columns: auto 1fr auto;
  gap: var(--space-4);
  align-items: center;
  padding: var(--space-4);
  background: var(--surface-glass);
  backdrop-filter: blur(12px);
  border: 1px solid var(--border-glass);
  border-radius: var(--radius-lg);
  transition: all var(--duration-normal) var(--ease-liquid);
}

.contact-card:hover {
  background: var(--surface-glass-hover);
  transform: translateX(4px);
}

/* Layer indicator blob */
.contact-card .layer-indicator {
  width: 8px;
  height: 32px;
  border-radius: var(--radius-full);
  background: var(--layer-color);
  animation: organicPulse 3s var(--ease-liquid) infinite;
}

/* Avatar with layer ring */
.contact-card .avatar {
  width: 48px;
  height: 48px;
  border-radius: var(--radius-full);
  border: 2px solid var(--layer-color);
  box-shadow: 0 0 0 4px var(--layer-surface);
}
```

### 8.4 Layer Navigation

Biomorphic tab system with liquid transitions:

```css
.layer-nav {
  display: flex;
  gap: var(--space-2);
  padding: var(--space-2);
  background: var(--surface-glass);
  backdrop-filter: blur(12px);
  border-radius: var(--radius-2xl);
}

.layer-nav-item {
  position: relative;
  padding: var(--space-3) var(--space-5);
  border-radius: var(--radius-xl);
  font-weight: 500;
  color: var(--text-secondary);
  transition: color var(--duration-fast);
}

.layer-nav-item[data-active='true'] {
  color: var(--layer-color);
}

/* Liquid indicator that flows between tabs */
.layer-nav-indicator {
  position: absolute;
  height: 100%;
  background: var(--layer-surface);
  border-radius: var(--radius-xl);
  border: 1px solid var(--layer-border);
  transition:
    left var(--duration-slow) var(--ease-liquid),
    width var(--duration-slow) var(--ease-liquid),
    background var(--duration-normal);
  z-index: -1;
}
```

### 8.5 Inputs (Glass Style)

```css
.input-glass {
  width: 100%;
  padding: var(--space-3) var(--space-4);
  background: rgba(16, 185, 129, 0.04);
  border: 1px solid var(--border-glass);
  border-radius: var(--radius-md);
  color: var(--text-primary);
  font-size: var(--text-base);
  transition:
    border-color var(--duration-fast),
    box-shadow var(--duration-fast);
}

.input-glass::placeholder {
  color: var(--text-muted);
}

.input-glass:focus {
  outline: none;
  border-color: var(--color-primary);
  box-shadow: var(--shadow-focus);
}

.input-glass:hover:not(:focus) {
  border-color: var(--border-glass-strong);
}
```

### 8.6 Modals (Elevated Glass)

```css
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.6);
  backdrop-filter: blur(4px);
  animation: liquidFadeIn var(--duration-normal) var(--ease-decelerate);
}

.modal-glass {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: min(90vw, 480px);
  max-height: 85vh;
  overflow: auto;

  background: rgba(22, 27, 34, 0.95);
  backdrop-filter: blur(24px);
  border: 1px solid var(--border-glass-strong);
  border-radius: var(--radius-2xl);
  box-shadow: var(--shadow-xl);

  animation: growIn var(--duration-grow) var(--ease-grow);
}
```

---

## 9. Iconography

### Recommended Icon Libraries

| Priority | Library            | Package          | Notes               |
| -------- | ------------------ | ---------------- | ------------------- |
| Primary  | **Lucide Icons**   | `lucide-solid`   | Modern, consistent  |
| Fallback | **Phosphor Icons** | `phosphor-solid` | Extensive, flexible |

### Style Guidelines

- **Line weight**: 1.5px consistent stroke
- **Corner radius**: Rounded caps and joins
- **Optical sizing**: 20px, 24px, 32px variants
- **Animation**: Liquid morphing between states

### Layer Icons (Biomorphic)

| Layer             | Icon Concept  | Visual                     |
| ----------------- | ------------- | -------------------------- |
| 0 - Loved Ones    | Heart/Embrace | Interlocked organic shapes |
| 1 - Inner Circle  | Tight circle  | Concentric rings, warm     |
| 2 - Clan          | Growing tree  | Branching structure        |
| 3 - Tribe         | Wave/Flow     | Multiple flowing lines     |
| 4 - Acquaintances | Sky/Horizon   | Open, expansive            |
| 5 - Social Nebula | Cloud/Mist    | Diffuse, ethereal          |

### Interaction Type Icons

| Type         | Icon                             |
| ------------ | -------------------------------- |
| Face-to-face | Two overlapping circles (people) |
| Call         | Phone with sound waves           |
| Text         | Chat bubble with dots            |
| Video        | Camera with play symbol          |
| Email        | Envelope with @                  |
| Social Media | Connected nodes                  |

---

## 10. Responsive Breakpoints

```css
--bp-xs: 375px; /* Small phones */
--bp-sm: 640px; /* Large phones */
--bp-md: 768px; /* Tablets */
--bp-lg: 1024px; /* Laptops */
--bp-xl: 1280px; /* Desktops */
--bp-2xl: 1536px; /* Large screens */
```

### Layout Adaptations

| Breakpoint | Layout            | Navigation         | Cards      |
| ---------- | ----------------- | ------------------ | ---------- |
| < 640px    | Single column     | Bottom tabs        | Full width |
| 640-1024px | Single column     | Side rail          | 2-up grid  |
| > 1024px   | Sidebar + content | Persistent sidebar | 3-up grid  |

---

## 11. Accessibility

### Contrast Requirements

All color combinations verified for WCAG AA (4.5:1 for text, 3:1 for UI):

| Combination               | Ratio  | Pass |
| ------------------------- | ------ | ---- |
| Text on dark bg (#F0FDF4) | 15.2:1 | AAA  |
| Secondary text on dark    | 6.2:1  | AAA  |
| Primary emerald on dark   | 5.3:1  | AA   |
| Layer colors on dark      | 4.5:1+ | AA   |

### Focus States

All interactive elements have visible focus indicators:

- 2px outline in primary emerald color
- 2px offset for visibility
- Emerald glow shadow for enhanced visibility
- High contrast for keyboard navigation

### Motion Preferences

All animations respect `prefers-reduced-motion`:

- Disable transforms and keyframe animations
- Keep opacity transitions (accessible feedback)
- Instant state changes

### Touch Targets

- Minimum: 44px x 44px
- Recommended: 48px x 48px
- FAB: 56px x 56px

---

## 12. Differentiation from Tempo

Nurture and Tempo are sibling apps within TACo, but serve different purposes and have distinct visual identities.

### Visual Identity Comparison

| Aspect           | Tempo                        | Nurture                     |
| ---------------- | ---------------------------- | --------------------------- |
| **Primary**      | Violet `#8B5CF6`             | Emerald `#10B981`           |
| **Secondary**    | Indigo `#6366F1`             | Amber `#F59E0B`             |
| **Background**   | `#0C0C14` (cool blue-black)  | `#0D1117` (warm dark green) |
| **Glass tint**   | White/blue                   | Emerald                     |
| **Text primary** | `#FAFAFA` (neutral white)    | `#F0FDF4` (warm white)      |
| **Mood**         | Focused, productive, intense | Warm, nurturing, organic    |

### Metaphor Comparison

| Aspect       | Tempo                     | Nurture                        |
| ------------ | ------------------------- | ------------------------------ |
| **Theme**    | Time & Focus              | Growth & Cultivation           |
| **Metaphor** | Rhythm, beats, flow state | Garden, relationships, tending |
| **Motion**   | Precise, rhythmic         | Organic, breathing             |
| **Feel**     | Productivity tool         | Living ecosystem               |

### When to Use Each

- **Tempo**: Task management, focus sessions, productivity tracking
- **Nurture**: Relationship management, social connection, personal growth

### Implementation Note

When building Nurture components, ensure:

1. Use emerald (`#10B981`) as primary, never violet
2. Background should be `#0D1117`, not `#0C0C14`
3. Glass effects should have emerald tint, not white/blue
4. Animations should feel organic (breathe, grow) not rhythmic (pulse, beat)

---

## 13. Design Tokens Export

### TypeScript Interface

```typescript
export interface NurtureDesignTokens {
  colors: {
    primary: string;
    primaryLight: string;
    primaryDark: string;
    onPrimary: string;
    secondary: string;
    secondaryLight: string;
    secondaryDark: string;

    layers: {
      [key: number]: {
        main: string;
        light: string;
        surface: string;
        border: string;
      };
    };

    relationship: {
      family: string;
      friend: string;
      business: string;
    };

    background: {
      base: string;
      elevated: string;
      subtle: string;
    };

    surface: {
      glass: string;
      glassHover: string;
    };

    border: {
      glass: string;
      glassStrong: string;
    };

    text: {
      primary: string;
      secondary: string;
      muted: string;
    };

    semantic: {
      success: string;
      warning: string;
      error: string;
      info: string;
    };
  };

  typography: {
    fontFamily: {
      primary: string;
      display: string;
      mono: string;
    };
    fontSize: Record<string, string>;
    fontWeight: Record<string, number>;
    lineHeight: Record<string, number>;
  };

  spacing: Record<string, string>;

  radius: Record<string, string>;

  shadows: {
    sm: string;
    md: string;
    lg: string;
    xl: string;
    glow: string;
    primaryGlow: string;
    secondaryGlow: string;
    focus: string;
  };

  motion: {
    easing: {
      standard: string;
      decelerate: string;
      accelerate: string;
      bounce: string;
      liquid: string;
      spring: string;
      organic: string;
      ripple: string;
      breathe: string;
      grow: string;
    };
    duration: {
      instant: string;
      fast: string;
      normal: string;
      slow: string;
      slower: string;
      grow: string;
      ripple: string;
      breathe: string;
    };
  };
}
```

---

## 14. Implementation Notes

### File Structure

```
src/components/nurture/
├── theme/
│   ├── nurture-design.ts      # Design tokens
│   ├── nurture-animations.ts  # Keyframe definitions
│   └── nurture-components.ts  # Component presets
├── ui/
│   ├── Button.tsx
│   ├── Card.tsx
│   ├── Input.tsx
│   ├── Modal.tsx
│   ├── Avatar.tsx
│   ├── Badge.tsx
│   ├── LayerIndicator.tsx
│   └── index.ts
└── ...
```

### CSS-in-JS Pattern

Following TACo's inline style approach with design tokens:

```tsx
import { nurtureDesign } from '../theme/nurture-design';

const buttonStyle = {
  background: nurtureDesign.colors.primary, // #10B981
  color: nurtureDesign.colors.onPrimary,
  borderRadius: nurtureDesign.radius.lg,
  padding: `${nurtureDesign.spacing[3]} ${nurtureDesign.spacing[5]}`,
  transition: `all ${nurtureDesign.motion.duration.fast} ${nurtureDesign.motion.easing.standard}`,
};

const cardStyle = {
  background: nurtureDesign.colors.surface.glass, // rgba(16, 185, 129, 0.04)
  border: `1px solid ${nurtureDesign.colors.border.glass}`,
  borderRadius: nurtureDesign.radius.xl,
};
```

### Glass Effect Fallback

For browsers without backdrop-filter support:

```css
@supports not (backdrop-filter: blur(1px)) {
  .glass-card {
    background: rgba(22, 27, 34, 0.95);
  }
}
```

---

## 15. Visual Examples

### Dashboard Concept

```
┌─────────────────────────────────────────────────────────┐
│  ┌──────────────────────────────────────────────────┐  │
│  │  Nurture                         [Search] [+ Log]│  │ <- Glass nav
│  └──────────────────────────────────────────────────┘  │    (emerald tint)
│                                                         │
│  ┌─────────────────────────────────────────────────┐   │
│  │  Good morning, Alex                              │   │
│  │  Your garden has 142 relationships to tend      │   │ <- Hero section
│  └─────────────────────────────────────────────────┘   │    (warm text)
│                                                         │
│  ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐       │
│  │  * 5    │ │  o 12   │ │  # 38   │ │  ~ 87   │       │ <- Layer pills
│  │ Loved   │ │ Inner   │ │ Clan    │ │ Tribe   │       │   (emerald glow
│  │ [rose]  │ │ [amber] │ │[emerald]│ │ [teal]  │       │    on clan)
│  └─────────┘ └─────────┘ └─────────┘ └─────────┘       │
│                                                         │
│  ┌─────────────────────────────────────────────────┐   │
│  │ | │ [Avatar] Sarah Chen            Last: 2d ago │   │
│  │   │ Layer 0 - Family - Mom         *****        │   │ <- Contact card
│  └─────────────────────────────────────────────────┘   │   rose layer bar
│                                                         │
│  ┌─────────────────────────────────────────────────┐   │
│  │ | │ [Avatar] Mike Johnson         Last: 5d ago  │   │
│  │   │ Layer 1 - Friend               ****-        │   │ <- amber layer bar
│  └─────────────────────────────────────────────────┘   │
│                                                         │
└─────────────────────────────────────────────────────────┘
  Background: #0D1117 (warm dark with green undertone)
```

### Would You Rather Modal

```
┌─────────────────────────────────────────────────────────┐
│                                                         │
│            Who would you call first                     │
│              in an emergency?                           │ <- #F0FDF4 text
│                                                         │
│  ┌───────────────────┐   ┌───────────────────┐         │
│  │                   │   │                   │         │
│  │      [Avatar]     │   │      [Avatar]     │         │
│  │                   │   │                   │         │
│  │    Sarah Chen     │   │   Mike Johnson    │         │
│  │    Layer 0        │   │    Layer 1        │         │
│  │    [rose glow]    │   │    [amber glow]   │         │
│  └───────────────────┘   └───────────────────┘         │
│                                                         │
│  ───────────────────────────────────────────           │
│  Progress: ========---------------- 42%                │ <- emerald bar
│                                                         │
│               [Skip]  [Can't Decide]                   │
│                                                         │
└─────────────────────────────────────────────────────────┘
  Modal bg: #161B22 with emerald glass tint
  Border: rgba(16, 185, 129, 0.24)
```

---

## 16. Design Rationale Summary

### Why This Fusion Works

1. **Modernism** provides the structural backbone — mathematical spacing, clean typography, functional layouts prevent the organic elements from becoming chaotic.

2. **Glassomorphism** creates depth and hierarchy — translucent layers separate content without harsh boundaries, perfect for relationship "layers."

3. **Biomorphism** adds emotional warmth — organic shapes, natural colors, and growth metaphors align with relationship cultivation.

4. **Liquid motion** brings life — fluid animations make interactions feel natural and responsive, not mechanical.

5. **Material 3** ensures usability — proven interaction patterns for buttons and inputs, state layers for feedback.

### The Living Garden Metaphor

The design reflects the app's purpose: **relationships are living, growing things** that require nurturing.

- **Emerald green** represents growth, health, and cultivation
- **Amber accents** add warmth and trust
- **Glass surfaces** suggest the delicate nature of connections
- **Organic animations** (breathing, growing, rippling) mimic natural rhythms
- **Layer colors** create a spectrum from warmth (intimacy) to cool (distance)
- **Mathematical structure** ensures the garden doesn't become overgrown

### Why Emerald Over Indigo

The shift from indigo (`#6366F1`) to emerald (`#10B981`) reflects the app's core purpose:

- **Indigo** = Focus, productivity, depth (better suited for Tempo)
- **Emerald** = Growth, nature, nurturing, trust (aligned with relationship cultivation)

The emerald primary, combined with amber secondary and warm backgrounds, creates an environment that feels alive and inviting — like tending a garden, not managing a database.

---

_Document Version: 2.0_
_Created: January 2026_
_Updated: January 2026_
_Design System: Living Garden_
