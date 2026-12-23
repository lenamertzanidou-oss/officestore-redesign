ALTER TABLE "orders" ADD COLUMN "requestHash" CHAR(64), ADD COLUMN "isDemo" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "order_lines" ADD COLUMN "packSizeSnapshot" INTEGER NOT NULL DEFAULT 1, ADD COLUMN "unitLabelSnapshot" TEXT, ADD CONSTRAINT "order_line_pack_positive" CHECK ("packSizeSnapshot" >= 1);
