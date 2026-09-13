import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  assignSafeSubstitute,
  confirmDislike,
  listAllergyLogs,
  listDeliveries,
  submitDeliveryFeedback,
  updateDeliveryStatus,
} from "../controllers/deliveryController.js";

export function deliveriesRouter() {
  const router = Router();
  router.get("/", requireAuth, asyncHandler(listDeliveries));
  router.get("/allergy-logs", requireAuth, asyncHandler(listAllergyLogs));
  router.post("/:id/feedback", requireAuth, requireRole("CUSTOMER"), asyncHandler(submitDeliveryFeedback));
  router.post("/:id/confirm-dislike", requireAuth, requireRole("CUSTOMER"), asyncHandler(confirmDislike));
  router.post("/:id/substitute", requireAuth, requireRole("PROVIDER", "ADMIN"), asyncHandler(assignSafeSubstitute));
  router.patch("/:id/status", requireAuth, requireRole("PROVIDER", "ADMIN"), asyncHandler(updateDeliveryStatus));
  return router;
}
