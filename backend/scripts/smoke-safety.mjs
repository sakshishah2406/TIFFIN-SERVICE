const base = "http://localhost:5000";

async function login(email) {
  const res = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: "password123" }),
  });
  const data = await res.json();
  return data.token;
}

async function req(path, token, method = "GET", body) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, data: await res.json() };
}

const ananya = await login("ananya@dabba.test");
const meera = await login("meera@dabba.test");
const admin = await login("admin@dabba.test");

const subs = await req("/api/subscriptions", ananya);
const lunch = (subs.data.subscriptions || []).find((row) => row.mealType === "LUNCH" && row.status === "ACTIVE");
const planId = lunch?.provider?.plans?.find((row) => row.mealType === "LUNCH")?.id;
const addressId = (await req("/api/account/addresses", ananya)).data.addresses[0]?.id;
const overlap = await req("/api/subscriptions", ananya, "POST", {
  providerId: lunch?.providerId,
  planId,
  addressId,
  likes: [],
  dislikes: [],
});

const outside = await req("/api/account/addresses", ananya, "POST", {
  label: "Airport",
  building: "T1",
  street: "Airport Rd",
  area: "Devanahalli",
  city: "Bengaluru",
  pincode: "560300",
  isDefault: false,
});

const deliveries = await req("/api/deliveries", ananya);
const scheduled = (deliveries.data.deliveries || []).find((row) => row.status === "SCHEDULED");
let area = { status: null, code: null };
if (scheduled && outside.data.address) {
  area = await req(`/api/subscriptions/${scheduled.subscriptionId || lunch.id}/address`, ananya, "POST", {
    addressId: outside.data.address.id,
    targetDate: scheduled.deliveryDate,
    mealType: scheduled.mealType,
  });
}

const menu = await req("/api/providers/me/menus", meera, "POST", {
  date: new Date().toISOString().slice(0, 10),
  mealType: "LUNCH",
  items: ["Sambar rice", "Beans poriyal", "Coconut chutney", "Curd"],
  substitutes: { Curd: "Cucumber salad" },
});

const notes = await req("/api/account/notifications", ananya);

console.log(
  JSON.stringify({
    overlapStatus: overlap.status,
    overlapMessage: overlap.data.message,
    areaStatus: area.status,
    areaCode: area.data?.code,
    menuNotified: menu.data?.notified,
    menuChangedNote: notes.data.notifications?.some((row) => row.title === "Menu changed"),
    adminOk: Boolean(admin),
  }),
);
