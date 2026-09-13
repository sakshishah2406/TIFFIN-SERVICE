import "dotenv/config";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

try {
  await prisma.$connect();
  const users = await prisma.user.count();
  const providers = await prisma.providerProfile.count();
  const subscriptions = await prisma.subscription.count();
  console.log(JSON.stringify({ ok: true, users, providers, subscriptions }));
} catch (error) {
  console.log(
    JSON.stringify({
      ok: false,
      code: error.code || null,
      name: error.name,
      msg: String(error.message).slice(0, 200),
    }),
  );
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
