# Catalog: local development phase

The catalog, category pages, homepage product listings, search, discounts and cart resolve products from PostgreSQL via the Nest API. Existing design and prototype slugs are retained. The water planning UI uses the catalog's water price, not a hardcoded product. Checkout now creates local database orders and reservations. Cart persistence, wishlist and water scheduling remain client-side; actual fulfillment and payments are not connected.

## Update on Windows

Recommended: from the repository root run `git pull --ff-only` then `npm.cmd run dev:restart` to apply migrations and start both managed web servers. For first use, stop old standalone servers and use `npm.cmd run dev:all`. Add `-- --seed` only when intentionally populating demo catalog data. See backend/README.md.

With Docker Desktop running, in the backend directory stop the old API (Ctrl+C), pull the branch, then run:

    git pull --ff-only
    npm.cmd run db:migrate
    npm.cmd run db:seed:catalog
    npm.cmd run dev

Restart the root Vite dev server if necessary. Open the storefront on port 5173, or inspect http://127.0.0.1:3001/api/v1/catalog.

The seed imports the original prototype's 20 products, 9 top-level categories and 24 subcategories. It is restricted to loopback development/test database names and blocked in production mode. It does not overwrite existing products or create any users/orders. All fixture products use demo SKUs and are marked isDemo. The storefront displays a demo note. Prices, descriptions and stock require verification against the real store; real catalog photos must be imported later. No WooCommerce data is migrated or deleted.

## Public read API

Prefix /api/v1/catalog. GET / returns the snapshot with mode, categories, subcategories, products. GET /categories returns the category tree (parent slugs and actual active-product counts). GET /products supports q, category (including descendants), sort (featured/new/price-asc/price-desc), minPrice, maxPrice, inStock=true/false, page and limit (max 100). GET /products/:slug returns a single active product, otherwise 404. All use the same read rules and no-store. Inactive products and unavailable category hierarchies are hidden.

Amounts are stored as integer minor units (100 per AMD) and exposed in AMD in the storefront DTO. Available stock equals on-hand minus reserved stock. Prices and quantities shown in the catalog are display data; checkout validates their current database values. Database constraints ensure minimum quantity and old-price validity. Images are optional HTTPS or local /assets URLs. No product ratings or expiring offers are synthesized.

The snapshot is bounded to 2,000 active products and categories individually and rejects oversized requests instead of silently truncating. Move to server-side pagination and indexed search for large catalogs before launch. The public catalog API is read-only; the separate authorized admin API supports edits, image uploads, CSV import/export and stock history. See ADMIN.md. Production validation, inventory import and end-to-end browser verification remain necessary.

## Sale quantities and blocks

Each product has `minQuantity`, `quantityStep` and `packSize` in PostgreSQL (API: `minQty`, `quantityStep`, `packSize`). All are positive integers; the minimum must be a multiple of the step. These fields are intended for the future staff catalog editor. No public product-write API or admin interface is introduced here.

Quantity, stock, reservations, minimum and step all count **sellable units**. For a block of 12 items, packSize=12, priceMinor is the price of a whole block, one unit of stock is one block, and quantity 2 means two blocks (24 pieces). No multiplication by packSize is performed on the sale price. Separate SKUs should be used for separately priced loose and block products. Existing demo block products are backfilled with their known pack sizes without changing stock or price. All other products default to packSize=1; the exact real pack sizes need verification during real catalog import. Example: 18.9L water min=2, step=1; a product with min=6 and step=3 allows 6, 9, 12, etc.

The storefront's direct purchase controls, product detail and cart share the same quantity rules. The maximum is rounded down to a valid step and additional purchases cannot exceed remaining stock after the current cart. The order API independently validates current min/step/stock within its reservation transaction and snapshots package contents and unit price. Recurring water scheduling is a separate prototype with its own minimum and is not changed here. Keep the database volume intact when applying the fourth migration.
