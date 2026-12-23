# OfficeStore.am — 2026–2027 Redesign Prototype

A complete front-end redesign concept for **officestore.am**, built with **React + HTML + CSS + JavaScript** and intended for editing in Visual Studio Code.

## Run in VS Code (local development)

Install Node.js 22.12+ (22.x) or 24+ and Docker Desktop. Open the inner repository folder (containing both `package.json` and `backend/`) in VS Code. Stop any previously started standalone Vite and API terminals before switching to the unified launcher.

```powershell
npm.cmd run dev:all
```

Wait for **READY**, then open http://127.0.0.1:5173/. The launcher starts the local database, applies migrations, builds the backend, and starts both web servers. A second invocation reports the existing managed session rather than competing for port 3001 or 5173. Existing database data is preserved. If Docker Desktop cannot start automatically, open it and try again.

After updating the code with `git pull --ff-only`, use `npm.cmd run dev:restart` from the same repository root. To stop both web servers, press Ctrl+C in the launcher terminal or run `npm.cmd run dev:stop` in another terminal. The first invocation can optionally seed a new development catalog using `npm.cmd run dev:all -- --seed`.

On macOS/Linux substitute npm for npm.cmd. See [backend setup](backend/README.md) for details and standalone manual commands. This is local development only, not a production deployment.

To build the frontend for a local build preview:

```powershell
npm.cmd run build
npm.cmd run preview
```

The backend must still be reachable for catalog/account functionality.

## Included page templates

- Home
- Shop / all products
- Dynamic category page (covers all main and sub-categories)
- Product details
- Dispenser maintenance / service booking
- About
- Contact
- Delivery + FAQ
- Recurring 18.9L water delivery scheduling
- SEO blog hub + individual article pages
- Cart
- Checkout
- Account login/register + dashboard preview
- Discounts and promotions
- Privacy policy
- Terms of service
- Data deletion instructions
- 404 page

## Functional prototype features

- Search and category browsing
- Price/category filters
- Sorting
- Product quick-add
- Quantity controls
- Wishlist
- LocalStorage cart/wishlist persistence
- Free-delivery rule for 18.9L Aparan water; otherwise 600 AMD demo delivery fee
- Delivery scheduling supports Monday–Saturday; Sunday is excluded
- Recurring water schedules use monthly calendar dates
- Recurring water payment rules: personal = cash, card, Idram or TelCell; corporate = bank transfer only
- Recurring schedule data is persisted locally and shaped for future backend scheduler integration
- Checkout payment method selection
- Address delivery flow (pickup/self-collection removed)
- Account login/register UI
- Service booking form
- Newsletter form
- Mobile menu and mobile bottom navigation
- Accessible focus states and reduced-motion support
- Clean BrowserRouter URLs (no `#/` routes)
- Dynamic SEO metadata, Open Graph and JSON-LD for blog/article pages
- Build-time blog SEO snapshots plus generated `sitemap.xml` and `robots.txt`
- SPA fallback configs for Apache, Netlify and Vercel

## Independent backend (development branch)

The storefront remains a prototype. A separate NestJS API and PostgreSQL database foundation now live in `backend/` on `backend-foundation`. See [backend setup](backend/README.md) and [database design](docs/DATABASE.md). The account page now uses the development authentication/profile API and PostgreSQL (see [customer accounts](docs/CUSTOMER-AUTH.md)). Catalog and local order creation/history are connected to PostgreSQL; local admin product and fulfillment management is available (see [admin setup](docs/ADMIN.md)); real payments and external fulfillment are not connected and no production customer data is imported. See [orders](docs/ORDERS.md).

## Important

This is a **front-end prototype**. Real payments, inventory, authentication, WordPress/WooCommerce data, order submission, email/SMS, and service booking require API/backend integration.

Product photos are represented by lightweight generated visual placeholders so the project is self-contained. Replace `ProductVisual` with product images from the independent backend after authorized WooCommerce data migration.
