# OfficeStore initial PostgreSQL database

## Development only

The initial, customer-auth, catalog, quantity-rule, order, admin and catalog-management migrations plus Prisma schema are under `backend/prisma/`. Run `npm run db:migrate` against a new local PostgreSQL database and use `npm run db:status` to confirm. Docker Compose uses local loopback port 5433 and a named volume. The original WordPress store is untouched; no WooCommerce records are imported. The account page now uses the API; the catalog reads PostgreSQL (prototype records only); checkout saves local orders and reserves stock; wishlist and water scheduling remain prototypes. See ORDERS.md.

## Data model

| Tables | Purpose |
| --- | --- |
| `users`, `user_profiles`, `addresses`, `sessions` | Customer/staff identities, customer types and delivery addresses. Password hash nullable for future import/reset; development authentication and hashed sessions are implemented. |
| `categories`, `products`, `product_images`, `inventory` | Parent/child categories, unique SKU/slug, pricing (including old price), quantity minimum, purchase increment, block size, display attributes, demo marker, product images, on-hand and reserved stock. Product visibility defaults to inactive. |
| `admin_sessions`, `admin_audits` | Separate administrator sessions and auditable admin mutations. |
| `orders`, `order_lines`, `payments` | Order and line snapshots, delivery, totals, source/status, payment attempt references. No card details. |
| `water_subscriptions`, `subscription_days`, `recurring_order_runs` | Monthly water schedule, date rows, customer/payment preferences, generated order tracking and duplicate prevention. |

The new catalog_media and inventory_movements tables store uploaded raster images and actual stock movements (including opening balances). The schema uses 18 tables, excluding Prisma's own migration history. `*Minor` integer amounts use an internal convention of 100 minor units per 1 AMD. The current storefront renders whole AMD; convert at the service boundary, never trust a browser's totals. Reconfirm tax rounding, fees and amount bounds before production (PostgreSQL integer maximum is 2,147,483,647 minor units). Calendar delivery dates use PostgreSQL `DATE`; timestamps use timezone-aware columns. Compute calendar scheduling in Asia/Yerevan.

## Enforced at database level

Unique normalized email, SKU, slug, order number, idempotency key, provider reference (when both fields set) and recurring subscription+delivery date. Foreign keys preserve references; inventory cannot go negative or reserve more than available. Order totals and line arithmetic must match. Corporate profile organization name and tax ID required. Monthly days 1–31, minimum two bottles on water subscription and allowed personal/corporate payment choices. No Sunday delivery date; recurring delivery fee must be zero. Unique recurring run/order association.

## Server rules still required

Database checks are not a complete commerce engine. Implement identity verification and password reset; staff authorization and production session hardening; input shape validation (including JSON snapshots); product eligibility for recurring water; at least one monthly date; Sunday shift and month-end/collision policy; order line aggregation, stock reservation and transactional order creation, idempotency scoped by actor, permissible state transitions, immutable business history, audit events, payment callback validation and authorized recurring payments. Additional models/migrations will be needed for actual operations (e.g., verification/recovery tokens, production audit retention, refunds and service requests). Never use demo seed as actual product inventory. Do not expose API to the internet or handle customer information until security, privacy and operational reviews are completed.
