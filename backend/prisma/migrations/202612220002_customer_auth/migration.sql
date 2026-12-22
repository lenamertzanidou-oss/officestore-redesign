BEGIN;
ALTER TABLE "users" ADD COLUMN "emailVerifiedAt" TIMESTAMPTZ(3), ADD COLUMN "termsAcceptedAt" TIMESTAMPTZ(3);
ALTER TABLE "user_profiles" ADD COLUMN "legalAddress" TEXT;
ALTER TABLE "addresses" ADD COLUMN "isDefault" BOOLEAN NOT NULL DEFAULT false;
-- Retain existing address records and designate the oldest saved address per user.
WITH first_addresses AS (SELECT DISTINCT ON ("userId") id FROM "addresses" ORDER BY "userId", "createdAt", id)
UPDATE "addresses" SET "isDefault" = true WHERE id IN (SELECT id FROM first_addresses);
CREATE UNIQUE INDEX "addresses_one_default_per_user" ON "addresses"("userId") WHERE "isDefault";
CREATE TABLE "sessions" (
  "tokenHash" CHAR(64) NOT NULL,
  "userId" TEXT NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "sessions_pkey" PRIMARY KEY ("tokenHash"),
  CONSTRAINT "sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "sessions_expiry_after_creation" CHECK ("expiresAt" > "createdAt")
);
CREATE INDEX "sessions_userId_expiresAt_idx" ON "sessions"("userId", "expiresAt");
CREATE INDEX "sessions_expiresAt_idx" ON "sessions"("expiresAt");
COMMIT;
