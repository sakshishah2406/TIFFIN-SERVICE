import "dotenv/config";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

await prisma.providerProfile.updateMany({
  where: { businessName: { contains: "Amma" } },
  data: { cuisine: "South Indian", foodType: "VEG", rating: 4.7 },
});
await prisma.providerProfile.updateMany({
  where: { businessName: { contains: "Punjab" } },
  data: { cuisine: "Punjabi", foodType: "VEG", rating: 4.5 },
});
console.log("ok");
await prisma.$disconnect();
