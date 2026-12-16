import { prisma } from "../config/db.js";
import { publicUser } from "../utils/publicUser.js";
import { runDaily } from "./cronController.js";

const ROLES = ["CUSTOMER", "PROVIDER", "ADMIN"];
const LIVE = ["ACTIVE", "PAUSED"];

/**
 * GET /api/admin/users?q=&role=&status=&page=&pageSize=
 * q matches name, email or phone. status is "active" or "suspended".
 */
export async function listUsers(req, res) {
  const q = String(req.query.q || "").trim();
  const role = String(req.query.role || "").toUpperCase();
  const status = String(req.query.status || "").toLowerCase();
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const pageSize = Math.min(100, Math.max(1, Number.parseInt(req.query.pageSize, 10) || 20));

  const where = {};
  if (ROLES.includes(role)) where.role = role;
  if (status === "suspended") where.suspendedAt = { not: null };
  if (status === "active") where.suspendedAt = null;
  if (q) {
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { email: { contains: q, mode: "insensitive" } },
      { phone: { contains: q } },
    ];
  }

  const [rows, total, roleCounts, suspended] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        provider: { select: { id: true, businessName: true, isApproved: true, isOperating: true } },
        subscriptions: { select: { status: true } },
      },
    }),
    prisma.user.count({ where }),
    prisma.user.groupBy({ by: ["role"], _count: { _all: true } }),
    prisma.user.count({ where: { suspendedAt: { not: null } } }),
  ]);

  const byRole = Object.fromEntries(roleCounts.map((row) => [row.role, row._count._all]));
  return res.json({
    users: rows.map(({ subscriptions, provider, ...user }) => ({
      ...publicUser(user),
      kitchen: provider,
      livePlans: subscriptions.filter((row) => LIVE.includes(row.status)).length,
      totalPlans: subscriptions.length,
    })),
    total,
    page,
    pageSize,
    counts: {
      all: Object.values(byRole).reduce((sum, n) => sum + n, 0),
      customers: byRole.CUSTOMER || 0,
      providers: byRole.PROVIDER || 0,
      admins: byRole.ADMIN || 0,
      suspended,
    },
  });
}

/** GET /api/admin/users/:id — everything an admin needs to look into one account. */
export async function getUserDetail(req, res) {
  const user = await prisma.user.findUnique({
    where: { id: req.params.id },
    include: {
      addresses: { where: { deletedAt: null }, orderBy: [{ isDefault: "desc" }, { label: "asc" }] },
      allergies: true,
      subscriptions: {
        include: { provider: { select: { id: true, businessName: true } } },
        orderBy: { startDate: "desc" },
      },
      walletLogs: { orderBy: { createdAt: "desc" }, take: 20 },
      complaints: {
        include: { delivery: { select: { deliveryDate: true, mealType: true } } },
        orderBy: { createdAt: "desc" },
        take: 10,
      },
      provider: {
        include: {
          plans: true,
          subscriptions: { where: { status: { in: LIVE } }, select: { id: true } },
        },
      },
    },
  });
  if (!user) return res.status(404).json({ message: "User not found" });

  const { provider, ...rest } = user;
  return res.json({
    user: publicUser(rest),
    kitchen: provider
      ? {
          id: provider.id,
          businessName: provider.businessName,
          isApproved: provider.isApproved,
          isOperating: provider.isOperating,
          rating: provider.rating,
          pincodesServed: provider.pincodesServed,
          plans: provider.plans,
          liveSubscribers: provider.subscriptions.length,
        }
      : null,
  });
}

async function loadTarget(req, res) {
  const target = await prisma.user.findUnique({ where: { id: req.params.id } });
  if (!target) {
    res.status(404).json({ message: "User not found" });
    return null;
  }
  if (target.role === "ADMIN") {
    res.status(400).json({ message: "Admin accounts can't be suspended here" });
    return null;
  }
  return target;
}

/**
 * POST /api/admin/users/:id/suspend { reason }
 * Blocks sign-in and every existing session; a provider's kitchen is hidden from customers.
 * Live plans and deliveries are left as they are; use Shut down to stop a kitchen's service.
 */
export async function suspendUser(req, res) {
  const target = await loadTarget(req, res);
  if (!target) return undefined;
  const reason = String(req.body?.reason || "").trim().slice(0, 300);
  if (!reason) return res.status(400).json({ message: "Give a reason for the suspension" });
  if (target.suspendedAt) return res.status(400).json({ message: "This account is already suspended" });

  const user = await prisma.user.update({
    where: { id: target.id },
    data: { suspendedAt: new Date(), suspendedReason: reason },
  });
  return res.json({ user: publicUser(user) });
}

/** POST /api/admin/users/:id/unsuspend */
export async function unsuspendUser(req, res) {
  const target = await loadTarget(req, res);
  if (!target) return undefined;
  if (!target.suspendedAt) return res.status(400).json({ message: "This account isn't suspended" });

  const user = await prisma.user.update({
    where: { id: target.id },
    data: { suspendedAt: null, suspendedReason: null },
  });
  await prisma.notification.create({
    data: { userId: user.id, title: "Account restored", message: "Your Dabba account is active again." },
  });
  return res.json({ user: publicUser(user) });
}

/** POST /api/admin/run-daily — the nightly job, started by a signed-in admin (no cron secret in the browser). */
export async function runDailyAsAdmin(req, res) {
  return runDaily(req, res);
}
