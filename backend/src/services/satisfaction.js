import { prisma } from "../config/db.js";
import { addDays, endOfDay, startOfDay } from "../utils/dates.js";

export async function mealSatisfactionScore(providerId, windowDays = 30) {
  const from = addDays(new Date(), -windowDays);
  const deliveries = await prisma.delivery.findMany({
    where: {
      subscription: { providerId },
      deliveryDate: { gte: from },
    },
    include: {
      complaints: true,
      feedback: true,
      subscription: { include: { skips: true } },
    },
  });

  const scored = deliveries.filter((row) => ["DELIVERED", "SKIPPED", "CANCELLED", "OUT_FOR_DELIVERY", "SCHEDULED"].includes(row.status));
  const delivered = scored.filter((row) => row.status === "DELIVERED");
  const eligible = scored.filter((row) => row.status !== "SCHEDULED" || startOfDay(row.deliveryDate) < startOfDay());

  const deliveredRate = eligible.length ? delivered.length / eligible.length : 0;
  const noComplaintRate = delivered.length
    ? delivered.filter((row) => row.complaints.length === 0).length / delivered.length
    : 0;
  const noNextDaySkipRate = delivered.length
    ? delivered.filter((row) => {
        const next = addDays(row.deliveryDate, 1);
        return !row.subscription.skips.some(
          (skip) => startOfDay(skip.skipDate).getTime() === next.getTime(),
        );
      }).length / delivered.length
    : 0;
  const feedback = scored.filter((row) => row.feedback);
  const positiveRate = feedback.length
    ? feedback.filter((row) => row.feedback.tone === "POSITIVE").length / feedback.length
    : delivered.length
      ? noComplaintRate
      : 0;

  const score = Math.round(
    deliveredRate * 40 + noComplaintRate * 25 + noNextDaySkipRate * 20 + positiveRate * 15,
  );

  return {
    score,
    sampleSize: scored.length,
    delivered: delivered.length,
    rates: {
      delivered: Number(deliveredRate.toFixed(2)),
      noComplaint: Number(noComplaintRate.toFixed(2)),
      noSkipNextDay: Number(noNextDaySkipRate.toFixed(2)),
      positiveFeedback: Number(positiveRate.toFixed(2)),
    },
    windowDays,
    asOf: endOfDay().toISOString(),
  };
}
