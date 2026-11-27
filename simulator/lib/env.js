const fs = require("fs");
const path = require("path");

/**
 * Reads the keys the simulator needs from the app's .env.local (the same file
 * `next dev` uses), without overriding anything already set in the shell.
 */
function loadEnv() {
  const file = process.env.SIM_ENV_FILE || path.join(__dirname, "..", "..", ".env.local");
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m || process.env[m[1]] !== undefined) continue;
    process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, "$2");
  }
}

loadEnv();

module.exports = {
  baseUrl: (process.env.SIM_BASE_URL || "http://localhost:3001").replace(/\/$/, ""),
  clerkPublishableKey: process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY,
  clerkSecretKey: process.env.CLERK_SECRET_KEY,
  recordReplays: process.env.SIM_RECORD_REPLAYS === "1",
};
