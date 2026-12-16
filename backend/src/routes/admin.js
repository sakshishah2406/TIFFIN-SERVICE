import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { adminBoard } from "../controllers/cronController.js";
import {
  getUserDetail,
  listUsers,
  runDailyAsAdmin,
  suspendUser,
  unsuspendUser,
} from "../controllers/adminController.js";

export function adminRouter() {
  const router = Router();
  router.use(requireAuth, requireRole("ADMIN"));
  router.get("/board", asyncHandler(adminBoard));
  router.get("/users", asyncHandler(listUsers));
  router.get("/users/:id", asyncHandler(getUserDetail));
  router.post("/users/:id/suspend", asyncHandler(suspendUser));
  router.post("/users/:id/unsuspend", asyncHandler(unsuspendUser));
  router.post("/run-daily", asyncHandler(runDailyAsAdmin));
  return router;
}
