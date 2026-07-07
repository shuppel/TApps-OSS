# Brain Gate Marketing Screenshots Guide

This directory contains visual assets for the Brain Gate landing page.

## 📸 Screenshots Needed

### **1. Hero Screenshot (Priority: HIGH)**

**Filename**: `hero-puzzle-challenge.png`  
**Dimensions**: 1200×800px  
**Content**: Browser window showing a blocked site with the puzzle challenge overlay

**How to capture**:

1. Install the Brain Gate extension
2. Navigate to a blocked site (e.g., reddit.com, youtube.com)
3. When the puzzle modal appears, capture a clean screenshot
4. Crop to show just the browser content area (no OS window chrome)
5. Save as `hero-puzzle-challenge.png`

**Key elements to show**:

- Puzzle challenge modal (centered, prominent)
- Brain Gate branding/logo
- "What is 17 × 8?" or similar arithmetic puzzle
- Input field
- Timer (if applicable)
- Background blur/overlay showing blocked content

---

### **2. Settings Panel Screenshot**

**Filename**: `settings-panel.png`  
**Dimensions**: 800×600px  
**Content**: Extension popup or settings page showing category configuration

**What to show**:

- Three blocking categories (Pornography / Social Media / Entertainment)
- Toggle switches or configuration options
- Clean, organized UI
- Brain Gate branding

---

### **3. Usage Statistics Dashboard**

**Filename**: `usage-stats.png`  
**Dimensions**: 800×600px  
**Content**: Analytics/tracking view showing user progress

**What to show**:

- Graphs/charts of usage patterns
- Number of blocks, unlocks, time saved
- Weekly/monthly trends
- Visual indicators (bars, lines, etc.)

---

### **4. Timed Access Modal**

**Filename**: `timed-access.png`  
**Dimensions**: 800×600px  
**Content**: Modal showing timed access granted after puzzle completion

**What to show**:

- "Access granted for 15 minutes" or similar
- Countdown timer
- Category badge (Social Media, Entertainment, etc.)
- Break timer notification

---

## 🎨 Screenshot Guidelines

### Quality Standards

- **Resolution**: At least 2x (retina) - 2400×1600px for hero, 1600×1200px for features
- **Format**: PNG (lossless, supports transparency)
- **File size**: Keep under 500KB each (use TinyPNG.com to compress)
- **Clean UI**: No personal data, dummy/example content only

### Branding Consistency

- Use Brain Gate logo and brand colors (#D84727 primary, #FFB30F secondary)
- Keep UI clean and professional
- Show the product in "best light" - polished, error-free state

### Browser Mockup

- Prefer Chrome browser UI (most recognizable)
- Show browser chrome (address bar, tabs) for hero screenshot
- Crop tightly for feature screenshots (just content area)

---

## 🚀 Implementation

### Step 1: Take Screenshots

Follow the guides above to capture all 4 required screenshots.

### Step 2: Optimize Images

1. Compress with [TinyPNG](https://tinypng.com/) or similar
2. Ensure file sizes are under 500KB each
3. Save in `/public/brain-gate/screenshots/` directory

### Step 3: Update BrainGateApp.tsx

Replace the placeholder content in the "See It in Action" section:

**Hero Screenshot (line ~350)**:

```tsx
{
  /* Screenshot placeholder */
}
<div
  style={
    {
      /* ... */
    }
  }
>
  {/* REPLACE THIS ENTIRE DIV WITH: */}
  <img
    src="/brain-gate/screenshots/hero-puzzle-challenge.png"
    alt="Brain Gate puzzle challenge blocking a distracting site"
    style={{
      width: '100%',
      height: 'auto',
      display: 'block',
    }}
  />
</div>;
```

**Feature Screenshots (line ~450)**:

```tsx
{
  /* Screenshot 1: Settings Panel */
}
<div
  style={
    {
      /* ... */
    }
  }
>
  <img
    src="/brain-gate/screenshots/settings-panel.png"
    alt="Brain Gate settings panel showing blocking categories"
    style={{
      width: '100%',
      height: 'auto',
      display: 'block',
      'border-radius': tokens.radius.md,
    }}
  />
  <div style={{ padding: tokens.spacing.md }}>
    <h5>Category Settings</h5>
    <p>Configure blocking levels</p>
  </div>
</div>;

{
  /* Repeat for usage-stats.png and timed-access.png */
}
```

---

## 📐 Optional: Professional Browser Mockups

For even better visual appeal, wrap screenshots in browser frames using tools like:

- [Screely](https://www.screely.com/) - Free browser mockup generator
- [Smartmockups](https://smartmockups.com/) - Professional mockup templates
- [Shotsnapp](https://shotsnapp.com/) - Beautiful browser window frames

**Export these as high-res PNGs and use them instead of raw screenshots.**

---

## 🎯 Alternative: Video Demo

Consider adding a **30-second demo video** showing:

1. Extension in action (blocking + puzzle)
2. Settings configuration
3. Usage stats

Host on YouTube/Vimeo and embed below the screenshots for maximum impact.

---

## ✅ Checklist

- [ ] Capture hero screenshot (puzzle challenge)
- [ ] Capture settings panel screenshot
- [ ] Capture usage stats screenshot
- [ ] Capture timed access screenshot
- [ ] Compress all images (under 500KB each)
- [ ] Save to `/public/brain-gate/screenshots/`
- [ ] Update `BrainGateApp.tsx` with image paths
- [ ] Test page loading and visual hierarchy
- [ ] Optional: Create browser mockup frames
- [ ] Optional: Record demo video

---

## 📧 Questions?

If you need help with screenshot composition, image optimization, or implementation, just ask!
