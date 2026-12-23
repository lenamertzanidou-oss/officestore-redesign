BEGIN;
CREATE TABLE "admin_sessions" (
  "tokenHash" CHAR(64) NOT NULL PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMPTZ(3) NOT NULL
);
CREATE INDEX "admin_sessions_userId_expiresAt_idx" ON "admin_sessions"("userId","expiresAt");
CREATE TABLE "admin_audits" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "actorId" TEXT NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "action" TEXT NOT NULL,
  "targetId" TEXT NOT NULL,
  "details" JSONB NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "admin_audits_createdAt_idx" ON "admin_audits"("createdAt");
CREATE INDEX "admin_audits_actorId_createdAt_idx" ON "admin_audits"("actorId","createdAt");
COMMIT;
