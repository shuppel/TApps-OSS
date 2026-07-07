# SolidJS 1.9 New Features Guide

> **TACo Project - SolidJS Upgrade Reference**  
> SolidJS upgraded from 1.8.x to 1.9.11 on March 24, 2026  
> This guide covers new features available for use in our codebase.

---

## Table of Contents

1. [`bool:` Attribute Namespace](#1-bool-attribute-namespace)
2. [`handleEvent` Syntax for Events](#2-handleevent-syntax-for-events)
3. [Build-Time HTML Validation](#3-build-time-html-validation)
4. [Migration Notes](#4-migration-notes)

---

## 1. `bool:` Attribute Namespace

### What It Does

The `bool:` namespace explicitly sets attributes using **boolean attribute rules**. In HTML, boolean attributes (like `disabled`, `checked`, `readonly`) are considered true if the attribute is present, regardless of value.

```html
<!-- These are equivalent -->
<input disabled />
<input disabled="" />
<input disabled="disabled" />
<input disabled="false" />
<!-- Still disabled! -->
```

### When to Use It

**Use `bool:` when:**

- Working with **custom elements** that expect boolean attribute semantics
- You want to ensure proper boolean behavior for custom boolean properties
- You need explicit control over boolean attribute presence

**Don't need it for:**

- Standard HTML boolean attributes (Solid handles `disabled`, `checked`, etc. automatically)
- Regular properties passed to components

### Examples

#### Basic Usage

```tsx
// Standard HTML - works fine without bool:
<button disabled={isDisabled()}>Click</button>
<input type="checkbox" checked={isChecked()} />

// Custom elements - use bool: for explicit boolean semantics
<my-toggle bool:pressed={isPressed()} />
<custom-checkbox bool:selected={isSelected()} />
<web-component bool:active={isActive()} />
```

#### With TACo Components

If we create custom elements or use web components:

```tsx
// Custom toggle component that expects boolean attribute
<bool-toggle
  bool:enabled={settings().enabled}
  bool:animated={preferences().animate}
/>

// Feature flag component
<feature-gate
  bool:visible={canSeeFeature()}
  bool:premium={isPremium()}
/>
```

#### Conditional Boolean Attributes

```tsx
// The bool: namespace works with expressions
<custom-element
  bool:expanded={panelState() === 'expanded'}
  bool:loading={isLoading()}
  bool:selected={selectedId() === item.id}
/>
```

### How It Differs from Regular Props

| Syntax              | Behavior                                             | Use Case                             |
| ------------------- | ---------------------------------------------------- | ------------------------------------ |
| `prop={value}`      | Sets property (can be any type)                      | Standard component props             |
| `attr:name={value}` | Sets attribute as string                             | String attributes on custom elements |
| `bool:name={value}` | Sets boolean attribute (true=present, false=removed) | Boolean semantics on custom elements |

### Common Patterns

```tsx
// Pattern: Toggle visibility with bool:
const [isVisible, setIsVisible] = createSignal(false);

<modal-dialog bool:open={isVisible()}>Content here</modal-dialog>;

// Pattern: Form validation state
const [isValid, setIsValid] = createSignal(true);

<form-field bool:invalid={!isValid()}>
  <input type="email" />
</form-field>;

// Pattern: Loading states
const [isLoading, setIsLoading] = createSignal(false);

<submit-button bool:loading={isLoading()}>{isLoading() ? 'Saving...' : 'Save'}</submit-button>;
```

---

## 2. `handleEvent` Syntax for Events

### What It Does

SolidJS 1.9 introduces a new way to attach event handlers with **advanced options** like `once`, `passive`, and `capture`. This replaces the deprecated `oncapture:` namespace and provides more flexibility.

The syntax uses the standard `on:` namespace with an object containing `handleEvent` and optional event listener options.

### When to Use It

**Use `handleEvent` when you need:**

- `once: true` - Event fires only once, then auto-removes
- `passive: false` - Override default passive behavior (needed for `e.preventDefault()`)
- `capture: true` - Listen during capture phase instead of bubble phase
- Any combination of the above

**Stick with regular handlers for:**

- Simple click handlers
- Standard event binding
- Most use cases (keep code simple)

### Examples

#### One-Time Event (`once: true`)

```tsx
// Fire only once, then auto-remove
<button on:click={{
  handleEvent(e) {
    console.log('This fires exactly once');
    trackFirstClick();
  },
  once: true
}}>
  Click Me Once
</button>

// Practical example: First visit tutorial
<modal
  on:close={{
    handleEvent() {
      markTutorialAsSeen();
    },
    once: true
  }}
>
  Welcome! This is your first visit.
</modal>
```

#### Non-Passive Events (`passive: false`)

```tsx
// By default, wheel/touch events are passive (can't preventDefault)
// Use passive: false when you need to prevent scrolling

<div
  class="scroll-container"
  on:wheel={{
    handleEvent(e) {
      // Without passive: false, this would throw an error
      e.preventDefault();
      handleCustomScroll(e);
    },
    passive: false
  }}
>
  Custom scroll content
</div>

// Map dragging that needs to prevent default
<div
  class="draggable-area"
  on:touchstart={{
    handleEvent(e) {
      e.preventDefault(); // Prevent scrolling while dragging
      startDrag(e);
    },
    passive: false
  }}
/>
```

#### Capture Phase (`capture: true`)

```tsx
// Events normally bubble up (child → parent)
// Capture phase goes down (parent → child)
// Useful for intercepting events before children handle them

<div
  class="modal-backdrop"
  on:click={{
    handleEvent(e) {
      // This fires BEFORE child click handlers
      // Useful for "click outside to close"
      if (e.target === e.currentTarget) {
        closeModal();
      }
    },
    capture: true,
  }}
>
  <div class="modal-content">
    <button onClick={handleButtonClick}>Inside</button>
  </div>
</div>
```

#### Combined Options

```tsx
// You can combine multiple options
<div
  on:scroll={{
    handleEvent(e) {
      trackScrollPosition();
      if (shouldPrevent()) {
        e.preventDefault();
      }
    },
    passive: false,
    once: false,
    capture: false,
  }}
/>
```

### Replacing Deprecated `oncapture:`

**Old way (deprecated):**

```tsx
<div oncapture:click={handler} />
```

**New way:**

```tsx
<div
  on:click={{
    handleEvent: handler,
    capture: true,
  }}
/>
```

### Practical TACo Use Cases

```tsx
// 1. Single-use onboarding step completion
<highlight-spotlight
  on:click={{
    handleEvent() {
      completeOnboardingStep('spotlight-clicked');
    },
    once: true
  }}
/>

// 2. Drag-and-drop with scroll prevention
<queue-item
  on:dragstart={{
    handleEvent(e) {
      e.preventDefault();
      startReorderDrag(e);
    },
    passive: false
  }}
/>

// 3. Modal backdrop click detection
<modal-overlay
  on:click={{
    handleEvent(e) {
      if (e.target === e.currentTarget) {
        closeModal();
      }
    },
    capture: true
  }}
>
  <modal-content>...</modal-content>
</modal-overlay>

// 4. Session timer wheel control
<timer-control
  on:wheel={{
    handleEvent(e) {
      e.preventDefault();
      adjustDuration(e.deltaY > 0 ? 5 : -5);
    },
    passive: false
  }}
/>
```

---

## 3. Build-Time HTML Validation

SolidJS 1.9 now validates HTML at build time using JSDOM. This catches invalid HTML structures before runtime.

### What Gets Caught

| Invalid Pattern              | Error Message                                      | Fix                            |
| ---------------------------- | -------------------------------------------------- | ------------------------------ |
| `<a>` inside `<a>`           | "Cannot have interactive content inside an anchor" | Separate links or use `<span>` |
| `<button>` inside `<button>` | "Button cannot contain interactive elements"       | Restructure DOM                |
| Invalid nesting              | Various HTML validation errors                     | Follow HTML spec               |

### Benefits

- Catches hydration errors before runtime
- Prevents browser auto-correction issues
- Better SSR reliability

---

## 4. Migration Notes

### What Changed

| Aspect          | 1.8.x            | 1.9.x                                                   |
| --------------- | ---------------- | ------------------------------------------------------- |
| `oncapture:`    | Available        | **Deprecated** - use `handleEvent` with `capture: true` |
| `bool:`         | Not available    | **New** - explicit boolean attributes                   |
| `handleEvent`   | Not available    | **New** - advanced event options                        |
| Lazy images     | Used `cloneNode` | Uses `importNode` (fixes bugs)                          |
| HTML validation | Runtime only     | Build-time + runtime                                    |

### Our Current Status

✅ **No breaking changes required** - Our codebase is fully compatible.

**Verified:**

- Type checking: ✅ Pass
- Linting: ✅ Pass (warnings are pre-existing)
- Tests: ✅ 253 tests pass
- Build: ✅ Successful

### When to Adopt New Features

**Immediate use (no downside):**

- `handleEvent` for `once:` or `passive: false` needs
- Build-time HTML validation (automatic)

**Use when needed:**

- `bool:` for custom elements with boolean attributes
- `capture: true` via `handleEvent` instead of `oncapture:`

**No need to migrate existing code:**

- Standard event handlers work fine
- Current patterns are still valid

---

## 5. Quick Reference Card

```tsx
import { Component, createSignal } from 'solid-js';

const Example: Component = () => {
  const [count, setCount] = createSignal(0);

  return (
    <div>
      {/* Standard event - unchanged */}
      <button onClick={() => setCount((c) => c + 1)}>Count: {count()}</button>

      {/* One-time event */}
      <button
        on:click={{
          handleEvent() {
            console.log('Once!');
          },
          once: true,
        }}
      >
        Click Once
      </button>

      {/* Non-passive wheel event */}
      <div
        on:wheel={{
          handleEvent(e) {
            e.preventDefault();
          },
          passive: false,
        }}
      >
        Custom scroll
      </div>

      {/* Capture phase */}
      <div
        on:click={{
          handleEvent(e) {
            console.log('Capture!');
          },
          capture: true,
        }}
      >
        Click me
      </div>

      {/* Boolean attribute on custom element */}
      <my-element bool:active={count() > 5} />
    </div>
  );
};
```

---

## Resources

- [SolidJS 1.9.0 Release Notes](https://github.com/solidjs/solid/releases/tag/v1.9.0)
- [MDN: addEventListener options](https://developer.mozilla.org/en-US/docs/Web/API/EventTarget/addEventListener#options)
- [HTML Boolean Attributes](https://html.spec.whatwg.org/multipage/common-microsyntaxes.html#boolean-attributes)

---

**Last Updated:** March 24, 2026  
**Maintainer:** TACo Engineering Team
