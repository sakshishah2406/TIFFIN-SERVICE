import { prisma } from "../config/db.js";
import { runDailyDeliveryGeneration } from "../services/deliveryEngine.js";
import { publicUser } from "../utils/publicUser.js";
import { notifyExpiringRenewals } from "../services/renewal.js";
import { recordDeliverySignals, recordSkipSignals } from "../services/preferenceLearning.js";
import { addDays, endOfDay, startOfDay } from "../utils/dates.js";
import { autoRenewEndingSubscriptions, autoResumePausedSubscriptions, expireEndedSubscriptions, sendPauseResumeReminders } from "../services/subscriptionLifecycle.js";

export async function runDaily(req, res) {
  const tomorrow = addDays(new Date(), 1);
  const autoRenewed = await autoRenewEndingSubscriptions();
  const expired = await expireEndedSubscriptions();
  const resumed = await autoResumePausedSubscriptions();
  const pauseReminders = await sendPauseResumeReminders();
  const result = await runDailyDeliveryGeneration(tomorrow);
  const renewals = await notifyExpiringRenewals();
  await captureYesterdaySignals();
  return res.json({ ...result, renewalReminders: renewals, autoRenewed, expired, resumed, pauseReminders });
}

async function captureYesterdaySignals() {
  const day = addDays(new Date(), -1);
  const deliveries = await prisma.delivery.findMany({
    where: { deliveryDate: { gte: startOfDay(day), lte: endOfDay(day) } },
    include: { subscription: true },
  });
  for (const delivery of deliveries) {
    const menu = await prisma.weeklyMenu.findFirst({
      where: {
        providerId: delivery.subscription.providerId,
        mealType: delivery.mealType,
        date: { gte: startOfDay(day), lte: endOfDay(day) },
      },
    });
    if (delivery.status === "SKIPPED") {
      await recordSkipSignals(delivery.subscription, day);
    } else {
      await recordDeliverySignals(delivery, menu);
    }
  }
}

export async function adminBoard(_req, res) {
  const [providers, complaints, subscriptions, users, credits] = await Promise.all([
    prisma.providerProfile.findMany({ include: { plans: true, user: { select: { name: true, email: true } } } }),
    prisma.complaint.findMany({
      include: { customer: true, delivery: { include: { subscription: { include: { provider: true } } } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.subscription.findMany({
      include: { customer: true, provider: true },
      orderBy: { startDate: "desc" },
    }),
    prisma.user.findMany({ select: { id: true, role: true } }),
    prisma.walletTransaction.findMany({ where: { type: "DEBIT" } }),
  ]);

  const activeSubs = subscriptions.filter((row) => row.status === "ACTIVE").length;
  const analytics = {
    totalCustomers: users.filter((row) => row.role === "CUSTOMER").length,
    totalProviders: providers.length,
    activeSubscriptions: activeSubs,
    revenue: credits.reduce((sum, row) => sum + row.amount, 0),
    retentionRate: subscriptions.length
      ? Math.round((activeSubs / subscriptions.length) * 100)
      : 0,
  };

  return res.json({
    providers,
    complaints: complaints.map((row) => ({ ...row, customer: publicUser(row.customer) })),
    subscriptions: subscriptions.map((row) => ({ ...row, customer: publicUser(row.customer) })),
    analytics,
  });
}
