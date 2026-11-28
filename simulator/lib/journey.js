const { devices } = require("playwright");
const config = require("../config");
const env = require("./env");
const accounts = require("./accounts");
const clerkBot = require("./clerk");
const stripeBot = require("./stripe");

/**
 * One visitor, start to finish: lands on the site, reads, maybe hits the
 * paywall, maybe signs up, maybe pays. Every decision is a weighted coin flip
 * using config.rates × the persona's multipliers × any experiment variant's
 * multipliers, so PostHog sees a funnel with the shape you configured.
 *
 * Runs in its own browser context (fresh cookies = a new anonymous visitor),
 * with the persona's device emulation.
 */

const DESKTOPS = ["Desktop Chrome", "Desktop Chrome", "Desktop Edge", "Desktop Firefox", "Desktop Safari"];

// Even with --force anotherArticle, a visit ends eventually.
const MAX_ARTICLES = 8;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rand = Math.random;
const between = (lo, hi) => lo + rand() * (hi - lo);

// Dwell for a human-ish number of seconds, scaled by config.speed.
const dwell = (lo, hi) => sleep(between(lo, hi) * 1000 * config.speed);

let slugsPromise;
function articleSlugs(baseUrl) {
  slugsPromise ??= fetch(`${baseUrl}/`)
    .then((r) => r.text())
    .then((html) => {
      const slugs = [...new Set([...html.matchAll(/\/article\/([a-z0-9-]+)/g)].map((m) => m[1]))];
      if (!slugs.length) throw new Error(`No article links found on ${baseUrl}/`);
      return slugs;
    });
  slugsPromise.catch(() => (slugsPromise = undefined));
  return slugsPromise;
}

function deviceOptions(name) {
  const device = name === "desktop" ? DESKTOPS[Math.floor(rand() * DESKTOPS.length)] : name;
  if (!devices[device]) throw new Error(`Unknown Playwright device "${device}"`);
  // Every desktop UA runs on Chromium here; only the reported browser varies.
  const { defaultBrowserType, ...opts } = devices[device];
  return { device, opts };
}

let warnedNoActivation = false;

async function visit(browser, personaName, options = {}) {
  const persona = config.personas[personaName];
  if (!persona) throw new Error(`Unknown persona "${personaName}". Have: ${Object.keys(config.personas).join(", ")}`);

  const baseUrl = options.baseUrl || env.baseUrl;
  const runId = options.runId || "adhoc";
  const force = new Set(options.force || []);
  const log = options.log || (() => {});
  const emit = options.emit || (() => {});
  const steps = [];
  // Prefix for log lines, so parallel visitors can be told apart.
  const who = options.label ? `${options.label} ${personaName}` : personaName;
  const step = (name, detail) => {
    steps.push(detail ? `${name}(${detail})` : name);
    emit(name);
    log(`  ${who}: ${name}${detail ? ` ${detail}` : ""}`);
  };

  const { device, opts } = deviceOptions(persona.device);
  const context = await browser.newContext({ ...opts, locale: "en-GB", timezoneId: "Europe/London" });
  const host = new URL(baseUrl).hostname;
  await context.addCookies(
    [
      ["sim_run", runId],
      ["sim_persona", personaName],
      ["sim_replay", env.recordReplays ? "1" : "0"],
    ].map(([name, value]) => ({ name, value, domain: host, path: "/" })),
  );
  await clerkBot.prepareContext(context);

  // Count PostHog requests in flight so we can wait for them before closing.
  let inflight = 0;
  const isIngest = (req) => req.url().includes("/ingest/");
  context.on("request", (req) => isIngest(req) && inflight++);
  context.on("requestfinished", (req) => isIngest(req) && inflight--);
  context.on("requestfailed", (req) => isIngest(req) && inflight--);

  // Decode what the browser sends to PostHog: counted for the summary, and
  // printed one by one with --show-events.
  const events = { sent: 0, untagged: 0 };
  const seen = new Set(); // retries resend the same events
  context.on("request", (req) => {
    if (!/\/ingest\/(e|i\/v0\/e|batch)\//.test(req.url())) return;
    for (const e of decodeEvents(req)) {
      if (e.uuid && seen.has(e.uuid)) continue;
      seen.add(e.uuid);
      events.sent++;
      if (!e.properties?.synthetic) events.untagged++;
      if (options.showEvents) log(`  ${who}:   ↳ posthog ${e.event}${e.properties?.synthetic ? "" : " (UNTAGGED)"}`);
    }
  });

  const page = await context.newPage();
  page.setDefaultNavigationTimeout(60000);
  page.setDefaultTimeout(30000);

  const multipliers = [persona.multiply || {}];
  const variants = {};
  const p = (name) => {
    const base = config.rates[name];
    if (base === undefined) throw new Error(`No rate "${name}" in config.rates`);
    return Math.min(1, multipliers.reduce((acc, m) => acc * (m[name] ?? 1), base));
  };
  const chance = (name) => force.has(name) || rand() < p(name);

  let account = null;
  let outcome = "left";

  try {
    // ── Land ───────────────────────────────────────────────────────────────
    const slugs = await articleSlugs(baseUrl);
    const pickSlug = () => slugs[Math.floor(rand() * slugs.length)];
    const landing = persona.returning ? "home" : persona.landing;
    const url = new URL(landing === "article" ? `/article/${pickSlug()}` : "/", baseUrl);
    for (const [k, v] of Object.entries(persona.utm || {})) url.searchParams.set(k, v);
    await page.goto(url.href, persona.referer ? { referer: persona.referer } : {});
    step("landed", `${device} ${url.pathname}`);

    const activated = await page
      .waitForFunction(() => Boolean(window.__simPosthog), null, { timeout: 15000 })
      .then(() => true, () => false);
    if (!activated) {
      if (!warnedNoActivation) {
        warnedNoActivation = true;
        console.error(
          "\n[simulator] PostHog didn't activate for simulator traffic, so no events would be sent.\n" +
            "  Is the site running with `next dev` (or NEXT_PUBLIC_SIMULATOR_ENABLED=true), with\n" +
            "  NEXT_PUBLIC_POSTHOG_KEY set? See components/SimulatorTag.tsx.\n",
        );
      }
      throw new Error("posthog not activated for simulator");
    }

    // ── Experiments ────────────────────────────────────────────────────────
    for (const [flag, effects] of Object.entries(config.experiments)) {
      const variant = await page.evaluate(async (key) => {
        const ph = window.__simPosthog;
        if (ph.getFeatureFlag(key) === undefined) {
          await new Promise((r) => { ph.onFeatureFlags(r); setTimeout(r, 5000); });
        }
        return ph.getFeatureFlag(key) ?? null;
      }, flag);
      variants[flag] = variant;
      if (variant != null && effects[String(variant)]) multipliers.push(effects[String(variant)]);
      step("variant", `${flag}=${variant}`);
    }

    // ── Returning reader signs in from the masthead ────────────────────────
    if (persona.returning && (await clerkBot.ready())) {
      account = accounts.pickRandom();
      if (account) {
        await dwell(1, 4);
        await page.locator(".masthead-actions button", { hasText: "Sign in" }).click();
        step("sign_in_modal");
        await dwell(1, 3);
        const res = await clerkBot.completeSignIn(page, account.email, rand);
        await page.waitForLoadState("load");
        step("signed_in", res.via + (res.uiError ? ` ui-failed: ${res.uiError}` : ""));
      }
    }

    // ── Read ───────────────────────────────────────────────────────────────
    let articlesRead = 0;
    while (true) {
      if (!page.url().includes("/article/")) {
        await dwell(2, 8); // scanning the front page
        await scroll(page, between(200, 900));
        if (articlesRead === 0 ? !chance("clickArticle") : false) {
          step("bounced_from_home");
          break;
        }
        const cards = page.locator(".card-title a");
        const n = await cards.count();
        await cards.nth(Math.floor(rand() * n)).click();
        await page.waitForURL(/\/article\//);
      }
      articlesRead++;
      const slug = page.url().split("/article/")[1].split(/[?#]/)[0];
      step("article", slug);
      await dwell(3, 12); // reading the teaser
      await scroll(page, between(300, 800));

      const result = await atArticle(page, { chance, p, force, step, account, runId });
      if (result.account) account = result.account;
      if (result.stop) {
        outcome = result.stop;
        break;
      }

      if (account?.subscribed && chance("visitAccount")) {
        await page.locator(".masthead-actions a", { hasText: "Account" }).click();
        await page.waitForURL(/\/account/);
        step("account_page");
        await dwell(3, 10);
        await page.goto(new URL("/", baseUrl).href);
      }

      if (articlesRead >= MAX_ARTICLES || !chance("anotherArticle")) break;
      if (page.url().includes("/article/")) {
        await page.locator("a.back").click();
        await page.waitForURL((u) => u.pathname === "/");
      }
    }
    if (outcome === "left") outcome = account?.subscribed ? "subscriber_left" : "left";
  } catch (err) {
    outcome = "error";
    step("error", err.message.split("\n")[0]);
    if (options.throwErrors) throw err;
  } finally {
    // Let the last effects fire, and their PostHog requests finish: navigating
    // away cancels a request still in flight.
    await sleep(500);
    for (let i = 0; i < 50 && inflight > 0; i++) await sleep(100);
    await page.goto("about:blank").catch(() => {});
    for (let i = 0; i < 30 && inflight > 0; i++) await sleep(100);
    await context.close();
  }

  return { persona: personaName, device, variants, steps, outcome, events };
}

// posthog-js gzips its batches; decode them for --show-events.
function decodeEvents(req) {
  try {
    let buf = req.postDataBuffer();
    if (!buf) return [];
    if (buf[0] === 0x1f && buf[1] === 0x8b) buf = require("zlib").gunzipSync(buf);
    let text = buf.toString("utf8");
    if (text.startsWith("data=")) text = Buffer.from(decodeURIComponent(text.slice(5)), "base64").toString("utf8");
    const body = JSON.parse(text);
    const list = Array.isArray(body) ? body : body.batch || [body];
    return list.filter((e) => e && e.event);
  } catch {
    return [];
  }
}

async function scroll(page, px) {
  await page.evaluate((y) => window.scrollBy({ top: y, behavior: "smooth" }), px).catch(() => {});
}

const onSubscribePage = (page) => new URL(page.url()).pathname === "/subscribe";

// What stands between the reader and the article, or null if nothing does.
// On an article that's the paywall; on /subscribe it's the plan card, which
// prints the same entitlement reason ("active" there means entitled).
async function paywallReason(page) {
  const gate = page.locator(onSubscribePage(page) ? ".plan" : ".paywall");
  if (!(await gate.isVisible().catch(() => false))) return null;
  const reason = (await gate.locator(".debug code").textContent().catch(() => null))?.trim() || "unknown";
  return reason === "active" ? null : reason;
}

// The main call to action on the current page: the paywall's button, or the
// plan card's on /subscribe.
const ctaLocator = (page) => page.locator(onSubscribePage(page) ? ".plan .plan-cta" : ".paywall .btn-solid").first();

// From /subscribe, follow its "Back to <article>" link.
async function backToArticle(page) {
  if (!onSubscribePage(page)) return;
  await page.locator(".subscribe-return a").click();
  await page.waitForURL(/\/article\//);
}

// Every bot runs on Chromium, including the ones reporting Safari. For a
// Safari user agent, Clerk's server-side handshake sets SameSite=None cookies
// without Secure (real Safari rejects Secure cookies on http://localhost), and
// Chromium drops them. So once the 60-second session token has expired, e.g.
// after a minute on Stripe Checkout, the server sees a Safari bot as signed out.
// clerk-js sets its own cookies in a form Chromium keeps, so have it mint a
// fresh token before reloading.
async function refreshClerkSession(page) {
  await page
    .waitForFunction(() => window.Clerk?.loaded, null, { timeout: 5000 })
    .then(() => page.evaluate(() => window.Clerk.session?.getToken({ skipCache: true })))
    .catch(() => {});
}

// Wait for the server-rendered paywall to change from `from` (e.g. after
// signing in), reloading once if a client-side redirect didn't refresh it or
// the session went stale.
async function waitForReasonChange(page, from, ms = 8000) {
  const deadline = Date.now() + ms;
  let reloaded = false;
  while (Date.now() < deadline) {
    const reason = await paywallReason(page);
    // Signed in, then "signed_out": the session cookie went stale (see above).
    const stale = reason === "signed_out" && from !== "signed_out";
    if (reason !== from && !stale) return reason;
    if (!reloaded && (stale || Date.now() > deadline - ms / 2)) {
      reloaded = true;
      await refreshClerkSession(page);
      await page.reload();
    }
    await sleep(500);
  }
  return paywallReason(page);
}

let warnedNoWebhook = false;

/** Entitled: read the whole article. */
async function readFull(page, step) {
  const minutes = Number((await page.locator(".byline").textContent()).match(/(\d+) min read/)?.[1] || 3);
  step("read_full");
  for (let i = 0; i < 4; i++) {
    await sleep(Math.min(120, minutes * 60 * between(0.3, 1)) * 250 * config.speed);
    await scroll(page, between(400, 1200));
  }
}

async function atArticle(page, { chance, p, force, step, account, runId }) {
  let reason = await paywallReason(page);

  if (reason === null) {
    await readFull(page, step);
    return {};
  }

  if (reason === "lookup_failed") {
    step("paywall", "lookup_failed (is DATABASE_URL set?)");
    return { stop: "lookup_failed" };
  }

  step("paywall", reason);

  if (reason === "signed_out") {
    if (!chance("subscribeSignedOut")) return {};
    // The paywall's Subscribe links to the /subscribe landing page, whose
    // Subscribe button opens the sign-up modal.
    await dwell(1, 4);
    await ctaLocator(page).click();
    await page.waitForURL(/\/subscribe/);
    step("subscribe_page");
    await dwell(3, 10); // reading the pitch
    await ctaLocator(page).click();
    step("subscribe_clicked");
    await dwell(2, 6);

    if (!(await clerkBot.ready()) || !chance("completeSignUp")) {
      await clerkBot.closeModal(page);
      step("abandoned_sign_up");
      await backToArticle(page);
      return {};
    }

    const email = `sim-${runId}-${Math.random().toString(36).slice(2, 8)}+clerk_test@${config.emailDomain}`;
    const res = await clerkBot.completeSignUp(page, email, rand);
    account = { email, userId: res.userId, subscribed: false };
    accounts.save(account);
    step("signed_up", res.via + (res.uiError ? ` ui-failed: ${res.uiError}` : ""));

    // Sign-up returns to /subscribe, now offering Checkout.
    reason = await waitForReasonChange(page, "signed_out");
    if (reason === null) {
      await backToArticle(page);
      return { account };
    }
    step(onSubscribePage(page) ? "plan" : "paywall", reason);
  }

  if (reason === "no_subscription" || reason === "canceled") {
    if (!chance("subscribeSignedIn")) {
      await backToArticle(page);
      return { account };
    }
    await dwell(1, 5);
    await ctaLocator(page).click();
    step("checkout_clicked");
    await page.waitForURL(/checkout\.stripe\.com/, { timeout: 45000 });
    await dwell(3, 10);

    // Three-way: pay, click back (cancel), or just close the tab.
    const u = rand();
    const pPay = p("pay");
    if (force.has("pay") || (!force.has("cancelCheckout") && u < pPay)) {
      await stripeBot.pay(page, rand);
      account = { ...account, subscribed: true };
      accounts.save(account);
      step("paid");
      // Access arrives via the Stripe webhook, usually within a few seconds.
      reason = await waitForReasonChange(page, reason, 12000);
      if (reason !== null && !warnedNoWebhook) {
        warnedNoWebhook = true;
        console.error(
          `\n[simulator] Paid, but the article is still paywalled (paywall: ${reason}). Is the Stripe webhook\n` +
            "  being forwarded (./dev.sh runs `stripe listen`)?\n",
        );
      }
      if (reason === null) {
        // Checkout from /subscribe returns there; the article is one click back.
        await backToArticle(page);
        await readFull(page, step);
      } else {
        await backToArticle(page);
      }
      return { account };
    }
    if (force.has("cancelCheckout") || u < pPay + p("cancelCheckout")) {
      await stripeBot.cancel(page);
      step("checkout_canceled");
      await dwell(2, 6);
      await backToArticle(page);
      return { account };
    }
    step("checkout_abandoned");
    return { account, stop: "abandoned_checkout" };
  }

  if (reason === "past_due") step("past_due_paywall");
  return { account };
}

module.exports = { visit, articleSlugs };
