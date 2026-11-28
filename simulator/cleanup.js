#!/usr/bin/env node
/**
 * Deletes the Clerk users the simulator created (emails starting "sim-" and
 * containing "+clerk_test"), and forgets them locally.
 *
 *   node cleanup.js          # list what would be deleted
 *   node cleanup.js --yes    # delete
 *
 * Stripe test customers and the subscriptions rows in your database are left
 * alone; Stripe's test data can be cleared from the dashboard (Developers →
 * "Delete all test data") if you want a clean slate there too.
 */
const env = require("./lib/env");
const accounts = require("./lib/accounts");
const { api } = require("./lib/clerk");

async function main() {
  if (!env.clerkSecretKey?.startsWith("sk_test_")) {
    throw new Error("Needs a development CLERK_SECRET_KEY (sk_test_...) in .env.local");
  }
  const doIt = process.argv.includes("--yes");
  const found = [];
  for (let offset = 0; ; offset += 100) {
    const page = await api().users.getUserList({ query: "+clerk_test", limit: 100, offset });
    for (const u of page.data) {
      const email = u.emailAddresses[0]?.emailAddress || "";
      if (email.startsWith("sim-") && email.includes("+clerk_test")) found.push({ id: u.id, email });
    }
    if (page.data.length < 100) break;
  }

  console.log(`${found.length} simulator users in Clerk`);
  if (!doIt) {
    for (const u of found.slice(0, 20)) console.log(`  ${u.id}  ${u.email}`);
    if (found.length) console.log("Run with --yes to delete them.");
    return;
  }
  for (const u of found) {
    await api().users.deleteUser(u.id);
    console.log(`  deleted ${u.email}`);
  }
  accounts.clear();
  console.log("Done; local account list cleared.");
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
