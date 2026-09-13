// Validates cut-off rules for skip, pause, and temporary address modifications
export const validateCutoff = (req, res, next) => {
  const now = new Date();
  const currentHour = now.getHours();
  const targetMealType = req.body.mealType || "LUNCH";

  // Check if modification request is for today
  const targetDate = new Date(req.body.targetDate || req.body.skipDate || req.body.startDate || Date.now());
  const isToday = targetDate.toDateString() === now.toDateString();

  if (isToday) {
    if (targetMealType === "LUNCH" && currentHour >= 10) {
      return res.status(400).json({
        error: "Cutoff passed! Lunch adjustments close daily at 10:00 AM.",
      });
    }
    if (targetMealType === "DINNER" && currentHour >= 16) {
      return res.status(400).json({
        error: "Cutoff passed! Dinner adjustments close daily at 4:00 PM.",
      });
    }
    if (targetMealType === "BOTH") {
      if (currentHour >= 16) {
        return res.status(400).json({
          error: "Cutoff passed! Dinner adjustments close daily at 4:00 PM.",
        });
      }
      if (currentHour >= 10) {
        return res.status(400).json({
          error: "Cutoff passed! Lunch adjustments close daily at 10:00 AM.",
        });
      }
    }
  }

  next();
};
