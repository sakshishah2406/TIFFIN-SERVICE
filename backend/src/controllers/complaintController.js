import { prisma } from "../config/db.js";
import { publicUser } from "../utils/publicUser.js";

export async function listComplaints(req, res) {
  const where =
    req.user.role === "ADMIN"
      ? {}
      : req.user.role === "PROVIDER"
        ? { delivery: { subscription: { provider: { userId: req.user.id } } } }
        : { customerId: req.user.id };

  const complaints = await prisma.complaint.findMany({
    where,
    include: {
      customer: true,
      delivery: { include: { address: true, subscription: { include: { provider: true } } } },
    },
    orderBy: { createdAt: "desc" },
  });

  return res.json({
    complaints: complaints.map((row) => ({ ...row, customer: publicUser(row.customer) })),
  });
}

export async function createComplaint(req, res) {
  const delivery = await prisma.delivery.findUnique({
    where: { id: req.body.deliveryId },
    include: { subscription: true },
  });
  if (!delivery || delivery.subscription.customerId !== req.user.id) {
    return res.status(400).json({ message: "Delivery not found" });
  }

  const complaint = await prisma.complaint.create({
    data: {
      customerId: req.user.id,
      deliveryId: delivery.id,
      category: req.body.category,
      description: req.body.description,
    },
  });
  return res.status(201).json({ complaint });
}

export async function resolveComplaint(req, res) {
  const complaint = await prisma.complaint.update({
    where: { id: req.params.id },
    data: { isResolved: true, status: "RESOLVED" },
  });
  await prisma.notification.create({
    data: {
      userId: complaint.customerId,
      title: "Complaint resolved",
      message: "The kitchen marked your ticket resolved.",
    },
  });
  return res.json({ complaint });
}
