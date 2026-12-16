import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "../config/db.js";
import { signToken, SUSPENDED_MESSAGE } from "../middleware/auth.js";
import { publicUser } from "../utils/publicUser.js";

const STANDARD_ALLERGENS = ["Peanut", "Dairy", "Gluten", "Soy", "Shellfish"];
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function loginIdentifier(body = {}) {
  return String(body.identifier || body.email || body.userId || body.phone || "").trim();
}

function phoneDigits(value) {
  const digits = String(value || "").replace(/\D/g, "");
  if (digits.length >= 12 && digits.startsWith("91")) return digits.slice(-10);
  if (digits.length === 11 && digits.startsWith("0")) return digits.slice(-10);
  return digits;
}

async function findUserByLogin(raw) {
  const value = String(raw || "").trim();
  if (!value) return null;

  const or = [{ email: { equals: value.toLowerCase(), mode: "insensitive" } }];
  if (UUID_RE.test(value)) or.push({ id: value });

  const phone = phoneDigits(value);
  if (phone.length >= 10) {
    or.push({ phone: { endsWith: phone.slice(-10) } });
  }

  return prisma.user.findFirst({ where: { OR: or } });
}

function cleanAllergies(list) {
  const values = Array.isArray(list) ? list : [];
  return [...new Set(values.map((item) => String(item || "").replace(/ allergy$/i, "").trim()).filter(Boolean))];
}

export async function register(req, res) {
  const { name, email, password, phone, role = "CUSTOMER", allergies, allergyOnboarded, noneAllergies } = req.body || {};
  if (!name || !email || !password || !phone) {
    return res.status(400).json({ message: "Name, email, phone and password are required" });
  }
  if (!["CUSTOMER", "PROVIDER"].includes(role)) {
    return res.status(400).json({ message: "Role must be CUSTOMER or PROVIDER" });
  }
  if (role === "CUSTOMER" && !noneAllergies && !cleanAllergies(allergies).length) {
    return res.status(400).json({ message: "Tell us your food allergies, or confirm you have none" });
  }

  const existing = await prisma.user.findFirst({
    where: { OR: [{ email: email.toLowerCase() }, { phone }] },
  });
  if (existing) {
    return res.status(409).json({ message: "An account with this email or phone already exists" });
  }

  const chosen = cleanAllergies(allergies).filter((item) =>
    STANDARD_ALLERGENS.some((known) => known.toLowerCase() === item.toLowerCase()) || item.length > 1,
  );

  const user = await prisma.user.create({
    data: {
      name,
      email: email.toLowerCase(),
      phone,
      password: await bcrypt.hash(password, 10),
      role,
      walletBalance: 0,
      allergyOnboarded: role === "CUSTOMER",
      allergies:
        role === "CUSTOMER" && chosen.length
          ? { create: chosen.map((allergen) => ({ allergen, severity: "HIGH" })) }
          : undefined,
    },
    include: { allergies: true },
  });

  return res.status(201).json({ token: signToken(user), user: publicUser(user) });
}

export async function login(req, res) {
  const { password } = req.body || {};
  const user = await findUserByLogin(loginIdentifier(req.body));
  if (!user || !(await bcrypt.compare(password || "", user.password))) {
    return res.status(401).json({ message: "Invalid email, user ID, or password" });
  }
  if (user.suspendedAt) {
    return res.status(403).json({ message: SUSPENDED_MESSAGE, code: "SUSPENDED" });
  }
  return res.json({ token: signToken(user), user: publicUser(user) });
}

export async function me(req, res) {
  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    include: {
      addresses: { where: { deletedAt: null } },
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
  const user = await findUserByLogin(loginIdentifier(req.body));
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
