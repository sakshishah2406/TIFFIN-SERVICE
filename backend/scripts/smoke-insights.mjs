const base = "http://localhost:5000";

async function login(email) {
  const res = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: "password123" }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "login failed");
  return data.token;
}

async function get(path, token) {
  const res = await fetch(`${base}${path}`, { headers: { Authorization: `Bearer ${token}` } });
  const data = await res.json();
  return { status: res.status, data };
}

const customer = await login("ananya@dabba.test");
const provider = await login("meera@dabba.test");
const insights = await get("/api/account/insights", customer);
const planner = await get("/api/providers/me/planner", provider);
console.log(
  JSON.stringify({
    renewals: insights.data.renewals?.length,
    likes: insights.data.profile?.likes,
    dislikes: insights.data.profile?.dislikes,
    satisfaction: planner.data.breakdown?.satisfaction?.score,
    dislikeRisk: planner.data.breakdown?.dislikeRisk?.count,
    riceKg: planner.data.breakdown?.forecast?.riceKg,
    dalKg: planner.data.breakdown?.forecast?.dalKg,
    rotiPieces: planner.data.breakdown?.forecast?.rotiPieces,
    plannerStatus: planner.status,
  }),
);
