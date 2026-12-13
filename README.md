# Vaatika

_वाटिका, “garden”._ A ledger for a rooftop garden: which plants you have and since when, every watering, feed and spray,
weather-aware care advice, an inventory of what you bought and used, and a map of where each pot stands.

## Features

- **Today**: 4-day forecast for your city (Open-Meteo), advice on what the weather means for pots (hold watering before rain,
  no spraying in wind, heatwave and cold warnings, fungal risk), care due, and recent activity.
- **Plants**: an illustration for each plant (Vaatika's own flat icon set, chosen by guide entry, then name, then kind;
  your latest photo replaces it), profile, age in the garden, one-tap care logging (water, fertilize, spray, prune,
  repot, harvest), reminders, care history, photos and a plant guide. Mark as dead (date and
  optional cause) keeps a plant and its history in the ledger with a Dead badge, stops its reminders and weather
  advice, and can be undone with Mark alive again; Delete permanently removes it with its care history, reminders and photos (linked purchases stay as expenses).
- **Add plant suggestions**: type any part of a name in English, Hindi or Latin (“appl”, “anaar”, “bhindi”, “Aegle”) and
  get every plant with that word in its name, ranked with prefix matches first and tolerant of typos. Matches come from
  a bundled guide of 60+ rooftop plants (with care defaults), an offline directory of about 430 more fruit, vegetables,
  herbs, flowers and houseplants, plants already in your garden, and a live iNaturalist common-name lookup (GBIF as
  backup). Picking a guide plant pre-fills species, sun and pot size; set reminders under Care plan.
- **Care plan**: recurring reminders with skip and history-aware due dates.
- **Journal**: month-by-month care log, diary and pest notes.
- **Layout**: spots on the roof with each pot placed to scale.
- **Growth & harvest**, **Inventory** (stock, purchases, expenses, consumption ledger, calculators, seed sowing).
- **Units**: metric (cm, m) or feet and inches, chosen in Settings, for plant height, pot diameter, spot sizes and
  positions. Lengths are always stored in metric, so switching is lossless. Volume stays in litres.
- Light and dark themes, installable as an app (PWA), JSON backup and restore.

## Running locally

```bash
npm ci
npm run dev          # http://localhost:5173, front end only; data stays in this browser
npm test             # unit tests + API tests (Worker on a node:sqlite stand-in for D1)
```

Without the API the app runs in **local mode**: everything is saved in the browser. Export a backup from Settings.

To run the full stack with a local D1 database (Wrangler simulates it):

```bash
echo 'VAATIKA_PASSWORD=pick-a-passphrase' > .dev.vars
npm run dev:worker   # builds, then serves app + API on http://localhost:8787
```

## Cloud sync with Cloudflare D1

Everything runs in the one `vaatika` Worker: static app from `./dist`, API under `/api/*`, and one D1 database for both
the ledger and plant photos. There is no other account, service or payment method needed.

- **Database**: D1 binding `DB` (database `vaatika`). The schema is in `migrations/`. The Worker applies any migration it
  has not applied yet on its first request after a deploy, so no manual migration step is needed. `npm run db:migrate`
  does the same from your machine if you prefer; both use Wrangler's `d1_migrations` table.
- **Photos**: resized and re-encoded on the device (longest side up to 1600 px, JPEG, aiming for under 300 KB), then
  stored as a BLOB in D1's `photo_files` table. The Worker accepts only JPEG, PNG or WebP up to 1.5 MB with a valid file
  signature, and serves photos only to a signed-in owner.
- **Storage limit**: D1's free plan allows 500 MB per database (5 GB per account). Text records are tiny, so that is
  roughly 1,500 or more photos at about 300 KB each. Workers Paid raises it to 10 GB per database.
- **Sign-in**: single owner. Set a passphrase as the Worker secret `VAATIKA_PASSWORD`. Signing in exchanges it for an
  HttpOnly, Secure, SameSite=Strict cookie valid for 90 days. Ten wrong attempts from one address lock it out for 15
  minutes. Changing the secret signs out every device. Until the secret is set, the app stays in local mode.
- **Offline**: in cloud mode the app keeps a copy of the garden on the device. Changes made offline are saved there,
  shown as "Offline, will sync", and pushed when the connection is back. Photos taken offline are uploaded then too.

### One-time setup

1. Done: the D1 database `vaatika` exists and its ID is in `wrangler.jsonc`. For a new account: **Storage & databases >
   D1 > Create database**, name `vaatika`, and put its Database ID there.
2. **Workers & Pages > vaatika > Settings > Variables and secrets > Add**: type **Secret**, name `VAATIKA_PASSWORD`,
   value your passphrase. Secrets survive deploys.
3. Deploy (merge to `main`). Open the site, sign in, and if you used local mode before, choose **Settings > Move it to
   the cloud**. Photos from local mode are uploaded as part of that move.

## Deploying

`wrangler deploy` runs `npm run build` itself (the `build` block in `wrangler.jsonc`), so Cloudflare Workers Builds needs
no build command. The repository is connected to the Worker `vaatika` with deploy command `npx wrangler deploy`;
every push to `main` deploys. Security headers and caching for the static app live in `public/_headers`.

Fallback: `.github/workflows/deploy.yml` deploys with `wrangler deploy` from GitHub Actions. It is off by default so it
never double-deploys alongside Workers Builds. To use it, add repository secrets `CLOUDFLARE_API_TOKEN` (template "Edit
Cloudflare Workers", plus D1 Edit) and `CLOUDFLARE_ACCOUNT_ID`, then either run it manually or set the repository
variable `DEPLOY_FROM_ACTIONS` to `true` (and disconnect Workers Builds).

## Architecture

React 19, TypeScript, Vite on the front end; a Cloudflare Worker (`worker/`) with D1 behind it. The client keeps the
garden in memory and saves by sending only the rows that changed to `POST /api/sync`, which applies them in one D1
transaction. See [docs/database.md](docs/database.md) and the [production readiness report](docs/production-readiness.md).
