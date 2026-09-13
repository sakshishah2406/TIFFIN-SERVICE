export function mealTypesOverlap(left, right) {
  if (!left || !right) return false;
  if (left === "BOTH" || right === "BOTH") return true;
  return left === right;
}

export function dateRangesOverlap(startA, endA, startB, endB) {
  return new Date(startA) <= new Date(endB) && new Date(startB) <= new Date(endA);
}

export const OUT_OF_AREA_FEE = 75;
