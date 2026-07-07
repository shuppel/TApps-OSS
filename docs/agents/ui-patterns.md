# UI Patterns: Mobile, Grid, Tempo UI, Questionnaire

## Tempo UI Components - MANDATORY

**CRITICAL: Always use custom Tempo UI components instead of native HTML elements.**

The Tempo app uses a dark mode theme. Native HTML form elements render with white/light browser defaults that clash with the dark theme.

### Available Custom Components

| Native Element            | Use Instead      | Location                                       |
| ------------------------- | ---------------- | ---------------------------------------------- |
| `<input type="text/etc">` | `Input`          | `src/components/tempo/ui/input.tsx`            |
| `<textarea>`              | `Textarea`       | `src/components/tempo/ui/textarea.tsx`         |
| `<input type="number">`   | `NeoNumberInput` | `src/components/tempo/ui/neo-number-input.tsx` |
| `<input type="checkbox">` | `NeoCheckbox`    | `src/components/tempo/ui/neo-checkbox.tsx`     |
| `<select>`                | `Select`         | `src/components/tempo/ui/select.tsx`           |

### Usage Examples

```typescript
// CORRECT - Use custom components
import { Input } from '../../ui/input';
import { Textarea } from '../../ui/textarea';
import { NeoNumberInput } from '../../ui/neo-number-input';
import { NeoCheckbox } from '../../ui/neo-checkbox';
import { Select } from '../../ui/select';

<Input type="text" value={value()} onInput={handleInput} />
<Textarea value={notes()} onInput={handleNotes} />
<NeoNumberInput value={duration()} onChange={setDuration} min={1} max={180} suffix="min" />
<NeoCheckbox checked={isEnabled()} onChange={setIsEnabled} />
<Select
  value={status()}
  onChange={setStatus}
  options={[
    { value: 'active', label: 'Active' },
    { value: 'inactive', label: 'Inactive' },
  ]}
/>

// WRONG - Native elements have white browser styling
<input type="text" ... />
<textarea ... />
<input type="number" ... />  // White spinner buttons!
<input type="checkbox" ... />  // White checkbox!
<select>...</select>  // White dropdown popup!
```

### Known Limitations (Browser Defaults)

These elements currently use styled wrappers but popup content is browser-controlled:

- `<input type="date">` - Date picker popup is browser-styled
- `<input type="time">` - Time picker popup is browser-styled

### Anti-Patterns

```typescript
// WRONG - Native checkbox with accent-color (still has white background)
<input type="checkbox" style={{ 'accent-color': tempoDesign.colors.primary }} />

// CORRECT - Use NeoCheckbox
<NeoCheckbox checked={value()} onChange={setValue} />

// WRONG - Input type="number" (white spinners)
<Input type="number" ... />

// CORRECT - Use NeoNumberInput (dark mode spinners)
<NeoNumberInput value={num()} onChange={setNum} />

// WRONG - Native select (white dropdown)
<select style={{ background: tempoDesign.colors.background }}>
  <option>Option 1</option>
</select>

// CORRECT - Use Select component (fully dark-mode dropdown)
<Select
  value={selected()}
  onChange={setSelected}
  options={[{ value: 'opt1', label: 'Option 1' }]}
/>
```

---

## Mobile Development - MANDATORY

**CRITICAL: All UI must be mobile-first and properly handle viewport dynamics.**

### Mobile-First Principles

1. **Design for mobile first, enhance for desktop** - Never shrink desktop designs
2. **Touch targets minimum 48px** - Following WCAG AAA guidelines
3. **No horizontal scroll on mobile** - Content should stack vertically
4. **Full-screen modals on mobile** - Small centered popups are unusable on phones

### Viewport Handling (CRITICAL)

**NEVER use vh/vw units for full-screen mobile containers.** Mobile browsers include the address bar in vh calculations, causing content to be clipped.

```typescript
// WRONG - Content clipped by browser chrome
<div style={{ height: '100vh', width: '100vw' }}>

// CORRECT - Percentage-based sizing
<div style={{ position: 'fixed', inset: 0 }}>  {/* Fills viewport */}
  <div style={{ width: '100%', height: '100%' }}>  {/* Proper sizing */}

// CORRECT - Full-screen modal pattern
const MobileModal = () => (
  <div style={{
    position: 'fixed',
    inset: 0,
    display: 'flex',
    'align-items': 'stretch',
    'justify-content': 'center',
  }}>
    <div style={{
      width: '100%',
      height: '100%',
      'max-width': isMobile() ? 'none' : '600px',
      'max-height': isMobile() ? 'none' : '90vh',
      'border-radius': isMobile() ? 0 : '16px',
    }}>
```

### App-Level Responsive Width (IMPORTANT)

**Each app must handle its own responsive width.** The AppMenu renders correctly at mobile breakpoints, but if the underlying app doesn't constrain its width properly, the menu will expand to match the app's width, causing horizontal scroll.

```typescript
// In EACH app component (TenureApp, TempoApp, etc.)
// Ensure the root container respects viewport width:

const AppRoot = () => (
  <div style={{
    width: '100%',
    maxWidth: '100vw',  // Prevent overflow
    overflowX: 'hidden', // Prevent horizontal scroll
  }}>
    {/* App content */}
  </div>
)
```

**Common issue:** If an app has a table or wide element that doesn't shrink on mobile, the AppMenu will also expand when opened. Fix this at the app level, not the menu level.

### Mobile Detection

**Use the established hooks and tokens:**

```typescript
import { useMobile } from '@/components/tenure/lib/use-mobile';
import { mobileTokens } from '@/theme/mobile-tokens';

const Component = () => {
  const isMobile = useMobile();

  return (
    <div style={{
      'flex-direction': isMobile() ? 'column' : 'row',
      padding: isMobile()
        ? mobileTokens.spacing.containerPadding.mobile
        : mobileTokens.spacing.containerPadding.desktop,
    }}>
      <button style={{
        minHeight: mobileTokens.touchTargets.minimum,  // 48px
        minWidth: mobileTokens.touchTargets.minimum,
      }}>
    </div>
  );
};
```

### Mobile Tokens Reference

| Token                                          | Value                   | Use For                   |
| ---------------------------------------------- | ----------------------- | ------------------------- |
| `mobileTokens.touchTargets.minimum`            | 48px                    | Minimum touch target size |
| `mobileTokens.touchTargets.comfortable`        | 52px                    | Comfortable touch targets |
| `mobileTokens.spacing.containerPadding.mobile` | 16px                    | Screen edge padding       |
| `mobileTokens.radii.md`                        | 10px                    | Standard border radius    |
| `mobileTokens.safeArea.padding.bottom`         | Home indicator handling |

### Touch Interactions

**Always provide touch feedback:**

```typescript
<button
  onTouchStart={(e) => {
    e.currentTarget.style.transform = 'scale(0.96)';
    e.currentTarget.style.background = 'rgba(255,255,255,0.1)';
  }}
  onTouchEnd={(e) => {
    e.currentTarget.style.transform = 'scale(1)';
    e.currentTarget.style.background = 'transparent';
    // Call handler on touch devices since onClick doesn't always fire
    handleAppClick(app.id);
  }}
  style={{
    '-webkit-tap-highlight-color': 'transparent',
    'touch-action': 'manipulation',
  }}
/>
```

### Animation Performance

**Use GPU-accelerated properties only:**

```typescript
// GOOD - GPU accelerated
transform: 'translateY(10px)',
opacity: 0.5,

// BAD - Causes layout thrashing
width: '100px',
height: '100px',
top: '10px',
left: '10px',
```

**See:** `docs/context_engineering/judge/mobile-development.xml` for complete mobile development standards

---

## Mobile App Header Standards (All Apps)

All TACo apps must follow consistent mobile header patterns for brand cohesion and user familiarity.

### Header Layout Pattern

**Structure:** `[App Logo (+ Extras Badge)] [Contextual Action/Title] [Notification/Menu Button]`

- **Left:** App logo ONLY (no text). If user has extras, show star badge at top-left of logo
- **Center:** Contextual content (page title, breadcrumb picker, or empty)
- **Right:** Notification bell or hamburger menu button

**Key files:**

- `src/components/tempo/lib/TempoMobileHeader.tsx` - Tempo mobile header
- `src/components/tenure/lib/MobileHeader.tsx` - Tenure mobile header reference

### Logo with Extras Badge Pattern

The extras badge is positioned at the **top-left** of the app logo (not bottom-right like profile badges):

```typescript
// CORRECT - Logo with top-left extras badge
<div style={{ position: 'relative', display: 'inline-flex' }}>
  <TempoLogo size={40} />
  <Show when={hasExtras()}>
    <div
      style={{
        position: 'absolute',
        top: '-2px',      // Top positioning
        left: '-2px',     // Left positioning
        width: '14px',
        height: '14px',
        borderRadius: '50%',
        background: '#9333EA',
        border: '2px solid #1A1A2E',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: '0 0 6px rgba(147, 51, 234, 0.5)',
        zIndex: 10,
      }}
    >
      <svg width="8" height="8" viewBox="0 0 24 24" fill="white">
        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
      </svg>
    </div>
  </Show>
</div>
```

### Bottom Navigation Pattern

All apps must implement a 5-item maximum bottom navigation bar on mobile:

- Glassomorphic styling (see `mobileTokens.glass.presets.header`)
- Safe area padding for home indicator
- Active state with glow effect
- Badge support for notifications

**Tempo Specific:**

- **Center icon is always Sessions** (position 3 of 5, or 2 of 4 if braindump disabled)
- Order: Queue | Braindump? | Sessions | Ledger | Your Tempo

**Key files:**

- `src/components/tempo/lib/TempoBottomNav.tsx` - Tempo bottom navigation
- `src/components/tenure/lib/BottomNavBar.tsx` - Generic bottom nav reference

### Mobile Component Architecture

```typescript
// App root structure for mobile
<MobileMenuProvider>
  {/* Fixed mobile header */}
  <TempoMobileHeader
    showNotifications={true}
    notificationCount={totalCount}
    onNotificationClick={handleNotificationCenterOpen}
  />

  {/* Slide-out navigation drawer */}
  <TempoMobileDrawer
    activeTab={activeTab()}
    onNavigate={handleTabChange}
    braindumpEnabled={isTempoCreateEnabled()}
  />

  {/* Main content with safe area padding */}
  <main style={{
    paddingTop: TEMPO_MOBILE_HEADER_HEIGHT,
    paddingBottom: TEMPO_BOTTOM_NAV_HEIGHT,
  }}>
    {/* App content */}
  </main>

  {/* Fixed bottom navigation */}
  <TempoBottomNav
    activeTab={activeTab()}
    onTabChange={handleTabChange}
    braindumpEnabled={isTempoCreateEnabled()}
    badges={{ queue, sessions, ledger }}
  />
</MobileMenuProvider>
```

---

## Why Mobile Layout Issues Keep Happening (And How to Prevent Them)

This section explains the **root causes** of recurring mobile layout issues in TACo apps and provides definitive solutions.

### The Core Problem: Fixed Position Elements Don't Affect Document Flow

When you use `position: fixed` for headers/bottom navs, they are **removed from the document flow**. The `<main>` content has no idea these elements exist, so it starts at `top: 0` and gets clipped.

```
WITHOUT PADDING FIX:
┌─────────────────────┐  ← viewport top (0px)
│   FIXED HEADER      │  ← 56px height, position: fixed
├─────────────────────┤
│   CONTENT STARTS    │  ← main starts here (0px), CLIPPED!
│   HERE (CLIPPED)    │
│                     │
└─────────────────────┘

WITH PADDING FIX:
┌─────────────────────┐  ← viewport top (0px)
│   FIXED HEADER      │  ← 56px height, position: fixed
├─────────────────────┤
│   (padding space)   │  ← 56px padding-top on main
│   CONTENT STARTS    │  ← main content starts here, VISIBLE
│   HERE (VISIBLE)    │
│                     │
└─────────────────────┘
```

### Why This Keeps Breaking

**1. CSS Specificity Wars**

```css
/* In responsiveStyles (TempoApp.tsx) */
@media (max-width: 768px) {
  .tempo-main {
    padding: 16px !important;  /* OVERRIDES inline styles! */
  }
}

/* Inline style gets ignored because of !important */
<main style={{ padding: '56px 0 68px 0' }}>  /* Defeated by !important */
```

**Solution**: Remove `!important` from responsive CSS for layout-critical properties:

```css
/* WRONG - Breaks mobile header layout */
.tempo-main {
  padding: 16px !important;
}

/* CORRECT - Let inline styles handle it */
.tempo-main {
  /* No padding rules here */
}
```

**2. Conflicting Height Calculations**

```typescript
// WRONG - Creates double overflow
<main style={{
  height: 'calc(100vh - 56px - 68px)',  // Fixed height
  overflow: 'auto',                      // Scroll here
}}>
  <div style={{ overflow: 'auto' }}>    // AND here = DOUBLE SCROLL
```

**Solution**: Use natural document flow with single scroll container:

```typescript
// CORRECT - Natural flow
<main style={{
  paddingTop: '56px',
  paddingBottom: '68px',
  overflow: 'auto',  // Scroll only here
}}>
  <div>  // No overflow, content pushes height
```

**3. Viewport Units Are Unreliable on Mobile**

```typescript
// WRONG - vh includes browser chrome that hides/shows
height: '100vh'  // May be 100px taller than visible area!

// CORRECT - Percentage-based
position: 'fixed', inset: 0  // Actually fills visible area
```

### The Definitive Mobile Layout Pattern

```typescript
// File: src/components/tempo/TempoApp.tsx

const AppLayout = () => {
  const isMobile = useMobile();

  return (
    <>
      {/* Fixed Header - Removed from document flow */}
      <header style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        height: '56px',  // Fixed height
        zIndex: 100,
      }}>
        {/* Header content */}
      </header>

      {/* Main Content - Must account for header */}
      <main style={{
        // Push content below fixed header
        paddingTop: isMobile() ? '56px' : '0',

        // Push content above fixed bottom nav
        paddingBottom: isMobile() ? '68px' : '0',

        // Single scroll container
        overflow: isMobile() ? 'auto' : 'visible',
        '-webkit-overflow-scrolling': 'touch',

        // Let content determine height naturally
        width: '100%',
        minHeight: isMobile() ? '100%' : 'auto',
      }}>
        {/* Content goes here - no fixed heights! */}
      </main>

      {/* Fixed Bottom Nav - Removed from document flow */}
      <nav style={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        height: '68px',
        zIndex: 100,
      }}>
        {/* Nav content */}
      </nav>
    </>
  );
};
```

### Common Anti-Patterns to Avoid

**❌ Never Do This:**

```typescript
// 1. Fixed heights on content containers
<div style={{ height: 'calc(100vh - 56px)' }}>

// 2. Double scroll containers
<main style={{ overflow: 'auto' }}>
  <div style={{ overflow: 'auto' }}>

// 3. !important in responsive CSS for padding
@media (max-width: 768px) {
  .main { padding: 16px !important; }  // Breaks mobile layout!
}

// 4. Assuming header height is constant
paddingTop: '56px'  // Doesn't account for safe area inset!

// 5. Using vh units for sizing
height: '100vh'  // Wrong on mobile!
```

**✅ Always Do This:**

```typescript
// 1. Use safe-area-aware constants
paddingTop: TEMPO_MOBILE_HEADER_HEIGHT,  // calc(56px + env(safe-area-inset-top))

// 2. Single scroll container at main level
<main style={{ overflow: 'auto' }}>
  <div>  // No overflow here

// 3. Let content push height naturally
minHeight: '100%',  // At least full height, but can grow

// 4. Test with actual mobile devices/simulators
// Chrome DevTools mobile view isn't enough!
```

### Testing Checklist

Before committing mobile layout changes:

- [ ] Test on actual mobile device (iOS Safari + Android Chrome)
- [ ] Test with notch/Dynamic Island device (safe areas)
- [ ] Verify no double scroll (body scrolls OR container scrolls, never both)
- [ ] Check landscape orientation
- [ ] Verify content isn't clipped by header (scroll to top, first item should be fully visible)
- [ ] Verify bottom nav doesn't cover last item (scroll to bottom, last item should be fully visible)
- [ ] Test with keyboard open (input fields at bottom of screen)

---

## Grid System & Layout Components - MANDATORY

**CRITICAL: Use the grid system for all responsive layouts. Do NOT write raw `display: grid` or `display: flex` with hard-coded column counts.**

The grid system at `src/components/common/grid/` provides responsive components and hooks that prevent the most common mobile overflow bugs.

**See:** `docs/core/GRID_SYSTEM.md` for complete API reference, examples, and migration guide.

### When to Use Each Component

| Need                           | Use                                 | NOT                                                                     |
| ------------------------------ | ----------------------------------- | ----------------------------------------------------------------------- |
| Responsive multi-column layout | `<Grid columns={1} columnsMd={2}>`  | `style={{ 'grid-template-columns': '1fr 1fr' }}`                        |
| Horizontal row of items        | `<Row gap="sm" align="center">`     | `style={{ display: 'flex', gap: '8px' }}`                               |
| Vertical stack of items        | `<Column gap="md">`                 | `style={{ display: 'flex', 'flex-direction': 'column' }}`               |
| Max-width content wrapper      | `<Container maxWidth="lg">`         | `style={{ 'max-width': '1024px', margin: '0 auto' }}`                   |
| Overlay/badge positioning      | `<Stack>` + `<Stack.Positioned>`    | `style={{ position: 'relative' }}` + `style={{ position: 'absolute' }}` |
| Flexible space between items   | `<Spacer />`                        | `style={{ flex: 1 }}`                                                   |
| Responsive value by viewport   | `useResponsive({ base: 1, md: 2 })` | Ternary with `useMobile()` for simple cases                             |

### Import Pattern

```typescript
import {
  Grid,
  Col,
  Container,
  Row,
  Column,
  Stack,
  Spacer,
  ResponsiveText,
  useBreakpoint,
  useResponsive,
  useIsMobile,
} from '@/components/common/grid';
```

### Anti-Patterns

```typescript
// WRONG - Hard-coded grid columns break on mobile
<div style={{ display: 'grid', 'grid-template-columns': '1fr 1fr 1fr' }}>

// CORRECT - Responsive columns that stack on mobile
<Grid columns={1} columnsMd={2} columnsLg={3} gap="md">
  <Col>...</Col>
</Grid>

// WRONG - Flex row without wrapping overflows on mobile
<div style={{ display: 'flex', gap: '8px' }}>

// CORRECT - Row wraps by default
<Row gap="sm">...</Row>

// WRONG - Fixed-width sidebar breaks on mobile
<div style={{ display: 'grid', 'grid-template-columns': '300px 1fr' }}>

// CORRECT - Stacks on mobile, sidebar on desktop
<Grid columns={1} columnsMd={2} gap="lg">
  <Col spanMd={4}><Sidebar /></Col>
  <Col spanMd={8}><Content /></Col>
</Grid>
```

---

## Questionnaire Components - S-Tier Assessment UI

**CRITICAL: Always use the questionnaire component system for assessments, surveys, and quizzes.**

The questionnaire system at `src/components/tenure/ui/questionnaire/` provides S-tier assessment UI with fixed viewport layout, mobile-optimized touch targets, and keyboard navigation.

**See:** `docs/context_engineering/judge/design.xml` for design rubric and grading criteria

### Key Features

| Feature                | Implementation                                                |
| ---------------------- | ------------------------------------------------------------- |
| **Fixed Viewport**     | No scrolling required - question and answers always visible   |
| **Mobile-First**       | 48px+ touch targets (WCAG AAA), safe area support             |
| **Keyboard Nav**       | Number keys 1-5, arrow keys, Enter, Escape                    |
| **Visual Hierarchy**   | Question number < stem < question (max 22px mobile) < answers |
| **Glassmorphic UI**    | Aurora mesh backgrounds, frosted glass cards                  |
| **Segmented Progress** | Trait-based progress bars for OCEAN/Jungian assessments       |

### Component Structure

```
QuestionnaireContainer (fixed viewport wrapper)
├── Header (progress indicator + exit)
├── Main (QuestionCard with fade transitions)
└── Footer (LikertScale + NavigationBar)
```

### Import Pattern

```typescript
import {
  QuestionnaireContainer,
  QuestionCard,
  LikertScale,
  ProgressIndicator,
  NavigationBar,
  // Types
  QuestionData,
  QuestionOption,
  // Tokens
  questionnaireTokens,
} from '@/components/tenure/ui/questionnaire';
```

### Basic Usage

```typescript
// Define questions
const questions: QuestionData[] = [
  {
    id: '1',
    text: 'Is talkative',
    trait: 'extraversion',
    stem: 'I see myself as someone who...',
    type: 'likert',
  },
];

// Define Likert options
const likertOptions: QuestionOption[] = [
  { value: 1, label: 'Strongly Disagree', shortLabel: 'Disagree' },
  { value: 2, label: 'Disagree', shortLabel: 'Somewhat' },
  { value: 3, label: 'Neutral', shortLabel: 'Neutral' },
  { value: 4, label: 'Agree', shortLabel: 'Agree' },
  { value: 5, label: 'Strongly Agree', shortLabel: 'Strongly' },
];

// Render container
<QuestionnaireContainer
  title="Big Five Assessment"
  subtitle="Discover your personality profile"
  questions={questions}
  currentIndex={currentIndex()}
  responses={responses()}
  onAnswer={handleAnswer}
  onPrevious={handlePrevious}
  onNext={handleNext}
  onSubmit={handleSubmit}
  onSaveExit={handleSaveExit}
  likertOptions={likertOptions}
  segmentedProgress={true}
  traitSegments={['openness', 'conscientiousness', 'extraversion', 'agreeableness', 'neuroticism']}
  enableKeyboard={true}
  auroraColors={['#8B5CF6', '#06B6D4']}
/>
```

### Typography Scale (Questionnaire-Specific)

| Element                    | Mobile   | Desktop  | Weight  |
| -------------------------- | -------- | -------- | ------- |
| Question Number            | 12px     | 14px     | 500     |
| Question Stem              | 13px     | 14px     | 400     |
| **Question Text**          | **20px** | **26px** | **600** |
| Likert Label               | 13px     | 15px     | 500     |
| Likert Short (mobile only) | 11px     | -        | 500     |

### Anti-Patterns

```typescript
// WRONG - Inline assessment without questionnaire system
<div style={{ padding: '48px' }}>
  <h2 style={{ fontSize: '32px' }}>{question.text}</h2>  {/* Too big! */}
  <div>{/* Buttons that require scroll */}</div>
</div>

// WRONG - Custom Likert without touch target sizing
<button style={{ padding: '8px' }}>1</button>  {/* Too small! */}

// CORRECT - Use QuestionnaireContainer
<QuestionnaireContainer
  questions={questions}
  currentIndex={currentIndex()}
  responses={responses()}
  onAnswer={handleAnswer}
  onSubmit={handleSubmit}
/>
```

### Files Location

| Component              | File                                                                |
| ---------------------- | ------------------------------------------------------------------- |
| QuestionnaireContainer | `src/components/tenure/ui/questionnaire/QuestionnaireContainer.tsx` |
| QuestionCard           | `src/components/tenure/ui/questionnaire/QuestionCard.tsx`           |
| LikertScale            | `src/components/tenure/ui/questionnaire/LikertScale.tsx`            |
| ProgressIndicator      | `src/components/tenure/ui/questionnaire/ProgressIndicator.tsx`      |
| NavigationBar          | `src/components/tenure/ui/questionnaire/NavigationBar.tsx`          |
| Types                  | `src/components/tenure/ui/questionnaire/types.ts`                   |
| Tokens                 | `src/components/tenure/ui/questionnaire/tokens.ts`                  |

### Example Implementations

- **OceanAssessment**: `src/components/tenure/discover/OceanAssessment.tsx`
- **JungianAssessment**: `src/components/tenure/discover/JungianAssessment.tsx`

---
