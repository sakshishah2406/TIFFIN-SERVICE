import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { addDays, endOfDay, startOfDay } from "../src/utils/dates.js";
import { seedDeclaredPreferences } from "../src/services/preferenceLearning.js";
import { notifyExpiringRenewals } from "../src/services/renewal.js";
import { runDailyDeliveryGeneration } from "../src/services/deliveryEngine.js";

const prisma = new PrismaClient();

async function main() {
  const ananya = await prisma.user.findUnique({ where: { email: "ananya@dabba.test" } });
  if (!ananya) throw new Error("Seed customer missing");

  const subscription = await prisma.subscription.findFirst({
    where: { customerId: ananya.id },
    include: { provider: true },
  });
  if (!subscription) throw new Error("Seed subscription missing");

  await prisma.subscription.update({
    where: { id: subscription.id },
    data: { endDate: addDays(new Date(), 3), autoRenew: true },
  });

  await seedDeclaredPreferences(subscription);

  const yesterday = addDays(new Date(), -1);
  const address = await prisma.address.findFirst({ where: { userId: ananya.id, isDefault: true } });
  if (address) {
    const existing = await prisma.delivery.findFirst({
      where: {
        subscriptionId: subscription.id,
        deliveryDate: { gte: startOfDay(yesterday), lte: endOfDay(yesterday) },
      },
    });
    const delivery =
      existing ||
      (await prisma.delivery.create({
        data: {
          subscriptionId: subscription.id,
          addressId: address.id,
          deliveryDate: yesterday,
          mealType: "LUNCH",
          status: "DELIVERED",
        },
      }));
    await prisma.delivery.update({ where: { id: delivery.id }, data: { status: "DELIVERED" } });
    await prisma.deliveryFeedback.upsert({
      where: { deliveryId: delivery.id },
      create: { deliveryId: delivery.id, customerId: ananya.id, tone: "POSITIVE" },
      update: { tone: "POSITIVE" },
    });
  }

  const tomorrow = addDays(new Date(), 1);
  const posted = await prisma.weeklyMenu.findFirst({
    where: {
      providerId: subscription.providerId,
      mealType: "LUNCH",
      date: { gte: startOfDay(tomorrow), lte: endOfDay(tomorrow) },
    },
  });
  if (!posted) {
    await prisma.weeklyMenu.create({
      data: {
        providerId: subscription.providerId,
        date: tomorrow,
        mealType: "LUNCH",
        items: ["Jeera rice", "Rajma", "2 phulka", "Baingan curry"],
        substitutes: { "Baingan curry": "Aloo beans" },
      },
    });
  }

  const engine = await runDailyDeliveryGeneration(tomorrow);
  const reminders = await notifyExpiringRenewals();
  console.log(JSON.stringify({ ok: true, engine: engine.summary, reminders }));
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
