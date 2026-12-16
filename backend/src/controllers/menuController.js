import { prisma } from "../config/db.js";
import { creditOnce, holidayCreditReason } from "../services/billing.js";
import { SKIP_CREDIT } from "../services/allergySafety.js";

async function requireProvider(userId) {
  const provider = await prisma.providerProfile.findUnique({ where: { userId } });
  if (!provider) {
    const error = new Error("Provider profile missing");
    error.status = 404;
    throw error;
  }
  return provider;
}

export async function listMenus(req, res) {
  const menus = await prisma.weeklyMenu.findMany({
    where: { providerId: req.params.providerId || req.params.id },
    orderBy: { date: "asc" },
  });
  return res.json({ menus });
}

export async function upsertMenu(req, res) {
  const provider = await requireProvider(req.user.id);
  const date = new Date(req.body.date);
  date.setHours(0, 0, 0, 0);
  const end = new Date(date);
  end.setHours(23, 59, 59, 999);

  const existing = await prisma.weeklyMenu.findFirst({
    where: {
      providerId: provider.id,
      mealType: req.body.mealType,
      date: { gte: date, lte: end },
    },
  });

  const data = {
    items: req.body.items || [],
    substitutes: req.body.substitutes || {},
  };

  const menu = existing
    ? await prisma.weeklyMenu.update({ where: { id: existing.id }, data })
    : await prisma.weeklyMenu.create({
        data: {
          providerId: provider.id,
          date,
          mealType: req.body.mealType,
          ...data,
        },
      });

  const changed = existing && JSON.stringify(existing.items) !== JSON.stringify(data.items);
  if (changed) {
    const subscribers = await prisma.subscription.findMany({
      where: {
        providerId: provider.id,
        status: { in: ["ACTIVE", "PAUSED"] },
        startDate: { lte: end },
        endDate: { gte: date },
        OR: [{ mealType: req.body.mealType }, { mealType: "BOTH" }],
      },
      select: { customerId: true },
    });
    if (subscribers.length) {
      await prisma.notification.createMany({
        data: subscribers.map((row) => ({
          userId: row.customerId,
          title: "Menu changed",
          message: `${provider.businessName} updated ${req.body.mealType.toLowerCase()} on ${date.toISOString().slice(0, 10)}: ${(data.items || []).join(", ")}`,
        })),
      });
    }
  }

  return res.status(existing ? 200 : 201).json({ menu, notified: changed });
}

/** "YYYY-MM-DD" → local midnight of that calendar day (same convention as the delivery engine). */
function parseCalendarDay(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ""));
  if (!match) return null;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

function dayRange(day) {
  const end = new Date(day);
  end.setHours(23, 59, 59, 999);
  return { gte: day, lte: end };
}

export async function addHoliday(req, res) {
  const provider = await requireProvider(req.user.id);
  const day = parseCalendarDay(req.body?.date);
  const reason = String(req.body?.reason || "").trim();
  if (!day) return res.status(400).json({ message: "Pick a valid date" });
  if (!reason) return res.status(400).json({ message: "Add a reason, e.g. Diwali or Maintenance" });

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (day < today) return res.status(400).json({ message: "That date has already passed" });

  const duplicate = await prisma.providerHoliday.findFirst({
    where: { providerId: provider.id, date: dayRange(day) },
  });
  if (duplicate) return res.status(409).json({ message: "This day is already marked as closed" });

  const holiday = await prisma.providerHoliday.create({
    data: { providerId: provider.id, date: day, reason },
  });

  // Deliveries for this day may already exist if the nightly run happened before the holiday was added.
  // Cancel them and credit those customers now; otherwise the nightly run credits the day when it gets there.
  const affected = await prisma.delivery.findMany({
    where: {
      subscription: { providerId: provider.id },
      status: "SCHEDULED",
      deliveryDate: dayRange(day),
    },
    select: { id: true, deliveryDate: true, subscription: { select: { id: true, customerId: true, mealType: true } } },
  });
  const cancelled = await prisma.delivery.updateMany({
    where: { id: { in: affected.map((row) => row.id) } },
    data: { status: "CANCELLED", notes: `Kitchen closed: ${reason}` },
  });
  const creditedSubs = new Set();
  for (const row of affected) {
    if (creditedSubs.has(row.subscription.id)) continue; // BOTH = two tickets, one day credit (same as a skip)
    creditedSubs.add(row.subscription.id);
    await creditOnce({
      userId: row.subscription.customerId,
      amount: SKIP_CREDIT,
      reason: holidayCreditReason({
        date: new Date(row.deliveryDate).toISOString().split("T")[0],
        holidayReason: reason,
        providerName: provider.businessName,
        mealType: row.subscription.mealType,
        subscriptionId: row.subscription.id,
      }),
    });
  }

  const subscribers = await prisma.subscription.findMany({
    where: {
      providerId: provider.id,
      status: { in: ["ACTIVE", "PAUSED"] },
      startDate: { lte: dayRange(day).lte },
      endDate: { gte: day },
    },
    select: { customerId: true, status: true, pauses: { where: { startDate: { lte: dayRange(day).lte }, endDate: { gte: day } }, select: { id: true } } },
  });
  // Customers paused over that day aren't owed a meal, so they aren't promised a credit.
  const owed = new Set(subscribers.filter((row) => row.status === "ACTIVE" && row.pauses.length === 0).map((row) => row.customerId));
  const customerIds = [...new Set(subscribers.map((row) => row.customerId))];
  if (customerIds.length) {
    const label = day.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
    await prisma.notification.createMany({
      data: customerIds.map((userId) => ({
        userId,
        title: `${provider.businessName} closed on ${label}`,
        message: owed.has(userId)
          ? `No dabba on ${label} (${reason}). ₹${SKIP_CREDIT} for that day goes to your wallet, and deliveries resume automatically the next day.`
          : `No dabba on ${label} (${reason}). You're paused that day, so nothing changes for you.`,
      })),
    });
  }

  return res.status(201).json({ holiday, cancelledDeliveries: cancelled.count, notified: customerIds.length });
}

export async function removeHoliday(req, res) {
  const provider = await requireProvider(req.user.id);
  const holiday = await prisma.providerHoliday.findFirst({
    where: { id: req.params.id, providerId: provider.id },
  });
  if (!holiday) return res.status(404).json({ message: "Holiday not found" });

  // Tomorrow's deliveries may already be generated (and cancelled) — only later days can be reopened cleanly.
  const dayAfterTomorrow = new Date();
  dayAfterTomorrow.setHours(0, 0, 0, 0);
  dayAfterTomorrow.setDate(dayAfterTomorrow.getDate() + 2);
  if (holiday.date < dayAfterTomorrow) {
    return res.status(400).json({ message: "Closures for today or tomorrow can't be removed" });
  }

  await prisma.providerHoliday.delete({ where: { id: holiday.id } });
  return res.json({ removed: holiday.id });
}

export async function createBroadcast(req, res) {
  const provider = await requireProvider(req.user.id);
  const broadcast = await prisma.broadcast.create({
    data: { providerId: provider.id, message: req.body?.message || "" },
  });

  const subscribers = await prisma.subscription.findMany({
    where: { providerId: provider.id, status: "ACTIVE" },
    select: { customerId: true },
  });
  if (subscribers.length) {
    await prisma.notification.createMany({
      data: subscribers.map((row) => ({
        userId: row.customerId,
        title: provider.businessName,
        message: broadcast.message,
      })),
    });
  }

  return res.status(201).json({ broadcast });
}
