BEGIN;
ALTER TABLE "categories" ADD COLUMN "shortName" TEXT, ADD COLUMN "icon" TEXT, ADD COLUMN "tone" TEXT, ADD COLUMN "sortOrder" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "products" ADD COLUMN "oldPriceMinor" INTEGER, ADD COLUMN "legacyId" INTEGER, ADD COLUMN "minQuantity" INTEGER NOT NULL DEFAULT 1, ADD COLUMN "unitLabel" TEXT, ADD COLUMN "badge" TEXT, ADD COLUMN "visualKey" TEXT NOT NULL DEFAULT 'stationery', ADD COLUMN "specifications" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[], ADD COLUMN "sortOrder" INTEGER NOT NULL DEFAULT 0, ADD COLUMN "isFeatured" BOOLEAN NOT NULL DEFAULT false, ADD COLUMN "isDemo" BOOLEAN NOT NULL DEFAULT false;
CREATE UNIQUE INDEX "products_legacyId_key" ON "products"("legacyId");
ALTER TABLE "categories" ADD CONSTRAINT "category_sort_nonnegative" CHECK ("sortOrder" >= 0);
ALTER TABLE "products" ADD CONSTRAINT "product_catalog_values_valid" CHECK ("minQuantity" >= 1 AND "sortOrder" >= 0 AND ("oldPriceMinor" IS NULL OR "oldPriceMinor" > "priceMinor") AND ("legacyId" IS NULL OR "legacyId" > 0));
COMMIT;
