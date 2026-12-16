// Kitchen cutoffs are a business rule in India time, independent of where the server runs.
export const BUSINESS_TIME_ZONE = "Asia/Kolkata";
export const CUTOFF_HOUR = { LUNCH: 10, DINNER: 16 };

const dateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: BUSINESS_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const hourFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: BUSINESS_TIME_ZONE,
  hour: "2-digit",
  hourCycle: "h23",
});

/** Calendar date (YYYY-MM-DD) of an instant, as seen in India. */
export function businessDateKey(value = new Date()) {
  return dateFormatter.format(new Date(value));
}

/** Current hour (0-23) in India. */
export function businessHour(now = new Date()) {
  return Number(hourFormatter.format(now));
}

/** Date-only strings ("2026-12-16") name a calendar day; keep them as-is instead of shifting timezones. */
function targetDateKey(value) {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  return businessDateKey(value);
}

function slots(mealType) {
  return mealType === "BOTH" ? ["LUNCH", "DINNER"] : [mealType === "DINNER" ? "DINNER" : "LUNCH"];
}

/**
 * Whether changes for `mealType` on `targetDate` are locked.
 * Past days are always locked; today locks at 10:00 (lunch) / 16:00 (dinner) India time.
 * For BOTH, the earliest cutoff (lunch) applies.
 */
export function cutoffStatus(targetDate, mealType = "LUNCH", now = new Date()) {
  const target = targetDateKey(targetDate);
  const today = businessDateKey(now);

  if (target < today) {
    return { closed: true, message: "That date has already passed." };
  }
  if (target > today) return { closed: false };

  const hour = businessHour(now);
  for (const slot of slots(mealType)) {
    if (hour >= CUTOFF_HOUR[slot]) {
      const label = slot === "LUNCH" ? "Lunch adjustments close daily at 10:00 AM" : "Dinner adjustments close daily at 4:00 PM";
      return { closed: true, message: `Cutoff passed! ${label}.` };
    }
  }
  return { closed: false };
}

/** True if the given meal on the given day can still be changed or cancelled. */
export function isBeforeCutoff(targetDate, mealType, now = new Date()) {
  return !cutoffStatus(targetDate, mealType, now).closed;
}
