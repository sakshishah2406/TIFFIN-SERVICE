const apiUrl = process.env.API_URL || "http://localhost:4000";
const secret = process.env.CRON_SECRET;

const response = await fetch(`${apiUrl}/api/cron/daily`, {
  method: "POST",
  headers: { "x-cron-secret": secret },
});

const body = await response.json();
if (!response.ok) {
  console.error("Daily cron failed", body);
  process.exit(1);
}

console.log("Daily cron ok", body.summary);
