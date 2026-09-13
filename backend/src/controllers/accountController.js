import { prisma } from "../config/db.js";

export async function listAddresses(req, res) {
  const addresses = await prisma.address.findMany({ where: { userId: req.user.id } });
  return res.json({ addresses });
}

export async function addAddress(req, res) {
  if (req.body.isDefault) {
    await prisma.address.updateMany({
      where: { userId: req.user.id },
      data: { isDefault: false },
    });
  }
  const address = await prisma.address.create({
    data: {
      userId: req.user.id,
      label: req.body.label,
      building: req.body.building,
      street: req.body.street,
      area: req.body.area,
      city: req.body.city,
      pincode: req.body.pincode,
      landmark: req.body.landmark || null,
      isDefault: Boolean(req.body.isDefault),
    },
  });
  return res.status(201).json({ address });
}

export async function listAllergies(req, res) {
  const allergies = await prisma.allergy.findMany({ where: { userId: req.user.id } });
  return res.json({ allergies });
}

export async function addAllergy(req, res) {
  const allergen = String(req.body?.allergen || "").replace(/ allergy$/i, "").trim();
  if (!allergen) return res.status(400).json({ message: "Allergen is required" });
  const existing = await prisma.allergy.findFirst({
    where: { userId: req.user.id, allergen: { equals: allergen, mode: "insensitive" } },
  });
  if (existing) return res.status(409).json({ message: "That allergy is already on your profile" });
  const allergy = await prisma.allergy.create({
    data: { userId: req.user.id, allergen, severity: req.body?.severity || "HIGH" },
  });
  return res.status(201).json({ allergy });
}

export async function removeAllergy(req, res) {
  await prisma.allergy.deleteMany({ where: { id: req.params.id, userId: req.user.id } });
  return res.status(204).end();
}

export async function listWallet(req, res) {
  const [user, logs] = await Promise.all([
    prisma.user.findUnique({ where: { id: req.user.id } }),
    prisma.walletTransaction.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  return res.json({ balance: user?.walletBalance || 0, logs });
}

export async function topUp(req, res) {
  const credit = Number(req.body?.amount);
  if (!credit || credit <= 0) return res.status(400).json({ message: "Invalid top-up" });

  const [user, log] = await prisma.$transaction([
    prisma.user.update({
      where: { id: req.user.id },
      data: { walletBalance: { increment: credit } },
    }),
    prisma.walletTransaction.create({
      data: {
        userId: req.user.id,
        amount: credit,
        type: "CREDIT",
        reason: "Wallet top-up",
      },
    }),
  ]);
  return res.status(201).json({ balance: user.walletBalance, log });
}

export async function listNotifications(req, res) {
  const notifications = await prisma.notification.findMany({
    where: { userId: req.user.id },
    orderBy: { createdAt: "desc" },
  });
  return res.json({ notifications });
}

export async function markNotificationsRead(req, res) {
  await prisma.notification.updateMany({
    where: { userId: req.user.id },
    data: { isRead: true },
  });
  return res.json({ ok: true });
}
