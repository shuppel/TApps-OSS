# TACo Brand Guidelines - Logo Usage

**Official brand guidelines for Thoughtful App Co. and all TACo apps**

Last Updated: March 5, 2026

---

## Table of Contents

1. [TACo Master Brand](#taco-master-brand)
2. [Individual App Logos](#individual-app-logos)
3. [Logo Sizing & Spacing](#logo-sizing--spacing)
4. [Background Usage](#background-usage)
5. [Color Variations](#color-variations)
6. [Common Mistakes to Avoid](#common-mistakes-to-avoid)
7. [File Formats & Access](#file-formats--access)

---

## TACo Master Brand

### Logo Variants

We have **6 master logo variants** for different use cases:

| Variant              | File                   | When to Use                                                      |
| -------------------- | ---------------------- | ---------------------------------------------------------------- |
| **Horizontal Full**  | `Horizontal_Full.svg`  | Primary logo for websites, headers, presentations (landscape)    |
| **Vertical Stacked** | `Vertical_Stacked.svg` | Mobile apps, narrow spaces, posters (portrait)                   |
| **Icon Only**        | `Icon_Only.svg`        | App icons, favicons, social media profile pictures, tight spaces |
| **Social Square**    | `Social_Square.svg`    | Social media posts, square formats, thumbnails                   |
| **Monochrome White** | `Monochrome_White.svg` | Dark backgrounds, print on dark materials, minimal aesthetic     |
| **Monochrome Black** | `Monochrome_Black.svg` | Light backgrounds, print on light materials, formal documents    |

### What Each Logo Represents

#### Horizontal Full Logo

- **Primary brand identity** for Thoughtful App Co.
- **Contains**: Taco icon + "ThoughtfulApp Co." wordmark
- **Best for**: Website headers, email signatures, wide banners, presentations
- **Aspect ratio**: ~3:1 (horizontal)

#### Vertical Stacked Logo

- **Alternative brand identity** for vertical layouts
- **Contains**: Taco icon above "ThoughtfulApp Co." wordmark (stacked)
- **Best for**: Mobile screens, narrow sidebars, Instagram stories, posters
- **Aspect ratio**: ~1:2 (vertical)

#### Icon Only Logo

- **Symbol-only branding** when space is limited
- **Contains**: Just the taco icon
- **Best for**: Favicons, app icons, profile pictures, watermarks, tight UI spaces
- **Aspect ratio**: 1:1 (square)
- **⚠️ Use only when context is clear** - don't use as primary brand mark without wordmark nearby

#### Social Square Logo

- **Optimized for social media** sharing
- **Contains**: Taco icon + wordmark optimized for square format
- **Best for**: Facebook posts, Instagram posts, LinkedIn, Twitter cards
- **Aspect ratio**: 1:1 (square)
- **Size**: Optimized for 1200x1200px social sharing

#### Monochrome Versions

- **Single-color versions** for special contexts
- **White**: Use on dark/colored backgrounds
- **Black**: Use on light/white backgrounds
- **Best for**: Print materials, merchandise, minimal designs, high contrast needs

---

## Individual App Logos

### Tempo (Brain Dump / Productivity)

**Logo File**: `tempo/tempo_logo.png` (247x247px)

**What it represents**:

- Time management and productivity app
- ADHD-first design philosophy
- Dark mode aesthetic

**When to use**:

- Tempo app icon/favicon
- Tempo marketing materials
- App-specific landing pages
- "Powered by Tempo" attribution

**Color context**: Purple (#5E6AD2) - use on dark backgrounds (#0D0D0D)

**Do**:

- ✅ Display on dark backgrounds
- ✅ Maintain square aspect ratio
- ✅ Use for Tempo-specific content only

**Don't**:

- ❌ Use for general TACo branding
- ❌ Recolor (it's designed for dark mode)
- ❌ Place on light backgrounds without adjustment

---

### Tenure (Job Search / Career)

**Logo File**: `tenure/tenure_logo.png` (500x500px)

**What it represents**:

- Career management and job search app
- RIASEC 6-color dynamic branding
- Professional career tools

**When to use**:

- Tenure app icon/favicon
- Tenure marketing materials
- Job search guides
- Career-related content

**Color context**: RIASEC dynamic colors (6-color system) on dark background

**Do**:

- ✅ Display on neutral/dark backgrounds
- ✅ Keep square aspect ratio
- ✅ Use for Tenure-specific content

**Don't**:

- ❌ Use for general TACo branding
- ❌ Crop or distort the icon
- ❌ Overlay with conflicting colors

---

### BrainGate (Chrome Extension / Sync)

**Logo File**: `brain-gate/brain-gate-logo.svg`

**What it represents**:

- Chrome extension for cross-device sync
- Premium sync hub between devices
- Browser integration

**When to use**:

- BrainGate Chrome extension
- Sync feature marketing
- Chrome Web Store listing
- Cross-device sync documentation

**Color context**: Burnt Tangerine (#D84727) with glow effect

**Component usage**:

```tsx
import { BrainGateLogo } from '@/components/brain-gate/BrainGateLogo';

<BrainGateLogo size={48} withText={true} subtitle="Browser Extension" />;
```

**Do**:

- ✅ Use with drop shadow glow (rgba(216, 71, 39, 0.4))
- ✅ Display on dark backgrounds
- ✅ Include "Browser Extension" subtitle when space permits

**Don't**:

- ❌ Remove the glow effect
- ❌ Use on light backgrounds without adjustment
- ❌ Scale below 24px (loses detail)

---

## Logo Sizing & Spacing

### Minimum Sizes

**Critical for readability and brand integrity**

| Logo Variant             | Minimum Digital | Minimum Print   | Minimum Mobile      |
| ------------------------ | --------------- | --------------- | ------------------- |
| Horizontal Full          | 200px wide      | 1.5 inches wide | 160px wide          |
| Vertical Stacked         | 120px wide      | 1 inch wide     | 100px wide          |
| Icon Only                | 32px            | 0.5 inches      | 48px (touch target) |
| Social Square            | 400px           | 2 inches        | 300px               |
| App Logos (Tempo/Tenure) | 48px            | 0.75 inches     | 72px                |
| BrainGate Logo           | 48px            | 0.75 inches     | 64px                |

**Why these minimums?**

- **Digital**: Ensures text remains readable on screens
- **Print**: Maintains clarity at standard DPI (300)
- **Mobile**: Meets iOS/Android touch target guidelines (44-48px)

### Maximum Sizes

**No hard maximum**, but consider:

- Hero sections: Up to 600px wide
- Billboards/large print: Vector (SVG) only, unlimited
- Avoid pixelation on PNG files above 2000px

### Clear Space (Padding)

**Minimum clear space around logos = X height**

Where **X = height of the taco icon** in the logo

```
┌─────────────────────────────┐
│         X                   │
│    ┌──────────────┐         │
│  X │  TACO LOGO   │ X       │
│    └──────────────┘         │
│         X                   │
└─────────────────────────────┘
```

**Examples**:

- 200px wide horizontal logo: Use 30px padding on all sides
- 48px app icon: Use 8px padding minimum
- Large hero logo: Use 80px padding

**Purpose**: Prevents logo from touching other elements, ensures visual breathing room

---

## Background Usage

### Approved Backgrounds

#### **✅ DO Use These Backgrounds**

| Background Type                    | TACo Master        | Tempo      | Tenure     | BrainGate  | Notes                   |
| ---------------------------------- | ------------------ | ---------- | ---------- | ---------- | ----------------------- |
| **Pure White (#FFFFFF)**           | ✅ Black version   | ❌         | ⚠️ Adjust  | ❌         | Use black monochrome    |
| **Pure Black (#000000)**           | ✅ White version   | ✅         | ✅         | ✅         | Use white monochrome    |
| **Dark Gray (#1A1A1A - #2D2D2D)**  | ✅ White version   | ✅         | ✅         | ✅         | Optimal for dark themes |
| **Light Gray (#F0F0F0 - #FAFAFA)** | ✅ Black version   | ❌         | ⚠️ Adjust  | ❌         | Use black monochrome    |
| **Branded Dark (#0D0D0D - Tempo)** | ✅ White version   | ✅         | ✅         | ✅         | Perfect match           |
| **Gradient (Dark to Light)**       | ✅ Test contrast   | ⚠️ Test    | ⚠️ Test    | ⚠️ Test    | Ensure 4.5:1 contrast   |
| **Photography (Dark)**             | ✅ White + overlay | ⚠️ Overlay | ⚠️ Overlay | ⚠️ Overlay | Add 60% black overlay   |
| **Photography (Light)**            | ✅ Black + overlay | ❌         | ❌         | ❌         | Add 60% white overlay   |
| **Solid Brand Colors**             | ⚠️ Test contrast   | ⚠️ Test    | ⚠️ Test    | ⚠️ Test    | Check WCAG contrast     |

#### **Best Practices for Backgrounds**

1. **Contrast Ratio**
   - Aim for **4.5:1 minimum** (WCAG AA)
   - Use [WebAIM Contrast Checker](https://webaim.org/resources/contrastchecker/)
   - White logo on dark: #FFFFFF on #1A1A1A = 16:1 ✓
   - Black logo on light: #000000 on #FAFAFA = 19:1 ✓

2. **Photography Overlays**
   - **Dark photos**: Add semi-transparent black overlay (rgba(0,0,0,0.6)) then white logo
   - **Light photos**: Add semi-transparent white overlay (rgba(255,255,255,0.7)) then black logo
   - Blur background 4-8px for additional clarity

3. **Gradient Backgrounds**
   - Test logo on darkest AND lightest part of gradient
   - If contrast fails anywhere, add solid overlay
   - Consider lockup (logo with background box) for complex gradients

#### **Background Examples**

**✅ CORRECT**:

```
Dark background (#0D0D0D) + White logo
Light background (#FAFAFA) + Black logo
Dark photo + Black overlay (60%) + White logo
Solid coral (#FF6B6B) + White logo (if 4.5:1 contrast)
```

**❌ INCORRECT**:

```
Light background + Tempo logo (too dark)
Gray background (#808080) + Gray logo (no contrast)
Busy photo + No overlay + Logo (illegible)
Coral (#FF6B6B) + Yellow text (poor contrast)
```

---

## Color Variations

### When to Use Full Color vs. Monochrome

| Context                                | Use Full Color | Use Monochrome |
| -------------------------------------- | -------------- | -------------- |
| Digital marketing (web, email, social) | ✅             | -              |
| App interfaces                         | ✅             | -              |
| Presentations (color projector)        | ✅             | -              |
| Print (full color)                     | ✅             | -              |
| **Print (black & white)**              | -              | ✅             |
| **Merchandise (1-color printing)**     | -              | ✅             |
| **Photocopies/fax**                    | -              | ✅             |
| **Minimal/austere designs**            | -              | ✅             |
| **High contrast needs**                | -              | ✅             |
| **Embroidery (limited colors)**        | -              | ✅             |

### Color Modifications - What's Allowed

#### **✅ ALLOWED**:

- Switching between provided color variants (full color ↔ monochrome)
- Adjusting opacity/transparency for watermarks (40-60%)
- Drop shadows on monochrome versions (subtle only)

#### **❌ NOT ALLOWED**:

- Changing logo colors (except to white/black monochrome)
- Recoloring the taco icon to match brand colors
- Applying filters (sepia, grayscale to color logos)
- Adding gradients to monochrome logos
- Inverting colors (e.g., white icon on black in full-color logo)

### App-Specific Color Considerations

**Tempo**: Purple (#5E6AD2) is integral - don't recolor
**Tenure**: RIASEC colors are dynamic - don't force single color
**BrainGate**: Burnt tangerine (#D84727) with glow is required
**PaperTrail**: When available, expect electric yellow (#FFE500) accent
**Nurture**: When available, expect emerald (#059669) green

---

## Logo Sizing & Placement

### Placement Guidelines

#### **Website Headers**

- **Desktop**: Horizontal Full logo, 180-240px wide, left-aligned
- **Mobile**: Icon Only + wordmark, 120-160px wide, centered or left
- **Padding**: 20-30px from edges

#### **Email Signatures**

- **Format**: Horizontal Full logo
- **Size**: 150-200px wide
- **Placement**: Above name, left-aligned
- **Link**: Always link to homepage (https://thoughtfulapp.co)

#### **Social Media**

- **Profile pictures**: Icon Only, 400x400px minimum
- **Cover photos**: Horizontal Full or custom composition
- **Post images**: Social Square variant, 1200x1200px

#### **Print Materials**

- **Business cards**: Icon Only or Vertical Stacked, 0.75-1 inch
- **Letterhead**: Horizontal Full, top left or centered, 1.5-2 inches wide
- **Brochures**: Horizontal Full (front), Icon Only (interior)
- **Posters**: Vertical Stacked or Horizontal Full, 4-8 inches depending on poster size

#### **App Interfaces**

- **App icons**: 512x512px (high-res), maskable safe zones
- **Splash screens**: Centered, 30% of screen height
- **About pages**: Centered, 200-300px wide

### Safe Zone for App Icons (PWA/Mobile)

For app icons that get masked (iOS, Android):

```
┌─────────────────────────────┐
│ 10%   UNSAFE ZONE      10% │
│    ┌───────────────┐        │
│    │               │        │
│10% │  SAFE ZONE   │ 10%   │
│    │  (80% area)   │        │
│    │               │        │
│    └───────────────┘        │
│ 10%   UNSAFE ZONE      10% │
└─────────────────────────────┘
```

**Important**: Keep critical elements (text, icon details) within center 80% of icon

---

## Common Mistakes to Avoid

### ❌ DON'T Do These

#### 1. **Stretching or Squashing**

```
❌ WRONG: Horizontal stretch (makes logo wide and flat)
❌ WRONG: Vertical stretch (makes logo tall and narrow)
✅ CORRECT: Lock aspect ratio, scale proportionally
```

**Why**: Distorts letterforms and makes brand look unprofessional

**How to avoid**: Always hold Shift (or use corner handles) when resizing

---

#### 2. **Placing on Busy Backgrounds**

```
❌ WRONG: Logo directly on complex photo
❌ WRONG: Logo on patterned background
✅ CORRECT: Logo on solid color or with overlay
```

**Why**: Logo becomes illegible, defeats brand recognition

**How to fix**:

- Add 60-80% black/white overlay between logo and background
- Use blur (8-12px Gaussian) on background
- Place logo in solid color box (with padding)

---

#### 3. **Using Wrong Logo Variant**

```
❌ WRONG: Horizontal Full logo in narrow mobile header (text too small)
❌ WRONG: Icon Only in hero section (no wordmark context)
❌ WRONG: Vertical Stacked in wide email signature (wastes space)
✅ CORRECT: Match logo variant to space available
```

**Quick reference**:

- Wide space (>3:1) → Horizontal Full
- Narrow space (<1:2) → Vertical Stacked
- Square space → Icon Only or Social Square
- Tiny space (<100px) → Icon Only

---

#### 4. **Insufficient Contrast**

```
❌ WRONG: Gray logo on gray background
❌ WRONG: Color logo on similar color background
❌ WRONG: No overlay on photo background
✅ CORRECT: 4.5:1 contrast minimum (WCAG AA)
```

**How to check**: Use WebAIM Contrast Checker or browser DevTools

**Common fails**:

- Tempo logo (#5E6AD2) on dark blue background
- BrainGate logo (#D84727) on red background
- White logo on light gray (#CCCCCC) - only 3:1 contrast

---

#### 5. **Recreating or Modifying the Logo**

```
❌ WRONG: Retyping wordmark in different font
❌ WRONG: Redrawing taco icon "from memory"
❌ WRONG: Adding effects (3D, glow, outlines) to full color logo
❌ WRONG: Changing logo colors to match website theme
✅ CORRECT: Use provided logo files exactly as-is
```

**Why**: Inconsistency dilutes brand recognition

**Exception**: Monochrome versions (white/black) are pre-approved variations

---

#### 6. **Crowding the Logo**

```
❌ WRONG: Logo touching edge of page/screen
❌ WRONG: Logo touching other UI elements
❌ WRONG: Text right up against logo
✅ CORRECT: Minimum padding = height of taco icon
```

**Minimum clear space examples**:

- 200px logo → 30px padding
- 100px logo → 15px padding
- 48px logo → 8px padding

---

#### 7. **Using Low-Resolution Files**

```
❌ WRONG: Using 48px icon scaled to 500px (pixelated)
❌ WRONG: Screenshotting logo from website
❌ WRONG: Using PNG at 10x intended size (blurry edges)
✅ CORRECT: Use SVG when possible, PNG at 2x size minimum
```

**File format guide**:

- **Web/Digital**: SVG (scalable, perfect quality)
- **Print**: SVG or PNG at 300 DPI
- **Email**: PNG at 2x size (e.g., 400px for 200px display)
- **Microsoft Office**: PNG with transparency

---

#### 8. **Incorrect App Logo Usage**

```
❌ WRONG: Using Tempo logo for Tenure content
❌ WRONG: Using app logo for general TACo branding
❌ WRONG: Mixing app logos and master logo in same context
✅ CORRECT: App logo = app-specific content only
```

**When to use which**:

- **TACo master logo**: Company pages, homepage, about, investors
- **Tempo logo**: Tempo app, Tempo features, Tempo marketing
- **Tenure logo**: Tenure app, job search content, career tools
- **BrainGate logo**: Extension, sync features, browser integration

---

#### 9. **Recoloring App Logos**

```
❌ WRONG: Making Tempo logo match website's green theme
❌ WRONG: Changing BrainGate logo to blue for "tech" feel
❌ WRONG: Grayscale version of color app logo
✅ CORRECT: Use app logos as-is with their brand colors
```

**Why**: Each app has distinct color identity

**Exception**: If you need monochrome, request official monochrome version (don't create yourself)

---

#### 10. **Ignoring Mobile Considerations**

```
❌ WRONG: Using Horizontal Full at 150px wide on mobile (text unreadable)
❌ WRONG: Icon without wordmark context on first-time app open
❌ WRONG: Logo smaller than 44px touch target
✅ CORRECT: Vertical Stacked or Icon + separate wordmark
```

**Mobile-specific guidelines**:

- Minimum 72px for standalone icon
- Minimum 44px for icon in navigation (iOS Human Interface Guidelines)
- Use simpler logo variants (fewer details) on small screens

---

## File Formats & Access

### Available File Formats

| Format  | Best For                         | Limitations                         | Location                         |
| ------- | -------------------------------- | ----------------------------------- | -------------------------------- |
| **SVG** | Web, print, scalable needs       | Not supported in some email clients | `/public/*.svg`                  |
| **PNG** | Email, Office docs, raster needs | Fixed resolution, larger file size  | `/public/icons/`                 |
| **ICO** | Favicons (browser tabs)          | Low resolution only                 | `/public/icons/taco/favicon.ico` |

### File Naming Convention

**TACo Master Brand**:

- `Horizontal_Full.svg` - Full horizontal logo
- `Vertical_Stacked.svg` - Vertical stacked logo
- `Icon_Only.svg` - Icon without wordmark
- `Social_Square.svg` - Square social media format
- `Monochrome_White.svg` - White logo for dark backgrounds
- `Monochrome_Black.svg` - Black logo for light backgrounds

**App Logos**:

- `tempo/tempo_logo.png` - Tempo app logo (247x247px)
- `tenure/tenure_logo.png` - Tenure app logo (500x500px)
- `brain-gate/brain-gate-logo.svg` - BrainGate logo (SVG)

**App Icons (PWA)**:

- `icons/[app]/icon-{size}.png` - Various sizes (48, 72, 96, 144, 192, 512)
- `icons/[app]/icon-maskable-512.png` - Android maskable icon
- `icons/[app]/apple-touch-icon.png` - iOS home screen icon

### Requesting Custom Variations

**Need a logo variation not listed here?**

Contact: [Your contact method]

**Common requests**:

- Monochrome app logos
- Custom color variations for co-branding
- Large format print files (300 DPI+)
- Animated logo for video
- EPS/AI source files

**Turnaround**: 2-5 business days

**Required info**:

- Which logo (TACo master or specific app)
- What variation (color, size, format)
- Where it will be used (context matters for approval)
- Final dimensions/specs

---

## Quick Reference Cheat Sheet

### Logo Decision Tree

```
START: What are you designing?

├─ Company/Corporate materials?
│  └─ Use: TACo Master Logo (Horizontal/Vertical/Icon)
│
├─ Tempo app specific?
│  └─ Use: Tempo Logo (tempo_logo.png)
│
├─ Tenure app specific?
│  └─ Use: Tenure Logo (tenure_logo.png)
│
├─ BrainGate extension specific?
│  └─ Use: BrainGate Logo (brain-gate-logo.svg)
│
└─ General TACo app suite?
   └─ Use: TACo Master Logo + individual app logos as needed
```

### Size Quick Reference

| Use Case                 | Logo Variant          | Size                 |
| ------------------------ | --------------------- | -------------------- |
| Website header (desktop) | Horizontal Full       | 200-240px wide       |
| Website header (mobile)  | Icon Only + wordmark  | 120-160px wide       |
| Email signature          | Horizontal Full       | 150-200px wide       |
| Business card            | Icon Only or Vertical | 0.75-1 inch          |
| Social media profile     | Icon Only             | 400x400px            |
| Social media post        | Social Square         | 1200x1200px          |
| App icon (iOS/Android)   | App-specific icon     | 512x512px (maskable) |
| Favicon                  | Icon Only             | 32x32px              |
| Print (brochure)         | Horizontal Full       | 2-4 inches wide      |
| Billboard                | Any (SVG only)        | Unlimited            |

### Background Quick Reference

| Background           | Use Logo                  |
| -------------------- | ------------------------- |
| Pure white           | Black monochrome          |
| Pure black           | White monochrome          |
| Dark gray (#1A-#2D)  | White monochrome          |
| Light gray (#F0-#FA) | Black monochrome          |
| Dark photo           | White + 60% black overlay |
| Light photo          | Black + 60% white overlay |
| Colored background   | Test contrast (4.5:1 min) |

### Common Sizes (Digital)

| Platform          | Recommended Size | Format |
| ----------------- | ---------------- | ------ |
| Twitter/X profile | 400x400px        | PNG    |
| Facebook profile  | 400x400px        | PNG    |
| LinkedIn profile  | 400x400px        | PNG    |
| Instagram profile | 320x320px        | PNG    |
| Twitter/X header  | 1500x500px       | PNG    |
| Facebook cover    | 820x312px        | PNG    |
| LinkedIn cover    | 1584x396px       | PNG    |
| Email signature   | 150-200px wide   | PNG    |
| Website favicon   | 32x32px          | ICO    |
| iOS app icon      | 1024x1024px      | PNG    |
| Android app icon  | 512x512px        | PNG    |

---

## Legal & Usage Rights

### Trademark

"Thoughtful App Co.", "TACo", "Tempo", "Tenure", "BrainGate", "PaperTrail", "Nurture", and associated logos are trademarks of Thoughtful App Co.

### Permitted Use

✅ **You MAY**:

- Use logos in articles/reviews about our products
- Use logos to link to our website/apps
- Use logos in presentations about our products
- Use logos in educational materials (with attribution)

❌ **You MAY NOT**:

- Imply endorsement without permission
- Use logos as your company/product logo
- Modify logos beyond approved variations
- Use logos in misleading contexts
- Sell merchandise with our logos (without license)

### Co-Branding

For partnership/co-branding requests: [Contact info]

---

## Resources

- **Color Palettes**: See `docs/COLOR_PALETTES.md`
- **Design System**: See `docs/context_engineering/design/DESIGN_SYSTEM.md`
- **Logo Files**: `/public/` directory
- **App Icons**: `/public/icons/` directory

---

**Questions?** Contact [your contact method]

**Last Updated**: March 5, 2026  
**Version**: 1.0
