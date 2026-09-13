import { prisma } from "../config/db.js";
import { mealTypesOverlap } from "../utils/subscriptionRules.js";

export async function activeLoad(providerId, mealType) {
  const rows = await prisma.subscription.findMany({
    where: { providerId, status: "ACTIVE" },
    select: { mealType: true },
  });
  return rows.filter((row) => mealTypesOverlap(row.mealType, mealType)).length;
}

export async function isAtCapacity(provider, mealType) {
  const slots = mealType === "BOTH" ? ["LUNCH", "DINNER"] : [mealType];
  for (const slot of slots) {
    const load = await activeLoad(provider.id, slot);
    const cap = slot === "DINNER" ? provider.dinnerCapacity : provider.lunchCapacity;
    if (load >= cap) return { full: true, slot, load, cap };
  }
  return { full: false };
}

export async function promoteWaitlist(providerId) {
  const provider = await prisma.providerProfile.findUnique({ where: { id: providerId } });
  if (!provider) return 0;
  const waiting = await prisma.waitlistEntry.findMany({
    where: { providerId, status: "WAITING" },
    orderBy: { createdAt: "asc" },
  });
  let promoted = 0;
  for (const entry of waiting) {
    const capacity = await isAtCapacity(provider, entry.mealType);
    if (capacity.full) continue;
    await prisma.waitlistEntry.update({ where: { id: entry.id }, data: { status: "PROMOTED" } });
    await prisma.notification.create({
      data: {
        userId: entry.customerId,
        title: "Waitlist slot opened",
        message: `${provider.businessName} has a ${entry.mealType.toLowerCase()} slot. Subscribe now to take it.`,
      },
    });
    promoted += 1;
  }
  return promoted;
}
