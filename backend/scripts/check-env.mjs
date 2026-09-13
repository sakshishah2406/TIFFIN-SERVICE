import { readFileSync } from "node:fs";

const env = readFileSync(new URL("../.env", import.meta.url), "utf8");
const line = env.split(/\r?\n/).find((row) => row.startsWith("DATABASE_URL="));
const raw = line ? line.slice("DATABASE_URL=".length).replace(/^"|"$/g, "") : "";
let host = "missing";
try {
  host = new URL(raw).hostname;
} catch {
  host = "parse-error";
}

console.log(
  JSON.stringify({
    hasUrl: Boolean(raw),
    placeholder: /YOUR-PROJECT-REF|YOUR-PASSWORD|\[REGION\]|localhost:5432/.test(raw),
    startsPostgres: raw.startsWith("postgresql://"),
    host,
    hasPgbouncer: raw.includes("pgbouncer=true"),
  }),
);
