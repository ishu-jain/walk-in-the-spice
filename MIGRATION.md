# Migration checklist: Replit + Airtable → Render/Railway + Supabase

Env var details and where to find each value: see [README.md](README.md#environment-variables).

**Nothing in this checklist has been executed except where marked done.**
Phases 0–3 (schema, storage layer, auth) are code-complete and verified
against a live Supabase project. Phase 4 (this checklist) is deploy *prep* —
no deploy has happened.

## 1. Supabase — done

- [x] Project created
- [x] `shared/db-schema.ts` migrated (`npm run db:migrate`)
- [x] Sample settings/menu seeded (`npm run db:seed`) — replace with real
      menu content before going live; the seed data is placeholder
- [x] Admin user created in Authentication → Users
- [x] `ADMIN_EMAIL` set to that user's email

Before going live:
- [ ] **Authentication → Providers → Email → turn off "Allow new users to
      sign up."** Nothing currently stops a stranger from self-registering a
      Supabase account in this project — `ADMIN_EMAIL` blocks them from
      *acting* as admin, but disabling signups is the cleaner fix.
- [ ] Replace the seeded sample menu with your real menu items, daily menu
      entries, delivery zones, and settings (via direct DB access or once an
      admin UI exists for it — the current admin panel is intentionally
      minimal, see Phase 3 notes)

## 2. Stripe — blocked, integration under review

The original plan carried the app over from `stripe-replit-sync` (a
Replit-only package that auto-registers webhooks using `REPLIT_DOMAINS` and
mirrors raw Stripe data into a separate Postgres schema) to the plain Stripe
SDK with manual webhook signature verification. **That code change was not
made** — you asked to hold off while reevaluating the Stripe integration
itself. `server/stripeClient.ts` and `server/webhookHandlers.ts` are
unchanged from the original Airtable-era code and still depend on
`stripe-replit-sync`, which:

- will not auto-register a working webhook off Replit (falls back to a
  `localhost` URL via the missing `REPLIT_DOMAINS` var)
- still works for *creating* Checkout sessions (that part doesn't touch
  `stripe-replit-sync`)

**Do not deploy to Render/Railway until this is resolved** — the webhook
path (order creation after payment) will not function correctly as currently
written. Once the Stripe approach is settled:
- [ ] Replace `stripe-replit-sync` usage in `stripeClient.ts`/`webhookHandlers.ts`
      with `stripe.webhooks.constructEvent()` for signature verification
- [ ] Add `STRIPE_WEBHOOK_SIGNING_SECRET` to `.env.example`/README
- [ ] Register the webhook in the Stripe dashboard pointing at
      `https://<your-new-domain>/api/stripe/webhook`, select
      `checkout.session.completed`, copy the signing secret into
      `STRIPE_WEBHOOK_SIGNING_SECRET` on the host
- [ ] Remove the `stripe-replit-sync` dependency entirely

## 3. Deploy to Render or Railway

- [ ] Push this branch (or merge it) to the GitHub repo the host will build from
- [ ] Create the service on Render or Railway, pointed at the Dockerfile
      (Railway auto-detects it; Render can use `render.yaml` or a manual
      Docker web service)
- [ ] Set every env var from the README table on the host
- [ ] **Confirm the host passes `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY`
      as Docker build args, not just runtime env vars** — these must be
      present during `npm run build` inside the image, or the client bundle
      will ship without them. Check the host's current docs for how to wire
      dashboard env vars into `docker build --build-arg`; this wasn't
      verified against a live deploy.
- [ ] Confirm the host's health check points at `/healthz`
- [ ] Deploy, then hit `/healthz` and `/api/settings` directly against the
      new URL to confirm the app is actually serving real data before
      touching DNS

## 4. DNS

- [ ] Point your domain (if any) at the new host, following that host's
      custom-domain instructions
- [ ] Wait for DNS propagation and confirm TLS is issued before cutting over
      traffic

## 5. Post-cutover verification

- [ ] Place a real test order end to end (storefront → Stripe Checkout →
      webhook → order appears in `/admin`)
- [ ] Confirm admin login works against the production URL
- [ ] Watch logs for the first real burst of traffic

## 6. Decommission

- [ ] Turn off / pause the Replit deployment once the new host has been live
      and stable for a few days — don't rush this, keep Replit as a fallback
      until you're confident
- [ ] Export/back up the Airtable base if you want a historical record, then
      revoke `AIRTABLE_API_TOKEN` and consider deleting the base — the app no
      longer reads or writes to Airtable as of Phase 2
- [ ] Delete `replit.md` (superseded by this file and README.md)
- [ ] Cancel/downgrade the Replit subscription if it was paid solely for this app
