import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { createComplaint, listComplaints, resolveComplaint, updateComplaintStatus } from "../controllers/complaintController.js";

export function complaintsRouter() {
  const router = Router();
  router.get("/", requireAuth, asyncHandler(listComplaints));
  router.post("/", requireAuth, requireRole("CUSTOMER"), asyncHandler(createComplaint));
  router.post("/:id/resolve", requireAuth, requireRole("ADMIN", "PROVIDER"), asyncHandler(resolveComplaint));
  router.post("/:id/status/:status", requireAuth, requireRole("ADMIN", "PROVIDER"), asyncHandler(updateComplaintStatus));
  return router;
}
