import jwt from "jsonwebtoken";
import { prisma } from "../config/db.js";

export function signToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: "7d" },
  );
}

export const SUSPENDED_MESSAGE = "This account is suspended. Contact Dabba support if you think this is a mistake.";

export async function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({ message: "Sign in to continue" });
  }
  let claims;
  try {
    claims = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ message: "Session expired. Please sign in again." });
  }

  // Tokens live 7 days, so check the account on every request: suspension and role changes apply at once.
  const account = await prisma.user.findUnique({
    where: { id: claims.id },
    select: { id: true, email: true, role: true, suspendedAt: true },
  });
  if (!account) return res.status(401).json({ message: "Session expired. Please sign in again." });
  if (account.suspendedAt) return res.status(403).json({ message: SUSPENDED_MESSAGE, code: "SUSPENDED" });

  req.user = { ...claims, id: account.id, email: account.email, role: account.role };
  return next();
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user?.role)) {
      return res.status(403).json({ message: "You do not have access to this desk" });
    }
    return next();
  };
}

export function requireCron(req, res, next) {
  const secret = req.get("x-cron-secret") || req.query.secret;
  if (!secret || secret !== process.env.CRON_SECRET) {
    return res.status(401).json({ message: "Invalid cron secret" });
  }
  return next();
}

// Single source of truth for what user data may leave the server.
export { publicUser } from "../utils/publicUser.js";
