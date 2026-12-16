import { prisma } from "../config/db.js";
import { publicUser } from "../utils/publicUser.js";
import { recordSkipSignals, seedDeclaredPreferences } from "../services/preferenceLearning.js";
import { dateRangesOverlap, mealTypesOverlap, OUT_OF_AREA_FEE } from "../utils/subscriptionRules.js";
import { isAtCapacity } from "../services/capacity.js";
import { cancelSubscriptionWithRefund, creditOnce, pickRenewalPlan, renewFromWallet, skipCreditReason } from "../services/billing.js";
import { SKIP_CREDIT } from "../services/allergySafety.js";

function decorate(sub) {
  return {
    ...sub,
    customer: publicUser(sub.customer),
  };
}

export async function listSubscriptions(req, res) {
  const where =
    req.user.role === "ADMIN"
      ? {}
      : req.user.role === "PROVIDER"
        ? { provider: { userId: req.user.id } }
        : { customerId: req.user.id };

  const subscriptions = await prisma.subscription.findMany({
    where,
    include: {
      customer: true,
      provider: { include: { plans: true, user: { select: { name: true, email: true } } } },
      skips: true,
      pauses: true,
    },
    orderBy: { startDate: "desc" },
  });
  return res.json({ subscriptions: subscriptions.map(decorate) });
}

export async function createSubscription(req, res) {
  const {
    providerId,
    planId,
    mealType,
    likes,
    dislikes,
    spicePreference,
    addressId,
    quantity,
    foodPreference,
    timeSlot,
    autoRenew,
    waitlistIfFull,
  } = req.body || {};
  const [plan, provider, address, user] = await Promise.all([
    prisma.providerPlan.findUnique({ where: { id: planId } }),
    prisma.providerProfile.findUnique({ where: { id: providerId } }),
    prisma.address.findFirst({ where: { id: addressId, userId: req.user.id, deletedAt: null } }),
    prisma.user.findUnique({ where: { id: req.user.id } }),
  ]);

  if (!plan || !provider?.isApproved || !provider.isOperating) {
    return res.status(400).json({ message: "Plan is not available" });
  }
  if (!address) return res.status(400).json({ message: "Choose a delivery address" });
  if (!provider.pincodesServed.includes(address.pincode)) {
    return res.status(400).json({ message: "This kitchen does not serve that pincode" });
  }

  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + plan.durationDays);
  const chosenMeal = mealType || plan.mealType;

  const existingSubs = await prisma.subscription.findMany({
    where: { customerId: req.user.id, status: { in: ["ACTIVE", "PAUSED"] } },
  });
  const overlap = existingSubs.find(
    (row) => mealTypesOverlap(row.mealType, chosenMeal) && dateRangesOverlap(row.startDate, row.endDate, start, end),
  );
  if (overlap) {
    return res.status(409).json({
      message: `You already have a ${overlap.mealType.toLowerCase()} subscription covering these dates.`,
    });
  }
  const capacity = await isAtCapacity(provider, chosenMeal);
  if (capacity.full) {
    const entry = await prisma.waitlistEntry.create({
      data: {
        customerId: req.user.id,
        providerId,
        planId,
        mealType: chosenMeal,
      },
    });
    return res.status(202).json({
      waitlisted: true,
      waitlist: entry,
      message: `${provider.businessName} is at ${capacity.slot} capacity (${capacity.load}/${capacity.cap}). You are on the waitlist.`,
    });
  }
  if (user.walletBalance < plan.price) {
    return res.status(400).json({ message: "Wallet does not have enough balance" });
  }

  const subscription = await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: { walletBalance: { decrement: plan.price } },
    });
    await tx.walletTransaction.create({
      data: {
        userId: user.id,
        amount: plan.price,
        type: "DEBIT",
        reason: `${provider.businessName} · ${plan.title}`,
      },
    });
    return tx.subscription.create({
      data: {
        customerId: user.id,
        providerId,
        startDate: start,
        endDate: end,
        mealType: chosenMeal,
        likes: likes || [],
        dislikes: dislikes || [],
        spicePreference: spicePreference || "Medium",
        quantity: quantity || "4 Roti",
        foodPreference: foodPreference || "VEG",
        timeSlot: timeSlot || "12:00-12:30",
        autoRenew: Boolean(autoRenew),
      },
      include: { customer: true, provider: { include: { plans: true } }, skips: true, pauses: true },
    });
  });

  await seedDeclaredPreferences(subscription);
  return res.status(201).json({ subscription: decorate(subscription) });
}

export async function updateSubscription(req, res) {
  const existing = await prisma.subscription.findFirst({
    where: { id: req.params.id, customerId: req.user.id },
  });
  if (!existing) return res.status(404).json({ message: "Subscription not found" });

  const subscription = await prisma.subscription.update({
    where: { id: existing.id },
    data: {
      likes: req.body.likes ?? existing.likes,
      dislikes: req.body.dislikes ?? existing.dislikes,
      spicePreference: req.body.spicePreference ?? existing.spicePreference,
      autoRenew: req.body.autoRenew ?? existing.autoRenew,
    },
    include: { customer: true, provider: { include: { plans: true } }, skips: true, pauses: true },
  });
  return res.json({ subscription: decorate(subscription) });
}

export async function skipSubscription(req, res) {
  const existing = await prisma.subscription.findFirst({
    where: { id: req.params.id, customerId: req.user.id },
  });
  if (!existing) return res.status(400).json({ message: "Subscription not found" });
  if (!["ACTIVE","PAUSED"].includes(existing.status)) {
    return res.status(400).json({ message: `Can't skip a ${existing.status.toLowerCase()} subscription.` });
  }

  const skipDate = new Date(req.body?.skipDate || req.body?.targetDate);
  const skip = await prisma.subscriptionSkip.create({
    data: { subscriptionId: existing.id, skipDate },
  });

  const start = new Date(skipDate);
  start.setHours(0, 0, 0, 0);
  const end = new Date(skipDate);
  end.setHours(23, 59, 59, 999);

  const skipped = await prisma.delivery.updateMany({
    where: {
      subscriptionId: existing.id,
      deliveryDate: { gte: start, lte: end },
      status: "SCHEDULED",
    },
    data: { status: "SKIPPED", notes: "Customer skip" },
  });

  // The nightly run credits skips for days it generates; if that day was already generated, credit now.
  // Same reason text as the engine, so the day is never paid twice.
  let credited = false;
  if (skipped.count > 0) {
    credited = await creditOnce({
      userId: existing.customerId,
      amount: SKIP_CREDIT,
      reason: skipCreditReason({ date: start.toISOString().split("T")[0], mealType: existing.mealType, subscriptionId: existing.id }),
    });
  }

  await recordSkipSignals(existing, skipDate);
  return res.status(201).json({ skip, credited: credited ? SKIP_CREDIT : 0 });
}

export async function renewSubscription(req, res) {
  const existing = await prisma.subscription.findFirst({
    where: { id: req.params.id, customerId: req.user.id },
    include: { provider: { include: { plans: true } } },
  });
  if (!existing) return res.status(400).json({ message: "Subscription not found" });
  if (existing.status === "CANCELLED") {
    return res.status(400).json({ message: "A cancelled subscription can't be renewed. Subscribe again from the kitchen page." });
  }

  const plan = pickRenewalPlan(existing, existing.provider.plans, req.body?.planId);
  if (!plan) return res.status(400).json({ message: "No plan available to renew" });

  const result = await renewFromWallet(existing, plan, { autoRenew: true });
  if (!result.ok) {
    return res.status(400).json({ message: "Wallet does not have enough balance to renew" });
  }

  return res.json({
    subscription: decorate(result.subscription),
    message: "Renew now and keep your delivery schedule uninterrupted.",
  });
}

export async function cancelSubscription(req, res) {
  const existing = await prisma.subscription.findFirst({
    where: { id: req.params.id, customerId: req.user.id },
    include: { provider: { include: { plans: true } } },
  });
  if (!existing) return res.status(404).json({ message: "Subscription not found" });
  if (!["ACTIVE", "PAUSED"].includes(existing.status)) {
    return res.status(400).json({ message: `This subscription is already ${existing.status.toLowerCase()}.` });
  }

  const result = await cancelSubscriptionWithRefund(existing, {
    reason: req.body?.reason ? `Cancelled by customer: ${req.body.reason}` : "Cancelled by customer",
  });
  return res.json({
    subscription: decorate(result.subscription),
    refund: result.refund,
    refundDays: result.refundDays,
    cancelledDeliveries: result.cancelledDeliveries,
    message: result.refund > 0
      ? `Cancelled. ₹${result.refund} for ${result.refundDays} unserved day${result.refundDays === 1 ? "" : "s"} was added to your wallet.`
      : "Cancelled. No unserved days were left to refund.",
  });
}

export async function pauseSubscription(req, res) {
  const existing = await prisma.subscription.findFirst({
    where: { id: req.params.id, customerId: req.user.id },
  });
  if (!existing) return res.status(400).json({ message: "Subscription not found" });
  if (!["ACTIVE"].includes(existing.status)) {
    return res.status(400).json({ message: `Only an active subscription can be paused (this one is ${existing.status.toLowerCase()}).` });
  }

  const subscription = await prisma.$transaction(async (tx) => {
    await tx.subscriptionPause.create({
      data: {
        subscriptionId: existing.id,
        startDate: new Date(req.body.startDate),
        endDate: new Date(req.body.endDate),
        reason: req.body.reason || "Personal",
      },
    });
    return tx.subscription.update({
      where: { id: existing.id },
      data: { status: "PAUSED" },
      include: { customer: true, provider: { include: { plans: true } }, skips: true, pauses: true },
    });
  });

  return res.json({ subscription: decorate(subscription) });
}

export async function resumeSubscription(req, res) {
  const existing = await prisma.subscription.findFirst({
    where: { id: req.params.id, customerId: req.user.id },
  });
  if (!existing) return res.status(400).json({ message: "Subscription not found" });
  if (!["PAUSED"].includes(existing.status)) {
    return res.status(400).json({ message: `Only a paused subscription can be resumed (this one is ${existing.status.toLowerCase()}).` });
  }

  const subscription = await prisma.subscription.update({
    where: { id: existing.id },
    data: { status: "ACTIVE" },
    include: { customer: true, provider: { include: { plans: true } }, skips: true, pauses: true },
  });
  return res.json({ subscription: decorate(subscription) });
}

export async function changeDeliveryAddress(req, res) {
  const existing = await prisma.subscription.findFirst({
    where: { id: req.params.id, customerId: req.user.id },
  });
  if (!existing) return res.status(400).json({ message: "Subscription not found" });

  const address = await prisma.address.findFirst({
    where: { id: req.body.addressId, userId: req.user.id, deletedAt: null },
  });
  if (!address) return res.status(400).json({ message: "Address not found" });

  const target = new Date(req.body.targetDate || Date.now());
  const start = new Date(target);
  start.setHours(0, 0, 0, 0);
  const end = new Date(target);
  end.setHours(23, 59, 59, 999);

  const delivery = await prisma.delivery.findFirst({
    where: {
      subscriptionId: existing.id,
      deliveryDate: { gte: start, lte: end },
      mealType: req.body.mealType === "BOTH" ? undefined : req.body.mealType,
    },
    include: { address: true, subscription: { include: { customer: true, provider: true } } },
  });
  if (!delivery) return res.status(400).json({ message: "No delivery found for that slot" });
  if (delivery.status !== "SCHEDULED") {
    return res.status(400).json({ message: "This dabba is already in the kitchen" });
  }

  const provider = await prisma.providerProfile.findUnique({ where: { id: existing.providerId } });
  const inArea = provider.pincodesServed.includes(address.pincode);
  if (!inArea && !req.body.acceptSurcharge) {
    return res.status(409).json({
      code: "OUT_OF_AREA",
      extraCharge: OUT_OF_AREA_FEE,
      message: `${address.pincode} is outside this kitchen's service area. Reject the change, or pay ₹${OUT_OF_AREA_FEE} extra for this day.`,
    });
  }

  if (!inArea) {
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (user.walletBalance < OUT_OF_AREA_FEE) {
      return res.status(400).json({ message: "Wallet does not have enough balance for the out-of-area fee" });
    }
    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: { walletBalance: { decrement: OUT_OF_AREA_FEE } },
      }),
      prisma.walletTransaction.create({
        data: {
          userId: user.id,
          amount: OUT_OF_AREA_FEE,
          type: "DEBIT",
          reason: `Out-of-area delivery · ${address.pincode}`,
        },
      }),
    ]);
  }

  const updated = await prisma.delivery.update({
    where: { id: delivery.id },
    data: {
      addressId: address.id,
      notes: inArea
        ? `Temporary address: ${address.label}`
        : `Temporary out-of-area address: ${address.label} (₹${OUT_OF_AREA_FEE})`,
    },
    include: { address: true, subscription: { include: { customer: true, provider: true } } },
  });
  return res.json({ delivery: updated, surcharge: inArea ? 0 : OUT_OF_AREA_FEE });
}

export async function createAddon(req, res) {
  const existing = await prisma.subscription.findFirst({
    where: { id: req.params.id, customerId: req.user.id, status: "ACTIVE" },
  });
  if (!existing) return res.status(400).json({ message: "Subscription not found" });
  const item = req.body?.item;
  const price = Number(req.body?.price || 30);
  const date = new Date(req.body?.date || req.body?.targetDate || Date.now());
  if (!item) return res.status(400).json({ message: "Add-on item is required" });

  const user = await prisma.user.findUnique({ where: { id: req.user.id } });
  if (user.walletBalance < price) return res.status(400).json({ message: "Wallet does not have enough balance" });

  const addon = await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: { walletBalance: { decrement: price } },
    });
    await tx.walletTransaction.create({
      data: { userId: user.id, amount: price, type: "DEBIT", reason: `Add-on · ${item}` },
    });
    return tx.addonOrder.create({
      data: {
        customerId: user.id,
        subscriptionId: existing.id,
        providerId: existing.providerId,
        date,
        item,
        price,
      },
    });
  });
  return res.status(201).json({ addon });
}

export async function listAddons(req, res) {
  const addons = await prisma.addonOrder.findMany({
    where: req.user.role === "PROVIDER"
      ? { provider: { userId: req.user.id } }
      : { customerId: req.user.id },
    orderBy: { date: "desc" },
  });
  return res.json({ addons });
}
