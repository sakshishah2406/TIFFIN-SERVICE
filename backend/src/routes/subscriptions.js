import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { validateCutoff } from "../middleware/validateCutoffMiddleware.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  cancelSubscription,
  changeDeliveryAddress,
  createAddon,
  createSubscription,
  extendPause,
  listAddons,
  listSubscriptions,
  pauseSubscription,
  renewSubscription,
  resumeSubscription,
  skipSubscription,
  updateSubscription,
} from "../controllers/subscriptionController.js";

export function subscriptionsRouter() {
  const router = Router();
  router.get("/", requireAuth, asyncHandler(listSubscriptions));
  router.post("/", requireAuth, requireRole("CUSTOMER"), asyncHandler(createSubscription));
  router.patch("/:id", requireAuth, requireRole("CUSTOMER"), asyncHandler(updateSubscription));
  router.post("/:id/skip", requireAuth, requireRole("CUSTOMER"), validateCutoff, asyncHandler(skipSubscription));
  router.post("/:id/pause", requireAuth, requireRole("CUSTOMER"), validateCutoff, asyncHandler(pauseSubscription));
  router.post("/:id/pause/extend", requireAuth, requireRole("CUSTOMER"), asyncHandler(extendPause));
  router.post("/:id/resume", requireAuth, requireRole("CUSTOMER"), asyncHandler(resumeSubscription));
  router.post("/:id/cancel", requireAuth, requireRole("CUSTOMER"), asyncHandler(cancelSubscription));
  router.post("/:id/renew", requireAuth, requireRole("CUSTOMER"), asyncHandler(renewSubscription));
  router.get("/addons", requireAuth, asyncHandler(listAddons));
  router.post("/:id/addons", requireAuth, requireRole("CUSTOMER"), validateCutoff, asyncHandler(createAddon));
  router.post("/:id/address", requireAuth, requireRole("CUSTOMER"), validateCutoff, asyncHandler(changeDeliveryAddress));
  return router;
}
