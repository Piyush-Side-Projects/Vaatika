# Production readiness report

_Audit of December 2026. Status: ✅ done in this change · 🟡 partly done · ⬜ still to do._

## Summary

The care engine, inventory ledger, layout planner and growth tracking were already in good shape and well tested. What
kept Vaatika from production was that nothing was ever saved beyond one browser, the database design had never been
applied and had drifted from the app, there was no weather integration, and the UI and code were hard to maintain. This
change wires up the database, adds weather advice and plant suggestions, redesigns the app, and closes most engineering gaps.

## Findings and status

| Area              | Finding                                                                        | Status                                                                                                                                                                                              |
| ----------------- | ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Database          | A Supabase schema existed but was never applied; app used only `localStorage`. | ✅ Cloudflare D1 schema (`migrations/0001_init.sql`) matching the app's model, applied by the Worker on first request; sync API; local fallback                                                     |
| Data integrity    | Multi-table saves could fail halfway.                                          | ✅ One D1 batch (transaction) per save; invalid rows roll back everything; column allow list                                                                                                        |
| Auth              | No sign-in.                                                                    | ✅ Single-owner passphrase (Worker secret) exchanged for an HttpOnly SameSite=Strict cookie; rate-limited; CSRF header check                                                                        |
| Authorization     | No server.                                                                     | ✅ Every API route except session and login needs the cookie; rows of another garden are rejected; photos served only to the owner                                                                  |
| Photos            | Stored as base64 in `localStorage` (about 5 MB cap; a few photos fill it).     | ✅ Compressed in browser; private R2 bucket in cloud mode with type, size and signature checks; local photos uploaded on move to cloud                                                              |
| Weather           | None.                                                                          | ✅ Open-Meteo forecast (no key) with care advice; cached for an hour                                                                                                                                |
| Plant suggestions | 11-item dropdown.                                                              | ✅ Typeahead: partial-word matching over a 63-plant care guide plus ~430-plant name directory (English/Hindi/botanical), typo tolerance, garden matches, live iNaturalist lookup with GBIF fallback |
| Error handling    | Errors shown as raw `Error: …` strings; a render error blanked the app.        | ✅ Readable messages, error boundary, save-failure banner with retry, unsaved-changes warning                                                                                                       |
| Validation        | Good in domain logic; care could not be backdated.                             | ✅ Care date picker with future-date guard; DB check constraints mirror client rules                                                                                                                |
| Backups           | Export only.                                                                   | ✅ Export and validated restore; move local data to cloud; D1 Time Travel keeps 30 days of point-in-time restore (7 on the free plan). ⬜ Periodic R2 photo backup                                  |
| Security headers  | None.                                                                          | ✅ CSP (no inline scripts), HSTS, nosniff, referrer and permissions policy in `public/_headers`                                                                                                     |
| Secrets/config    | No env template.                                                               | ✅ No build-time config; the only secret is `VAATIKA_PASSWORD`, kept server-side                                                                                                                    |
| Tests             | 32 unit tests; no DB tests.                                                    | ✅ 68 tests incl. migrations, auth, CSRF, sync round trip, rollback, photos, suggestions, weather. ⬜ Browser end-to-end tests in CI                                                                |
| CI                | `npm install`, no lockfile use, no type or format check.                       | ✅ `npm ci`, format, typecheck, tests, build, `npm audit`                                                                                                                                           |
| Code quality      | Components were single-line minified blocks.                                   | ✅ Prettier formatting enforced in CI; new code split into `data/`, `pages/`, `ui/`                                                                                                                 |
| Accessibility     | Many inputs had no labels; no focus styles; no skip link.                      | ✅ Labels, focus ring, skip link, ARIA combobox, native `<dialog>`, reduced motion. 🟡 Older feature screens could use a full audit                                                                 |
| Performance       | Fine for one garden.                                                           | ✅ Fonts self-hosted, vendor chunks, hashed assets cached for a year; paginated loads. ⬜ Lazy-load rarely used pages                                                                               |
| PWA               | Mentioned in README, not implemented.                                          | ✅ Manifest, icon, service worker for offline shell; offline edits kept on the device and synced on reconnect                                                                                       |
| Time zones        | Mix of India time and UTC for "today".                                         | ✅ All "today" checks use India time                                                                                                                                                                |
| Monitoring        | None.                                                                          | 🟡 Workers observability (logs) turned on in `wrangler.jsonc`. ⬜ Alerts                                                                                                                            |
| Notifications     | None.                                                                          | ⬜ Cron Trigger on the Worker to send web push or email for due care                                                                                                                                |
| Multi-user        | Single owner.                                                                  | ⬜ Per-person sign-in (Cloudflare Access or email codes) and roles                                                                                                                                  |
| Concurrency       | Last write wins across devices; stock computed in client.                      | ⬜ `updated_at` conflict check; server-side stock endpoint                                                                                                                                          |

## Before going live (checklist)

1. Create the D1 database `vaatika` and put its ID in `wrangler.jsonc`; enable R2 on the account.
2. Add the Worker secret `VAATIKA_PASSWORD` (a long passphrase).
3. Deploy, sign in, and move any local data to the cloud from Settings.
4. Export a backup now and then; D1 Time Travel covers the database, not photos.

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
