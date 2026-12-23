BEGIN;
ALTER TABLE "products"
  ADD COLUMN "quantityStep" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "packSize" INTEGER NOT NULL DEFAULT 1;

-- A quantity is expressed in sellable units. For a block SKU, the existing
-- unit price and stock already refer to whole blocks; do not multiply either.
UPDATE "products" SET "packSize" = CASE "slug"
  WHEN 'aparan-water-05-block' THEN 12
  WHEN 'aparan-water-033-block' THEN 12
  WHEN 'aparan-water-6l-block' THEN 2
END
WHERE "isDemo" = true AND "slug" IN ('aparan-water-05-block', 'aparan-water-033-block', 'aparan-water-6l-block');

-- Quantities can be added together without violating the increment rule.
-- NULLIF prevents division by zero regardless of SQL predicate evaluation order.
ALTER TABLE "products" ADD CONSTRAINT "product_quantity_rules_valid"
  CHECK ("quantityStep" >= 1 AND "packSize" >= 1
    AND "minQuantity" >= "quantityStep"
    AND "minQuantity" % NULLIF("quantityStep", 0) = 0);
COMMIT;
