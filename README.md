# Vaatika

_वाटिका, “garden”._ A ledger for a rooftop garden: which plants you have and since when, every watering, feed and spray,
weather-aware care advice, an inventory of what you bought and used, and a map of where each pot stands.

## Features

- **Today**: 4-day forecast for your city (Open-Meteo), advice on what the weather means for pots (hold watering before rain,
  no spraying in wind, heatwave and cold warnings, fungal risk), care due, and recent activity.
- **Plants**: profile, age in the garden, one-tap care logging (water, fertilize, spray, prune, repot, harvest), reminders,
  care history, photos and a plant guide.
- **Add plant suggestions**: type any part of a name in English, Hindi or Latin (“appl”, “anaar”, “bhindi”, “Aegle”) and
  get every plant with that word in its name, ranked with prefix matches first and tolerant of typos. Matches come from
  a bundled guide of 60+ rooftop plants (with care defaults), an offline directory of about 430 more fruit, vegetables,
  herbs, flowers and houseplants, plants already in your garden, and a live iNaturalist common-name lookup (GBIF as
  backup). Picking a guide plant pre-fills species, sun, pot size and a watering reminder.
- **Care plan**: recurring reminders with skip and history-aware due dates.
- **Journal**: month-by-month care log, diary and pest notes.
- **Layout**: spots on the roof with each pot placed to scale.
- **Growth & harvest**, **Inventory** (stock, purchases, expenses, consumption ledger, calculators, seed sowing).
- Light and dark themes, installable as an app (PWA), JSON backup and restore.

## Running locally

```bash
npm ci
npm run dev          # http://localhost:5173, data stays in this browser
npm test             # unit tests + database tests on in-memory Postgres
```

Without Supabase settings the app runs in **local mode**: everything is saved in the browser. Export a backup from Settings.

## Cloud sync with Supabase

1. Create a free project at supabase.com.
2. Link and apply the migrations:
   ```bash
   npx supabase login
   npx supabase link --project-ref <your-project-ref>
   npx supabase db push
   ```
3. In the Supabase dashboard, under Authentication > URL configuration, set the Site URL to where the app is hosted
   (for example `https://vaatika.<you>.workers.dev`) and add `http://localhost:5173` as a redirect URL.
4. Copy `.env.example` to `.env.local` and fill `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`
   (Project settings > API). The anon key is safe in the browser; row level security protects the data.
5. Restart `npm run dev`. You'll be asked to sign in with a magic link. If you used local mode before, go to Settings and
   choose “Move it to the cloud”.

For a full local stack (Docker): `npm run db:start` then `npm run db:reset` loads `supabase/seed.sql`; sign in as
`demo@vaatika.local` and open the magic link at http://localhost:54324.

## Deploying

The app is a static SPA served by Cloudflare Workers static assets (`wrangler.jsonc`). Security headers and caching live in
`public/_headers`.

```bash
VITE_SUPABASE_URL=... VITE_SUPABASE_ANON_KEY=... npm run deploy
```

`wrangler deploy` runs `npm run build` itself (the `build` block in `wrangler.jsonc`), so Cloudflare Workers Builds needs
no build command. To deploy from GitHub, connect the repository to a Worker named `vaatika` (Workers & Pages, Create,
Import a repository) with deploy command `npx wrangler deploy`, and add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`
under Settings, Build, Variables and secrets. They are read at build time, not at runtime.

Fallback: `.github/workflows/deploy.yml` deploys with `wrangler deploy` from GitHub Actions. It is off by default so it
never double-deploys alongside Workers Builds. To use it, add repository secrets `CLOUDFLARE_API_TOKEN` (template "Edit
Cloudflare Workers") and `CLOUDFLARE_ACCOUNT_ID`, optional variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`,
then either run it manually or set the repository variable `DEPLOY_FROM_ACTIONS` to `true` (and disconnect Workers Builds).

## Architecture

React 19, TypeScript, Vite. Supabase Postgres with row level security scoped per garden, magic-link auth and private photo
storage. The client keeps the garden in memory and saves through one transactional RPC (`apply_garden_changes`) that receives
only the rows that changed. See [docs/database.md](docs/database.md) and the
[production readiness report](docs/production-readiness.md).
