export function buildCookingBreakdown(deliveries) {
  const breakdown = {
    totalMeals: deliveries.length,
    lunchCount: deliveries.filter((d) => d.mealType === "LUNCH").length,
    dinnerCount: deliveries.filter((d) => d.mealType === "DINNER").length,
    spiceLevels: { Mild: 0, Medium: 0, Spicy: 0 },
    foodPreference: { VEG: 0, JAIN: 0, NON_VEG: 0, VEGAN: 0 },
    substitutedCount: deliveries.filter(
      (d) => d.substitutedItems && Object.keys(d.substitutedItems).length > 0,
    ).length,
  };

  deliveries.forEach((d) => {
    const spice = d.subscription?.spicePreference || "Medium";
    if (breakdown.spiceLevels[spice] !== undefined) {
      breakdown.spiceLevels[spice] += 1;
    }
    const pref = d.subscription?.foodPreference || "VEG";
    if (breakdown.foodPreference[pref] !== undefined) {
      breakdown.foodPreference[pref] += 1;
    }
  });

  return breakdown;
}
