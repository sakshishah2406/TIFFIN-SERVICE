import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  assertOwnKitchen,
  createPlan,
  createProvider,
  getProvider,
  kitchenBoard,
  listProviders,
  setProviderApproval,
  shutdownProvider,
  upsertReview,
} from "../controllers/providerController.js";
import { enrichCookingPlanner, providerInsights } from "../controllers/insightsController.js";
import { addHoliday, createBroadcast, removeHoliday, upsertMenu } from "../controllers/menuController.js";

export function providersRouter() {
  const router = Router();

  router.get("/", asyncHandler(listProviders));
  router.get("/me/planner", requireAuth, requireRole("PROVIDER"), asyncHandler(enrichCookingPlanner));
  router.get("/me/insights", requireAuth, requireRole("PROVIDER"), asyncHandler(providerInsights));
  router.get("/:providerId/cooking-planner", requireAuth, requireRole("PROVIDER", "ADMIN"), assertOwnKitchen, asyncHandler(enrichCookingPlanner));
  router.get("/:providerId/planner", requireAuth, requireRole("PROVIDER", "ADMIN"), assertOwnKitchen, asyncHandler(enrichCookingPlanner));
  router.get("/me/kitchen", requireAuth, requireRole("PROVIDER"), asyncHandler(kitchenBoard));
  router.post("/", requireAuth, requireRole("PROVIDER"), asyncHandler(createProvider));
  router.post("/me/plans", requireAuth, requireRole("PROVIDER"), asyncHandler(createPlan));
  router.post("/me/menus", requireAuth, requireRole("PROVIDER"), asyncHandler(upsertMenu));
  router.post("/me/holidays", requireAuth, requireRole("PROVIDER"), asyncHandler(addHoliday));
  router.delete("/me/holidays/:id", requireAuth, requireRole("PROVIDER"), asyncHandler(removeHoliday));
  router.post("/me/broadcasts", requireAuth, requireRole("PROVIDER"), asyncHandler(createBroadcast));
  router.patch("/:id/approval", requireAuth, requireRole("ADMIN"), asyncHandler(setProviderApproval));
  router.post("/:id/shutdown", requireAuth, requireRole("ADMIN"), asyncHandler(shutdownProvider));
  router.post("/:id/reviews", requireAuth, requireRole("CUSTOMER"), asyncHandler(upsertReview));
  router.get("/:id", asyncHandler(getProvider));
  return router;
}
