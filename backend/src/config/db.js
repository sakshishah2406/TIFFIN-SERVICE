import "./timezone.js";
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis;

export const prisma =
  globalForPrisma.prisma ||
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

function assertDatabaseUrl() {
  const url = process.env.DATABASE_URL || "";
  if (!url) {
    throw new Error("DATABASE_URL is missing. Add your PostgreSQL connection string to backend/.env");
  }
  if (/YOUR-PROJECT-REF|YOUR-PASSWORD|\[REGION\]/.test(url)) {
    throw new Error(
      "DATABASE_URL is still a placeholder. Paste the real postgresql:// URL from Supabase or Render into backend/.env",
    );
  }
}

export async function connectDatabase() {
  assertDatabaseUrl();
  try {
    await prisma.$connect();
    await prisma.$queryRaw`SELECT 1`;
  } catch (error) {
    if (error.message?.includes("placeholder") || error.message?.includes("DATABASE_URL is missing")) {
      throw error;
    }
    throw new Error(
      "Could not connect to PostgreSQL. Check DATABASE_URL. If you use a Supabase pooler on port 6543, also set DIRECT_URL to the session/direct URL on port 5432 for migrations.",
    );
  }
}

export async function disconnectDatabase() {
  await prisma.$disconnect();
}
