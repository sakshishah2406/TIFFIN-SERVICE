import { prisma } from "../config/db.js";

/** Kitchens on the customer's live plans that don't deliver to this pincode. */
async function kitchensNotServing(userId, pincode) {
  const subs = await prisma.subscription.findMany({
    where: { customerId: userId, status: { in: ["ACTIVE", "PAUSED"] } },
    select: { provider: { select: { businessName: true, pincodesServed: true } } },
  });
  return [...new Set(subs.filter((row) => !row.provider.pincodesServed.includes(pincode)).map((row) => row.provider.businessName))];
}

async function defaultAddressWarning(userId, address) {
  if (!address.isDefault) return null;
  const kitchens = await kitchensNotServing(userId, address.pincode);
  if (!kitchens.length) return null;
  return `${kitchens.join(", ")} ${kitchens.length === 1 ? "doesn't" : "don't"} deliver to ${address.pincode}. Daily dabbas will be skipped while this is your default address. Pick a served address as default, or use "Send today to" for one-off days.`;
}

export async function listAddresses(req, res) {
  const addresses = await prisma.address.findMany({
    where: { userId: req.user.id, deletedAt: null },
    orderBy: [{ isDefault: "desc" }, { label: "asc" }],
  });
  return res.json({ addresses });
}

export async function addAddress(req, res) {
  if (req.body.isDefault) {
    await prisma.address.updateMany({
      where: { userId: req.user.id, deletedAt: null },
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
  return res.status(201).json({ address, warning: await defaultAddressWarning(req.user.id, address) });
}

export async function updateAddress(req, res) {
  const existing = await prisma.address.findFirst({
    where: { id: req.params.id, userId: req.user.id, deletedAt: null },
  });
  if (!existing) return res.status(404).json({ message: "Address not found" });

  const label = String(req.body.label || "").trim();
  const building = String(req.body.building || "").trim();
  const street = String(req.body.street || "").trim();
  const area = String(req.body.area || "").trim();
  const city = String(req.body.city || "").trim();
  const pincode = String(req.body.pincode || "").trim();
  if (!label || !building || !street || !area || !city || !pincode) {
    return res.status(400).json({ message: "Fill every address field" });
  }

  const wantDefault = req.body.isDefault === undefined ? existing.isDefault : Boolean(req.body.isDefault);
  let isDefault = wantDefault;
  if (wantDefault) {
    await prisma.address.updateMany({
      where: { userId: req.user.id, deletedAt: null, id: { not: existing.id } },
      data: { isDefault: false },
    });
  } else {
    const other = await prisma.address.findFirst({
      where: { userId: req.user.id, deletedAt: null, id: { not: existing.id } },
    });
    if (other && existing.isDefault) {
      await prisma.address.update({ where: { id: other.id }, data: { isDefault: true } });
    } else {
      isDefault = true;
    }
  }

  const address = await prisma.address.update({
    where: { id: existing.id },
    data: {
      label,
      building,
      street,
      area,
      city,
      pincode,
      landmark: req.body.landmark ? String(req.body.landmark).trim() : null,
      isDefault,
    },
  });
  return res.json({ address, warning: await defaultAddressWarning(req.user.id, address) });
}

const OPEN_DELIVERY = ["SCHEDULED", "PREPARING", "OUT_FOR_DELIVERY"];

export async function removeAddress(req, res) {
  const address = await prisma.address.findFirst({
    where: { id: req.params.id, userId: req.user.id, deletedAt: null },
  });
  if (!address) return res.status(404).json({ message: "Address not found" });

  const [openDeliveries, others] = await Promise.all([
    prisma.delivery.findMany({
      where: { addressId: address.id, status: { in: OPEN_DELIVERY } },
      select: { id: true },
    }),
    prisma.address.findMany({
      where: { userId: req.user.id, deletedAt: null, id: { not: address.id } },
    }),
  ]);

  if (openDeliveries.length && !others.length) {
    return res.status(400).json({
      message: "This is your only address and it still has scheduled dabbas. Add another address first.",
    });
  }

  const fallback = others.find((row) => row.isDefault) || others[0];
  if (openDeliveries.length && fallback) {
    await prisma.delivery.updateMany({
      where: { id: { in: openDeliveries.map((row) => row.id) } },
      data: { addressId: fallback.id },
    });
  }

  if (address.isDefault && fallback) {
    await prisma.address.update({
      where: { id: fallback.id },
      data: { isDefault: true },
    });
  }

  const leftover = await prisma.delivery.count({ where: { addressId: address.id } });
  if (leftover) {
    await prisma.address.update({
      where: { id: address.id },
      data: { deletedAt: new Date(), isDefault: false },
    });
  } else {
    await prisma.address.delete({ where: { id: address.id } });
  }

  return res.status(204).end();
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

const PAYMENT_METHODS = {
  GPAY: "GPay",
  PAYTM: "Paytm",
  PHONEPE: "PhonePe",
  UPI: "UPI",
  CARD: "Card",
};

export async function topUp(req, res) {
  const credit = Number(req.body?.amount);
  const method = PAYMENT_METHODS[String(req.body?.method || "").toUpperCase()];
  if (!credit || credit <= 0) return res.status(400).json({ message: "Invalid top-up" });
  if (!method) return res.status(400).json({ message: "Choose GPay, Paytm, PhonePe, UPI, or Card" });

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
        reason: `Wallet top-up · ${method}`,
      },
    }),
  ]);
  return res.status(201).json({ balance: user.walletBalance, log, method });
}

export async function confirmAllergies(req, res) {
  const values = Array.isArray(req.body?.allergies) ? req.body.allergies : [];
  const chosen = [...new Set(values.map((item) => String(item || "").replace(/ allergy$/i, "").trim()).filter(Boolean))];

  await prisma.allergy.deleteMany({ where: { userId: req.user.id } });
  if (chosen.length) {
    await prisma.allergy.createMany({
      data: chosen.map((allergen) => ({ userId: req.user.id, allergen, severity: "HIGH" })),
    });
  }
  const user = await prisma.user.update({
    where: { id: req.user.id },
    data: { allergyOnboarded: true },
    include: { allergies: true },
  });
  return res.json({ user, allergies: user.allergies });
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
