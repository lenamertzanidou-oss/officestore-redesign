# OfficeStore local administration

This is a separately protected **development-only** administration area, not a live business system. The WordPress site, main branch and existing database records remain untouched by deployment of this feature. New products are marked demo; no actual bank payments, fulfillment dispatch, or customer migration takes place.

## Start and create a separate admin account

1. From the inner repository folder, pull backend-foundation and run `npm.cmd run dev:restart`. Wait for READY. The launcher applies all pending migrations, including 202612230007_catalog_management. Leave it running.
2. Open a **new** terminal in the same repository root. Run `npm.cmd --prefix backend run admin:create`.
3. At the prompts enter an administrator email address (for example, admin@officestore.local) not already used by a customer or administrator and a new password of at least 15 characters. Password input is hidden; type it and press Enter, then repeat. Do not put credentials in commands, code or chat.
4. Open http://127.0.0.1:5173/admin and sign in. The existing customer account still works independently at /account.

The CLI only creates an ADMIN in the local `officestore_dev` database, refuses an existing email (including a customer), refuses noninteractive execution and does not ship a predefined credential. Admin sessions are separate, hashed, eight-hour, HttpOnly, same-site cookies, scoped to /api/v1/admin. Every protected endpoint checks ADMIN role, active status and expiration; mutations additionally check exact Origin and the custom mutation header. Login throttling is local/in-memory. A local terminal operator can reset an existing active administrator password using `npm.cmd --prefix backend run admin:reset`; this revokes all existing admin sessions and refuses customer accounts. There is no public reset endpoint; production password recovery, MFA and permission levels require a later security phase.

## Available functionality

- Dashboard counts, pending orders, low availability and recent orders.
- Product search/filter, create and edit; price and former price, parent category, description, image URLs (HTTPS or safe /assets paths), quantity minimum and step, pack size, stock, unit label, feature and publication status. Existing SKU and URL slug are intentionally immutable. No hard delete; disable publication instead. New products are demo products and initially inactive in the editor. Upload JPEG, PNG or WebP images directly (up to 5 MB each, eight per product), or use HTTPS and approved asset URLs. Uploaded files are content-addressed in local PostgreSQL and served via public opaque image URLs. File signatures are checked, not a complete decode or antivirus scan; keep private data out of uploads. Unreferenced images are retained; cleanup and production object storage are future work.
- Category list, creation, renaming, reparenting and activation. Slugs remain immutable, cycles are rejected, and inactive ancestors hide descendants. No hard delete.
- Excel-compatible UTF-8 CSV export and import (not native XLSX): use the exact template columns; mode is create or update. Edit in Excel and save as CSV UTF-8; preserve version and expected_on_hand for updates. Batches are limited to 100 rows and approximately 95 KB JSON; preview performs the same transaction and rolls it back, then Apply explicitly commits all rows or none. Export is limited to 2,000 products.
- Inventory history: opening balance from migration, then actual on-hand/reserved changes, product SKU/name snapshots, reason and reference. No reconstructed pre-migration history.
- Orders search and status filter, contact/address snapshot, order lines, totals and payment status, including guest orders. Manage only current storefront orders with API reservations and one offline payment. Advance PENDING → CONFIRMED → PROCESSING → OUT_FOR_DELIVERY → DELIVERED. Delivering consumes physical on-hand and reserved quantities in the same transaction. Before dispatch, unpaid orders may be cancelled and reservations are released. Paid cancellation/refunds and returns require a future workflow. Payment received can be recorded after confirmation; it never charges a provider. Confirm physical receipt first.
- Audit: latest 100 catalog/category and order mutations with actor, time, action and non-sensitive details. No credentials or customer contact data in the audit. Admin data responses are no-store.

Product updates use current timestamps and original on-hand stock for optimistic concurrency; stale editors must reload instead of overwriting changes. Product updates cannot reduce on-hand below reserved. Order actions also require current version. Serializability and retry preserve inventory during concurrent customer checkout/cancellation and admin operations.

The administration interface is bilingual (EN / ՀԱՅ) and responsive. The browser remembers the selected admin language independently of the Armenian storefront. Product names, descriptions, categories, addresses and other stored storefront content remain unchanged. Dashboard and table counts reflect the local database. Catalog changes can be checked in a fresh storefront tab. Do not enter real customer information until hosting, backups, MFA, access controls, privacy, audit retention, inventory and financial workflows have been reviewed.

## Next phase

Production object storage and image validation/cleanup, customer service/roles, verified real catalog migration, water subscriptions, payment integrations/refunds, notification and delivery workflows.
