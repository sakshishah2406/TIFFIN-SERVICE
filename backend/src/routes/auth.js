import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { forgotPassword, login, me, register, resetPassword, updateMe } from "../controllers/authController.js";

export function authRouter() {
  const router = Router();
  router.post("/register", asyncHandler(register));
  router.post("/login", asyncHandler(login));
  router.post("/forgot-password", asyncHandler(forgotPassword));
  router.post("/reset-password", asyncHandler(resetPassword));
  router.get("/me", requireAuth, asyncHandler(me));
  router.patch("/me", requireAuth, asyncHandler(updateMe));
  return router;
}
