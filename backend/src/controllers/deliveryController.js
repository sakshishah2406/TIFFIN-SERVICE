import { prisma } from "../config/db.js";
import { publicUser } from "../utils/publicUser.js";
import { recordSignals } from "../services/preferenceLearning.js";
import { creditAllergySkip, SKIP_CREDIT, writeAllergyLogs } from "../services/allergySafety.js";

export async function listDeliveries(req, res) {
  const where =
    req.user.role === "ADMIN"
      ? {}
      : req.user.role === "PROVIDER"
        ? { subscription: { provider: { userId: req.user.id } } }
        : { subscription: { customerId: req.user.id } };

  const deliveries = await prisma.delivery.findMany({
    where,
    include: {
      address: true,
      feedback: true,
      subscription: {
        include: {
          customer: true,
          provider: true,
        },
      },
    },
    orderBy: { deliveryDate: "desc" },
  });

  return res.json({
    deliveries: deliveries.map((row) => ({
      ...row,
      subscription: {
        ...row.subscription,
        customer: publicUser(row.subscription.customer),
      },
    })),
  });
}

export async function submitDeliveryFeedback(req, res) {
  const tone = String(req.body?.tone || "").toUpperCase();
  if (!["POSITIVE", "NEUTRAL", "NEGATIVE"].includes(tone)) {
    return res.status(400).json({ message: "Feedback must be POSITIVE, NEUTRAL, or NEGATIVE" });
  }

  const delivery = await prisma.delivery.findFirst({
    where: { id: req.params.id, subscription: { customerId: req.user.id } },
    include: { subscription: true },
  });
  if (!delivery) return res.status(404).json({ message: "Delivery not found" });

  const feedback = await prisma.deliveryFeedback.upsert({
    where: { deliveryId: delivery.id },
    create: {
      deliveryId: delivery.id,
      customerId: req.user.id,
      tone,
      stars: Number(req.body?.stars || (tone === "NEGATIVE" ? 2 : 5)),
      comment: req.body?.comment || null,
    },
    update: {
      tone,
      stars: Number(req.body?.stars || (tone === "NEGATIVE" ? 2 : 5)),
      comment: req.body?.comment || null,
    },
  });

  if (tone === "POSITIVE") {
    const dayStart = new Date(delivery.deliveryDate);
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(delivery.deliveryDate);
    dayEnd.setHours(23, 59, 59, 999);
    const menu = await prisma.weeklyMenu.findFirst({
      where: {
        providerId: delivery.subscription.providerId,
        mealType: delivery.mealType,
        date: { gte: dayStart, lte: dayEnd },
      },
    });
    await recordSignals({
      customerId: req.user.id,
      providerId: delivery.subscription.providerId,
      items: menu?.items || [],
      type: "ACCEPTED",
      sourceDate: delivery.deliveryDate,
    });
  }

  return res.json({ feedback });
}

export async function confirmDislike(req, res) {
  const delivery = await prisma.delivery.findFirst({
    where: { id: req.params.id, subscription: { customerId: req.user.id } },
  });
  if (!delivery) return res.status(404).json({ message: "Delivery not found" });
  const updated = await prisma.delivery.update({
    where: { id: delivery.id },
    data: { isConflict: false, notes: "Customer confirmed disliked item" },
  });
  return res.json({ delivery: updated });
}

export async function assignSafeSubstitute(req, res) {
  const { originalItem, substituteItem, unavailable } = req.body || {};
  const delivery = await prisma.delivery.findFirst({
    where: { id: req.params.id },
    include: { subscription: { include: { provider: true, customer: { include: { allergies: true } } } } },
  });
  if (!delivery) return res.status(404).json({ message: "Delivery not found" });
  if (req.user.role === "PROVIDER" && delivery.subscription.provider.userId !== req.user.id) {
    return res.status(403).json({ message: "Not your kitchen" });
  }

  if (unavailable) {
    await prisma.delivery.update({
      where: { id: delivery.id },
      data: { status: "SKIPPED", notes: "Marked unavailable after allergy review" },
    });
    await creditAllergySkip(delivery.subscription.customerId, delivery.deliveryDate, delivery.mealType, delivery.subscriptionId);
    await writeAllergyLogs({
      customerId: delivery.subscription.customerId,
      providerId: delivery.subscription.providerId,
      deliveryId: delivery.id,
      date: delivery.deliveryDate,
      logs: [{ action: "SKIPPED", allergen: "manual", originalItem: originalItem || "meal", substituteItem: null }],
    });
    await prisma.notification.create({
      data: {
        userId: delivery.subscription.customerId,
        title: "Meal skipped for allergy safety",
        message: `Your kitchen could not offer a safe substitute. ₹${SKIP_CREDIT} was credited.`,
      },
    });
    return res.json({ skipped: true });
  }

  const substitutions = { ...(delivery.substitutedItems || {}), [originalItem]: substituteItem };
  const updated = await prisma.delivery.update({
    where: { id: delivery.id },
    data: { substitutedItems: substitutions, notes: `Kitchen assigned ${substituteItem}` },
  });
  await prisma.allergySubstitutionLog.updateMany({
    where: { deliveryId: delivery.id, originalItem },
    data: { substituteItem, action: "SUBSTITUTED", providerConfirmed: true },
  });
  await prisma.notification.create({
    data: {
      userId: delivery.subscription.customerId,
      title: "Allergy substitution applied",
      message: `${originalItem} was replaced with ${substituteItem}.`,
    },
  });
  return res.json({ delivery: updated });
}

export async function listAllergyLogs(req, res) {
  const where =
    req.user.role === "ADMIN"
      ? {}
      : req.user.role === "PROVIDER"
        ? { provider: { userId: req.user.id } }
        : { customerId: req.user.id };
  const logs = await prisma.allergySubstitutionLog.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return res.json({ logs });
}

export async function updateDeliveryStatus(req, res) {
  const allowed = ["PREPARING", "OUT_FOR_DELIVERY", "DELIVERED", "MISSED", "CANCELLED"];
  const status = req.body?.status;
  if (!allowed.includes(status)) return res.status(400).json({ message: "Invalid delivery status" });

  const delivery = await prisma.delivery.findFirst({
    where: { id: req.params.id },
    include: { subscription: { include: { provider: true } } },
  });
  if (!delivery) return res.status(404).json({ message: "Delivery not found" });
  if (req.user.role === "PROVIDER" && delivery.subscription.provider.userId !== req.user.id) {
    return res.status(403).json({ message: "Not your kitchen" });
  }

  const updated = await prisma.delivery.update({
    where: { id: delivery.id },
    data: {
      status,
      photoUrl: req.body?.photoUrl || delivery.photoUrl,
      notes: req.body?.notes || delivery.notes,
    },
  });

  if (status === "OUT_FOR_DELIVERY" || status === "DELIVERED") {
    await prisma.notification.create({
      data: {
        userId: delivery.subscription.customerId,
        title: status === "DELIVERED" ? "Delivery completed" : "Out for delivery",
        message: status === "DELIVERED"
          ? "Your dabba was marked delivered."
          : "Your dabba is out for delivery.",
      },
    });
  }
  return res.json({ delivery: updated });
}
