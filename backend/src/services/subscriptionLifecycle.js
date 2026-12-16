import { prisma } from "../config/db.js";
import { addDays, startOfDay } from "../utils/dates.js";
import { promoteWaitlist } from "./capacity.js";
import { pickRenewalPlan, renewFromWallet } from "./billing.js";

export async function sendPauseResumeReminders() {
  const tomorrow = addDays(new Date(), 1);
  const pauses = await prisma.subscriptionPause.findMany({
    where: {
      endDate: { gte: startOfDay(tomorrow), lt: addDays(tomorrow, 1) },
      subscription: { status: "PAUSED" },
    },
    include: { subscription: { include: { provider: true } } },
  });
  let sent = 0;
  for (const pause of pauses) {
    await prisma.notification.create({
      data: {
        userId: pause.subscription.customerId,
        title: "Pause ending tomorrow",
        message: `${pause.subscription.provider.businessName} will auto-resume tomorrow. Deliveries start again unless you extend the pause.`,
      },
    });
    sent += 1;
  }
  return sent;
}

export async function autoResumePausedSubscriptions() {
  const today = startOfDay();
  const due = await prisma.subscriptionPause.findMany({
    where: { endDate: { lt: today }, subscription: { status: "PAUSED" } },
    include: { subscription: true },
  });
  for (const pause of due) {
    await prisma.subscription.update({
      where: { id: pause.subscriptionId },
      data: { status: "ACTIVE" },
    });
    await prisma.notification.create({
      data: {
        userId: pause.subscription.customerId,
        title: "Subscription resumed",
        message: "Your pause ended. Daily dabbas will generate again.",
      },
    });
  }
  return due.length;
}

export async function expireEndedSubscriptions() {
  const today = startOfDay();
  const ended = await prisma.subscription.findMany({
    where: { status: { in: ["ACTIVE", "PAUSED"] }, endDate: { lt: today } },
  });
  for (const sub of ended) {
    await prisma.subscription.update({
      where: { id: sub.id },
      data: { status: "EXPIRED" },
    });
    await promoteWaitlist(sub.providerId);
  }
  return ended.length;
}

/**
 * Renew auto-renew subscriptions whose last day is today (or earlier and not yet expired),
 * paying from the wallet. Runs before expiry so a renewed plan never lapses.
 */
export async function autoRenewEndingSubscriptions({ customerId } = {}) {
  const tomorrow = addDays(new Date(), 1);
  const due = await prisma.subscription.findMany({
    where: {
      autoRenew: true,
      status: { in: ["ACTIVE", "PAUSED"] },
      endDate: { lt: startOfDay(tomorrow) },
      ...(customerId ? { customerId } : {}),
    },
    include: { provider: { include: { plans: true } } },
  });

  let renewed = 0;
  let failed = 0;
  for (const sub of due) {
    const plan = pickRenewalPlan(sub, sub.provider.plans);
    const result = plan
      ? await renewFromWallet(sub, plan, { autoRenew: true, label: "Auto-renewal" })
      : { ok: false, reason: "NO_PLAN" };

    if (result.ok) {
      renewed += 1;
      await prisma.notification.create({
        data: {
          userId: sub.customerId,
          title: "Subscription auto-renewed",
          message: `${sub.provider.businessName} renewed for ${plan.durationDays} days. ₹${plan.price} was paid from your wallet.`,
        },
      });
    } else {
      failed += 1;
      const why = result.reason === "NO_PLAN"
        ? "the kitchen no longer offers a matching plan"
        : `your wallet has ₹${result.balance} and the plan costs ₹${result.needed}`;
      await prisma.notification.create({
        data: {
          userId: sub.customerId,
          title: "Auto-renewal failed",
          message: `We couldn't renew ${sub.provider.businessName} because ${why}. Top up and renew from your dashboard to keep deliveries going.`,
        },
      });
    }
  }
  return { renewed, failed };
}
