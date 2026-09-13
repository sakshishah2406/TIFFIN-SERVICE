const day = (offset) => {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + offset);
  return date.toISOString();
};

export const users = [
  {
    id: "user-ananya",
    name: "Ananya Sharma",
    email: "ananya@dabba.test",
    phone: "9876543210",
    password: "password123",
    role: "CUSTOMER",
    walletBalance: 450,
  },
  {
    id: "user-kabir",
    name: "Kabir Malhotra",
    email: "kabir@dabba.test",
    phone: "9876500111",
    password: "password123",
    role: "CUSTOMER",
    walletBalance: 120,
  },
  {
    id: "user-meera",
    name: "Meera Iyer",
    email: "meera@dabba.test",
    phone: "9800011122",
    password: "password123",
    role: "PROVIDER",
    walletBalance: 0,
  },
  {
    id: "user-harpreet",
    name: "Harpreet Kaur",
    email: "harpreet@dabba.test",
    phone: "9800033344",
    password: "password123",
    role: "PROVIDER",
    walletBalance: 0,
  },
  {
    id: "user-admin",
    name: "Ravi Mehta",
    email: "admin@dabba.test",
    phone: "9990001111",
    password: "password123",
    role: "ADMIN",
    walletBalance: 0,
  },
];

export const addresses = [
  {
    id: "addr-ananya-home",
    userId: "user-ananya",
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
    id: "addr-ananya-office",
    userId: "user-ananya",
    label: "Office",
    building: "WeWork Prestige",
    street: "MG Road",
    area: "Ashok Nagar",
    city: "Bengaluru",
    pincode: "560001",
    landmark: "Near metro",
    isDefault: false,
  },
  {
    id: "addr-kabir-home",
    userId: "user-kabir",
    label: "Hostel",
    building: "Block C, Student Housing",
    street: "17th Cross",
    area: "Jayanagar",
    city: "Bengaluru",
    pincode: "560041",
    landmark: "Beside the park",
    isDefault: true,
  },
];

export const allergies = [
  { id: "all-ananya-peanut", userId: "user-ananya", allergen: "Peanut" },
  { id: "all-ananya-dairy", userId: "user-ananya", allergen: "Dairy" },
];

export const providers = [
  {
    id: "prov-amma",
    userId: "user-meera",
    businessName: "Amma's Dabba",
    description: "South Indian weekday thalis from a Koramangala home kitchen. Dummy FSSAI, real spice logic.",
    fssaiLicense: "11223344556677",
    isApproved: true,
    lunchCapacity: 80,
    dinnerCapacity: 40,
    pincodesServed: ["560034", "560025", "560001", "560041"],
    emoji: "🥘",
    rating: "4.8",
    imageUrl: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c",
  },
  {
    id: "prov-punjab",
    userId: "user-harpreet",
    businessName: "Punjab Dabba Co",
    description: "Chole, paratha, and lassi cups. Waiting on dummy admin approval.",
    fssaiLicense: "99887766554433",
    isApproved: false,
    lunchCapacity: 60,
    dinnerCapacity: 60,
    pincodesServed: ["560034", "560001"],
    emoji: "🫓",
    rating: "4.6",
    imageUrl: "https://images.unsplash.com/photo-1585937421612-70a008356fbe",
  },
];

export const plans = [
  {
    id: "plan-amma-lunch",
    providerId: "prov-amma",
    title: "Basic Monthly Lunch",
    price: 2999,
    mealType: "LUNCH",
    durationDays: 30,
  },
  {
    id: "plan-amma-both",
    providerId: "prov-amma",
    title: "Weekday Both Meals",
    price: 1499,
    mealType: "BOTH",
    durationDays: 7,
  },
  {
    id: "plan-punjab-lunch",
    providerId: "prov-punjab",
    title: "Premium Veg Lunch",
    price: 3299,
    mealType: "LUNCH",
    durationDays: 30,
  },
];

export const menus = [
  {
    id: "menu-today-lunch",
    providerId: "prov-amma",
    date: day(0),
    mealType: "LUNCH",
    items: ["Sambar rice", "Beans poriyal", "Peanut chutney", "Curd", "Appalam"],
    substitutes: { "Peanut chutney": "Coconut chutney", Curd: "Cucumber salad" },
  },
  {
    id: "menu-today-dinner",
    providerId: "prov-amma",
    date: day(0),
    mealType: "DINNER",
    items: ["Lemon rice", "Rasam", "Cabbage poriyal", "Curd"],
    substitutes: { Curd: "Tomato salad" },
  },
  {
    id: "menu-tom-lunch",
    providerId: "prov-amma",
    date: day(1),
    mealType: "LUNCH",
    items: ["Baingan curry", "Moong dal", "Jeera rice", "2 phulka", "Peanut chutney"],
    substitutes: { "Peanut chutney": "Coconut chutney" },
  },
  {
    id: "menu-yest-lunch",
    providerId: "prov-amma",
    date: day(-1),
    mealType: "LUNCH",
    items: ["Paneer butter masala", "Dal tadka", "Jeera rice", "Roti"],
    substitutes: { "Paneer butter masala": "Veg kurma" },
  },
];

export const holidays = [
  {
    id: "hol-amma-sun",
    providerId: "prov-amma",
    date: day(2),
    reason: "Kitchen deep clean (dummy holiday)",
  },
];

export const subscriptions = [
  {
    id: "sub-ananya-amma",
    customerId: "user-ananya",
    providerId: "prov-amma",
    planId: "plan-amma-lunch",
    startDate: day(-10),
    endDate: day(20),
    mealType: "LUNCH",
    status: "ACTIVE",
    autoRenew: true,
    likes: ["Sambar", "Curd", "Lemon rice"],
    dislikes: ["Baingan"],
    spicePreference: "Medium",
  },
  {
    id: "sub-kabir-amma",
    customerId: "user-kabir",
    providerId: "prov-amma",
    planId: "plan-amma-both",
    startDate: day(-3),
    endDate: day(4),
    mealType: "BOTH",
    status: "PAUSED",
    autoRenew: false,
    likes: ["Rasam"],
    dislikes: [],
    spicePreference: "Spicy",
  },
];

export const skips = [
  { id: "skip-1", subscriptionId: "sub-ananya-amma", skipDate: day(3) },
];

export const pauses = [
  {
    id: "pause-1",
    subscriptionId: "sub-kabir-amma",
    startDate: day(-1),
    endDate: day(4),
    reason: "Out of town",
  },
];

export const deliveries = [
  {
    id: "del-yest",
    subscriptionId: "sub-ananya-amma",
    addressId: "addr-ananya-home",
    deliveryDate: day(-1),
    mealType: "LUNCH",
    status: "DELIVERED",
    substitutedItems: { "Paneer butter masala": "Veg kurma" },
    isConflict: false,
    notes: "Dairy swap applied",
  },
  {
    id: "del-today",
    subscriptionId: "sub-ananya-amma",
    addressId: "addr-ananya-office",
    deliveryDate: day(0),
    mealType: "LUNCH",
    status: "PREPARING",
    substitutedItems: { "Peanut chutney": "Coconut chutney", Curd: "Cucumber salad" },
    isConflict: false,
    notes: "Allergy substitutions logged",
  },
];

export const complaints = [
  {
    id: "comp-1",
    customerId: "user-ananya",
    deliveryId: "del-yest",
    category: "LATE_DELIVERY",
    description: "Dummy complaint — dabba reached the office after 2:30.",
    isResolved: false,
  },
];

export const walletLogs = [
  {
    id: "wal-1",
    userId: "user-ananya",
    amount: 2999,
    type: "CREDIT",
    reason: "Wallet top-up (dummy)",
  },
  {
    id: "wal-2",
    userId: "user-ananya",
    amount: 2549,
    type: "DEBIT",
    reason: "Amma's Dabba monthly lunch",
  },
  {
    id: "wal-3",
    userId: "user-kabir",
    amount: 1499,
    type: "CREDIT",
    reason: "Wallet top-up (dummy)",
  },
  {
    id: "wal-4",
    userId: "user-kabir",
    amount: 1379,
    type: "DEBIT",
    reason: "Weekday both meals",
  },
];

export const broadcasts = [
  {
    id: "bc-1",
    providerId: "prov-amma",
    message: "Sunday is a kitchen holiday. Active lunch subscriptions will be skipped automatically.",
  },
];

export const notifications = [
  {
    id: "note-1",
    userId: "user-ananya",
    title: "Allergy swap today",
    message: "Peanut chutney was replaced with coconut chutney in your lunch dabba.",
    isRead: false,
  },
  {
    id: "note-2",
    userId: "user-ananya",
    title: "Office slot",
    message: "Today's dummy delivery is routed to your MG Road office address.",
    isRead: true,
  },
  {
    id: "note-3",
    userId: "user-meera",
    title: "Kitchen load",
    message: "12 lunch dabbas on the dummy board for today.",
    isRead: false,
  },
];
