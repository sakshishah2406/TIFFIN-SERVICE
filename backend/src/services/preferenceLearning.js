import { prisma } from "../config/db.js";
import { endOfDay, normalizeItem, startOfDay } from "../utils/dates.js";

function itemMatches(haystack, needle) {
  const left = String(haystack || "").toLowerCase();
  const right = String(needle || "").toLowerCase();
  return left.includes(right) || right.includes(left);
}

export async function recordSignals({ customerId, providerId, items, type, sourceDate }) {
  const date = startOfDay(sourceDate);
  const unique = [...new Set((items || []).map(normalizeItem).filter(Boolean))];
  if (!unique.length) return 0;

  const existing = await prisma.preferenceSignal.findMany({
    where: { customerId, providerId, type, sourceDate: { gte: date, lte: endOfDay(date) } },
    select: { item: true },
  });
  const seen = new Set(existing.map((row) => row.item.toLowerCase()));
  const data = unique
    .filter((item) => !seen.has(item.toLowerCase()))
    .map((item) => ({ customerId, providerId, item, type, sourceDate: date }));
  if (!data.length) return 0;
  const result = await prisma.preferenceSignal.createMany({ data });
  return result.count;
}

export async function recordSkipSignals(subscription, skipDate) {
  const date = startOfDay(skipDate);
  const menus = await prisma.weeklyMenu.findMany({
    where: { providerId: subscription.providerId, date: { gte: date, lte: endOfDay(date) } },
  });
  const items = menus.flatMap((menu) => menu.items);
  return recordSignals({
    customerId: subscription.customerId,
    providerId: subscription.providerId,
    items,
    type: "SKIPPED",
    sourceDate: date,
  });
}

export async function recordDeliverySignals(delivery, menu) {
  const items = menu?.items || [];
  const swapped = Object.keys(delivery.substitutedItems || {});
  if (swapped.length) {
    await recordSignals({
      customerId: delivery.subscription.customerId,
      providerId: delivery.subscription.providerId,
      items: swapped,
      type: "SWAPPED",
      sourceDate: delivery.deliveryDate,
    });
  }
  if (delivery.status === "DELIVERED") {
    const accepted = items.filter((item) => !swapped.includes(item));
    await recordSignals({
      customerId: delivery.subscription.customerId,
      providerId: delivery.subscription.providerId,
      items: accepted,
      type: "ACCEPTED",
      sourceDate: delivery.deliveryDate,
    });
  }
}

export function deriveProfile(signals, declared = { likes: [], dislikes: [] }) {
  const counts = new Map();
  for (const signal of signals) {
    const key = normalizeItem(signal.item).toLowerCase();
    if (!key) continue;
    const entry = counts.get(key) || { item: normalizeItem(signal.item), accepted: 0, swapped: 0, skipped: 0 };
    if (signal.type === "ACCEPTED") entry.accepted += 1;
    if (signal.type === "SWAPPED") entry.swapped += 1;
    if (signal.type === "SKIPPED") entry.skipped += 1;
    counts.set(key, entry);
  }

  const likes = [];
  const dislikes = [];
  const frequentlySkips = [];

  for (const entry of counts.values()) {
    if (entry.accepted >= 1 && entry.accepted >= entry.swapped && entry.accepted >= entry.skipped) {
      likes.push(entry.item);
    }
    if (entry.swapped >= 1 && entry.swapped >= entry.accepted) {
      dislikes.push(entry.item);
    }
    if (entry.skipped >= 1 && entry.skipped >= entry.accepted) {
      frequentlySkips.push(entry.item);
    }
  }

  for (const item of declared.likes || []) {
    if (!likes.some((row) => itemMatches(row, item))) likes.push(item);
  }
  for (const item of declared.dislikes || []) {
    if (!dislikes.some((row) => itemMatches(row, item))) dislikes.push(item);
  }

  return { likes, dislikes, frequentlySkips, counts: [...counts.values()] };
}

export async function customerPreferenceProfile(customerId) {
  const [signals, subscriptions] = await Promise.all([
    prisma.preferenceSignal.findMany({ where: { customerId } }),
    prisma.subscription.findMany({ where: { customerId }, select: { likes: true, dislikes: true } }),
  ]);
  const likes = [...new Set(subscriptions.flatMap((row) => row.likes))];
  const dislikes = [...new Set(subscriptions.flatMap((row) => row.dislikes))];
  return deriveProfile(signals, { likes, dislikes });
}

export async function seedDeclaredPreferences(subscription) {
  await recordSignals({
    customerId: subscription.customerId,
    providerId: subscription.providerId,
    items: subscription.likes,
    type: "ACCEPTED",
    sourceDate: subscription.startDate,
  });
  await recordSignals({
    customerId: subscription.customerId,
    providerId: subscription.providerId,
    items: subscription.dislikes,
    type: "SWAPPED",
    sourceDate: subscription.startDate,
  });
}

export async function customersLikelyToDislike(providerId, date = addTomorrow()) {
  const day = startOfDay(date);
  const [menus, subscribers, signals] = await Promise.all([
    prisma.weeklyMenu.findMany({
      where: { providerId, date: { gte: day, lte: endOfDay(day) } },
    }),
    prisma.subscription.findMany({
      where: {
        providerId,
        status: "ACTIVE",
        startDate: { lte: endOfDay(day) },
        endDate: { gte: day },
      },
    }),
    prisma.preferenceSignal.findMany({ where: { providerId } }),
  ]);

  const menuItems = menus.flatMap((menu) => menu.items);
  if (!menuItems.length) {
    return { count: 0, customers: [], menuItems, date: day.toISOString().slice(0, 10) };
  }

  const customers = [];
  for (const sub of subscribers) {
    const profile = deriveProfile(
      signals.filter((row) => row.customerId === sub.customerId),
      { likes: sub.likes, dislikes: sub.dislikes },
    );
    const hits = menuItems.filter((item) => profile.dislikes.some((dislike) => itemMatches(item, dislike)));
    if (hits.length) {
      customers.push({ customerId: sub.customerId, items: hits });
    }
  }

  return {
    count: customers.length,
    customers,
    menuItems,
    date: day.toISOString().slice(0, 10),
  };
}

function addTomorrow() {
  const date = startOfDay();
  date.setDate(date.getDate() + 1);
  return date;
}
