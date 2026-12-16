import { cutoffStatus } from "../utils/cutoff.js";

// Validates cut-off rules for skip, pause, add-on, and temporary address modifications.
// Cutoffs are evaluated in India time (Asia/Kolkata), regardless of the server's timezone.
export const validateCutoff = (req, res, next) => {
  const targetMealType = req.body?.mealType || "LUNCH";
  const targetDate = req.body?.targetDate || req.body?.skipDate || req.body?.startDate || req.body?.date || Date.now();

  const status = cutoffStatus(targetDate, targetMealType);
  if (status.closed) {
    return res.status(400).json({ error: status.message, message: status.message });
  }
  next();
};
