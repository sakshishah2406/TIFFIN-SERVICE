import { prisma } from "../config/db.js";
import { recordSignals } from "./preferenceLearning.js";
import {
  SKIP_CREDIT,
  creditAllergySkip,
  evaluateMenuSafety,
  writeAllergyLogs,
} from "./allergySafety.js";
import { creditOnce, holidayCreditReason, skipCreditReason } from "./billing.js";

function dayBounds(targetDate = new Date()) {
  const startOfDay = new Date(targetDate);
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(targetDate);
  endOfDay.setHours(23, 59, 59, 999);
  return { startOfDay, endOfDay };
}

function mealSlots(mealType) {
  return mealType === "BOTH" ? ["LUNCH", "DINNER"] : [mealType];
}

function dislikeHits(menuItems, dislikes) {
  return (menuItems || []).filter((item) =>
    (dislikes || []).some((dislike) => item.toLowerCase().includes(String(dislike).toLowerCase())),
  );
}

/**
 * Core engine run every night via Cron service to prepare next day's deliveries.
 * Performs pause checks, skip checks, provider holidays, and allergy substitution.
 */
export const runDailyDeliveryGeneration = async (targetDate = new Date()) => {
  const { startOfDay, endOfDay } = dayBounds(targetDate);
  const stats = { created: 0, skipped: 0, credited: 0, conflicts: 0, substitutions: 0, unserviceable: 0 };

  const activeSubscriptions = await prisma.subscription.findMany({
    where: {
      status: "ACTIVE",
      startDate: { lte: endOfDay },
      endDate: { gte: startOfDay },
      provider: { isOperating: true },
    },
    include: {
      provider: { select: { businessName: true, pincodesServed: true } },
      customer: {
        include: {
          allergies: true,
          addresses: { where: { isDefault: true, deletedAt: null } },
        },
      },
      skips: { where: { skipDate: { gte: startOfDay, lte: endOfDay } } },
      pauses: {
        where: {
          startDate: { lte: endOfDay },
          endDate: { gte: startOfDay },
        },
      },
    },
  });

  for (const sub of activeSubscriptions) {
    const isHoliday = await prisma.providerHoliday.findFirst({
      where: {
        providerId: sub.providerId,
        date: { gte: startOfDay, lte: endOfDay },
      },
    });

    if (isHoliday || sub.pauses.length > 0 || sub.skips.length > 0) {
      const dateKey = startOfDay.toISOString().split("T")[0];
      // Paused days are not owed. A skip and a closure on the same day earn one credit (the skip).
      let reason = null;
      if (sub.pauses.length === 0 && sub.skips.length > 0) {
        reason = skipCreditReason({ date: dateKey, mealType: sub.mealType, subscriptionId: sub.id });
      } else if (sub.pauses.length === 0 && isHoliday) {
        reason = holidayCreditReason({
          date: dateKey,
          holidayReason: isHoliday.reason,
          providerName: sub.provider.businessName,
          mealType: sub.mealType,
          subscriptionId: sub.id,
        });
      }
      if (reason && (await creditOnce({ userId: sub.customerId, amount: SKIP_CREDIT, reason }))) {
        stats.credited += 1;
      }
      stats.skipped += 1;
      continue;
    }

    const defaultAddress = sub.customer.addresses[0];
    if (!defaultAddress) continue;

    // The customer may have changed their default address since subscribing.
    if (!sub.provider.pincodesServed.includes(defaultAddress.pincode)) {
      const dateLabel = startOfDay.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
      const title = "Delivery address not served";
      const message = `${sub.provider.businessName} doesn't deliver to ${defaultAddress.pincode} (${defaultAddress.label}), so ${dateLabel}'s dabba was not scheduled. Set a served address as your default to keep deliveries going.`;
      const alreadyTold = await prisma.notification.findFirst({ where: { userId: sub.customerId, title, message } });
      if (!alreadyTold) await prisma.notification.create({ data: { userId: sub.customerId, title, message } });
      stats.unserviceable += 1;
      stats.skipped += 1;
      continue;
    }

    for (const mealType of mealSlots(sub.mealType)) {
      const existing = await prisma.delivery.findFirst({
        where: {
          subscriptionId: sub.id,
          mealType,
          deliveryDate: { gte: startOfDay, lte: endOfDay },
        },
      });
      if (existing) continue;

      const menu = await prisma.weeklyMenu.findFirst({
        where: {
          providerId: sub.providerId,
          date: { gte: startOfDay, lte: endOfDay },
          mealType,
        },
      });
      if (!menu) continue;

      const customerAllergies = sub.customer.allergies.map((a) => a.allergen);
      const learned = await prisma.preferenceSignal.findMany({
        where: { customerId: sub.customerId, type: { in: ["SWAPPED", "SKIPPED"] } },
        select: { item: true },
      });
      const dislikes = [...new Set([...sub.dislikes, ...learned.map((row) => row.item)])];
      const safety = evaluateMenuSafety(menu, customerAllergies);

      if (safety.mustSkipMeal) {
        await creditAllergySkip(sub.customerId, startOfDay, mealType, sub.id);
        await writeAllergyLogs({
          customerId: sub.customerId,
          providerId: sub.providerId,
          date: startOfDay,
          logs: safety.logs,
        });
        await prisma.notification.create({
          data: {
            userId: sub.customerId,
            title: "Meal skipped for allergy safety",
            message: `${mealType} on ${startOfDay.toISOString().slice(0, 10)} was skipped because a registered allergen had no safe substitute. ₹${SKIP_CREDIT} was credited.`,
          },
        });
        stats.skipped += 1;
        stats.credited += 1;
        continue;
      }

      const hits = dislikeHits(menu.items, dislikes);
      if (hits.length) stats.conflicts += 1;
      if (Object.keys(safety.substitutions).length) stats.substitutions += 1;

      const delivery = await prisma.delivery.create({
        data: {
          subscriptionId: sub.id,
          addressId: defaultAddress.id,
          deliveryDate: startOfDay,
          mealType,
          status: "SCHEDULED",
          substitutedItems: Object.keys(safety.substitutions).length ? safety.substitutions : undefined,
          isConflict: hits.length > 0,
          timeSlot: sub.timeSlot || "12:00-12:30",
          notes: hits.length ? `Dislike needs confirmation: ${hits.join(", ")}` : null,
        },
      });
      stats.created += 1;

      await writeAllergyLogs({
        customerId: sub.customerId,
        providerId: sub.providerId,
        deliveryId: delivery.id,
        date: startOfDay,
        logs: safety.logs,
      });

      if (safety.logs.length) {
        const swapped = safety.logs
          .filter((row) => row.action === "SUBSTITUTED")
          .map((row) => `${row.originalItem} → ${row.substituteItem}`)
          .join("; ");
        await prisma.notification.create({
          data: {
            userId: sub.customerId,
            title: "Allergy substitution applied",
            message: `We replaced an allergen in your ${mealType.toLowerCase()} dabba: ${swapped}.`,
          },
        });
        await recordSignals({
          customerId: sub.customerId,
          providerId: sub.providerId,
          items: safety.logs.map((row) => row.originalItem),
          type: "SWAPPED",
          sourceDate: startOfDay,
        });
      }

      if (hits.length) {
        await prisma.notification.create({
          data: {
            userId: sub.customerId,
            title: "Confirm a disliked item",
            message: `${mealType} includes ${hits.join(", ")}. Confirm you want it, or skip before cutoff. Allergens are auto-substituted; dislikes are not.`,
          },
        });
      }
    }
  }

  return {
    date: startOfDay.toISOString().split("T")[0],
    ...stats,
    summary: `Delivery engine: scheduled ${stats.created}, skipped ${stats.skipped}, credited ${stats.credited}, conflicts ${stats.conflicts}, address not served ${stats.unserviceable}.`,
  };
};

export function createMemoryDeliveryEngine(ctx) {
  const sameDay = (a, b) => {
    const left = new Date(a);
    const right = new Date(b);
    return left.getFullYear() === right.getFullYear() && left.getMonth() === right.getMonth() && left.getDate() === right.getDate();
  };

  return async function runDailyDeliveryGenerationOnMemory(targetDate = new Date()) {
    const { startOfDay } = dayBounds(targetDate);
    const stats = { created: 0, skipped: 0, credited: 0, conflicts: 0, substitutions: 0 };

    const activeSubscriptions = ctx.subscriptions.filter((sub) => {
      if (sub.status !== "ACTIVE") return false;
      return new Date(sub.startDate) <= startOfDay && new Date(sub.endDate) >= startOfDay;
    });

    for (const sub of activeSubscriptions) {
      const isHoliday = ctx.holidays.some((holiday) => holiday.providerId === sub.providerId && sameDay(holiday.date, startOfDay));
      const daySkips = ctx.skips.filter((skip) => skip.subscriptionId === sub.id && sameDay(skip.skipDate, startOfDay));
      const dayPauses = ctx.pauses.filter(
        (pause) =>
          pause.subscriptionId === sub.id &&
          new Date(pause.startDate) <= startOfDay &&
          new Date(pause.endDate) >= startOfDay,
      );

      if (isHoliday || dayPauses.length > 0 || daySkips.length > 0) {
        if (daySkips.length > 0) {
          const user = ctx.users.find((entry) => entry.id === sub.customerId);
          if (user) user.walletBalance += SKIP_CREDIT;
          ctx.walletLogs.unshift({
            id: ctx.id(),
            userId: sub.customerId,
            amount: SKIP_CREDIT,
            type: "CREDIT",
            reason: `Skip meal refund for ${startOfDay.toISOString().split("T")[0]}`,
            createdAt: new Date().toISOString(),
          });
          stats.credited += 1;
        }
        stats.skipped += 1;
        continue;
      }

      const defaultAddress =
        ctx.addresses.find((row) => row.userId === sub.customerId && row.isDefault) ||
        ctx.addresses.find((row) => row.userId === sub.customerId);
      if (!defaultAddress) continue;

      const customerAllergies = ctx.allergies
        .filter((row) => row.userId === sub.customerId)
        .map((row) => row.allergen);

      for (const mealType of mealSlots(sub.mealType)) {
        const existing = ctx.deliveries.some(
          (row) => row.subscriptionId === sub.id && sameDay(row.deliveryDate, startOfDay) && row.mealType === mealType,
        );
        if (existing) continue;

        const menu = ctx.menus.find(
          (row) => row.providerId === sub.providerId && sameDay(row.date, startOfDay) && row.mealType === mealType,
        );
        if (!menu) continue;

        const safety = evaluateMenuSafety(menu, customerAllergies);
        if (safety.mustSkipMeal) {
          stats.skipped += 1;
          continue;
        }
        const hits = dislikeHits(menu.items, sub.dislikes);
        if (hits.length) stats.conflicts += 1;
        if (Object.keys(safety.substitutions).length) stats.substitutions += 1;

        ctx.deliveries.unshift({
          id: ctx.id(),
          subscriptionId: sub.id,
          addressId: defaultAddress.id,
          deliveryDate: startOfDay.toISOString(),
          mealType,
          status: "SCHEDULED",
          substitutedItems: safety.substitutions,
          isConflict: hits.length > 0,
          notes: hits.length ? `Dislike needs confirmation: ${hits.join(", ")}` : null,
        });
        stats.created += 1;

        if (hits.length) {
          ctx.notifications.unshift({
            id: ctx.id(),
            userId: sub.customerId,
            title: "Confirm a disliked item",
            message: `${mealType} includes ${hits.join(", ")}. Confirm you want it, or skip before cutoff.`,
            isRead: false,
            createdAt: new Date().toISOString(),
          });
        }
      }
    }

    return {
      date: startOfDay.toISOString().split("T")[0],
      ...stats,
      summary: `Delivery engine: scheduled ${stats.created}, skipped ${stats.skipped}, credited ${stats.credited}, conflicts ${stats.conflicts}.`,
    };
  };
}
