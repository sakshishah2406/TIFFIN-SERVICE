-- Column was added to the database earlier without a migration; make it reproducible.
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "allergyOnboarded" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "User" ALTER COLUMN "allergyOnboarded" SET DEFAULT false;
