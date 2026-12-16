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

  if (!CATEGORIES.includes(req.body?.category)) {
    return res.status(400).json({ message: "Choose a complaint category" });
  }
  if (!String(req.body?.description || "").trim()) {
    return res.status(400).json({ message: "Describe what happened" });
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

const CATEGORIES = [
  "LATE_DELIVERY",
  "MISSING_ITEM",
  "WRONG_ITEM",
  "FOOD_QUALITY_ISSUE",
  "PACKAGING_ISSUE",
  "DELIVERY_NOT_RECEIVED",
];

// Open → In progress → Resolved. Open can also go straight to Resolved; Resolved is final.
const NEXT_STATUS = {
  OPEN: ["IN_PROGRESS", "RESOLVED"],
  IN_PROGRESS: ["RESOLVED"],
  RESOLVED: [],
};

const STATUS_NOTICE = {
  IN_PROGRESS: { title: "Complaint in progress", message: (kitchen) => `${kitchen} is looking into your complaint.` },
  RESOLVED: { title: "Complaint resolved", message: (kitchen) => `${kitchen} marked your complaint resolved.` },
};

export async function updateComplaintStatus(req, res) {
  const status = String(req.params.status || req.body?.status || "").toUpperCase();
  if (!STATUS_NOTICE[status]) {
    return res.status(400).json({ message: "Status must be IN_PROGRESS or RESOLVED" });
  }

  const complaint = await prisma.complaint.findUnique({
    where: { id: req.params.id },
    include: { delivery: { include: { subscription: { include: { provider: true } } } } },
  });
  if (!complaint) return res.status(404).json({ message: "Complaint not found" });

  const provider = complaint.delivery.subscription.provider;
  // Providers may only handle complaints about their own kitchen; admins may handle any.
  if (req.user.role === "PROVIDER" && provider.userId !== req.user.id) {
    return res.status(403).json({ message: "This complaint is about another kitchen" });
  }
  if (!NEXT_STATUS[complaint.status].includes(status)) {
    return res.status(400).json({
      message: `A ${complaint.status.replace("_", " ").toLowerCase()} complaint can't move to ${status.replace("_", " ").toLowerCase()}`,
    });
  }

  const updated = await prisma.complaint.update({
    where: { id: complaint.id },
    data: { status, isResolved: status === "RESOLVED" },
  });
  const notice = STATUS_NOTICE[status];
  await prisma.notification.create({
    data: { userId: complaint.customerId, title: notice.title, message: notice.message(provider.businessName) },
  });
  return res.json({ complaint: updated });
}

/** Kept for existing clients: same as moving the complaint to RESOLVED. */
export async function resolveComplaint(req, res) {
  req.params.status = "RESOLVED";
  return updateComplaintStatus(req, res);
}
