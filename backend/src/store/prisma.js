import { runDailyDeliveryGeneration } from "../services/deliveryEngine.js";

export async function createPrismaStore() {
  return {
    mode: "prisma",
    async runDailyCron() {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      return runDailyDeliveryGeneration(tomorrow);
    },
  };
}
