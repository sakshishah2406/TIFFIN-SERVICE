import { prisma } from "../config/db.js";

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

export async function addHoliday(req, res) {
  const provider = await requireProvider(req.user.id);
  const holiday = await prisma.providerHoliday.create({
    data: {
      providerId: provider.id,
      date: new Date(req.body.date),
      reason: req.body.reason,
    },
  });
  return res.status(201).json({ holiday });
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
