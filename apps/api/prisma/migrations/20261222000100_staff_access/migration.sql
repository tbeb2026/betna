ALTER TABLE "User" ADD COLUMN "mustChangePassword" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "User" ADD COLUMN "passwordVersion" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "AuthSession" ADD COLUMN "passwordVersion" INTEGER NOT NULL DEFAULT 0;

CREATE TABLE "AdminBootstrap" (
  "id" VARCHAR(50) NOT NULL PRIMARY KEY,
  "adminId" UUID NOT NULL UNIQUE REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "completedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "StaffInvitation" (
  "id" UUID NOT NULL PRIMARY KEY,
  "email" VARCHAR(320) NOT NULL,
  "role" VARCHAR(50) NOT NULL CHECK ("role" IN ('ADMIN', 'VERIFIER')),
  "territoryIds" JSONB NOT NULL DEFAULT '[]',
  "locale" VARCHAR(10) NOT NULL DEFAULT 'en',
  "tokenHash" VARCHAR(64) NOT NULL,
  "invitedBy" UUID NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "acceptedAt" TIMESTAMP(3),
  "revokedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "StaffInvitation_tokenHash_key" ON "StaffInvitation"("tokenHash");
CREATE INDEX "StaffInvitation_email_createdAt_idx" ON "StaffInvitation"("email", "createdAt");
