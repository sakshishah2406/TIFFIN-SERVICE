import "./config/timezone.js";
import { startServer } from "./server.js";

startServer().catch((error) => {
  console.error("Failed to start Dabba API", error.message);
  process.exit(1);
});
