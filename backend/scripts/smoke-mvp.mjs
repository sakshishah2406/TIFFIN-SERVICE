const base = "http://localhost:5000";
async function login(email) {
  const res = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: "password123" }),
  });
  return (await res.json()).token;
}
const ananya = await login("ananya@dabba.test");
const admin = await login("admin@dabba.test");
const south = await fetch(`${base}/api/providers?cuisine=South%20Indian`).then((r) => r.json());
const forgot = await fetch(`${base}/api/auth/forgot-password`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email: "kabir@dabba.test" }),
}).then((r) => r.json());
const analytics = await fetch(`${base}/api/cron/admin`, { headers: { Authorization: `Bearer ${admin}` } }).then((r) => r.json());
const addons = await fetch(`${base}/api/subscriptions/addons`, { headers: { Authorization: `Bearer ${ananya}` } }).then((r) => r.json());
console.log(JSON.stringify({
  southKitchens: south.providers?.map((p) => p.businessName),
  forgotHasToken: Boolean(forgot.resetToken),
  analytics: analytics.analytics,
  addons: addons.addons?.length,
}));
