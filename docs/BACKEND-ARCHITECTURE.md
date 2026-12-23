# OfficeStore.am independent platform — architecture baseline

## Scope and isolation

This branch begins a new independent application. The existing WordPress/WooCommerce site remains live. The current React/Vite storefront is preserved at the repository root and continues to use port 5173. Do not connect live customer records or payments to this development environment. Do not point DNS to it.

## Components

- `backend/`: NestJS + TypeScript REST API, `/api/v1`, local port 3001. Process health and database readiness endpoints plus development customer auth/profile/address APIs and read-only catalog and local order creation/history/cancellation; protected local admin product/stock and order operations; no production customer data or live payments.
- Existing storefront: React/Vite. Incrementally replace demo data through typed API adapters; retain the approved design. Evaluate Next.js storefront migration separately after the data/API contract is stable, to avoid unnecessary rework.
- PostgreSQL with Prisma: versioned migrations and constraints; no browser-only authoritative storage. The first migration defines identity, catalog, inventory, orders, payments and recurring-delivery tables. See DATABASE.md.
- Admin: authenticated staff application; catalog, inventory, orders, customers, recurring water and service requests, with explicit roles and audit logs. First ADMIN-only workspace implemented (see ADMIN.md); staff roles and remaining tools pending.
- Durable jobs: recurring orders and notifications, with retry/idempotency; introduce Redis/BullMQ when needed. Image/object storage and payment provider adapters come later.

## Implementation sequence

1. API scaffold, versioned routes, config checks, CI (complete).
2. PostgreSQL development instance, schema/migrations, seed with fictional data, readiness check including database connectivity (implemented; run local setup).
3. Customer identity/password hashing/sessions, profiles and addresses (development implementation). Email verification, password recovery and staff permissions are pending. See CUSTOMER-AUTH.md.
4. Catalog, SKU/stock, images, categories, search (read-only API and storefront connected; prototype seed only; admin product/category management, direct raster uploads, Excel-compatible CSV and stock history implemented; production migration pending; see CATALOG.md); store money in integer minor units and derive order totals on the server. Confirm AMD rounding, taxes and delivery rules before launch.
5. Checkout and immutable order snapshots, inventory reservation transaction, fulfillment/status transitions, idempotent order creation (local creation/history and pending customer cancellation implemented; staff fulfillment/status transitions implemented locally). Address delivery only (no pickup). See ORDERS.md.
6. Admin panel and staff audit events. Customer access must be scoped to their own resources.
7. Recurring water: minimum 2, free delivery, monthly dates, Sunday moves to Monday, personal cash/card/Idram/TelCell; corporate bank transfer only. See WATER-SUBSCRIPTIONS-BACKEND.md. Use Asia/Yerevan calendar and unique occurrence/order keys; confirm end-of-month and shifted-date collision behavior.
8. Payment integrations: server-validated provider callbacks, idempotency and reconciliation; no card details stored by OfficeStore. Do not charge recurring orders without provider support and customer authorization. Confirm actual providers and contracts.
9. Service requests, notifications, SEO and performance testing, backups and restore rehearsal, staging, WooCommerce data export/import and URL redirect mapping. Final delta import and DNS cutover only after approval, with rollback plan. Keep old site available privately until migration is verified.

## API foundation acceptance criteria

- Frontend command remains unchanged.
- Local API returns HTTP 200 for `GET /api/v1/health` and identifies the service. This is liveness only, not database readiness. `GET /api/v1/ready` verifies the database connection and all seven migrations.
- Unknown routes return 404. Exact local origins are allowlisted; CORS is not authentication.
- API build and automated tests run independently of the storefront. No secret or actual customer data is committed.

## Decisions pending confirmation

Hosting and DNS access; operational stock and order status workflows; payment provider merchant accounts; tax, discounts and delivery calculation rules; retention/consent policy; data import scope, password-reset migration and URL mappings. Choose production infrastructure and security design before onboarding real users. Do not publish this scaffold as a production service.
