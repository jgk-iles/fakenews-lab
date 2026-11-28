/**
 * Everything you'd want to tweak lives here: how fast the bots move, how
 * likely each step of the funnel is, who the visitors are, and how any A/B
 * test variants change their behaviour.
 */

module.exports = {
  // ── Timing ────────────────────────────────────────────────────────────────
  // Real-looking dwell times (seconds) are multiplied by this. 1 = human pace,
  // 0.2 = five times faster. PostHog only sees the timestamps, so faster runs
  // just mean shorter session durations in your charts.
  speed: Number(process.env.SIM_SPEED ?? 0.3),

  // ── The funnel ────────────────────────────────────────────────────────────
  // Base probability of each step, before persona and experiment multipliers.
  rates: {
    // Front page → clicks an article (the rest bounce from the front page).
    clickArticle: 0.65,
    // After an article, goes on to read another one (geometric: 0.35 means a
    // visitor averages ~1.5 articles).
    anotherArticle: 0.35,
    // Signed out, hits the paywall → clicks Subscribe (opens sign-up modal).
    subscribeSignedOut: 0.08,
    // In the sign-up modal → actually finishes signing up.
    completeSignUp: 0.45,
    // Signed in without a subscription, sees the paywall → clicks Subscribe.
    subscribeSignedIn: 0.55,
    // On the Stripe Checkout page: pays / clicks back (cancel) / closes the tab.
    pay: 0.55,
    cancelCheckout: 0.15, // the remainder (here 30%) just leaves
    // A subscriber visits /account during their visit.
    visitAccount: 0.15,
  },

  // ── Who visits ────────────────────────────────────────────────────────────
  // Each persona is an Artillery scenario (see artillery.yml for the weights)
  // and can be run on its own with `node run.js --persona <name>`.
  //   device:      a Playwright device name, or "desktop"
  //   landing:     "home" or "article" (straight onto an article, e.g. from search)
  //   utm/referer: where they came from, as PostHog will record it
  //   multiply:    multipliers on the rates above
  personas: {
    "mobile-social": {
      device: "iPhone 13",
      landing: "article",
      referer: "https://l.facebook.com/",
      utm: { utm_source: "facebook", utm_medium: "social" },
      multiply: { anotherArticle: 0.6, subscribeSignedOut: 0.4, pay: 0.8 },
    },
    "desktop-direct": {
      device: "desktop",
      landing: "home",
      multiply: {},
    },
    "search": {
      device: "desktop",
      landing: "article",
      referer: "https://www.google.com/",
      multiply: { anotherArticle: 0.8, subscribeSignedOut: 0.7 },
    },
    "newsletter": {
      device: "desktop",
      landing: "article",
      utm: { utm_source: "newsletter", utm_medium: "email", utm_campaign: "weekly" },
      multiply: { anotherArticle: 1.6, subscribeSignedOut: 2.2, completeSignUp: 1.3 },
    },
    // Signs in to an account an earlier run created. Subscribers read freely;
    // the rest hit the "no subscription" paywall. Falls back to behaving like
    // desktop-direct until some accounts exist.
    "returning": {
      device: "desktop",
      landing: "home",
      returning: true,
      multiply: { anotherArticle: 1.8 },
    },
  },

  // ── A/B tests ─────────────────────────────────────────────────────────────
  // Keyed by PostHog feature flag key. For each variant, multipliers on the
  // rates above. The bot reads its variant with posthog.getFeatureFlag(), which
  // also records the exposure ($feature_flag_called) that PostHog experiments
  // count, so this works even before the site renders the variant differently.
  //
  // Example: a paywall copy test where "test" lifts sign-up clicks by 30%.
  //
  //   "paywall-copy": {
  //     control: {},
  //     test: { subscribeSignedOut: 1.3 },
  //   },
  experiments: {
    // PostHog experiment "Paywall copy (simulated)": the true effect is +30%
    // paywall Subscribe clicks from signed-out readers in the test variant.
    "paywall-copy": {
      control: {},
      test: { subscribeSignedOut: 1.3 },
    },
  },

  // ── Accounts ──────────────────────────────────────────────────────────────
  // Simulated sign-ups use Clerk test emails: any address containing
  // "+clerk_test" on a development instance accepts the code 424242 and never
  // sends mail. `npm run cleanup` deletes them.
  emailDomain: "example.com",
};
