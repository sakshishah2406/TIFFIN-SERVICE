import { prisma } from "../config/db.js";
import { addDays, startOfDay } from "../utils/dates.js";
import { promoteWaitlist } from "./capacity.js";

export async function sendPauseResumeReminders() {
  const tomorrow = addDays(new Date(), 1);
  const pauses = await prisma.subscriptionPause.findMany({
    where: {
      endDate: { gte: startOfDay(tomorrow), lt: addDays(tomorrow, 1) },
      subscription: { status: "PAUSED" },
    },
    include: { subscription: { include: { provider: true } } },
  });
  let sent = 0;
  for (const pause of pauses) {
    await prisma.notification.create({
      data: {
        userId: pause.subscription.customerId,
        title: "Pause ending tomorrow",
        message: `${pause.subscription.provider.businessName} will auto-resume tomorrow. Deliveries start again unless you extend the pause.`,
      },
    });
    sent += 1;
  }
  return sent;
}

export async function autoResumePausedSubscriptions() {
  const today = startOfDay();
  const due = await prisma.subscriptionPause.findMany({
    where: { endDate: { lt: today }, subscription: { status: "PAUSED" } },
    include: { subscription: true },
  });
  for (const pause of due) {
    await prisma.subscription.update({
      where: { id: pause.subscriptionId },
      data: { status: "ACTIVE" },
    });
    await prisma.notification.create({
      data: {
        userId: pause.subscription.customerId,
        title: "Subscription resumed",
        message: "Your pause ended. Daily dabbas will generate again.",
      },
    });
  }
  return due.length;
}

export async function expireEndedSubscriptions() {
  const today = startOfDay();
  const ended = await prisma.subscription.findMany({
    where: { status: { in: ["ACTIVE", "PAUSED"] }, endDate: { lt: today } },
  });
  for (const sub of ended) {
    await prisma.subscription.update({
      where: { id: sub.id },
      data: { status: "EXPIRED" },
    });
    await promoteWaitlist(sub.providerId);
  }
  return ended.length;
}
