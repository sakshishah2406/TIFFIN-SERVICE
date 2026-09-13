import { evaluateMenuSafety } from "../src/services/allergySafety.js";

const sub = evaluateMenuSafety(
  { items: ["Peanut chutney", "Dal", "Rice", "Roti"], substitutes: { "Peanut chutney": "Coconut chutney" } },
  ["Peanut"],
);
const skip = evaluateMenuSafety({ items: ["Peanut chutney"], substitutes: {} }, ["Peanut"]);
console.log(JSON.stringify({ sub, skip }));
