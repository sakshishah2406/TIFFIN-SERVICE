import { prisma } from "../config/db.js";
import { addDays, daysBetween, startOfDay } from "../utils/dates.js";

const RENEWAL_WINDOW_DAYS = 4;

export function isMonthlyCadence(subscription, plan) {
  const span = daysBetween(subscription.startDate, subscription.endDate);
  return Boolean(subscription.autoRenew) || (plan?.durationDays || span) >= 28;
}

export async function listRenewalRecommendations(customerId) {
  const today = startOfDay();
  const horizon = addDays(today, RENEWAL_WINDOW_DAYS);
  const subscriptions = await prisma.subscription.findMany({
    where: {
      customerId,
      status: { in: ["ACTIVE", "PAUSED"] },
      endDate: { gte: today, lte: horizon },
    },
    include: { provider: { include: { plans: true } } },
  });

  const history = await prisma.subscription.findMany({
    where: { customerId },
    select: { providerId: true, startDate: true, endDate: true },
  });

  return subscriptions
    .map((sub) => {
      const plan =
        sub.provider.plans.find((row) => row.mealType === sub.mealType && row.durationDays >= 28) ||
        sub.provider.plans.find((row) => row.mealType === sub.mealType) ||
        sub.provider.plans[0];
      const monthlyHistory = history.filter((row) => {
        const span = daysBetween(row.startDate, row.endDate);
        return row.providerId === sub.providerId && span >= 28;
      }).length;
      const alwaysRenewsMonthly = isMonthlyCadence(sub, plan) || monthlyHistory >= 1;
      if (!alwaysRenewsMonthly && monthlyHistory === 0) return null;
      const daysLeft = daysBetween(today, sub.endDate);
      return {
        subscriptionId: sub.id,
        providerId: sub.providerId,
        businessName: sub.provider.businessName,
        endDate: sub.endDate,
        daysLeft,
        planId: plan?.id || null,
        price: plan?.price || null,
        durationDays: plan?.durationDays || daysBetween(sub.startDate, sub.endDate),
        alwaysRenewsMonthly,
        message: "Renew now and keep your delivery schedule uninterrupted.",
      };
    })
    .filter(Boolean);
}

export async function notifyExpiringRenewals() {
  const customers = await prisma.user.findMany({
    where: { role: "CUSTOMER" },
    select: { id: true },
  });
  let sent = 0;
  for (const customer of customers) {
    const recs = await listRenewalRecommendations(customer.id);
    for (const rec of recs) {
      const existing = await prisma.notification.findFirst({
        where: {
          userId: customer.id,
          title: "Renew your dabba",
          createdAt: { gte: addDays(new Date(), -2) },
          message: { contains: rec.businessName },
        },
      });
      if (existing) continue;
      await prisma.notification.create({
        data: {
          userId: customer.id,
          title: "Renew your dabba",
          message: `${rec.businessName} ends in ${rec.daysLeft} day${rec.daysLeft === 1 ? "" : "s"}. ${rec.message}`,
        },
      });
      sent += 1;
    }
  }
  return sent;
}
