# Vaatika
Private family garden management application.

## V1 scope
- Overview with INR investment totals and expense categories.
- Plants linked to garden zones; individual care and fertilizer history.
- Bulk care with per-plant records.
- Rule-based scheduling using species, stage, season and previous applications; review required for uncertain recommendations.
- Journal, growth, harvest, plant guides, combined inventory and tools.
- Family accounts, light/dark/system themes, PWA and opt-in web push.
- External ChatGPT data export; no integrated AI or health scanning.

## Architecture
React, TypeScript, Vite, Tailwind, Supabase PostgreSQL/Auth/Storage with garden-scoped RLS, Cloudflare Pages, scheduled reminders. Free-tier target, subject to quotas. Expenses are purchase ledger entries, not duplicated by inventory usage.

## Status
Specification only. Application, database migrations, tests, deployment and push delivery are not yet implemented.
