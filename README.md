# Walk In The Spice

A daily food ordering web app — customer storefront plus an admin panel — built
on React/Vite/TailwindCSS/shadcn on the frontend and Express/TypeScript on the
backend.

## Stack

- **Frontend**: React + Vite + TailwindCSS + shadcn/ui + Wouter
- **Backend**: Express (Node.js/TypeScript)
- **Database**: Postgres (Supabase), accessed via Drizzle ORM — see `shared/db-schema.ts`
- **Auth**: Supabase Auth (email/password), JWT verified server-side in `server/adminAuth.ts`, gating everything under `/api/menu-items`, `/api/daily-menu/all`, `/api/customers`, `/api/orders` (GET/PUT)
- **Payments**: Stripe hosted Checkout — *integration currently under review, see note in MIGRATION.md*

## Local development

```bash
npm install
cp .env.example .env   # then fill in the values — see table below
npm run db:migrate     # applies shared/db-schema.ts to your database
npm run db:seed        # optional — sample settings/menu so the storefront isn't empty
npm run dev
```

The dev server prints the port it's listening on (`PORT` in `.env`, default
5000 — on macOS that collides with AirPlay Receiver, so this project's local
`.env` uses 5050 instead). Note: `npm run dev`/`build`/`start` all expect a
plain shell — pasting a URL into the terminal itself does nothing, open it in
a browser instead.

Admin panel: `http://localhost:<PORT>/admin/login`. There's no self-service
sign-up — create the admin account directly in Supabase (Authentication →
Users → Add user) and set that same email as `ADMIN_EMAIL`.

## Environment variables

| Variable | Where it's used | Where to get it |
|---|---|---|
| `DATABASE_URL` | Server — Drizzle/Postgres connection | Supabase → Project Settings → Database → Connection string (URI, Session pooler mode) |
| `SUPABASE_URL` | Server — verifies admin JWTs | Supabase → Project Settings → API Keys (Project URL) |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only, never expose to the client | Supabase → Project Settings → API Keys → `secret` key |
| `VITE_SUPABASE_URL` | Client bundle — same value as `SUPABASE_URL` | same as above |
| `VITE_SUPABASE_ANON_KEY` | Client bundle — login flow | Supabase → Project Settings → API Keys → `publishable` key |
| `ADMIN_EMAIL` | Server — only this email may pass `requireAdminAuth` | whatever email you create the Supabase Auth admin user with |
| `STRIPE_SECRET_KEY` | Server — Checkout session creation | *pending — Stripe integration under review* |
| `STRIPE_PUBLISHABLE_KEY` | Server (not currently used client-side; app redirects to Stripe-hosted Checkout) | *pending* |
| `PORT` | Server — defaults to 5000 if unset | pick anything free; macOS: avoid 5000 (AirPlay) |

`VITE_`-prefixed vars are baked into the client bundle **at build time**, not
read at runtime — see the Deploying section.

Supabase's newer projects show `publishable`/`secret` keys instead of the
older `anon`/`service_role` JWTs — use whichever pair your project's **API
Keys** page shows; `@supabase/supabase-js` accepts either format.

## Deploying

`Dockerfile` builds and runs the app (two-stage: `npm ci && npm run build`,
then a fresh `npm ci --omit=dev` in the runtime image so only production
dependencies ship). `render.yaml` is a Render Blueprint wired to that
Dockerfile — Railway auto-detects the Dockerfile with no extra config needed.

Because `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY` must be present *during
the Docker build* (not just at runtime), whichever host you use needs to pass
them as **build args**, not just environment variables — check that host's
current docs for how Docker build args are configured, since this varies and
I haven't verified it against a live deploy (see MIGRATION.md's Do Not Deploy
note — this repo's Phase 4 work is prep only, nothing has actually been
deployed).

`GET /healthz` is a dependency-free 200 response (no DB/Stripe calls) for the
host's health check.

See **MIGRATION.md** for the full cutover checklist, including every manual
external step (Stripe webhook re-registration, DNS, decommissioning Replit +
Airtable).
