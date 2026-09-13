import { prisma } from "../config/db.js";

export const SKIP_CREDIT = 100;

export const COMMON_ALLERGENS = ["Peanut", "Dairy", "Gluten", "Soy", "Shellfish"];

const ALLERGEN_KEYWORDS = {
  peanut: ["peanut", "groundnut", "shengdana"],
  dairy: ["dairy", "milk", "curd", "yogurt", "yoghurt", "paneer", "ghee", "lassi", "butter", "cheese", "cream"],
  gluten: ["gluten", "wheat", "roti", "phulka", "paratha", "chapati", "chapathi", "naan", "bread", "atta"],
  soy: ["soy", "soya", "tofu"],
  shellfish: ["shrimp", "prawn", "crab", "lobster", "shellfish"],
};

const DEFAULT_SAFE_SUBS = {
  "peanut chutney": "Coconut chutney",
  curd: "Cucumber salad",
  yogurt: "Cucumber salad",
  lassi: "Nimbu pani",
  paneer: "Veg kurma",
  "aloo paratha": "Jeera rice",
};

export function normalizeAllergen(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/ allergy$/i, "")
    .trim();
}

export function itemContainsAllergen(item, allergen) {
  const text = String(item || "").toLowerCase();
  const key = normalizeAllergen(allergen);
  const keywords = ALLERGEN_KEYWORDS[key] || [key];
  return keywords.some((word) => text.includes(word));
}

export function itemContainsAnyAllergen(item, allergens) {
  return (allergens || []).find((allergen) => itemContainsAllergen(item, allergen)) || null;
}

export function isItemSafe(item, allergens) {
  return !itemContainsAnyAllergen(item, allergens);
}

export function resolveAllergyAction(item, allergens, menuSubstitutes = {}) {
  const allergen = itemContainsAnyAllergen(item, allergens);
  if (!allergen) return null;

  const candidates = [menuSubstitutes[item], DEFAULT_SAFE_SUBS[String(item).toLowerCase()]].filter(Boolean);
  const substitute = candidates.find((option) => isItemSafe(option, allergens));
  if (substitute) {
    return { action: "SUBSTITUTED", allergen, originalItem: item, substituteItem: substitute };
  }
  return { action: "SKIPPED", allergen, originalItem: item, substituteItem: null };
}

export function evaluateMenuSafety(menu, allergens) {
  const substitutions = {};
  const logs = [];
  let mustSkipMeal = false;

  for (const item of menu.items || []) {
    const result = resolveAllergyAction(item, allergens, menu.substitutes || {});
    if (!result) continue;
    logs.push(result);
    if (result.action === "SUBSTITUTED") substitutions[item] = result.substituteItem;
    if (result.action === "SKIPPED") mustSkipMeal = true;
  }

  return { substitutions, logs, mustSkipMeal };
}

export async function writeAllergyLogs({ customerId, providerId, deliveryId, date, logs }) {
  if (!logs.length) return;
  await prisma.allergySubstitutionLog.createMany({
    data: logs.map((row) => ({
      customerId,
      providerId,
      deliveryId: deliveryId || null,
      allergen: row.allergen,
      originalItem: row.originalItem,
      substituteItem: row.substituteItem,
      action: row.action,
      date,
    })),
  });
}

export async function creditAllergySkip(userId, date, mealType) {
  await prisma.$transaction([
    prisma.user.update({
      where: { id: userId },
      data: { walletBalance: { increment: SKIP_CREDIT } },
    }),
    prisma.walletTransaction.create({
      data: {
        userId,
        amount: SKIP_CREDIT,
        type: "CREDIT",
        reason: `Allergy skip credit · ${mealType} · ${date.toISOString().slice(0, 10)}`,
      },
    }),
  ]);
}
