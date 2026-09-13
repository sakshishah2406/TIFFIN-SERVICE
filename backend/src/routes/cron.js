import { Router } from "express";
import { requireAuth, requireCron, requireRole } from "../middleware/auth.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { adminBoard, runDaily } from "../controllers/cronController.js";

export function cronRouter() {
  const router = Router();
  router.post("/daily", requireCron, asyncHandler(runDaily));
  router.get("/admin", requireAuth, requireRole("ADMIN"), asyncHandler(adminBoard));
  return router;
}
