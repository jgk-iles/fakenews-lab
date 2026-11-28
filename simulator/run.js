#!/usr/bin/env node
/**
 * Quick runner without Artillery: a fixed number of visitors, printed step by
 * step. Use it to try a persona, debug a journey in a visible browser, or send
 * a small batch of traffic.
 *
 *   node run.js                                   # 10 visitors, persona mix from artillery.yml
 *   node run.js --persona newsletter --count 3
 *   node run.js --persona search --headed         # watch it
 *   node run.js --force subscribeSignedOut,completeSignUp,subscribeSignedIn,pay
 *   node run.js --count 50 --concurrency 4
 *
 * Options: --persona <name>  --count <n>  --concurrency <n>  --headed
 *          --force <rate,...> (always take those steps)  --base <url>
 *          --show-events (print each PostHog event the browser sends)
 */
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");
const { visit } = require("./lib/journey");
const config = require("./config");
const env = require("./lib/env");

function args() {
  const out = { count: 10, concurrency: 2, headed: false, force: [] };
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => argv[++i];
    if (a === "--persona") out.persona = next();
    else if (a === "--count") out.count = Number(next());
    else if (a === "--concurrency") out.concurrency = Number(next());
    else if (a === "--headed") out.headed = true;
    else if (a === "--force") out.force = next().split(",").filter(Boolean);
    else if (a === "--base") out.base = next();
    else if (a === "--show-events") out.showEvents = true;
    else {
      console.error(`Unknown option ${a}`);
      process.exit(1);
    }
  }
  for (const f of out.force) {
    if (!(f in config.rates)) {
      console.error(`--force ${f}: not a rate in config.js. Have: ${Object.keys(config.rates).join(", ")}`);
      process.exit(1);
    }
  }
  return out;
}

// Same persona mix as artillery.yml, so a plain `node run.js` looks like a
// small slice of the real run.
function weightedPersonas() {
  const yml = fs.readFileSync(path.join(__dirname, "artillery.yml"), "utf8");
  const pairs = [...yml.matchAll(/- name: ([\w-]+)\s+weight: (\d+)/g)].map((m) => [m[1], Number(m[2])]);
  const total = pairs.reduce((s, [, w]) => s + w, 0);
  return () => {
    let r = Math.random() * total;
    for (const [name, w] of pairs) if ((r -= w) < 0) return name;
    return pairs[0][0];
  };
}

async function main() {
  const opts = args();
  const pick = opts.persona ? () => opts.persona : weightedPersonas();
  const runId = process.env.SIM_RUN_ID || new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "");
  const baseUrl = (opts.base || env.baseUrl).replace(/\/$/, "");

  const browser = await chromium.launch({
    headless: !opts.headed,
    executablePath: process.env.SIM_CHROMIUM_PATH || undefined,
  });

  console.log(`run ${runId} → ${baseUrl}, ${opts.count} visitors, speed ${config.speed}`);
  const outcomes = {};
  const totals = { sent: 0, untagged: 0 };
  let started = 0;
  async function worker() {
    while (started < opts.count) {
      const n = ++started;
      const persona = pick();
      const res = await visit(browser, persona, {
        runId,
        label: `#${n}`,
        baseUrl,
        force: opts.force,
        showEvents: opts.showEvents,
        log: opts.count <= 5 || opts.headed ? console.log : undefined,
      });
      outcomes[res.outcome] = (outcomes[res.outcome] || 0) + 1;
      const variants = Object.entries(res.variants).map(([k, v]) => `${k}=${v}`).join(" ");
      totals.sent += res.events.sent;
      totals.untagged += res.events.untagged;
      const ev = `${res.events.sent} events${res.events.untagged ? `, ${res.events.untagged} UNTAGGED` : ""}`;
      console.log(`#${n} ${persona} [${res.device}] ${variants ? `{${variants}} ` : ""}→ ${res.outcome} (${ev})\n   ${res.steps.join(" → ")}`);
    }
  }
  await Promise.all(Array.from({ length: Math.max(1, opts.concurrency) }, worker));
  await browser.close();
  console.log("\noutcomes:", outcomes);
  console.log(`PostHog events sent: ${totals.sent}${totals.untagged ? ` (${totals.untagged} without the synthetic tag)` : ""}`);
  if (opts.count > 0 && totals.sent === 0) {
    console.log("No events left the browser. Is NEXT_PUBLIC_POSTHOG_KEY set for the site?");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
