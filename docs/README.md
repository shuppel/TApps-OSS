# TACo Documentation

Complete documentation for the open-source TACo Apps monorepo containing Tempo, Tenure, Echoprax, and other applications.

## Documentation Structure

### 📋 Setup & Installation

- **[Developer Setup](../DEVELOPER_SETUP.md)** - Getting started with development environment
- **[Contributing](../CONTRIBUTING.md)** - Development workflow and pull requests
- **[Self-Hosting](./SELF_HOSTING.md)** - Deploy TACo Apps on your own Cloudflare account
- **[Open Source Spec](./product/PRDs/TACO_OPEN_SOURCE_v2.0.md)** - Initiative roadmap and technical plan

### 🎨 Branding & Design System

- **[📚 Branding Toolkit](./branding/README.md)** - **Complete brand reference** (voice, guidelines, colors, typography)
  - **[Brand Voice](./branding/BRAND_VOICE.md)** - Complete brand personality and communication guide
  - **[Brand Guidelines](./branding/BRAND_GUIDELINES.md)** - Official logo usage guide for Canva, marketing, design
  - **[Color Palettes](./branding/COLOR_PALETTES.md)** - Color palette reference for all TACo apps
  - **[Typography](./branding/TYPOGRAPHY.md)** - Complete typography system (fonts, scales, weights)
- **[Design System](./context_engineering/design/DESIGN_SYSTEM.md)** - Comprehensive design specifications, components
- **[Tooltip Positioning](./context_engineering/design/TOOLTIP_POSITIONING.md)** - **MANDATORY: Portal-based tooltip rendering guide**
- **[AI Judge Prompts](./context_engineering/judge/)** - XML prompts for AI code review (backup-management, code-quality, security-auth, testing, etc.)

### 👨‍💻 Development

- **[Linting & CI/CD](./context_engineering/development/LINTING_AND_CI_CD.md)** - ESLint, Prettier, GitHub Actions pipeline
- **[Development Guide](./context_engineering/development/DEVELOPMENT.md)** - Development workflow and best practices
- **[Architecture](./context_engineering/development/ARCHITECTURE.md)** - Project structure and architectural decisions
- **[Local API Development](./context_engineering/development/LOCAL_API_DEVELOPMENT.md)** - Local development server setup

### 🎨 Design & Architecture

- **[Design Specifications](./design/design-specs.md)** - Mobile design system, spacing, components
- **[Data Model](./design/DATA_MODEL.md)** - Entity relationships and data flow patterns

### 🔐 Core Systems

- **[Feature Gating](./core/FEATURE_GATING.md)** - Premium features and subscription checks (MASTER GUIDE)
- **[Auth](./core/auth/)** - Authentication system
- **[Billing](./core/billing/)** - Stripe integration
- **[O\*NET API Proxy](./core/ONET_API_PROXY.md)** - Career data API

### 📱 App-Specific Documentation

- **[Tempo](./tempo/)** - Time management and productivity (ADHD-first design)
  - [Vision](./tempo/VISION.md) - Core philosophy: "Help Type B personalities be Type A"
  - [Cadence](./tempo/CADENCE.md) - Recurring events with connected people/orgs/things
  - [The Ledger](./tempo/THE_LEDGER.md) - Accountability tracking system
  - [Notification Center](./tempo/NOTIFICATION_CENTER.md) - Global threat detection and follow-up tracking
  - [Session Components](./tempo/SESSION_COMPONENTS.md) - Session modals and flows
  - [Sync Integration](./tempo/SYNC_INTEGRATION.md) - Cross-device sync details
- **[Tenure](./tenure/)** - Career management and job search
- **[PaperTrail](./papertrail/)** - News aggregation and article curation
  - [Vision & Roadmap](./papertrail/VISION.md) - Core philosophy and 5-phase roadmap
- **[Echoprax](./echoprax/)** - Fitness and workout tracking
- **[Nurture](./nurture/)** - Relationship management (planned)

## Quick Links

### For New Developers

1. Review [Architecture](./context_engineering/development/ARCHITECTURE.md)
2. Check [Development Guide](./context_engineering/development/DEVELOPMENT.md)
3. Set up [Databases](../migrations/)
4. Review [Data Model](./design/DATA_MODEL.md)
5. Read [Self-Hosting Guide](./SELF_HOSTING.md)

### For Adding Premium Features

1. **READ FIRST:** [Feature Gating Master Guide](./core/FEATURE_GATING.md)
2. See examples in Tenure/Tempo/Echoprax apps
3. Never create custom paywalls - use centralized system

### For Designers

1. **START HERE:** [Branding Toolkit](./branding/README.md) - Complete brand reference
2. Review [Color Palettes](./branding/COLOR_PALETTES.md) - All app colors with hex codes
3. Check [Typography](./branding/TYPOGRAPHY.md) - Font system and scales
4. See [Brand Guidelines](./branding/BRAND_GUIDELINES.md) - Logo usage rules
5. Read [Brand Voice](./branding/BRAND_VOICE.md) - Communication style guide
6. Review [Design System](./context_engineering/design/DESIGN_SYSTEM.md) - Component specifications
7. Check [Tooltip Positioning](./context_engineering/design/TOOLTIP_POSITIONING.md) - Portal-based tooltips

### For Contributors

1. Read root [CONTRIBUTING.md](../CONTRIBUTING.md)
2. Check [Linting & CI/CD](./context_engineering/development/LINTING_AND_CI_CD.md)
3. Review [Development Guide](./context_engineering/development/DEVELOPMENT.md)
4. Review [Architecture](./context_engineering/development/ARCHITECTURE.md)

## Technology Stack

- **Framework**: Solid.js 1.8.0
- **Build Tool**: Vite 5.0.0
- **Language**: TypeScript 5.3.0
- **Styling**: Inline styles with design tokens (no CSS framework)
- **Icons**: Phosphor Icons (Solid.js)
- **Fonts**: Geist Variable Font
- **Deployment**: Cloudflare Pages
- **CI/CD**: GitHub Actions
- **Linting**: ESLint 9.0+, Prettier 3.7+

## Apps in TACo Ecosystem

- **Tempo** - A.D.H.D Task Master for natural rhythm productivity
- **Tenure** - Eternal Career Companion (RIASEC assessment, pipeline management, lifetime career companion)
- **PaperTrail** - Personal news curation and article management
- **Nurture** - Relationship Management
- **Celander** - Asymmetric multiplayer calendar (SMS/email coordination, only one person needs the app)
- **JustInCase** - Small claims helper
- **Manifest** - Picky matchmaking
- **LoL** - Gamified chores

## Project Information

- **Version**: 2.0.0
- **Status**: Open Source (MIT)
- **License**: [MIT License](../LICENSE)

## Recent Updates

### Documentation Cleanup (March 2026)

- Archived 60+ outdated documents
- Consolidated archive into categorized subdirectories
- Removed empty folders and redundant files
- Updated documentation index and cross-references
- See `DOCUMENTATION_CLEANUP_PLAN.md` for details

### Core Systems Documentation

- **[Feature Gating](./core/FEATURE_GATING.md)** - Complete premium features guide
- **[Sync Architecture](./core/SYNC_ARCHITECTURE.md)** - Multi-device sync system
- **[Onboarding](./core/ONBOARDING.md)** - Gradual user onboarding system
- **[Testing](./core/TESTING.md)** - Vitest testing patterns and examples

### Deployment Options

- **Self-hosted**: Run on your own Cloudflare account with [SELF_HOSTING.md](./SELF_HOSTING.md)
- **Hosted by TACo**: Use the version at [ta-co.ai](https://ta-co.ai)
- **Local-only**: Run `pnpm dev:apps` and keep all data in the browser with BYO-AI

## Getting Help

- Check the appropriate documentation folder
- Review [GitHub Issues](https://github.com/Thoughtful-App-Co/taco-apps/issues)
- Start a [GitHub Discussion](https://github.com/Thoughtful-App-Co/taco-apps/discussions)
- Email [contact@thoughtfulapp.co](mailto:contact@thoughtfulapp.co)
- See [Contributing Guidelines](../CONTRIBUTING.md)

## Documentation Navigation

```
docs/
├── README.md (this file)
├── archive/ 📦 (Historical docs - DO NOT USE)
│   ├── design-exploration/ (38 design concept files)
│   ├── migration/ (Draft/unimplemented migration plans)
│   ├── research/ (Completed research)
│   └── [Historical docs by category]
├── branding/ 🎨 (Complete brand toolkit)
│   ├── README.md (Brand overview)
│   ├── BRAND_VOICE.md
│   ├── BRAND_GUIDELINES.md
│   ├── COLOR_PALETTES.md
│   └── TYPOGRAPHY.md
├── design/ 📐 (Architecture & Data Models)
│   ├── design-specs.md (Mobile design system)
│   └── DATA_MODEL.md (Entity relationships)
├── core/ 🔐 (Core systems)
│   ├── FEATURE_GATING.md ⭐ (Premium features master guide)
│   ├── ONBOARDING.md (Gradual onboarding system)
│   ├── ENCRYPTION.md
│   ├── SECURITY.md
│   ├── SYNC_ARCHITECTURE.md
│   ├── TESTING.md
│   ├── ONET_API_PROXY.md
│   ├── auth/
│   │   └── UNIFIED_AUTH.md
│   └── billing/
│       └── STRIPE_INTEGRATION.md
├── context_engineering/ 🧠 (Design & development guides)
│   ├── design/
│   │   ├── DESIGN_SYSTEM.md
│   │   └── TOOLTIP_POSITIONING.md
│   ├── development/
│   │   ├── ARCHITECTURE.md
│   │   ├── DEVELOPMENT.md
│   │   ├── LINTING_AND_CI_CD.md
│   │   └── LOCAL_API_DEVELOPMENT.md
│   └── judge/ (AI code review prompts)
│       ├── backup-management.xml
│       ├── code-quality.xml
│       ├── security-auth.xml
│       ├── testing.xml
│       └── [6 more judge specs]
├── tempo/ ⏱️ (Productivity app docs)
│   ├── VISION.md
│   ├── CADENCE.md
│   ├── THE_LEDGER.md
│   ├── NOTIFICATION_CENTER.md
│   ├── SESSION_COMPONENTS.md
│   ├── LEDGER_COLLABORATION.md
│   ├── SYNC_INTEGRATION.md
│   └── ONBOARDING_UAT.md
├── tenure/ 💼 (Career app docs)
│   ├── VISION.md
│   ├── DATA_MODEL.md
│   ├── SYNC_INTEGRATION.md
│   ├── THEMING.md
│   ├── PREMIUM_FEATURES_IMPLEMENTATION.md
│   ├── features/
│   ├── pipeline/
│   ├── prepare/
│   ├── infrastructure/
│   └── testing/
├── papertrail/ 📰 (News curation app docs)
│   ├── README.md
│   └── VISION.md (with 5-phase roadmap)
├── braingate/ 🧠 (Browser extension docs)
│   ├── VISION.md
│   ├── DATA_MODEL.md
│   ├── SYNC_INTEGRATION.md
│   ├── API_HANDOFF.md
│   └── extension/
│       └── SYNC_CONTRACT.md
├── echoprax/ 💪 (Fitness app docs - in development)
│   ├── README.md
│   ├── ARCHITECTURE.md
│   ├── design-spec.md
│   └── API_INTEGRATIONS.md
├── celander/ 📅 (Calendar app docs - in development)
│   ├── README.md
│   ├── PRD.md
│   ├── TECHNICAL_SPEC.md
│   └── WORKERS_ARCHITECTURE.md
├── nurture/ 💚 (Relationship app docs - in development)
│   └── migration/
├── build/
│   └── gradual-onboarding.md
└── SELF_HOSTING.md (Deploy your own instance)
```

## Contact & Support

For technical issues, feature requests, or feedback:

- GitHub: [Report Issues](https://github.com/Thoughtful-App-Co/taco-apps/issues)
- Discussions: [Ideas & Questions](https://github.com/Thoughtful-App-Co/taco-apps/discussions)
- Email: [contact@thoughtfulapp.co](mailto:contact@thoughtfulapp.co)
- Documentation Feedback: Update the relevant docs/ file

---

**Last Updated**: July 2026  
**Maintained By**: Thoughtful App Co. and the open-source community  
**Version**: 2.0.0
