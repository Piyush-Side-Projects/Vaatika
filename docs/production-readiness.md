# Production readiness report

_Audit of December 2026. Status: ✅ done in this change · 🟡 partly done · ⬜ still to do._

## Summary

The care engine, inventory ledger, layout planner and growth tracking were already in good shape and well tested. What
kept Vaatika from production was that nothing was ever saved beyond one browser, the database design had never been
applied and had drifted from the app, there was no weather integration, and the UI and code were hard to maintain. This
change wires up the database, adds weather advice and plant suggestions, redesigns the app, and closes most engineering gaps.

## Findings and status

| Area | Finding | Status |
| --- | --- | --- |
| Database | Supabase schema existed but was never applied; app used only `localStorage`. Schema lacked standalone expenses, growth/harvest records, product use on sprays; an audit trigger would have double-counted stock. | ✅ Migration `007` aligns schema; sync client, local fallback, seed data |
| Data integrity | Multi-table saves could fail halfway. | ✅ One transactional RPC per save; invalid rows roll back everything |
| Auth | No sign-in. | ✅ Magic-link sign-in via Supabase Auth; first garden created on first login |
| Authorization | RLS present but `care_activities` and `stock_movements` had no write path. | ✅ Policies added; tests prove strangers see nothing and viewers can't write |
| Photos | Stored as base64 in `localStorage` (about 5 MB cap; a few photos fill it). | ✅ Compressed in browser; private storage bucket in cloud mode |
| Weather | None. | ✅ Open-Meteo forecast (no key) with care advice; cached for an hour |
| Plant suggestions | 11-item dropdown. | ✅ Typeahead: partial-word matching over a 63-plant care guide plus ~430-plant name directory (English/Hindi/botanical), typo tolerance, garden matches, live iNaturalist lookup with GBIF fallback |
| Error handling | Errors shown as raw `Error: …` strings; a render error blanked the app. | ✅ Readable messages, error boundary, save-failure banner with retry, unsaved-changes warning |
| Validation | Good in domain logic; care could not be backdated. | ✅ Care date picker with future-date guard; DB check constraints mirror client rules |
| Backups | Export only. | ✅ Export and validated restore; move local data to cloud. ⬜ Scheduled DB backups need Supabase Pro (PITR) or a cron `pg_dump` |
| Security headers | None. | ✅ CSP (no inline scripts), HSTS, nosniff, referrer and permissions policy in `public/_headers` |
| Secrets/config | No env template. | ✅ `.env.example`; only the public anon key ships to the browser |
| Tests | 32 unit tests; no DB tests. | ✅ 57 tests incl. migrations, RLS, sync round trip, seed, suggestions, weather. ⬜ Browser end-to-end tests |
| CI | `npm install`, no lockfile use, no type or format check. | ✅ `npm ci`, format, typecheck, tests, build, `npm audit` |
| Code quality | Components were single-line minified blocks. | ✅ Prettier formatting enforced in CI; new code split into `data/`, `pages/`, `ui/` |
| Accessibility | Many inputs had no labels; no focus styles; no skip link. | ✅ Labels, focus ring, skip link, ARIA combobox, native `<dialog>`, reduced motion. 🟡 Older feature screens could use a full audit |
| Performance | Fine for one garden. | ✅ Fonts self-hosted, vendor chunks, hashed assets cached for a year; paginated loads. ⬜ Lazy-load rarely used pages |
| PWA | Mentioned in README, not implemented. | ✅ Manifest, icon, service worker for offline shell. ⬜ Offline write queue |
| Time zones | Mix of India time and UTC for "today". | ✅ All "today" checks use India time |
| Monitoring | None. | ⬜ Add Sentry (free tier) or Cloudflare Workers analytics |
| Notifications | Tables exist; no delivery. | ⬜ Scheduled function to send web push or email for due care |
| Multi-user | Membership table exists; no invite UI. | ⬜ Invite by email |
| Concurrency | Last write wins across devices; stock computed in client. | ⬜ `updated_at` conflict check; server-side stock RPC |

## Before going live (checklist)

1. Create the Supabase project, `supabase db push`, set Site URL and redirect URLs.
2. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` for the build, then `npm run deploy`.
3. Turn on Supabase's leaked-password and rate-limit defaults; set a custom SMTP sender so magic links don't hit spam.
4. Export a backup weekly until automated backups are in place.

## Ideas for later

- **Watering forecast per pot**: combine pot size, plant type and evapotranspiration (already fetched) to predict when each pot dries out.
- **Push reminders**: morning summary of what's due and what the weather means, via web push (tables already exist).
- **Photo diary with side-by-side growth comparison** and a monthly timelapse.
- **Pest and disease log with photo**, linked to the treatment and a follow-up check reminder.
- **Seasonal sowing calendar for your region**: what to sow this month in your climate zone, linked to seed inventory.
- **Harvest value**: compare what the garden produced against market prices to see it pay for itself.
- **Compost tracker**: bins, turning dates and when it's ready.
- **Rainwater and water use log**, useful with drip kits and tank levels.
- **Family sharing** with roles, and "who watered" attribution (the database already records the user).
- **Voice or WhatsApp quick log** ("watered all the tulsi") for when hands are muddy.
- **Assistant export** is already possible via backup; an in-app "ask about my garden" could come later.
- **Drag-and-drop layout editor** with shapes for beds, railings and the water tank, plus sun and shade overlays by season.
