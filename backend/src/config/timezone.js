// Dabba runs on India calendar days: every "today", midnight, cutoff and delivery date is India time.
// Node reads TZ whenever it does date maths, so setting it here (before any request is served)
// makes setHours(0,0,0,0), getDate() etc. mean India time on any host, including UTC servers.
// This deliberately overrides a host-provided TZ (many images ship TZ=UTC); use APP_TIME_ZONE to change it.
process.env.TZ = process.env.APP_TIME_ZONE || "Asia/Kolkata";

export const APP_TIME_ZONE = process.env.TZ;
