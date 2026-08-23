# Walk In The Spice

> **Superseded.** This file describes the pre-migration Airtable/Replit
> architecture and is out of date (Airtable, username/password admin auth,
> and the GBP currency note below no longer reflect the code). See
> [README.md](README.md) and [MIGRATION.md](MIGRATION.md) instead. Slated
> for deletion once the Replit decommission step in MIGRATION.md is done.

A daily food ordering web app with a customer storefront and admin dashboard.

## Architecture

- **Frontend**: React + Vite + TailwindCSS + shadcn/ui (port 5000)
- **Backend**: Express.js (Node.js)
- **Data**: Airtable Base `apphKByhOldQioQJT` via REST API (all business data)
- **Sessions**: PostgreSQL (`connect-pg-simple`) — only used for admin session storage
- **Auth**: Simple username/password session auth (no passport)

## Key Features

- **Storefront**: Date picker showing orderable week (Mon–Sat), browse menu by selected date, add to cart (cart tied to selected date — date change clears cart), checkout (pickup or delivery), postcode validation
- **Admin Dashboard**: Protected at `/admin/login`, manage daily menu entries, master menu items, view orders and customers
- **Business rules**: Sunday banner, same-day 12PM cutoff (Sydney time) with WhatsApp CTA, delivery minimum $30, AU phone normalization (+61 format)
- **Stripe payments**: Hosted Stripe Checkout (card payments). Orders only created after successful payment via webhook. Idempotency enforced via Stripe Payment Intent ID lookup in Airtable.
- **Max 50 orders/day**
- **Order confirmation**: `/order/success` polls `/api/order/by-session/:sessionId` until webhook creates the Airtable order. Falls back to manual `/order/:id` view.

## Airtable Tables (Base: apphKByhOldQioQJT)

| Table | ID |
|---|---|
| Settings | tblcNyR4NE2JwrkA9 |
| Delivery Zones | tblrew7fAEq9BAt57 |
| Customers | tblqi76IqvFtHoGTs |
| Menu Items | tblgVyJYiAkKMROnN |
| Daily Menu | tblPJUY56d49dHQQn |
| Orders | tblzjHHiYF4tnuOb4 |
| Order Items | tbl9tUGXF13CyOHWS |

## Environment Variables / Secrets

- `AIRTABLE_API_TOKEN` — Airtable personal access token
- `SESSION_SECRET` — Express session secret
- `DATABASE_URL` — PostgreSQL connection string (session store only)
- `ADMIN_USERNAME` — Admin login username (default: admin)
- `ADMIN_PASSWORD` — Admin login password (default: walkinthespice)

## Key Files

- `server/airtable-storage.ts` — All Airtable CRUD operations
- `server/auth.ts` — Session setup + admin login/logout/me endpoints
- `server/routes.ts` — API routes (public + admin protected)
- `shared/schema.ts` — TypeScript types (no Drizzle tables, pure Airtable types)
- `client/src/store/use-cart.ts` — Cart store using DailyMenuItem
- `client/src/hooks/use-menu-items.ts` — Hooks for menu items + daily menu
- `client/src/hooks/use-orders.ts` — Hooks for orders
- `client/src/pages/admin/Login.tsx` — Admin login page

## Admin Routes

Protected via `requireAdminAuth` middleware. All `/api/menu-items`, `/api/daily-menu/all`, `/api/customers`, `/api/orders` (GET/PUT) require admin session.

Public routes: `GET /api/settings`, `GET /api/delivery-zones`, `GET /api/daily-menu`, `POST /api/orders`.

## Currency

All prices displayed in GBP (£).
