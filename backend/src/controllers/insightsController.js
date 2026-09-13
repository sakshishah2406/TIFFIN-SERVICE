import { prisma } from "../config/db.js";
import { addDays, endOfDay, startOfDay } from "../utils/dates.js";
import { forecastIngredients, menuLookupKey } from "../services/ingredientForecast.js";
import { buildCookingBreakdown } from "./plannerMath.js";
import {
  customerPreferenceProfile,
  customersLikelyToDislike,
  seedDeclaredPreferences,
} from "../services/preferenceLearning.js";
import { mealSatisfactionScore } from "../services/satisfaction.js";
import { listRenewalRecommendations } from "../services/renewal.js";

async function menusForDeliveries(deliveries) {
  const providerIds = [...new Set(deliveries.map((row) => row.subscription.providerId))];
  const dates = deliveries.map((row) => row.deliveryDate);
  const from = dates.length ? startOfDay(new Date(Math.min(...dates.map((d) => new Date(d))))) : startOfDay();
  const to = dates.length ? endOfDay(new Date(Math.max(...dates.map((d) => new Date(d))))) : endOfDay();
  const menus = await prisma.weeklyMenu.findMany({
    where: { providerId: { in: providerIds }, date: { gte: from, lte: to } },
  });
  const map = new Map();
  for (const menu of menus) {
    map.set(menuLookupKey(menu.providerId, menu.date, menu.mealType), menu);
  }
  return map;
}

export async function customerInsights(req, res) {
  const subscriptions = await prisma.subscription.findMany({ where: { customerId: req.user.id } });
  await Promise.all(subscriptions.map((sub) => seedDeclaredPreferences(sub)));
  const [profile, renewals] = await Promise.all([
    customerPreferenceProfile(req.user.id),
    listRenewalRecommendations(req.user.id),
  ]);
  return res.json({ profile, renewals });
}

export async function providerInsights(req, res) {
  const provider = await prisma.providerProfile.findUnique({ where: { userId: req.user.id } });
  if (!provider) return res.status(404).json({ message: "Provider profile missing" });

  const tomorrow = addDays(new Date(), 1);
  const [satisfaction, dislikeRisk, forecast] = await Promise.all([
    mealSatisfactionScore(provider.id),
    customersLikelyToDislike(provider.id, tomorrow),
    kitchenForecast(provider.id, tomorrow),
  ]);

  return res.json({ satisfaction, dislikeRisk, forecast });
}

export async function kitchenForecast(providerId, date) {
  const day = startOfDay(date);
  const deliveries = await prisma.delivery.findMany({
    where: {
      subscription: { providerId },
      deliveryDate: { gte: day, lte: endOfDay(day) },
    },
    include: { subscription: true },
  });
  const menus = await menusForDeliveries(deliveries);
  return {
    date: day.toISOString().slice(0, 10),
    ...forecastIngredients(deliveries, menus),
    meals: deliveries.filter((row) => !["SKIPPED", "CANCELLED"].includes(row.status)).length,
  };
}

export async function enrichCookingPlanner(req, res, next) {
  try {
    const provider =
      req.user.role === "PROVIDER"
        ? await prisma.providerProfile.findUnique({ where: { userId: req.user.id } })
        : await prisma.providerProfile.findUnique({ where: { id: req.params.providerId } });
    if (!provider) return res.status(404).json({ error: "Kitchen not found" });

    const rawDate = req.query.date ? new Date(req.query.date) : new Date();
    const day = startOfDay(rawDate);
    const tomorrow = addDays(new Date(), 1);

    const deliveries = await prisma.delivery.findMany({
      where: {
        subscription: { providerId: provider.id },
        deliveryDate: { gte: day, lte: endOfDay(day) },
      },
      include: { subscription: true },
    });

    const [satisfaction, dislikeRisk, tomorrowForecast] = await Promise.all([
      mealSatisfactionScore(provider.id),
      customersLikelyToDislike(provider.id, tomorrow),
      kitchenForecast(provider.id, tomorrow),
    ]);

    return res.status(200).json({
      success: true,
      breakdown: {
        date: day.toISOString().slice(0, 10),
        ...buildCookingBreakdown(deliveries),
        lunchCapacity: provider.lunchCapacity,
        dinnerCapacity: provider.dinnerCapacity,
        satisfaction,
        dislikeRisk,
        forecast: tomorrowForecast,
      },
    });
  } catch (error) {
    return next(error);
  }
}
