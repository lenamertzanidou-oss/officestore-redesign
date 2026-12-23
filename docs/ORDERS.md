# Local storefront orders

This is the development order flow, NOT a production commerce service. Prototype products remain marked as demo, and orders containing them are also marked demo. Do not import live customers or collect real payments in this environment. The live WordPress site is unchanged.

## Endpoints

- POST /api/v1/orders: session-aware guest or customer checkout. Requires exact configured Origin and X-OfficeStore-Request header, random UUID idempotency key, customerId (null for guest; otherwise must match session), immutable contact/delivery input, date, offline payment choice, line IDs/quantities/expected price and pack size, expected total.
- GET /api/v1/orders: authenticated customer's own latest 50 orders and full count. Guest checkout never attaches an order to an account by matching contact email.
- POST /api/v1/orders/:id/cancel: owner-only cancellation of pending storefront orders with pending payments created by this API; releases all reservations atomically. No guest/customer email lookup.

## Rules

- Quantity is in sellable units; 1 block with packSize 12 is priced and reserved as 1 block, not 12 products. Minimum and step must both match current product rules.
- Product and all category ancestors must be active. The API computes prices from PostgreSQL using integer minor units; price, pack size and total mismatch require review. No client-submitted totals are authoritative. Reservation and order/line/payment writes are one serializable transaction; conflict retry is bounded.
- Existing delivery rule is retained: 600 AMD for address delivery, free when the Aparan 18.9 L SKU is present; no tax or discount changes are introduced. Earliest delivery uses the Asia/Yerevan 18:00 cutoff, excludes Sundays, and goes through the end of the earliest delivery month. Holiday and service-area rules require business confirmation before launch.
- Cash and bank transfer are allowed at checkout only as pending offline payment intentions. Card, Idram, TelCell are disabled until provider integrations are ready. No money is transferred or charged.
- The key is scoped to the authenticated customer or guest. The same key and same request return the prior order, even after cancellation or inventory changes; changed request for that key is rejected. Client stores only a request digest and random key in session storage, not contact details. On an ambiguous failure retry the same form in the same tab; reload/cart reconciliation can change the payload, so authenticated customers should check order history before entering a new order.
- Order number, SKU, name, price, size, unit, contact and address are snapshotted. Stock remains reserved until cancellation or admin fulfillment. See ADMIN.md. Orders are initially PENDING. Customer cancellation releases inventory and marks payment cancelled. A local IP rate limit reduces repeated submission, but is not production-grade abuse prevention.

## Local check

From the inner repository folder, run git pull --ff-only then npm.cmd run dev:restart. The launcher applies migration 202612230005_orders automatically; the existing database volume, catalog and account data are preserved. Log in with a test account, add a product with a quantity matching its minimum/step, choose offline payment, confirm, and verify the order in Account. Cancel a pending order to verify it changes status and available stock returns.

## Remaining work before production

Admin role protection, catalog editing, order queue and inventory-consuming fulfillment are now implemented locally (ADMIN.md). Remaining: full production security, guest reservation expiration, notifications, merchant payment integrations, production security/abuse and privacy review, actual stock/photos/prices, verified delivery/tax/business policies and migration of real data. No external dispatch or payment processing is performed in this phase. Account list is currently limited to the most recent 50 orders.
