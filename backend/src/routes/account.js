import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  addAddress,
  addAllergy,
  confirmAllergies,
  listAddresses,
  listAllergies,
  listNotifications,
  listWallet,
  markNotificationsRead,
  removeAddress,
  removeAllergy,
  updateAddress,
  topUp,
} from "../controllers/accountController.js";
import { customerInsights } from "../controllers/insightsController.js";

export function accountRouter() {
  const router = Router();
  router.get("/addresses", requireAuth, asyncHandler(listAddresses));
  router.post("/addresses", requireAuth, requireRole("CUSTOMER"), asyncHandler(addAddress));
  router.patch("/addresses/:id", requireAuth, requireRole("CUSTOMER"), asyncHandler(updateAddress));
  router.delete("/addresses/:id", requireAuth, requireRole("CUSTOMER"), asyncHandler(removeAddress));
  router.get("/allergies", requireAuth, asyncHandler(listAllergies));
  router.post("/allergies", requireAuth, requireRole("CUSTOMER"), asyncHandler(addAllergy));
  router.post("/allergies/onboard", requireAuth, requireRole("CUSTOMER"), asyncHandler(confirmAllergies));
  router.delete("/allergies/:id", requireAuth, requireRole("CUSTOMER"), asyncHandler(removeAllergy));
  router.get("/wallet", requireAuth, asyncHandler(listWallet));
  router.post("/wallet/topup", requireAuth, requireRole("CUSTOMER"), asyncHandler(topUp));
  router.get("/notifications", requireAuth, asyncHandler(listNotifications));
  router.post("/notifications/read", requireAuth, asyncHandler(markNotificationsRead));
  router.get("/insights", requireAuth, requireRole("CUSTOMER"), asyncHandler(customerInsights));
  return router;
}
