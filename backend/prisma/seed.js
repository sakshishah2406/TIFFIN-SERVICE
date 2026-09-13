import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function day(offset = 0) {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + offset);
  return date;
}

async function main() {
  await prisma.notification.deleteMany();
  await prisma.broadcast.deleteMany();
  await prisma.walletTransaction.deleteMany();
  await prisma.complaint.deleteMany();
  await prisma.delivery.deleteMany();
  await prisma.subscriptionSkip.deleteMany();
  await prisma.subscriptionPause.deleteMany();
  await prisma.weeklyMenu.deleteMany();
  await prisma.providerHoliday.deleteMany();
  await prisma.subscription.deleteMany();
  await prisma.providerPlan.deleteMany();
  await prisma.providerProfile.deleteMany();
  await prisma.allergy.deleteMany();
  await prisma.address.deleteMany();
  await prisma.user.deleteMany();

  const password = await bcrypt.hash("password123", 10);

  const admin = await prisma.user.create({
    data: {
      name: "Ravi Mehta",
      email: "admin@dabba.test",
      phone: "9990001111",
      password,
      role: "ADMIN",
    },
  });

  const meera = await prisma.user.create({
    data: {
      name: "Meera Iyer",
      email: "meera@dabba.test",
      phone: "9800011122",
      password,
      role: "PROVIDER",
    },
  });

  const harpreet = await prisma.user.create({
    data: {
      name: "Harpreet Kaur",
      email: "harpreet@dabba.test",
      phone: "9800033344",
      password,
      role: "PROVIDER",
    },
  });

  const ananya = await prisma.user.create({
    data: {
      name: "Ananya Sharma",
      email: "ananya@dabba.test",
      phone: "9876543210",
      password,
      role: "CUSTOMER",
      walletBalance: 450,
      addresses: {
        create: [
          {
            label: "Home",
            building: "12 Maple Residency",
            street: "8th Main",
            area: "Koramangala",
            city: "Bengaluru",
            pincode: "560034",
            landmark: "Opposite the bakery",
            isDefault: true,
          },
          {
            label: "Office",
            building: "WeWork Prestige",
            street: "MG Road",
            area: "Ashok Nagar",
            city: "Bengaluru",
            pincode: "560001",
            landmark: "Near metro",
            isDefault: false,
          },
        ],
      },
      allergies: {
        create: [{ allergen: "Peanut" }, { allergen: "Dairy" }],
      },
      walletLogs: {
        create: [
          { amount: 2999, type: "CREDIT", reason: "Wallet top-up" },
          { amount: 2549, type: "DEBIT", reason: "Amma's Dabba monthly lunch" },
        ],
      },
    },
  });

  await prisma.user.create({
    data: {
      name: "Kabir Malhotra",
      email: "kabir@dabba.test",
      phone: "9876500111",
      password,
      role: "CUSTOMER",
      walletBalance: 120,
      addresses: {
        create: {
          label: "Hostel",
          building: "Block C, Student Housing",
          street: "17th Cross",
          area: "Jayanagar",
          city: "Bengaluru",
          pincode: "560041",
          landmark: "Beside the park",
          isDefault: true,
        },
      },
      allergies: {
        create: { allergen: "Gluten" },
      },
    },
  });

  const amma = await prisma.providerProfile.create({
    data: {
      userId: meera.id,
      businessName: "Amma's Dabba",
      description: "South Indian weekday thalis from a Koramangala home kitchen.",
      fssaiLicense: "11223344556677",
      isApproved: true,
      lunchCapacity: 80,
      dinnerCapacity: 40,
      pincodesServed: ["560034", "560025", "560001", "560041"],
      plans: {
        create: [
          { title: "Basic Monthly Lunch", price: 2999, mealType: "LUNCH", durationDays: 30 },
          { title: "Weekday Both Meals", price: 1499, mealType: "BOTH", durationDays: 7 },
        ],
      },
      menus: {
        create: [
          {
            date: day(0),
            mealType: "LUNCH",
            items: ["Sambar rice", "Beans poriyal", "Peanut chutney", "Curd", "Appalam"],
            substitutes: { "Peanut chutney": "Coconut chutney", Curd: "Cucumber salad" },
          },
          {
            date: day(0),
            mealType: "DINNER",
            items: ["Lemon rice", "Rasam", "Cabbage poriyal", "Curd"],
            substitutes: { Curd: "Tomato salad" },
          },
          {
            date: day(1),
            mealType: "LUNCH",
            items: ["Baingan curry", "Moong dal", "Jeera rice", "2 phulka", "Peanut chutney"],
            substitutes: { "Peanut chutney": "Coconut chutney" },
          },
        ],
      },
    },
  });

  await prisma.providerProfile.create({
    data: {
      userId: harpreet.id,
      businessName: "Punjab Dabba Co",
      description: "Chole, paratha, and lassi cups for weekday office slots.",
      fssaiLicense: "99887766554433",
      isApproved: true,
      lunchCapacity: 60,
      dinnerCapacity: 60,
      pincodesServed: ["560034", "560001"],
      plans: {
        create: { title: "Premium Veg Lunch", price: 3299, mealType: "LUNCH", durationDays: 30 },
      },
      menus: {
        create: {
          date: day(0),
          mealType: "LUNCH",
          items: ["Chole masala", "Aloo paratha", "Onion salad", "Lassi"],
          substitutes: { Lassi: "Nimbu pani" },
        },
      },
    },
  });

  await prisma.subscription.create({
    data: {
      customerId: ananya.id,
      providerId: amma.id,
      startDate: day(-10),
      endDate: day(20),
      mealType: "LUNCH",
      status: "ACTIVE",
      autoRenew: true,
      likes: ["Sambar", "Curd", "Lemon rice"],
      dislikes: ["Baingan"],
      spicePreference: "Medium",
    },
  });

  console.log("Seed complete", {
    admin: admin.email,
    providers: ["meera@dabba.test", "harpreet@dabba.test"],
    customers: ["ananya@dabba.test", "kabir@dabba.test"],
    password: "password123",
  });
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
