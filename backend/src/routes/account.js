import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  addAddress,
  addAllergy,
  listAddresses,
  listAllergies,
  listNotifications,
  listWallet,
  markNotificationsRead,
  removeAllergy,
  topUp,
} from "../controllers/accountController.js";
import { customerInsights } from "../controllers/insightsController.js";

export function accountRouter() {
  const router = Router();
  router.get("/addresses", requireAuth, asyncHandler(listAddresses));
  router.post("/addresses", requireAuth, requireRole("CUSTOMER"), asyncHandler(addAddress));
  router.get("/allergies", requireAuth, asyncHandler(listAllergies));
  router.post("/allergies", requireAuth, requireRole("CUSTOMER"), asyncHandler(addAllergy));
  router.delete("/allergies/:id", requireAuth, requireRole("CUSTOMER"), asyncHandler(removeAllergy));
  router.get("/wallet", requireAuth, asyncHandler(listWallet));
  router.post("/wallet/topup", requireAuth, requireRole("CUSTOMER"), asyncHandler(topUp));
  router.get("/notifications", requireAuth, asyncHandler(listNotifications));
  router.post("/notifications/read", requireAuth, asyncHandler(markNotificationsRead));
  router.get("/insights", requireAuth, requireRole("CUSTOMER"), asyncHandler(customerInsights));
  return router;
}
