import { prisma } from "../config/db.js";
import { buildCookingBreakdown } from "./plannerMath.js";

function decorateProvider(provider) {
  return provider;
}

export async function listProviders(req, res) {
  const approvedOnly = req.query.all !== "1";
  // Suspended providers' kitchens are hidden from customers.
  const where = approvedOnly ? { isApproved: true, isOperating: true, user: { suspendedAt: null } } : {};
  if (req.query.cuisine) where.cuisine = req.query.cuisine;
  if (req.query.foodType) where.foodType = req.query.foodType;
  if (req.query.minRating) where.rating = { gte: Number(req.query.minRating) };
  if (req.query.pincode) where.pincodesServed = { has: req.query.pincode };

  let providers = await prisma.providerProfile.findMany({
    where,
    include: { plans: true, reviews: true, user: { select: { id: true, name: true, email: true } } },
    orderBy: { businessName: "asc" },
  });

  if (req.query.minPrice || req.query.maxPrice) {
    const min = Number(req.query.minPrice || 0);
    const max = Number(req.query.maxPrice || 1e9);
    providers = providers.filter((row) => row.plans.some((plan) => plan.price >= min && plan.price <= max));
  }

  return res.json({ providers: providers.map(decorateProvider) });
}

export async function getProvider(req, res) {
  const provider = await prisma.providerProfile.findUnique({
    where: { id: req.params.id },
    include: { plans: true, reviews: { include: { customer: { select: { name: true } } }, orderBy: { createdAt: "desc" } }, user: { select: { id: true, name: true, email: true } } },
  });
  if (!provider) return res.status(404).json({ message: "Kitchen not found" });
  const [menus, broadcasts] = await Promise.all([
    prisma.weeklyMenu.findMany({ where: { providerId: provider.id }, orderBy: { date: "asc" } }),
    prisma.broadcast.findMany({ where: { providerId: provider.id }, orderBy: { createdAt: "desc" } }),
  ]);
  return res.json({ provider, menus, broadcasts });
}

export async function createProvider(req, res) {
  const existing = await prisma.providerProfile.findUnique({ where: { userId: req.user.id } });
  if (existing) return res.status(409).json({ message: "Provider profile already exists" });

  const provider = await prisma.providerProfile.create({
    data: {
      userId: req.user.id,
      businessName: req.body.businessName,
      description: req.body.description,
      fssaiLicense: req.body.fssaiLicense,
      lunchCapacity: Number(req.body.lunchCapacity) || 50,
      dinnerCapacity: Number(req.body.dinnerCapacity) || 50,
      pincodesServed: req.body.pincodesServed || [],
      cuisine: req.body.cuisine || "South Indian",
      foodType: req.body.foodType || "VEG",
      bankDetails: req.body.bankDetails || null,
      plans: {
        create: [
          {
            title: req.body.lunchPlanTitle || "Monthly lunch",
            price: Number(req.body.lunchPlanPrice) || 2999,
            mealType: "LUNCH",
            durationDays: Number(req.body.lunchPlanDays) || 30,
          },
          {
            title: req.body.dinnerPlanTitle || "Monthly dinner",
            price: Number(req.body.dinnerPlanPrice) || 2799,
            mealType: "DINNER",
            durationDays: Number(req.body.dinnerPlanDays) || 30,
          },
        ],
      },
    },
    include: { plans: true },
  });
  return res.status(201).json({ provider });
}

export async function kitchenBoard(req, res) {
  const provider = await prisma.providerProfile.findUnique({
    where: { userId: req.user.id },
    include: { plans: true },
  });
  if (!provider) return res.status(404).json({ message: "Provider profile missing" });

  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date();
  end.setHours(23, 59, 59, 999);

  const [menus, holidays, broadcasts, todayDeliveries, subscribers] = await Promise.all([
    prisma.weeklyMenu.findMany({
      where: { providerId: provider.id, date: { gte: start, lte: end } },
    }),
    prisma.providerHoliday.findMany({ where: { providerId: provider.id, date: { gte: start } }, orderBy: { date: "asc" } }),
    prisma.broadcast.findMany({ where: { providerId: provider.id }, orderBy: { createdAt: "desc" } }),
    prisma.delivery.findMany({
      where: {
        subscription: { providerId: provider.id },
        deliveryDate: { gte: start, lte: end },
      },
      include: {
        address: true,
        subscription: { include: { customer: { select: { id: true, name: true, email: true, allergies: true } } } },
      },
    }),
    prisma.subscription.findMany({
      where: { providerId: provider.id },
      include: { customer: { select: { id: true, name: true, email: true, allergies: true } } },
    }),
  ]);

  return res.json({
    provider,
    menus,
    holidays,
    broadcasts,
    deliveries: todayDeliveries,
    subscribers,
  });
}

export async function createPlan(req, res) {
  const provider = await prisma.providerProfile.findUnique({ where: { userId: req.user.id } });
  if (!provider) return res.status(404).json({ message: "Provider profile missing" });
  const plan = await prisma.providerPlan.create({
    data: {
      providerId: provider.id,
      title: req.body.title,
      price: Number(req.body.price),
      mealType: req.body.mealType,
      durationDays: Number(req.body.durationDays),
    },
  });
  return res.status(201).json({ plan });
}

export async function setProviderApproval(req, res) {
  const provider = await prisma.providerProfile.update({
    where: { id: req.params.id },
    data: { isApproved: Boolean(req.body?.isApproved) },
  });
  return res.json({ provider });
}

export async function shutdownProvider(req, res) {
  const provider = await prisma.providerProfile.findUnique({ where: { id: req.params.id } });
  if (!provider) return res.status(404).json({ message: "Kitchen not found" });

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const reason = req.body?.reason || "Kitchen stopped operating";

  const subscriptions = await prisma.subscription.findMany({
    where: { providerId: provider.id, status: { in: ["ACTIVE", "PAUSED"] } },
  });

  const cancelledDeliveries = await prisma.delivery.updateMany({
    where: {
      subscription: { providerId: provider.id },
      status: { in: ["SCHEDULED", "PREPARING"] },
      deliveryDate: { gte: today },
    },
    data: { status: "CANCELLED", notes: reason },
  });

  let refunded = 0;
  for (const sub of subscriptions) {
    const remainingDays = Math.max(0, Math.ceil((new Date(sub.endDate) - today) / 86400000));
    const credit = remainingDays * 100;
    if (credit > 0) {
      await prisma.$transaction([
        prisma.user.update({
          where: { id: sub.customerId },
          data: { walletBalance: { increment: credit } },
        }),
        prisma.walletTransaction.create({
          data: {
            userId: sub.customerId,
            amount: credit,
            type: "CREDIT",
            reason: `${provider.businessName} shutdown refund · ${remainingDays} days`,
          },
        }),
      ]);
      refunded += credit;
    }
    await prisma.subscription.update({
      where: { id: sub.id },
      data: { status: "CANCELLED", autoRenew: false },
    });
    await prisma.notification.create({
      data: {
        userId: sub.customerId,
        title: "Kitchen closed",
        message: `${provider.businessName} has stopped operating. Future deliveries were cancelled and ₹${credit} was credited to your wallet.`,
      },
    });
  }

  const updated = await prisma.providerProfile.update({
    where: { id: provider.id },
    data: { isOperating: false, isApproved: false },
  });

  return res.json({
    provider: updated,
    cancelledDeliveries: cancelledDeliveries.count,
    subscriptionsClosed: subscriptions.length,
    walletCredits: refunded,
  });
}

export async function getCookingPlanner(req, res) {
  try {
    const { providerId } = req.params;
    const rawDate = req.query.date ? new Date(req.query.date) : new Date();
    const startOfDay = new Date(rawDate);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(rawDate);
    endOfDay.setHours(23, 59, 59, 999);

    const provider = await prisma.providerProfile.findUnique({ where: { id: providerId } });
    if (!provider) return res.status(404).json({ error: "Kitchen not found" });

    const deliveries = await prisma.delivery.findMany({
      where: {
        subscription: { providerId },
        deliveryDate: { gte: startOfDay, lte: endOfDay },
      },
      include: { subscription: true },
    });

    return res.status(200).json({
      success: true,
      breakdown: {
        date: startOfDay.toISOString().slice(0, 10),
        ...buildCookingBreakdown(deliveries),
        lunchCapacity: provider.lunchCapacity,
        dinnerCapacity: provider.dinnerCapacity,
      },
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

export async function plannerForCurrentProvider(req, res) {
  const provider = await prisma.providerProfile.findUnique({ where: { userId: req.user.id } });
  if (!provider) return res.status(404).json({ error: "Provider profile missing" });
  req.params.providerId = provider.id;
  return getCookingPlanner(req, res);
}

export async function assertOwnKitchen(req, res, next) {
  if (req.user.role === "ADMIN") return next();
  const mine = await prisma.providerProfile.findUnique({ where: { userId: req.user.id } });
  if (!mine || mine.id !== req.params.providerId) {
    return res.status(403).json({ error: "You can only view your own kitchen planner" });
  }
  return next();
}

/**
 * Create or update the customer's review of a kitchen. Only customers who have received
 * at least one meal from it can review; one review per customer per kitchen.
 * The kitchen's rating becomes the average of its reviews.
 */
export async function upsertReview(req, res) {
  const stars = Number(req.body?.stars);
  const comment = String(req.body?.comment || "").trim().slice(0, 500);
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) {
    return res.status(400).json({ message: "Choose 1 to 5 stars" });
  }

  const provider = await prisma.providerProfile.findUnique({ where: { id: req.params.id } });
  if (!provider) return res.status(404).json({ message: "Kitchen not found" });

  const delivered = await prisma.delivery.count({
    where: { status: "DELIVERED", subscription: { customerId: req.user.id, providerId: provider.id } },
  });
  if (!delivered) {
    return res.status(403).json({ message: "You can review this kitchen after your first dabba from it is delivered" });
  }

  const existing = await prisma.review.findFirst({
    where: { customerId: req.user.id, providerId: provider.id },
  });
  const review = existing
    ? await prisma.review.update({ where: { id: existing.id }, data: { stars, comment: comment || null } })
    : await prisma.review.create({
        data: { customerId: req.user.id, providerId: provider.id, stars, comment: comment || null },
      });

  const { _avg, _count } = await prisma.review.aggregate({
    where: { providerId: provider.id },
    _avg: { stars: true },
    _count: { _all: true },
  });
  const rating = Math.round((_avg.stars || 0) * 10) / 10;
  await prisma.providerProfile.update({ where: { id: provider.id }, data: { rating } });

  return res.status(existing ? 200 : 201).json({ review, rating, reviewCount: _count._all });
}
