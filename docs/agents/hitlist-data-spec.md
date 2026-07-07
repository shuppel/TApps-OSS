# Hit List Data Delivery Spec

## Purpose
This document specifies how a research agent should deliver expanded company profile data for the Tenure Apply Hit List feature.

## Data Format
Deliver as a **CSV file** with the following columns:

| Column | Type | Required | Example |
|--------|------|----------|---------|
| id | string | Yes | `stripe-2026` |
| name | string | Yes | Stripe |
| industry | string | Yes | Technology / Fintech |
| headquarters | string | Yes | San Francisco, CA |
| size | string | Yes | 10000+ |
| description | string | Yes | 2-3 sentence company description |
| websiteUrl | string | Yes | https://stripe.com |
| careersUrl | string | Yes | https://stripe.com/jobs |
| badges | comma-separated | No | inc500-2026,remote-first,fast-growing |
| overallRating | number (1-5) | Yes | 4.3 |
| cultureRating | number (1-5) | No | 4.1 |
| compensationRating | number (1-5) | No | 4.5 |
| workLifeBalanceRating | number (1-5) | No | 3.8 |
| careerGrowthRating | number (1-5) | No | 4.6 |
| remotePolicy | string | No | remote-first |
| featuredRoles | comma-separated | No | Software Engineer,Product Manager,Data Scientist |
| glassdoorUrl | string | No | https://www.glassdoor.com/... |
| linkedinUrl | string | No | https://www.linkedin.com/company/... |
| foundedYear | number | No | 2010 |

## Badge Values (must match schema exactly)
- `inc500-2026`
- `inc5000-2026`
- `fortune-100`
- `fortune-500`
- `fortune-best-workplace-2026`
- `gptw-certified-2026`
- `linkedin-top-company-2026`
- `remote-first`
- `fast-growing`

## Sourcing Instructions
1. **Inc 500 / 5000 2025-2026**: https://www.inc.com/inc5000 (manual curation)
2. **Fortune 100/500 / Best Workplaces**: https://fortune.com/ranking/ (manual curation)
3. **Company ratings**: Approximate from Glassdoor public pages (manual lookup, do NOT scrape)
4. **Career URLs**: Must be verified working URLs

## Deliverable Location
Save as: `src/components/tenure/apply/data/hitlist-seed.csv`

A future agent will convert this CSV to the TypeScript seed file format. The CSV should contain header row + one row per company.

## Minimum Target
At least 50 companies covering:
- 10+ Fortune 100/500
- 10+ Inc 500/5000 honorees
- 10+ Best Workplaces (Fortune / Great Place to Work)
- 10+ Remote-first companies
- 10+ Fast-growing startups/scaleups

## Quality Checks
- [ ] All `careersUrl` values are verified working (HTTP 200)
- [ ] No duplicate company IDs
- [ ] Ratings are within 1.0 - 5.0 range
- [ ] Founded years are between 1800 - 2026
