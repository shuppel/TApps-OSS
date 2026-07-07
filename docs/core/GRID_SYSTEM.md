# Grid System & Layout Library

> Reusable, Flutter-inspired responsive layout system for all TACo apps. Prevents overflow, integrates with mobile design tokens, and provides reactive breakpoint hooks.

**Key files:** `src/components/common/grid/`
**Tests:** `src/test/grid-system.test.ts` (103 tests)
**Related:** `src/theme/mobile-tokens.ts`, `src/components/tenure/lib/use-mobile.ts`

---

## Quick Reference

| Component        | Purpose                                       | Key Props                                              |
| ---------------- | --------------------------------------------- | ------------------------------------------------------ |
| `Grid`           | CSS Grid container with responsive columns    | `columns`, `columnsMd/Lg/Xl`, `gap`, `autoFit`         |
| `Col`            | Grid column with responsive span/offset/order | `span`, `spanMd/Lg/Xl`, `offset*`, `order*`, `hidden*` |
| `Container`      | Max-width wrapper with responsive gutters     | `maxWidth`, `gutter`, `safeArea`                       |
| `Row`            | Horizontal flex layout (wraps by default)     | `gap`, `align`, `justify`, `wrap`, `as`                |
| `Column`         | Vertical flex layout                          | `gap`, `align`, `justify`, `as`                        |
| `Stack`          | Absolute-positioned layer system              | `align`, `clip`                                        |
| `Spacer`         | Flexible or fixed-size space filler           | `size`, `axis`, `flex`                                 |
| `ResponsiveText` | Fluid typography with clamp()                 | `size`, `sizeMd/Lg/Xl`, `clamp`, `lines`               |
| `TruncatedText`  | Single-line ellipsis shorthand                | Same as ResponsiveText                                 |
| `FluidText`      | Viewport-scaled text shorthand                | Same as ResponsiveText                                 |

| Hook                     | Purpose                   | Returns                              |
| ------------------------ | ------------------------- | ------------------------------------ |
| `useBreakpoint()`        | Current breakpoint name   | `Accessor<'base'\|'md'\|'lg'\|'xl'>` |
| `useResponsive(values)`  | Breakpoint-cascaded value | `Accessor<T \| undefined>`           |
| `useIsMobile()`          | Viewport < 768px          | `Accessor<boolean>`                  |
| `useIsTablet()`          | Viewport 768–1023px       | `Accessor<boolean>`                  |
| `useIsDesktop()`         | Viewport 1024–1279px      | `Accessor<boolean>`                  |
| `useIsWide()`            | Viewport >= 1280px        | `Accessor<boolean>`                  |
| `useIsMobileOrTablet()`  | Viewport < 1024px         | `Accessor<boolean>`                  |
| `useMinBreakpoint(bp)`   | Viewport >= breakpoint    | `Accessor<boolean>`                  |
| `useMatchBreakpoint(bp)` | Viewport in exact range   | `Accessor<boolean>`                  |

| Utility Function                  | Purpose                      | Pure? |
| --------------------------------- | ---------------------------- | ----- |
| `getBreakpointForWidth(px)`       | Map width to breakpoint name | Yes   |
| `resolveResponsiveValue(map, bp)` | Cascade-resolve a value map  | Yes   |
| `isWidthAtLeast(px, bp)`          | Check minimum breakpoint     | Yes   |
| `isWidthInRange(px, bp)`          | Check exact breakpoint range | Yes   |
| `resolveSpacing(value)`           | Token key or CSS passthrough | Yes   |

| Constant         | Value  |
| ---------------- | ------ |
| `BREAKPOINTS.md` | 768px  |
| `BREAKPOINTS.lg` | 1024px |
| `BREAKPOINTS.xl` | 1280px |

---

## How It Works

The grid system uses **reactive SolidJS signals** for responsive behavior instead of CSS media queries. This is because SolidJS inline styles cannot contain media queries. The `useBreakpoint()` hook listens to `window.resize` and `orientationchange` events and returns a reactive signal (`'base'` | `'md'` | `'lg'` | `'xl'`). All responsive components internally call `useBreakpoint()` and reactively select the correct prop value for the current viewport.

Values cascade downward: if `spanLg` is not set, the component uses `spanMd`; if `spanMd` is not set, it uses `span` (base). This matches CSS media query cascade behavior.

---

## Common Tasks

### How to Create a Responsive Card Grid

```tsx
// File: src/components/tempo/dashboard/DashboardGrid.tsx
import { Grid, Col, Container } from '@/components/common/grid';

const DashboardGrid = () => (
  <Container maxWidth="xl" safeArea>
    <Grid columns={1} columnsMd={2} columnsLg={3} gap="lg">
      <Col>
        <Card title="Sessions" />
      </Col>
      <Col>
        <Card title="Queue" />
      </Col>
      <Col>
        <Card title="Ledger" />
      </Col>
    </Grid>
  </Container>
);
```

### How to Create an Auto-Fit Grid (No Breakpoints Needed)

```tsx
import { Grid } from '@/components/common/grid';

// Cards auto-fit into rows, minimum 280px each
<Grid autoFit="280px" gap="md">
  {items.map((item) => (
    <Card key={item.id} />
  ))}
</Grid>;
```

### How to Use Row/Column for Flex Layouts

```tsx
import { Row, Column, Spacer } from '@/components/common/grid';

// Header with logo left, nav right
<Row align="center" gap="md">
  <Logo />
  <Spacer />
  <NavItems />
</Row>

// Vertical card content
<Column gap="sm">
  <h3>Title</h3>
  <p>Description</p>
  <Row gap="xs">
    <Tag>React</Tag>
    <Tag>TypeScript</Tag>
  </Row>
</Column>
```

### How to Use Stack for Overlays and Badges

```tsx
import { Stack, Positioned } from '@/components/common/grid';

<Stack width="48px" height="48px">
  <Avatar src={user.photo} />
  <Stack.Positioned top="-4px" right="-4px">
    <NotificationBadge count={3} />
  </Stack.Positioned>
</Stack>;
```

### How to Use Responsive Values Programmatically

```tsx
import { useResponsive, useBreakpoint } from '@/components/common/grid';

const MyComponent = () => {
  // Option 1: useResponsive for cascading value maps
  const columns = useResponsive({ base: 1, md: 2, lg: 3, xl: 4 });
  const padding = useResponsive({ base: '16px', lg: '32px' });

  // Option 2: useBreakpoint for switch-style logic
  const breakpoint = useBreakpoint();
  const layout = () => (breakpoint() === 'base' ? 'stack' : 'side-by-side');

  return <div style={{ padding: padding(), columns: columns() }}>Layout: {layout()}</div>;
};
```

### How to Use Responsive Text

```tsx
import { ResponsiveText, TruncatedText, FluidText } from '@/components/common/grid';

// Different sizes per breakpoint
<ResponsiveText size="sm" sizeMd="base" sizeLg="lg" weight="semibold" as="h2">
  Dashboard Title
</ResponsiveText>

// Single-line truncation
<TruncatedText size="sm">
  This long text will be truncated with an ellipsis...
</TruncatedText>

// Fluid scaling (CSS clamp)
<FluidText size="xl">
  This text smoothly scales between 87.5% and 100% of xl size
</FluidText>

// Multi-line clamping
<ResponsiveText size="base" lines={3}>
  This text will show at most 3 lines before truncating with ellipsis.
</ResponsiveText>
```

### How to Hide Elements at Certain Breakpoints

```tsx
import { Col } from '@/components/common/grid';

<Grid columns={12}>
  {/* Sidebar: hidden on mobile, 4 columns on desktop */}
  <Col span={12} spanLg={4} hidden hiddenMd={false}>
    <Sidebar />
  </Col>

  {/* Content: full width on mobile, 8 columns on desktop */}
  <Col span={12} spanLg={8}>
    <MainContent />
  </Col>
</Grid>;
```

---

## Spacing Token Integration

The `gap`, `gutter`, and `size` props accept either a **token key** or a **CSS value**:

| Token Key | Resolved Value | Use Case                   |
| --------- | -------------- | -------------------------- |
| `'xs'`    | 4px            | Micro spacing (tight gaps) |
| `'sm'`    | 8px            | Related elements           |
| `'md'`    | 12px           | Standard UI elements       |
| `'lg'`    | 16px           | Section spacing, cards     |
| `'xl'`    | 24px           | Major sections             |
| `'2xl'`   | 32px           | Large section breaks       |
| `'3xl'`   | 48px           | Extra large spacing        |

Direct CSS values are passed through: `gap="20px"`, `gap="1rem"`, `gap="calc(8px + 1vw)"`.

**See:** `src/theme/mobile-tokens.ts` for the complete spacing scale.

---

## Migration Guide

### Replace Raw Flex Containers with Row/Column

```tsx
// BEFORE
<div style={{ display: 'flex', 'flex-direction': 'row', gap: '8px', 'align-items': 'center' }}>
  <Icon />
  <Label />
</div>

// AFTER
<Row gap="sm" align="center">
  <Icon />
  <Label />
</Row>
```

### Replace Raw Grid with Grid/Col

```tsx
// BEFORE — broken on mobile (no responsive)
<div style={{ display: 'grid', 'grid-template-columns': '1fr 1fr 1fr', gap: '16px' }}>
  <Card />
  <Card />
  <Card />
</div>

// AFTER — stacks on mobile, 3 columns on desktop
<Grid columns={1} columnsMd={2} columnsLg={3} gap="lg">
  <Col><Card /></Col>
  <Col><Card /></Col>
  <Col><Card /></Col>
</Grid>
```

### Replace Hard-Coded Width Guards with useResponsive

```tsx
// BEFORE
const isMobile = useMobile();
const gridColumns = isMobile() ? '1fr' : '300px 1fr';

// AFTER
const gridColumns = useResponsive({ base: '1fr', md: '300px 1fr' });
```

---

## Architecture Decisions

### Why Reactive Hooks Instead of CSS Media Queries

SolidJS uses inline styles (no CSS-in-JS runtime). Inline styles cannot contain `@media` queries. Rather than introducing a CSS class generation layer (which adds complexity and bundle size), we use `useBreakpoint()` to reactively switch values in JavaScript. This:

1. Keeps the zero-runtime philosophy of inline styles
2. Provides reactive values usable in any context (not just styles)
3. Uses a single resize listener shared across all consumers
4. Is fully testable with pure utility functions

### Why Row Wraps by Default

The most common mobile overflow bug is a flex row that doesn't wrap. Setting `wrap={true}` as the default prevents this entire class of issues. Components that need no-wrap (horizontal scrollers) explicitly set `wrap={false}`.

### Why min-width: 0 Everywhere

CSS Grid and Flexbox children default to `min-width: auto`, which prevents them from shrinking below their content size. This causes overflow when content is wider than the container. Setting `min-width: 0` on all grid/flex children allows proper shrinking.

---

## Troubleshooting

| Problem                                 | Cause                                    | Solution                                                  |
| --------------------------------------- | ---------------------------------------- | --------------------------------------------------------- |
| Responsive props don't change           | Wrong import (using old tempo path)      | Import from `@/components/common/grid`                    |
| Content overflows grid cell             | Child missing `min-width: 0`             | Grid/Col set this automatically; check child's own styles |
| Row doesn't wrap on mobile              | Explicitly set `wrap={false}`            | Remove `wrap={false}` or add `overflow-x: auto`           |
| Grid columns don't change at breakpoint | Using raw `grid-template-columns` string | Use `columns`/`columnsMd`/`columnsLg` props instead       |
| Spacing gap too large/small             | Using CSS value instead of token         | Use token key: `gap="md"` not `gap="12"`                  |
| Container too narrow on desktop         | Default maxWidth is 'lg' (1024px)        | Set `maxWidth="xl"` or `maxWidth="full"`                  |
