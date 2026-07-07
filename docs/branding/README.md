# TACo Branding Toolkit

**Complete brand reference for marketing, design, and development**

---

## 📚 Complete Brand Documentation

This directory contains all official brand assets and guidelines for Thoughtful App Co. and its app suite.

### Core Documents

1. **[Brand Voice](./BRAND_VOICE.md)** ⭐  
   How we communicate. Brand personality, tone, language patterns, and real examples.
   - Brand archetype (Rebel + Creator + Caregiver)
   - 7 core values (human good, local-first, anti-dark patterns, etc.)
   - Voice characteristics and tone guidelines
   - What we say & don't say
   - Examples from marketing, UI, support, docs

2. **[Brand Guidelines](./BRAND_GUIDELINES.md)** ⭐  
   How we use our logos. Official usage guide for Canva, marketing, and design.
   - Logo variants (6 types: horizontal, vertical, icon, social, monochrome)
   - Sizing guidelines (minimum sizes, clear space, safe zones)
   - Background usage (approved backgrounds, contrast requirements)
   - Placement rules (web, print, social media, mobile)
   - Common mistakes to avoid (with solutions)

3. **[Color Palettes](./COLOR_PALETTES.md)** ⭐  
   Our color systems. Complete palette reference for all TACo apps.
   - TACo Core Brand (coral, yellow, teal)
   - Tempo (purple, amber - dark mode)
   - Tenure (RIASEC 6-color system)
   - PaperTrail (black + ELECTRIC YELLOW)
   - Nurture (emerald + 7-layer spectrum)
   - BrainGate (burnt tangerine + amber flame)
   - Accessibility notes (WCAG contrast)

4. **[Typography](./TYPOGRAPHY.md)** ⭐  
   Our font systems. Complete typography reference for all apps.
   - Globally loaded fonts (Geist, Geist Mono, Shupp)
   - Typography by app (Tempo, Tenure, Nurture, BrainGate, PaperTrail)
   - Type scales, font weights, line heights
   - Font loading strategy and recommendations
   - Accessibility guidelines (WCAG minimums)

---

## Quick Reference

### For Marketing & Copywriting

**Start here**: [Brand Voice](./BRAND_VOICE.md)

- Learn our tone and personality
- See real examples from our apps
- Use the voice checklist before publishing

**Key principles**:

- Direct & honest (no corporate jargon)
- Conversational but professional
- Rebellious but thoughtful
- "Enable, not enslave"

---

### For Graphic Design & Canva

**Start here**: [Brand Guidelines](./BRAND_GUIDELINES.md) + [Color Palettes](./COLOR_PALETTES.md)

- Logo variants and when to use each
- Minimum sizes and clear space rules
- Background contrast requirements (4.5:1)
- Color hex codes for each app

**Quick picks**:

- TACo logo: `Horizontal_Full.svg` (primary)
- Icon only: `Icon_Only.svg` (tight spaces)
- Social posts: `Social_Square.svg` (1200x1200px)
- Brand colors: Coral (#FF6B6B), Teal (#4ECDC4), Yellow (#FFE66D)

---

### For Development

**Start here**: [Typography](./TYPOGRAPHY.md) + [Color Palettes](./COLOR_PALETTES.md)

- Font stack by app
- Loaded fonts (Geist, Geist Mono, Shupp)
- Color tokens and theme files
- Type scales and spacing

**Quick code**:

```typescript
// Typography
fontFamily: "'Geist', system-ui, sans-serif"
monoFamily: "'Geist Mono', monospace"

// Colors (example - Tempo)
colors.primary: '#5E6AD2'
colors.background: '#0D0D0D'
```

---

## File Locations

### Brand Docs (This Directory)

| Document         | File                  | Purpose                    |
| ---------------- | --------------------- | -------------------------- |
| Brand Voice      | `BRAND_VOICE.md`      | Communication style & tone |
| Brand Guidelines | `BRAND_GUIDELINES.md` | Logo usage rules           |
| Color Palettes   | `COLOR_PALETTES.md`   | Color systems for all apps |
| Typography       | `TYPOGRAPHY.md`       | Font systems & type scales |

### Logo Files

| Type              | Location                       | Format               |
| ----------------- | ------------------------------ | -------------------- |
| TACo Master Logos | `/public/*.svg`                | SVG (scalable)       |
| App Logos         | `/public/{app}/{app}_logo.png` | PNG                  |
| App Icons (PWA)   | `/public/icons/{app}/`         | PNG (multiple sizes) |

**Available master logos**:

- `Horizontal_Full.svg` - Primary horizontal logo
- `Vertical_Stacked.svg` - Vertical stacked logo
- `Icon_Only.svg` - Icon without wordmark
- `Social_Square.svg` - Square social media format
- `Monochrome_White.svg` - White on dark backgrounds
- `Monochrome_Black.svg` - Black on light backgrounds

### Theme/Design Files

| App        | Theme Location                                                                      | Notes                    |
| ---------- | ----------------------------------------------------------------------------------- | ------------------------ |
| Tempo      | `src/components/tempo/theme/tempo-design.ts`                                        | Dark mode, Geist font    |
| Tenure     | `src/theme/maximalist.ts` + `src/components/tenure/pipeline/theme/riasec-colors.ts` | RIASEC 6-color system    |
| Nurture    | `src/components/nurture/theme/nurture-design.ts`                                    | Emerald + glassomorphic  |
| BrainGate  | `src/components/brain-gate/marketing/tokens.ts`                                     | Nightfall + papermorphic |
| PaperTrail | `src/theme/papertrail.ts`                                                           | Black + electric yellow  |
| Pricing    | `src/components/pricing/tokens.ts`                                                  | TACo Core colors         |

---

## How to Use This Toolkit

### Scenario 1: Creating Marketing Materials

1. Read **[Brand Voice](./BRAND_VOICE.md)** to understand our tone
2. Check **[Brand Guidelines](./BRAND_GUIDELINES.md)** for logo usage
3. Use **[Color Palettes](./COLOR_PALETTES.md)** for app-specific colors
4. Reference **[Typography](./TYPOGRAPHY.md)** for font choices

**Example**: Creating a Tempo social media post

- Logo: Tempo icon from `/public/tempo/tempo_logo.png`
- Colors: Purple (#5E6AD2) on dark (#0D0D0D)
- Font: Geist or Shupp for headlines
- Voice: "Your external brain for time. Crush tasks. Never miss what matters."

---

### Scenario 2: Designing App UI

1. Find your app in **[Color Palettes](./COLOR_PALETTES.md)**
2. Load correct fonts from **[Typography](./TYPOGRAPHY.md)**
3. Import theme file from `/src/theme/` or `/src/components/{app}/theme/`
4. Follow UI copy patterns from **[Brand Voice](./BRAND_VOICE.md)**

**Example**: Building a Tenure feature

- Theme: `import { maximalist, riasecColors } from '@/theme/maximalist'`
- Fonts: Dosis (headings), Gafata (body) - or use Geist fallback
- Colors: Dynamic RIASEC duotone based on user profile
- Voice: "LinkedIn charging $30/month is criminal. Tenure is free."

---

### Scenario 3: Writing Support Documentation

1. Check **[Brand Voice](./BRAND_VOICE.md)** for tone (empowering, patient)
2. Use **[Typography](./TYPOGRAPHY.md)** for code examples and formatting
3. Follow "technical but accessible" pattern

**Example**: Error message

- ❌ "An error has occurred. Please try again."
- ✅ "Couldn't sync. Check your connection and try again."

---

## Brand Values Quick Reference

### The TACo Way

| Value                     | What it means            | How it shows                             |
| ------------------------- | ------------------------ | ---------------------------------------- |
| **For Human Good**        | Technology serves people | "Enable, not enslave"                    |
| **Local-First**           | Your data stays with you | "We can't sell it—we don't have it"      |
| **Anti-Dark Patterns**    | No exploitation          | No infinite scroll, no engagement tricks |
| **Blue Ocean**            | Untapped markets         | Career help, small claims, ADHD tools    |
| **Open Contribution**     | Community-funded         | Source-available, not corporate          |
| **Anti-Enshittification** | Legally binding          | Public Benefit C-Corp commitment         |
| **Artistic Design**       | Craft matters            | Bespoke design systems per app           |

---

## External Resources

- **TACo Website**: https://thoughtfulapp.co
- **Tempo App**: https://tempo.thoughtfulapp.co
- **Contact**: launch@thoughtfulapp.co
- **Investor Info**: See InvestorsPage.tsx for full philosophy

---

## Document History

| Date          | Change                                |
| ------------- | ------------------------------------- |
| March 5, 2026 | Initial branding toolkit organization |

---

**Questions?** These are living documents. As our brand evolves, this toolkit evolves.
