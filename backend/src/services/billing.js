import { prisma } from "../config/db.js";
import { addDays, daysBetween, startOfDay } from "../utils/dates.js";
import { isBeforeCutoff } from "../utils/cutoff.js";
import { promoteWaitlist } from "./capacity.js";

const SUB_INCLUDE = { customer: true, provider: { include: { plans: true } }, skips: true, pauses: true };

/** The plan this subscription was bought on: same meal type and length, else same meal type. */
export function findPaidPlan(subscription, plans = []) {
  const span = daysBetween(subscription.startDate, subscription.endDate);
  return (
    plans.find((row) => row.mealType === subscription.mealType && row.durationDays === span) ||
    plans.find((row) => row.mealType === subscription.mealType) ||
    null
  );
}

/** Plan used when renewing: an explicit choice, else the plan paid for, else a monthly plan for the same meal. */
export function pickRenewalPlan(subscription, plans = [], planId) {
  return (
    plans.find((row) => row.id === planId) ||
    findPaidPlan(subscription, plans) ||
    plans.find((row) => row.mealType === subscription.mealType && row.durationDays >= 28) ||
    plans[0] ||
    null
  );
}

/**
 * Debit the wallet and extend the subscription by one plan period.
 * Returns { ok: false, reason } when the wallet cannot cover it.
 */
export async function renewFromWallet(subscription, plan, { autoRenew = true, label = "Renewal" } = {}) {
  const user = await prisma.user.findUnique({ where: { id: subscription.customerId } });
  if (!user || user.walletBalance < plan.price) {
    return { ok: false, reason: "INSUFFICIENT_BALANCE", needed: plan.price, balance: user?.walletBalance ?? 0 };
  }

  const duration = plan.durationDays || daysBetween(subscription.startDate, subscription.endDate) || 30;
  const base = new Date(subscription.endDate) > new Date() ? subscription.endDate : new Date();
  const providerName = subscription.provider?.businessName || "Kitchen";

  const updated = await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: { walletBalance: { decrement: plan.price } },
    });
    await tx.walletTransaction.create({
      data: {
        userId: user.id,
        amount: plan.price,
        type: "DEBIT",
        reason: `${label} · ${providerName} · ${plan.title}`,
      },
    });
    return tx.subscription.update({
      where: { id: subscription.id },
      // A renewal never cuts a pause short; expired subscriptions come back as active.
      data: { status: subscription.status === "PAUSED" ? "PAUSED" : "ACTIVE", autoRenew, endDate: addDays(base, duration) },
      include: SUB_INCLUDE,
    });
  });
  return { ok: true, subscription: updated, plan };
}

/** YYYY-MM-DD keys, the same way the engine and handlers write them into credit reasons. */
function creditDayKey(day) {
  return startOfDay(day).toISOString().split("T")[0];
}

/**
 * How much of [from, to] this subscription was already credited for, in days (fractions allowed).
 * Skip and closed-kitchen credits cover the whole day; an allergy skip covers one meal, which is
 * the whole day for a single-meal plan and half of it for lunch + dinner.
 * Credit reasons carry the day, meal type and a subscription ref. Older credits without a ref fall back
 * to day + meal type matching.
 */
async function creditedDayUnits(subscription, from, to) {
  const window = new Set();
  for (let day = startOfDay(from); day <= new Date(to); day = addDays(day, 1)) window.add(creditDayKey(day));

  const credits = await prisma.walletTransaction.findMany({
    where: {
      userId: subscription.customerId,
      type: "CREDIT",
      OR: [
        { reason: { startsWith: "Skip meal refund for " } },
        { reason: { startsWith: "Kitchen closed refund for " } },
        { reason: { startsWith: "Allergy skip credit · " } },
      ],
    },
    select: { reason: true },
  });

  const isBoth = subscription.mealType === "BOTH";
  const slots = isBoth ? ["BOTH", "LUNCH", "DINNER"] : [subscription.mealType];
  const perDay = new Map(); // dayKey → { full: boolean, meals: Set }
  for (const { reason } of credits) {
    const key = /(\d{4}-\d{2}-\d{2})/.exec(reason)?.[1];
    if (!key || !window.has(key)) continue;
    const ref = /· ref (\w+)$/.exec(reason)?.[1];
    if (ref && ref !== subscriptionRef(subscription.id)) continue; // belongs to another subscription
    const meal = /\b(BOTH|LUNCH|DINNER)\b/.exec(reason)?.[1];
    if (meal && !slots.includes(meal)) continue;
    const entry = perDay.get(key) || { full: false, meals: new Set() };
    if (reason.startsWith("Allergy skip credit") && isBoth && (meal === "LUNCH" || meal === "DINNER")) {
      entry.meals.add(meal);
    } else {
      entry.full = true;
    }
    perDay.set(key, entry);
  }

  let units = 0;
  for (const { full, meals } of perDay.values()) units += full ? 1 : Math.min(1, meals.size / 2);
  return units;
}

/**
 * Cancel a subscription: stop future deliveries, refund unserved days to the wallet,
 * and open the slot to the waitlist.
 *
 * The current day is still owed (and not refunded) once its cutoff has passed.
 */
export async function cancelSubscriptionWithRefund(subscription, { reason = "Cancelled by customer", now = new Date() } = {}) {
  const today = startOfDay(now);
  const firstFreeDay = isBeforeCutoff(now, subscription.mealType, now) ? today : addDays(today, 1);
  const plan = findPaidPlan(subscription, subscription.provider?.plans || []);

  // Count from the later of "first day we can still stop" and the plan's own start.
  const from = new Date(subscription.startDate) > firstFreeDay ? startOfDay(subscription.startDate) : firstFreeDay;
  const daysLeft = Math.max(0, daysBetween(from, subscription.endDate) + 1);
  const paidDays = plan?.durationDays || daysBetween(subscription.startDate, subscription.endDate) || 1;
  // Days already refunded (skip, closed kitchen, allergy skip) must not be paid again.
  const alreadyCredited = await creditedDayUnits(subscription, from, subscription.endDate);
  const refundDays = Math.max(0, Math.min(daysLeft, paidDays) - alreadyCredited);
  const refund = plan ? Math.round((plan.price / paidDays) * refundDays) : 0;
  const providerName = subscription.provider?.businessName || "Kitchen";

  const result = await prisma.$transaction(async (tx) => {
    const cancelled = await tx.delivery.updateMany({
      where: {
        subscriptionId: subscription.id,
        status: "SCHEDULED",
        deliveryDate: { gte: firstFreeDay },
      },
      data: { status: "CANCELLED", notes: reason },
    });
    const updated = await tx.subscription.update({
      where: { id: subscription.id },
      data: { status: "CANCELLED", autoRenew: false },
      include: SUB_INCLUDE,
    });
    if (refund > 0) {
      await tx.user.update({
        where: { id: subscription.customerId },
        data: { walletBalance: { increment: refund } },
      });
      await tx.walletTransaction.create({
        data: {
          userId: subscription.customerId,
          amount: refund,
          type: "CREDIT",
          reason: `Cancellation refund · ${providerName} · ${refundDays} day${refundDays === 1 ? "" : "s"}`,
        },
      });
    }
    await tx.notification.create({
      data: {
        userId: subscription.customerId,
        title: "Subscription cancelled",
        message: refund > 0
          ? `${providerName} is cancelled. ₹${refund} for ${refundDays} unserved day${refundDays === 1 ? "" : "s"} was added to your wallet.`
          : `${providerName} is cancelled. No unserved days were left to refund.`,
      },
    });
    return { subscription: updated, cancelledDeliveries: cancelled.count };
  });

  const promoted = await promoteWaitlist(subscription.providerId);
  return { ...result, refund, refundDays, promoted };
}

/**
 * Credit the wallet unless a credit with this exact reason already exists for the user.
 * Keeps nightly reruns (or a holiday added after deliveries were generated) from paying twice.
 */
export async function creditOnce({ userId, amount, reason }) {
  const existing = await prisma.walletTransaction.findFirst({
    where: { userId, type: "CREDIT", reason },
    select: { id: true },
  });
  if (existing) return false;
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { walletBalance: { increment: amount } } }),
    prisma.walletTransaction.create({ data: { userId, amount, type: "CREDIT", reason } }),
  ]);
  return true;
}

/** Short, stable tag tying a wallet credit to the subscription it refunds (first 8 chars of its id). */
export function subscriptionRef(subscriptionId) {
  return String(subscriptionId || "").slice(0, 8);
}

// Credit reasons are built in one place so creditOnce can dedupe them and cancellation can read them back.
export function holidayCreditReason({ date, holidayReason, providerName, mealType, subscriptionId }) {
  return `Kitchen closed refund for ${date} · ${providerName} (${holidayReason}) · ${mealType} · ref ${subscriptionRef(subscriptionId)}`;
}

export function skipCreditReason({ date, mealType, subscriptionId }) {
  return `Skip meal refund for ${date} · ${mealType} · ref ${subscriptionRef(subscriptionId)}`;
}

export function allergyCreditReason({ date, mealType, subscriptionId }) {
  return `Allergy skip credit · ${mealType} · ${date} · ref ${subscriptionRef(subscriptionId)}`;
}
