import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "../config/db.js";
import { signToken } from "../middleware/auth.js";
import { publicUser } from "../utils/publicUser.js";

export async function register(req, res) {
  const { name, email, password, phone, role = "CUSTOMER" } = req.body || {};
  if (!name || !email || !password || !phone) {
    return res.status(400).json({ message: "Name, email, phone and password are required" });
  }
  if (!["CUSTOMER", "PROVIDER"].includes(role)) {
    return res.status(400).json({ message: "Role must be CUSTOMER or PROVIDER" });
  }

  const existing = await prisma.user.findFirst({
    where: { OR: [{ email: email.toLowerCase() }, { phone }] },
  });
  if (existing) {
    return res.status(409).json({ message: "An account with this email or phone already exists" });
  }

  const user = await prisma.user.create({
    data: {
      name,
      email: email.toLowerCase(),
      phone,
      password: await bcrypt.hash(password, 10),
      role,
      walletBalance: role === "CUSTOMER" ? 500 : 0,
      walletLogs:
        role === "CUSTOMER"
          ? { create: { amount: 500, type: "CREDIT", reason: "Welcome wallet credit" } }
          : undefined,
    },
  });

  return res.status(201).json({ token: signToken(user), user: publicUser(user) });
}

export async function login(req, res) {
  const { email, password } = req.body || {};
  const user = await prisma.user.findUnique({ where: { email: (email || "").toLowerCase() } });
  if (!user || !(await bcrypt.compare(password || "", user.password))) {
    return res.status(401).json({ message: "Invalid email or password" });
  }
  return res.json({ token: signToken(user), user: publicUser(user) });
}

export async function me(req, res) {
  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    include: {
      addresses: true,
      allergies: true,
      provider: { include: { plans: true } },
    },
  });
  if (!user) return res.status(404).json({ message: "User not found" });

  const extras = {};
  if (user.role === "PROVIDER") extras.provider = user.provider;
  if (user.role === "CUSTOMER") {
    extras.addresses = user.addresses;
    extras.allergies = user.allergies;
  }
  return res.json({ user: publicUser(user), ...extras });
}

export async function updateMe(req, res) {
  const { name, phone, avatarUrl } = req.body || {};
  const user = await prisma.user.update({
    where: { id: req.user.id },
    data: {
      ...(name ? { name } : {}),
      ...(phone ? { phone } : {}),
      ...(avatarUrl !== undefined ? { avatarUrl } : {}),
    },
  });
  return res.json({ user: publicUser(user) });
}

export async function forgotPassword(req, res) {
  const email = String(req.body?.email || "").toLowerCase();
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return res.json({ message: "If that email exists, a reset code was created." });
  const token = crypto.randomBytes(16).toString("hex");
  await prisma.user.update({
    where: { id: user.id },
    data: { resetToken: token, resetTokenExpires: new Date(Date.now() + 30 * 60 * 1000) },
  });
  return res.json({
    message: "If that email exists, a reset code was created.",
    resetToken: token,
  });
}

export async function resetPassword(req, res) {
  const { token, password } = req.body || {};
  if (!token || !password) return res.status(400).json({ message: "Token and password are required" });
  const user = await prisma.user.findFirst({
    where: { resetToken: token, resetTokenExpires: { gt: new Date() } },
  });
  if (!user) return res.status(400).json({ message: "Reset link is invalid or expired" });
  await prisma.user.update({
    where: { id: user.id },
    data: {
      password: await bcrypt.hash(password, 10),
      resetToken: null,
      resetTokenExpires: null,
    },
  });
  return res.json({ message: "Password updated. Sign in with the new password." });
}
