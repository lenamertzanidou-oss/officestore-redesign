BEGIN;

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('CUSTOMER', 'STAFF', 'ADMIN');

-- CreateEnum
CREATE TYPE "CustomerType" AS ENUM ('PERSONAL', 'CORPORATE');

-- CreateEnum
CREATE TYPE "Currency" AS ENUM ('AMD');

-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('PENDING', 'CONFIRMED', 'PROCESSING', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "OrderSource" AS ENUM ('STOREFRONT', 'RECURRING_WATER', 'ADMIN', 'IMPORT');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('CASH', 'CARD', 'IDRAM', 'TELCELL', 'BANK_TRANSFER');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'AUTHORIZED', 'PAID', 'FAILED', 'CANCELLED', 'REFUNDED');

-- CreateEnum
CREATE TYPE "SubscriptionStatus" AS ENUM ('ACTIVE', 'PAUSED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "RecurringRunStatus" AS ENUM ('PENDING', 'ORDERED', 'SKIPPED', 'FAILED');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT,
    "role" "UserRole" NOT NULL DEFAULT 'CUSTOMER',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_profiles" (
    "userId" TEXT NOT NULL,
    "customerType" "CustomerType" NOT NULL DEFAULT 'PERSONAL',
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "phone" TEXT,
    "organizationName" TEXT,
    "taxId" TEXT,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "user_profiles_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "addresses" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "label" TEXT,
    "city" TEXT NOT NULL,
    "street" TEXT NOT NULL,
    "details" TEXT,
    "postalCode" TEXT,
    "country" CHAR(2) NOT NULL DEFAULT 'AM',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "addresses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "categories" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "parentId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "products" (
    "id" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "priceMinor" INTEGER NOT NULL,
    "currency" "Currency" NOT NULL DEFAULT 'AMD',
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "categoryId" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_images" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "alt" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "product_images_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory" (
    "productId" TEXT NOT NULL,
    "onHand" INTEGER NOT NULL DEFAULT 0,
    "reserved" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "inventory_pkey" PRIMARY KEY ("productId")
);

-- CreateTable
CREATE TABLE "orders" (
    "id" TEXT NOT NULL,
    "orderNumber" TEXT NOT NULL,
    "customerId" TEXT,
    "customerType" "CustomerType" NOT NULL,
    "contactSnapshot" JSONB NOT NULL,
    "deliveryAddress" JSONB NOT NULL,
    "deliveryDate" DATE,
    "status" "OrderStatus" NOT NULL DEFAULT 'PENDING',
    "source" "OrderSource" NOT NULL DEFAULT 'STOREFRONT',
    "paymentMethod" "PaymentMethod" NOT NULL,
    "currency" "Currency" NOT NULL DEFAULT 'AMD',
    "subtotalMinor" INTEGER NOT NULL,
    "discountMinor" INTEGER NOT NULL DEFAULT 0,
    "deliveryMinor" INTEGER NOT NULL DEFAULT 0,
    "taxMinor" INTEGER NOT NULL DEFAULT 0,
    "totalMinor" INTEGER NOT NULL,
    "idempotencyKey" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_lines" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "productId" TEXT,
    "skuSnapshot" TEXT NOT NULL,
    "nameSnapshot" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitPriceMinor" INTEGER NOT NULL,
    "lineTotalMinor" INTEGER NOT NULL,

    CONSTRAINT "order_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payments" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "amountMinor" INTEGER NOT NULL,
    "currency" "Currency" NOT NULL DEFAULT 'AMD',
    "provider" TEXT,
    "externalReference" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "water_subscriptions" (
    "id" TEXT NOT NULL,
    "customerId" TEXT,
    "productId" TEXT NOT NULL,
    "customerType" "CustomerType" NOT NULL,
    "contactSnapshot" JSONB NOT NULL,
    "deliveryAddress" JSONB NOT NULL,
    "quantity" INTEGER NOT NULL,
    "paymentMethod" "PaymentMethod" NOT NULL,
    "status" "SubscriptionStatus" NOT NULL DEFAULT 'ACTIVE',
    "nextDeliveryDate" DATE,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "water_subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subscription_days" (
    "subscriptionId" TEXT NOT NULL,
    "monthDay" INTEGER NOT NULL,

    CONSTRAINT "subscription_days_pkey" PRIMARY KEY ("subscriptionId","monthDay")
);

-- CreateTable
CREATE TABLE "recurring_order_runs" (
    "id" TEXT NOT NULL,
    "subscriptionId" TEXT NOT NULL,
    "deliveryDate" DATE NOT NULL,
    "orderId" TEXT,
    "status" "RecurringRunStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "recurring_order_runs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "addresses_userId_idx" ON "addresses"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "categories_slug_key" ON "categories"("slug");

-- CreateIndex
CREATE INDEX "categories_parentId_idx" ON "categories"("parentId");

-- CreateIndex
CREATE UNIQUE INDEX "products_sku_key" ON "products"("sku");

-- CreateIndex
CREATE UNIQUE INDEX "products_slug_key" ON "products"("slug");

-- CreateIndex
CREATE INDEX "products_categoryId_isActive_idx" ON "products"("categoryId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "product_images_productId_position_key" ON "product_images"("productId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "orders_orderNumber_key" ON "orders"("orderNumber");

-- CreateIndex
CREATE UNIQUE INDEX "orders_idempotencyKey_key" ON "orders"("idempotencyKey");

-- CreateIndex
CREATE INDEX "orders_customerId_createdAt_idx" ON "orders"("customerId", "createdAt");

-- CreateIndex
CREATE INDEX "orders_status_deliveryDate_idx" ON "orders"("status", "deliveryDate");

-- CreateIndex
CREATE INDEX "order_lines_orderId_idx" ON "order_lines"("orderId");

-- CreateIndex
CREATE INDEX "order_lines_productId_idx" ON "order_lines"("productId");

-- CreateIndex
CREATE INDEX "payments_orderId_idx" ON "payments"("orderId");

-- CreateIndex
CREATE UNIQUE INDEX "payments_provider_externalReference_key" ON "payments"("provider", "externalReference");

-- CreateIndex
CREATE INDEX "water_subscriptions_customerId_idx" ON "water_subscriptions"("customerId");

-- CreateIndex
CREATE INDEX "water_subscriptions_status_nextDeliveryDate_idx" ON "water_subscriptions"("status", "nextDeliveryDate");

-- CreateIndex
CREATE UNIQUE INDEX "recurring_order_runs_orderId_key" ON "recurring_order_runs"("orderId");

-- CreateIndex
CREATE INDEX "recurring_order_runs_status_deliveryDate_idx" ON "recurring_order_runs"("status", "deliveryDate");

-- CreateIndex
CREATE UNIQUE INDEX "recurring_order_runs_subscriptionId_deliveryDate_key" ON "recurring_order_runs"("subscriptionId", "deliveryDate");

-- AddForeignKey
ALTER TABLE "user_profiles" ADD CONSTRAINT "user_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "addresses" ADD CONSTRAINT "addresses_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "categories" ADD CONSTRAINT "categories_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_images" ADD CONSTRAINT "product_images_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory" ADD CONSTRAINT "inventory_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_lines" ADD CONSTRAINT "order_lines_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_lines" ADD CONSTRAINT "order_lines_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "water_subscriptions" ADD CONSTRAINT "water_subscriptions_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "water_subscriptions" ADD CONSTRAINT "water_subscriptions_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscription_days" ADD CONSTRAINT "subscription_days_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "water_subscriptions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recurring_order_runs" ADD CONSTRAINT "recurring_order_runs_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "water_subscriptions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recurring_order_runs" ADD CONSTRAINT "recurring_order_runs_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Database-level invariants not expressible in the Prisma schema.
ALTER TABLE "users" ADD CONSTRAINT "users_email_normalized" CHECK (length(btrim("email")) > 0 AND "email" = lower(btrim("email")));
ALTER TABLE "user_profiles" ADD CONSTRAINT "corporate_profile_details" CHECK ("customerType" <> 'CORPORATE' OR ("organizationName" IS NOT NULL AND length(btrim("organizationName")) > 0 AND "taxId" IS NOT NULL AND length(btrim("taxId")) > 0));
ALTER TABLE "addresses" ADD CONSTRAINT "address_nonempty" CHECK (length(btrim("city")) > 0 AND length(btrim("street")) > 0);
ALTER TABLE "categories" ADD CONSTRAINT "category_not_own_parent" CHECK ("parentId" IS NULL OR "parentId" <> "id");
ALTER TABLE "products" ADD CONSTRAINT "products_price_nonnegative" CHECK ("priceMinor" >= 0);
ALTER TABLE "product_images" ADD CONSTRAINT "product_image_position_nonnegative" CHECK ("position" >= 0);
ALTER TABLE "inventory" ADD CONSTRAINT "inventory_valid_stock" CHECK ("onHand" >= 0 AND "reserved" >= 0 AND "reserved" <= "onHand");
ALTER TABLE "orders" ADD CONSTRAINT "order_totals_valid" CHECK ("subtotalMinor" >= 0 AND "discountMinor" >= 0 AND "discountMinor" <= "subtotalMinor" AND "deliveryMinor" >= 0 AND "taxMinor" >= 0 AND "totalMinor" >= 0 AND "totalMinor"::bigint = "subtotalMinor"::bigint - "discountMinor"::bigint + "deliveryMinor"::bigint + "taxMinor"::bigint);
ALTER TABLE "orders" ADD CONSTRAINT "order_snapshots_are_objects" CHECK (jsonb_typeof("contactSnapshot") = 'object' AND jsonb_typeof("deliveryAddress") = 'object');
ALTER TABLE "orders" ADD CONSTRAINT "order_delivery_no_sunday" CHECK ("deliveryDate" IS NULL OR EXTRACT(ISODOW FROM "deliveryDate") <> 7);
ALTER TABLE "orders" ADD CONSTRAINT "recurring_delivery_is_free" CHECK ("source" <> 'RECURRING_WATER' OR "deliveryMinor" = 0);
ALTER TABLE "order_lines" ADD CONSTRAINT "order_line_totals_valid" CHECK ("quantity" > 0 AND "unitPriceMinor" >= 0 AND "lineTotalMinor"::bigint = "quantity"::bigint * "unitPriceMinor"::bigint);
ALTER TABLE "payments" ADD CONSTRAINT "payment_amount_nonnegative" CHECK ("amountMinor" >= 0);
ALTER TABLE "payments" ADD CONSTRAINT "payment_provider_reference" CHECK ("externalReference" IS NULL OR ("provider" IS NOT NULL AND length(btrim("provider")) > 0));
ALTER TABLE "water_subscriptions" ADD CONSTRAINT "water_minimum_quantity" CHECK ("quantity" >= 2);
ALTER TABLE "water_subscriptions" ADD CONSTRAINT "water_allowed_payment_method" CHECK (("customerType" = 'PERSONAL' AND "paymentMethod" IN ('CASH', 'CARD', 'IDRAM', 'TELCELL')) OR ("customerType" = 'CORPORATE' AND "paymentMethod" = 'BANK_TRANSFER'));
ALTER TABLE "water_subscriptions" ADD CONSTRAINT "water_snapshots_are_objects" CHECK (jsonb_typeof("contactSnapshot") = 'object' AND jsonb_typeof("deliveryAddress") = 'object');
ALTER TABLE "water_subscriptions" ADD CONSTRAINT "water_next_delivery_no_sunday" CHECK ("nextDeliveryDate" IS NULL OR EXTRACT(ISODOW FROM "nextDeliveryDate") <> 7);
ALTER TABLE "subscription_days" ADD CONSTRAINT "monthly_day_range" CHECK ("monthDay" BETWEEN 1 AND 31);
ALTER TABLE "recurring_order_runs" ADD CONSTRAINT "recurring_delivery_no_sunday" CHECK (EXTRACT(ISODOW FROM "deliveryDate") <> 7);
ALTER TABLE "recurring_order_runs" ADD CONSTRAINT "recurring_run_order_link" CHECK (("status" = 'ORDERED') = ("orderId" IS NOT NULL));

COMMIT;
