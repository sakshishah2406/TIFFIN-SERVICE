import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DATA_CANDIDATES = [
  join(ROOT, "data.json"),
  join(ROOT, "dataset_justdial-leads-extractor_2026-09-13_14-51-05-583.json"),
];

const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

const MENUS = {
  Maharashtrian: {
    LUNCH: [
      ["Varan bhat", "Batata bhaji", "Koshimbir", "Papad"],
      ["Misal", "Pav", "Onion salad", "Nimbu pani"],
      ["Puran poli", "Katachi amti", "Aloo sabzi", "Curd"],
      ["Matki usal", "Bhakri", "Thecha", "Salad"],
      ["Zunka bhakar", "Pitla", "Green chilli thecha", "Buttermilk"],
      ["Veg biryani", "Raita", "Papad", "Gulab jamun"],
      ["Puri bhaji", "Shrikhand", "Koshimbir", "Pickle"],
    ],
    DINNER: [
      ["Dal tadka", "Jeera rice", "Cabbage sabzi", "2 phulka"],
      ["Amti", "Bhakri", "Bhaji", "Solkadhi"],
      ["Khichdi", "Kadhi", "Papad", "Pickle"],
      ["Masale bhat", "Raita", "Alu vadi", "Salad"],
      ["Pav bhaji", "Onion salad", "Lemon", "Buttermilk"],
      ["Thalipeeth", "Thecha", "Curd", "Mirchi"],
      ["Rice", "Kat vatli dal", "Vegetable rassa", "2 phulka"],
    ],
  },
  Gujarati: {
    LUNCH: [
      ["Dal dhokli", "Karela shaak", "Rotli", "Chaas"],
      ["Undhiyu", "Puri", "Kadhi", "Rice"],
      ["Thepla", "Aloo shaak", "Chunda", "Chaas"],
      ["Gujarati kadhi", "Khichdi", "Ringan no olo", "Papad"],
      ["Sev tameta", "Bajra rotla", "Chaas", "Salad"],
      ["Dhokla", "Undhiyu", "Rotli", "Sweet dal"],
      ["Dal bhat", "Shaak", "Farsan", "Shrikhand"],
    ],
    DINNER: [
      ["Khichu", "Green chutney", "Pickle", "Chaas"],
      ["Rotli", "Batata nu shaak", "Dal", "Salad"],
      ["Handvo", "Kadhi", "Kachumber", "Chaas"],
      ["Bajra rotla", "Ringan shaak", "Chaas", "Jaggery"],
      ["Thepla", "Methi shaak", "Chunda", "Curd"],
      ["Khichdi", "Kadhi", "Papad", "Pickle"],
      ["Dal", "Rice", "Gobi shaak", "Rotli"],
    ],
  },
  Jain: {
    LUNCH: [
      ["Jain dal", "Jeera rice", "Cabbage sabzi", "2 roti"],
      ["Jain khichdi", "Kadhi", "Papad", "Salad"],
      ["Sev tameta", "Rotli", "Chaas", "Pickle"],
      ["Jain pav bhaji", "Salad", "Lemon", "Buttermilk"],
      ["Dal fry", "Rice", "Capsicum sabzi", "2 phulka"],
      ["Jain biryani", "Raita", "Papad", "Sweet"],
      ["Puri", "Aloo sabzi", "Kadhi", "Rice"],
    ],
    DINNER: [
      ["Moong dal", "Rice", "Lauki sabzi", "2 roti"],
      ["Khichdi", "Kadhi", "Salad", "Pickle"],
      ["Rotli", "Tindora sabzi", "Dal", "Chaas"],
      ["Jeera rice", "Mix veg", "Papad", "Buttermilk"],
      ["Dal tadka", "2 phulka", "Bhindi", "Salad"],
      ["Jain pulav", "Raita", "Papad", "Pickle"],
      ["Rice", "Dal", "Cabbage", "2 roti"],
    ],
  },
  Punjabi: {
    LUNCH: [
      ["Chole", "Bhatura", "Onion salad", "Lassi"],
      ["Dal makhani", "Jeera rice", "Aloo gobi", "2 roti"],
      ["Rajma", "Rice", "Kachumber", "Boondi raita"],
      ["Sarson da saag", "Makki roti", "White butter", "Gud"],
      ["Kadhi pakora", "Jeera rice", "Aloo sabzi", "Papad"],
      ["Paneer bhurji", "2 paratha", "Curd", "Salad"],
      ["Chana masala", "Rice", "2 roti", "Lassi"],
    ],
    DINNER: [
      ["Dal tadka", "2 roti", "Mix veg", "Salad"],
      ["Aloo paratha", "Curd", "Pickle", "Butter"],
      ["Rajma", "Rice", "Cabbage sabzi", "Papad"],
      ["Dal fry", "Jeera rice", "Bhindi", "2 roti"],
      ["Kadhi", "Rice", "Aloo jeera", "Salad"],
      ["Paneer sabzi", "2 roti", "Raita", "Papad"],
      ["Dal", "Rice", "Gobi matar", "2 roti"],
    ],
  },
  "South Indian": {
    LUNCH: [
      ["Sambar rice", "Beans poriyal", "Coconut chutney", "Appalam"],
      ["Rasam", "Lemon rice", "Cabbage poriyal", "Curd"],
      ["Bisibelebath", "Bhindi palya", "Curd", "Papad"],
      ["Veg kurma", "Jeera rice", "2 phulka", "Salad"],
      ["Sambar", "Rice", "Potato roast", "Buttermilk"],
      ["Veg biryani", "Raita", "Papad", "Payasam"],
      ["Pongal", "Sambar", "Coconut chutney", "Vada"],
    ],
    DINNER: [
      ["Lemon rice", "Rasam", "Poriyal", "Curd"],
      ["Idli", "Sambar", "Coconut chutney", "Gunpowder"],
      ["Curd rice", "Pickle", "Potato fry", "Papad"],
      ["Chapati", "Veg kurma", "Salad", "Buttermilk"],
      ["Tomato rice", "Sambar", "Beans palya", "Appalam"],
      ["Dosa", "Sambar", "Coconut chutney", "Podi"],
      ["Rice", "Rasam", "Cabbage poriyal", "Curd"],
    ],
  },
  "North Indian": {
    LUNCH: [
      ["Dal tadka", "Jeera rice", "Aloo gobi", "2 roti"],
      ["Rajma", "Rice", "Kachumber", "Raita"],
      ["Chole", "2 roti", "Salad", "Boondi raita"],
      ["Kadhi", "Rice", "Aloo sabzi", "Papad"],
      ["Paneer sabzi", "2 roti", "Dal", "Salad"],
      ["Veg biryani", "Raita", "Papad", "Gulab jamun"],
      ["Dal fry", "Rice", "Mix veg", "2 roti"],
    ],
    DINNER: [
      ["Dal", "2 roti", "Bhindi", "Salad"],
      ["Khichdi", "Kadhi", "Papad", "Pickle"],
      ["Aloo paratha", "Curd", "Pickle", "Butter"],
      ["Jeera rice", "Dal tadka", "Cabbage", "2 roti"],
      ["Mix veg", "2 roti", "Dal", "Raita"],
      ["Pulav", "Raita", "Papad", "Salad"],
      ["Rice", "Dal", "Gobi matar", "2 roti"],
    ],
  },
  Home: {
    LUNCH: [
      ["Dal tadka", "Jeera rice", "Seasonal sabzi", "2 roti"],
      ["Rajma", "Rice", "Kachumber", "Curd"],
      ["Chole", "2 roti", "Salad", "Buttermilk"],
      ["Kadhi", "Rice", "Aloo sabzi", "Papad"],
      ["Mix veg", "Dal", "2 phulka", "Salad"],
      ["Veg pulav", "Raita", "Papad", "Sweet"],
      ["Dal fry", "Rice", "Bhindi", "2 roti"],
    ],
    DINNER: [
      ["Khichdi", "Kadhi", "Papad", "Pickle"],
      ["Dal", "2 roti", "Cabbage sabzi", "Salad"],
      ["Aloo paratha", "Curd", "Pickle", "Butter"],
      ["Rice", "Dal tadka", "Seasonal sabzi", "2 roti"],
      ["Jeera rice", "Mix veg", "Raita", "Papad"],
      ["2 roti", "Paneer sabzi", "Salad", "Buttermilk"],
      ["Rice", "Dal", "Aloo jeera", "2 roti"],
    ],
  },
};

function loadRows() {
  const path = DATA_CANDIDATES.find((candidate) => existsSync(candidate));
  if (!path) {
    throw new Error(`No vendor export found. Expected one of:\n${DATA_CANDIDATES.join("\n")}`);
  }
  const raw = JSON.parse(readFileSync(path, "utf8"));
  const rows = Array.isArray(raw) ? raw : raw.leads || raw.data || raw.items || [];
  if (!rows.length) throw new Error(`Vendor export at ${path} is empty`);
  console.log(`Loaded ${rows.length} vendors from ${path}`);
  return rows;
}

function slug(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
}

function titleCase(value) {
  return String(value)
    .toLowerCase()
    .replace(/\b([a-z])/g, (letter) => letter.toUpperCase())
    .replace(/\s+/g, " ")
    .trim();
}

function extractPincode(row) {
  const direct = String(row.pincode || "").replace(/\D/g, "");
  if (direct.length === 6) return direct;
  const match = String(row.address || "").match(/\b(\d{6})\b/);
  return match ? match[1] : "";
}

function extractArea(address) {
  const parts = String(address || "")
    .split(",")
    .map((part) => part.replace(/Mumbai-\d+.*/i, "").trim())
    .filter(Boolean);
  const skip = /road|street|building|room|flat|opp|near|behind|complex|tower|mansion/i;
  return [...parts].reverse().find((part) => part.length > 2 && !skip.test(part) && !/^\d+$/.test(part)) || "";
}

function cleanBusinessName(row, index) {
  let name = String(row.name || row.businessName || row.shopName || "").trim().replace(/\s+/g, " ");
  if (!name || /^(n\/?a|-|null|undefined|tiffin services?)$/i.test(name)) {
    const area = extractArea(row.address) || row.city || "Home";
    name = `${titleCase(area)} Tiffin`;
  }
  if (!name || name === "Tiffin") name = `Home Kitchen ${index + 1}`;
  return titleCase(name).replace(/\bTiffin\b/g, "Tiffin");
}

function inferCuisine(row) {
  const hay = `${row.allCategories || ""} ${row.category || ""} ${row.name || ""}`.toLowerCase();
  if (hay.includes("jain")) return "Jain";
  if (hay.includes("gujarati")) return "Gujarati";
  if (hay.includes("maharashtrian") || hay.includes("malvani") || hay.includes("marathi")) return "Maharashtrian";
  if (hay.includes("punjabi")) return "Punjabi";
  if (hay.includes("south indian") || hay.includes("andhra") || hay.includes("chettinad")) return "South Indian";
  if (hay.includes("north indian")) return "North Indian";
  return "Home";
}

function inferFoodType(row) {
  const hay = `${row.allCategories || ""} ${row.category || ""}`.toLowerCase();
  if (hay.includes("jain")) return "JAIN";
  if (hay.includes("non veg") || hay.includes("non-veg")) return "NON_VEG";
  if (hay.includes("vegan")) return "VEGAN";
  return "VEG";
}

function uniquePhone(row, index) {
  const digits = String(row.phone || "").replace(/\D/g, "").slice(-10);
  if (digits.length === 10) return digits;
  return String(9000000000 + index);
}

function uniqueEmail(row, businessName, index) {
  const given = String(row.email || "").trim().toLowerCase();
  if (given && given.includes("@")) return given;
  return `${slug(businessName) || `kitchen-${index + 1}`}@tiffin.dabba.local`;
}

function uniqueFssai(businessName, index) {
  const seed = `${businessName}-${index}`.split("").reduce((sum, char) => sum + char.charCodeAt(0), 100);
  return String(11220000000000 + seed).slice(0, 14);
}

function planPrices(rating) {
  const bump = rating >= 4.7 ? 250 : rating >= 4.3 ? 150 : rating >= 4 ? 50 : 0;
  return {
    weeklyLunch: 799 + bump,
    weeklyDinner: 749 + bump,
    monthlyLunch: 2999 + bump * 2,
    monthlyDinner: 2799 + bump * 2,
  };
}

function startOfDay(offset = 0) {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + offset);
  return date;
}

function weekMenus(cuisine) {
  const book = MENUS[cuisine] || MENUS.Home;
  const rows = [];
  for (let offset = 0; offset < 7; offset += 1) {
    for (const mealType of ["LUNCH", "DINNER"]) {
      rows.push({
        date: startOfDay(offset),
        mealType,
        items: book[mealType][offset],
        substitutes: mealType === "LUNCH" ? { Curd: "Cucumber salad", Lassi: "Nimbu pani" } : { Curd: "Tomato salad" },
      });
    }
  }
  return rows;
}

function descriptionFor(row, cuisine) {
  const area = extractArea(row.address) || row.city || "the city";
  const meals = String(row.allCategories || "").toLowerCase().includes("dinner")
    ? "lunch and dinner"
    : "daily tiffin";
  return `${cuisine} ${meals} from ${area}. Home-style dabba, packed fresh.`;
}

async function seedVendor(row, index, password) {
  const businessName = cleanBusinessName(row, index);
  const cuisine = inferCuisine(row);
  const foodType = inferFoodType(row);
  const pincode = extractPincode(row);
  const rating = Math.min(5, Math.max(3.5, Number(row.rating) || 4.2));
  const email = uniqueEmail(row, businessName, index);
  const phone = uniquePhone(row, index);
  const prices = planPrices(rating);
  const capacity = Math.min(120, Math.max(40, Math.round((Number(row.ratingCount) || 40) / 8)));

  const existing = await prisma.providerProfile.findFirst({
    where: { OR: [{ businessName }, { user: { email } }, { user: { phone } }] },
  });
  if (existing) {
    console.log(`skip  ${businessName} (already in ProviderProfile)`);
    return { status: "skipped", businessName };
  }

  const user = await prisma.user.create({
    data: {
      name: businessName,
      email,
      phone,
      password,
      role: "PROVIDER",
    },
  });

  const provider = await prisma.providerProfile.create({
    data: {
      userId: user.id,
      businessName,
      description: descriptionFor(row, cuisine),
      fssaiLicense: uniqueFssai(businessName, index),
      isApproved: String(row.verified || "").toLowerCase() === "yes",
      isOperating: true,
      lunchCapacity: capacity,
      dinnerCapacity: Math.max(30, Math.round(capacity * 0.8)),
      pincodesServed: pincode ? [pincode] : [],
      cuisine,
      foodType,
      rating,
      imageUrl: [
        "https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=1200&q=80",
        "https://images.unsplash.com/photo-1589302168068-964664d93dc0?auto=format&fit=crop&w=1200&q=80",
        "https://images.unsplash.com/photo-1588166524941-3bf61a9c41db?auto=format&fit=crop&w=1200&q=80",
        "https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=1200&q=80",
        "https://images.unsplash.com/photo-1505253758473-96b7015fcd40?auto=format&fit=crop&w=1200&q=80",
        "https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?auto=format&fit=crop&w=1200&q=80",
        "https://images.unsplash.com/photo-1596797038530-2c107229654b?auto=format&fit=crop&w=1200&q=80",
      ][index % 7],
      plans: {
        create: [
          { title: "Weekly lunch", price: prices.weeklyLunch, mealType: "LUNCH", durationDays: 7 },
          { title: "Weekly dinner", price: prices.weeklyDinner, mealType: "DINNER", durationDays: 7 },
          { title: "Monthly lunch", price: prices.monthlyLunch, mealType: "LUNCH", durationDays: 30 },
          { title: "Monthly dinner", price: prices.monthlyDinner, mealType: "DINNER", durationDays: 30 },
        ],
      },
      menus: { create: weekMenus(cuisine) },
    },
  });

  console.log(`ok    ${businessName} · ${cuisine} · 7-day menu · approved=${provider.isApproved}`);
  return { status: "created", businessName, id: provider.id };
}

async function main() {
  const rows = loadRows();
  const password = await bcrypt.hash("password123", 10);
  const summary = { created: 0, skipped: 0 };

  for (const [index, row] of rows.entries()) {
    const result = await seedVendor(row, index, password);
    summary[result.status === "created" ? "created" : "skipped"] += 1;
  }

  console.log("Tiffin seed complete", summary);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
