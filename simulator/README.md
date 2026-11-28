# Traffic simulator

Scripted readers who click around The Daily Fabrication in real (headless) browsers, so PostHog fills
up with funnels, sessions and experiment results you can actually play with.

Every visitor is a fresh Chromium context running one **persona**. It lands on the site, reads a few
teasers, hits the paywall, and with configurable odds clicks through to the /subscribe page, signs up
through the real Clerk modal, and pays on Stripe's test Checkout. Because it's a real browser, posthog-js, feature
flags, `identify()` and the Stripe/Clerk webhooks all behave exactly as they do for people.

```
Artillery (arrival rate, persona mix)          artillery.yml
  └─ processor.js → lib/journey.js            one visitor: land → read → paywall → sign up → pay
                      ├─ lib/clerk.js          sign-up / sign-in modals (Clerk test emails)
                      ├─ lib/stripe.js         Checkout with 4242 4242 4242 4242
                      └─ config.js             funnel rates, personas, A/B effects  ← tweak this
run.js                                         same journeys without Artillery, for small batches/debugging
components/SimulatorTag.tsx (in the app)       lets bot traffic through posthog-js and tags it
```

## Setup

```bash
cd simulator
npm install
npx playwright install chromium
```

The simulator reads Clerk keys from the app's `.env.local`, so there's nothing else to configure.

Then start the site the usual way, in another terminal:

```bash
./dev.sh --prod   # production build on :3001, plus the Stripe and Clerk webhook listeners
```

Use `--prod` when you want accurate event counts. Plain `./dev.sh` runs `next dev`, where React's
Strict Mode runs each effect twice, so every `$pageview` and `paywall_shown` is sent twice. Funnels
and experiment results are still right (PostHog counts each person once per step), but event totals
are doubled. `--prod` also switches simulator traffic on for the build. Rebuilds take a minute, so
plain `./dev.sh` is fine for quick checks.

The webhook listeners matter: without `stripe listen`, bots pay, but their subscription never
activates, and `subscription_created` / `signed_up` never reach PostHog.

## Run it

```bash
npm run visitors -- --count 5                 # five visitors, printed step by step
npm run traffic                               # Artillery: 1 visitor/s for ~11 minutes
```

Quick runs with `run.js`:

```bash
node run.js --persona newsletter --count 3    # one persona
node run.js --persona search --headed         # watch a bot in a visible browser
node run.js --count 50 --concurrency 4        # a bigger batch, no Artillery needed
node run.js --show-events --count 2           # print every PostHog event the browser sends
node run.js --force subscribeSignedOut,completeSignUp,subscribeSignedIn,pay --count 1
                                              # always take those steps: a guaranteed full conversion
```

Artillery prints `sim.*` counters (steps reached, outcomes, `sim.posthog_events`) alongside its
usual metrics. To point it somewhere else, e.g. a Vercel preview:

```bash
npx artillery run artillery.yml --target https://your-preview.vercel.app
```

Previews need `NEXT_PUBLIC_SIMULATOR_ENABLED=true` set on that deployment (see below), and Vercel's
deployment protection or bot protection may need to let the traffic through.

`SIM_SPEED` (default `0.3`) scales every dwell time: `SIM_SPEED=1` is human pace, `0.1` is fast.

## Shaping the data

Everything lives in **`config.js`**:

- **`rates`**: the base probability of each funnel step. Examples: front page → article (65%),
  paywall → Subscribe (8%), modal → finishes sign-up (45%), Checkout → pays (55%), cancels (15%) or
  closes the tab (the rest).
- **`personas`**: who visits: device, landing page, referrer/UTM, and multipliers on those rates.
  `mobile-social` converts badly, `newsletter` converts well, and `returning` signs back in to
  accounts earlier runs created. That's a lot of material for breakdowns.
- The persona mix (how many of each arrive) is the `weight` on each scenario in `artillery.yml`.

## A/B tests

1. In PostHog, create an experiment, e.g. flag key `paywall-copy` with variants `control` and `test`.
2. Optionally make the site render the variant (`useFeatureFlag("paywall-copy")` in `Paywall.tsx`).
   It works without this too.
3. Tell the bots how each variant changes their behaviour, in `config.js`:

   ```js
   experiments: {
     "paywall-copy": {
       control: {},
       test: { subscribeSignedOut: 1.3 },   // 30% more Subscribe clicks
     },
   },
   ```

4. Run traffic. Each bot calls `posthog.getFeatureFlag("paywall-copy")`, which also records the
   `$feature_flag_called` exposure that PostHog experiments count. It then applies that variant's
   multipliers.

You know the true effect, so you can check whether PostHog finds it, how many visitors that takes,
and what a null result looks like (set both variants to `{}`).

## Telling fake traffic from real

Bot traffic only works where `components/SimulatorTag.tsx` is active: `next dev`, or any build with
`NEXT_PUBLIC_SIMULATOR_ENABLED=true`. It only affects browsers carrying the simulator's `sim_run`
cookie. For those browsers it:

- turns off posthog-js's bot filter, which otherwise drops every event from a headless browser.
  Events arrive with `$browser_type = bot`.
- adds `synthetic = true`, `sim_run` (one id per run) and `sim_persona` to every browser event.
- keeps session replay off, so bots don't use up the recording quota. Set `SIM_RECORD_REPLAYS=1`
  to record them.
- sends events immediately instead of batching them, so none are lost when a bot closes its browser.

Server-side events (`checkout_started`, `signed_up`, `subscription_created`) don't carry those
properties, but the people do: every simulated account's email is `sim-…+clerk_test@example.com`.

To hide bots from an insight, add the filter `synthetic` **is not set**. Or put it in Project
settings → "Filter out internal and test users", together with "email does not contain
`+clerk_test`", and toggle that filter per insight. To look at one run only, filter on `sim_run`.

Everything goes into whichever PostHog project `NEXT_PUBLIC_POSTHOG_KEY` points at, which for this
repo is the lab project. Bots count towards the PostHog event quota (anywhere from one to a few dozen events per
visitor).

## Clerk and Stripe

- **Clerk**: development instances only (the simulator refuses an `sk_live_` key). Bots get past bot
  protection with a Clerk testing token. They sign up with `+clerk_test` emails, which accept the code
  `424242` and send no mail. If the modal UI changes and a bot can't get through it, the bot creates the
  user via the Backend API instead and signs in with a ticket; the step shows `signed_up(api ui-failed: …)`.
- **Stripe**: test mode only (the bot refuses to type a card into a non-`cs_test_` Checkout).
  Payments use `4242 4242 4242 4242`.

## Cleaning up

```bash
npm run cleanup            # lists simulator users in Clerk
npm run cleanup -- --yes   # deletes them and forgets them locally
```

Clerk development instances cap the number of users, so run this now and then. Stripe test
customers and the `subscriptions` rows stay. Stripe's dashboard can delete all test data if you want
those gone too.

## Troubleshooting

- **"PostHog didn't activate for simulator traffic"**: the site isn't running under `next dev` or
  with `NEXT_PUBLIC_SIMULATOR_ENABLED=true`, or `NEXT_PUBLIC_POSTHOG_KEY` is missing.
- **`paywall(lookup_failed)`**: the site can't reach its database.
- **"Paid, but the article is still paywalled"**: the Stripe webhook isn't being forwarded. Use
  `./dev.sh`.
- **A step keeps failing**: `node run.js --persona <name> --headed --force <steps>` and watch
  it. Clerk's or Stripe's markup may have moved; the selectors are in `lib/clerk.js` and
  `lib/stripe.js`.
