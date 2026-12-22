# Catalog: local development phase

The catalog, category pages, homepage product listings, search, discounts and cart resolve products from PostgreSQL via the Nest API. Existing design and prototype slugs are retained. The water planning UI uses the catalog's water price, not a hardcoded product. Checkout, cart persistence, wishlist and water scheduling remain local prototypes; no real orders or reservations are created.

## Update on Windows

With Docker Desktop running, in the backend directory stop the old API (Ctrl+C), pull the branch, then run:

    git pull --ff-only
    npm.cmd run db:migrate
    npm.cmd run db:seed:catalog
    npm.cmd run dev

Restart the root Vite dev server if necessary. Open the storefront on port 5173, or inspect http://127.0.0.1:3001/api/v1/catalog.

The seed imports the original prototype's 20 products, 9 top-level categories and 24 subcategories. It is restricted to loopback development/test database names and blocked in production mode. It does not overwrite existing products or create any users/orders. All fixture products use demo SKUs and are marked isDemo. The storefront displays a demo note. Prices, descriptions and stock require verification against the real store; real catalog photos must be imported later. No WooCommerce data is migrated or deleted.

## Public read API

Prefix /api/v1/catalog. GET / returns the snapshot with mode, categories, subcategories, products. GET /categories returns the category tree (parent slugs and actual active-product counts). GET /products supports q, category (including descendants), sort (featured/new/price-asc/price-desc), minPrice, maxPrice, inStock=true/false, page and limit (max 100). GET /products/:slug returns a single active product, otherwise 404. All use the same read rules and no-store. Inactive products and unavailable category hierarchies are hidden.

Amounts are stored as integer minor units (100 per AMD) and exposed in AMD in the storefront DTO. Available stock equals on-hand minus reserved stock. Prices and quantities are only for display and cart planning until checkout is authoritative. Database constraints ensure minimum quantity and old-price validity. Images are optional HTTPS or local /assets URLs. No product ratings or expiring offers are synthesized.

The snapshot is bounded to 2,000 active products and categories individually and rejects oversized requests instead of silently truncating. Move to server-side pagination and indexed search for large catalogs before launch. The API is read-only; admin/staff authorization, writes, image uploads, stock operations and audit logging are next phases. Production validation, inventory import and end-to-end browser verification remain necessary.
