# The Daily Fabrication — Lab

Experimentation fork of [fakenews](https://github.com/jgk-iles/fakenews), the learning repo. Agents build freely here; nothing in this repo needs to stay tidy.

A paywalled news site with the billing and analytics layers deliberately left out.

Everything here exists to give your Stripe and PostHog code somewhere real to attach to: eight
articles, Clerk auth, and a server-side paywall whose decision runs through exactly one function.

```
npm run dev     # http://localhost:3000
```

---

## The two seams

Almost all of your work lands in these files. They are marked `★ SEAM ★` in the source.

| File | What it does now | What you replace it with |
|---|---|---|
| **`lib/entitlements.ts`** | Reads a `.env` toggle | A query against your subscription mirror |
| **`lib/analytics.ts`** | No-op `track()` / `identify()` | `posthog-js` |
| `components/Paywall.tsx` | Logs a warning on click | A Stripe Checkout server action |
| `components/ManageBillingButton.tsx` | Logs a warning on click | A Stripe Billing Portal session |
| `components/TrackEvent.tsx` | Fires one event per page | Nothing — it already works |
| `components/IdentifyOnAuth.tsx` | Calls `identify()` on sign-in | Nothing — it already works |

Each of those files carries a long comment explaining the design decision behind it and the
failure mode it's positioned to prevent. They're worth reading before you start.

---

## Prove the paywall is real

This is the one thing worth checking before you build anything on top of it.

```bash
curl -s localhost:3000/article/council-approves-roundabout-nobody-asked-for \
  | grep -c "The lights are to be placed in storage"
```

**`0`.** That sentence is the last paragraph of the article. You are not signed in, so the server
never rendered it, and it is not in the response — not hidden by CSS, not blurred, not sitting in a
collapsed div. Absent.

Now sign in, set `DEV_FORCE_ENTITLED=true` in `.env.local`, reload the article in the browser, and
the paragraph is there.

That difference is the whole point of the repo. A paywall that ships the text and asks the browser
not to paint it is one devtools panel away from being no paywall at all — and fully readable to
anything that doesn't run JavaScript, which includes every scraper.

### Seeing the unlocked state

`DEV_FORCE_ENTITLED` only applies to **signed-in** users, because `getEntitlement()` returns early
for anonymous readers before it reaches the override. That early return is deliberate: it's the
shape you want in production, where most news traffic is logged out and shouldn't cost a database
round-trip. So to see an unlocked article you have to sign in first, which also gets you through
the Clerk flow once.

---

## The newsroom: generated articles via Sanity

New articles arrive on their own. Three pieces:

```
GitHub Actions (every 6h)  →  newsroom/generate.ts  →  Sanity (CMS)  →  lib/cms.ts  →  the site
                               Claude writes one          private         60s cache
                               article in house style     dataset
```

| Piece | Where | What it does |
|---|---|---|
| **Newsroom** | `newsroom/`, `.github/workflows/newsroom.yml` | Every 6 hours, picks the section that has gone longest without a story, asks Claude (Haiku 5.5 by default) for an article in the paper's voice, avoiding headlines already run, and creates it in Sanity |
| **CMS** | Sanity, with a Studio config in `cms/` | Stores articles with the same teaser/body split as the seed data. Editors can fix or unpublish generated stories in the Studio |
| **Site** | `lib/cms.ts`, `lib/articles.ts` | Merges Sanity articles with the eight seed articles, newest first. With no Sanity configured, or Sanity down, it serves the seeds only |

The prompt (`newsroom/generate.ts`) keeps everything fictional: invented people, places and companies only, no real current events, and nothing a reader could mistake for real news.

### Setting it up

1. **Create a Sanity project** at sanity.io/manage (free tier is enough). Use dataset `production` and make it **private** (Datasets → production → Visibility). This matters: a public dataset serves the paywalled `body` to anyone who queries the API.
2. **Create two API tokens** (API → Tokens): a **Viewer** token for the site, an **Editor** token for the newsroom.
3. **Site env** (Vercel, then `vercel env pull .env.local`): `SANITY_API_PROJECT_ID`, `SANITY_API_DATASET`, `SANITY_API_READ_TOKEN=<viewer token>`. The Vercel Marketplace Sanity integration sets all three for you.
4. **GitHub secrets** (repo Settings → Secrets and variables → Actions): `ANTHROPIC_API_KEY`, `SANITY_PROJECT_ID`, `SANITY_WRITE_TOKEN=<editor token>`. Optional variables: `SANITY_DATASET`, `NEWSROOM_MODEL`.
5. **First article**: Actions → Newsroom → Run workflow. It shows on the front page within a minute.
6. **Studio (optional)**: `cd cms && npm install && SANITY_STUDIO_PROJECT_ID=<id> npx sanity deploy` gives editors a hosted Studio.

Run the newsroom locally:

```bash
cd newsroom && npm install
ANTHROPIC_API_KEY=... node generate.ts --dry-run     # print an article, upload nothing
ANTHROPIC_API_KEY=... SANITY_PROJECT_ID=... SANITY_WRITE_TOKEN=... node generate.ts --count 3
```

**Cost:** about 3k input and 1–2k output tokens per article. On Haiku 5.5 that is roughly $0.001 per article, or about $0.12 a month at four a day. Set `NEWSROOM_MODEL=claude-sonnet-5-5` for better jokes at about 20 times the cost.

**Schedule:** the cron line in `.github/workflows/newsroom.yml` sets it (currently 01:17, 07:17, 13:17 and 19:17 UTC). GitHub can start scheduled runs a few minutes late, and stops them on repos with no commits for 60 days.

---

## What's already decided (and why)

### Auth and entitlement are separate questions

```ts
const { userId }    = await auth();               // WHO is this?     — Clerk
const entitlement   = await getEntitlement(userId); // what may they READ? — you
```

Signed in is not paid up. Keeping these apart is what makes "I subscribed and it still won't let me
in" a debuggable state rather than a mystery.

### Stripe is the source of truth; your database is a mirror

`getEntitlement()` reads your database, never the Stripe API. It runs on every article view, and a
network call to Stripe per pageview would be slow, rate-limited, and an outage in someone else's
system taking your site down with it.

Stripe pushes state into your mirror via webhooks. Your app only ever reads the mirror.

### The article route is never cached

`app/article/[slug]/page.tsx` exports `dynamic = "force-dynamic"`, and `next.config.ts` deliberately
does **not** enable `cacheComponents`. Both have comments explaining what breaks otherwise. The
short version: caching a rendered article means serving one reader's entitled HTML to everyone.

---

## What you build next

### 1. The schema

Three tables, roughly:

- **`users`** — `clerk_user_id` (primary key), `stripe_customer_id`. The join between the two
  systems. It is a *mapping* table, not a mirror of Clerk: a row exists only once there is a Stripe
  customer to map to, so nothing is written at sign-up. Because `subscriptions` has a foreign key to
  it, every handler that writes a subscription must ensure the row first — Stripe delivers
  `customer.subscription.created` before `checkout.session.completed`, so neither handler can assume
  the other ran. (A Clerk `user.created` webhook would make this a true mirror and is worth building
  once you need to count accounts that never subscribed — but nothing here reads it that way.)
- **`subscriptions`** — `stripe_subscription_id`, `clerk_user_id`, `status`, `price_id`,
  `current_period_end`, `cancel_at_period_end`. This is what `getEntitlement()` reads.
- **`webhook_events`** — `stripe_event_id` (unique), `type`, `processed_at`. See idempotency below.

`DATABASE_URL` is already provisioned and in `.env.local`.

### 2. Checkout

`stripe.checkout.sessions.create({ mode: "subscription", ... })`, with **`client_reference_id` set
to the Clerk user id**. That field is the only thing in the resulting webhook payload that tells you
whose account to credit — Stripe has never heard of your users. Details are in
`components/Paywall.tsx`.

Store the returned `customer` id on the user row at the same time, so later events can be resolved
by customer id without depending on metadata.

### 3. The webhook

`app/api/stripe/webhook/route.ts`. Four things that will bite you, in the order you'll hit them:

**Raw body.** Signature verification hashes the exact bytes Stripe sent. In the App Router use
`await req.text()` and pass that string to `stripe.webhooks.constructEvent` — never a parsed object,
and never re-serialise it.

**The wrong signing secret.** `stripe listen` prints its own `whsec_...` on startup, and it is not
the one in the Stripe dashboard. Using the dashboard secret locally produces a signature failure
that looks exactly like a code bug.

**Idempotency.** Stripe retries on any non-2xx, and can deliver the same event more than once even
on success. Insert the event id into `webhook_events` with a unique constraint and return 200 early
on conflict, before doing any work.

**Ordering.** Events are not guaranteed to arrive in the order they occurred. A `subscription.updated`
can land before the `checkout.session.completed` that created it. The robust pattern is to treat the
event as a *signal* rather than data: re-fetch the subscription from Stripe by id and write that
current state, so a late-arriving stale event can't overwrite newer truth.

Events worth handling: `checkout.session.completed`, `customer.subscription.updated`,
`customer.subscription.deleted`, `invoice.payment_failed`.

Local loop:

```bash
stripe listen --forward-to localhost:3000/api/stripe/webhook
stripe trigger checkout.session.completed
```

**Return 200 fast.** Do the minimum synchronously; Stripe times out at 20 seconds and will retry
work you've already done.

### 4. The Billing Portal

One API call gets you card updates, plan changes, invoice history and cancellation, all hosted by
Stripe. See `components/ManageBillingButton.tsx`.

This is also where webhooks stop being optional: a reader can cancel inside the portal, on Stripe's
domain, and never return to your site. The webhook is the only way you find out.

### 5. PostHog

The call sites already exist — fill in `lib/analytics.ts` and the events start flowing.

Three things specific to this shape of app:

- **Identity stitching.** `components/IdentifyOnAuth.tsx` already calls `identify()` with the Clerk
  user id. Without it, the anonymous reader who hit a paywall and the signed-in one who subscribed
  are two different people in your funnel.
- **Server-side capture for conversions.** The subscription is confirmed in a webhook, where there
  is no browser. Capture it with `posthog-node`, passing the Clerk user id as `distinct_id` so it
  lands on the same person. Capturing on the checkout success page instead will undercount —
  redirects get lost and tabs get closed.
- **Proxy PostHog through your own domain.** Ad blockers eat a real share of analytics traffic on
  news sites. There's a commented rewrite in `next.config.ts`.

The funnel that matters, and which this substrate already emits the shape for:

```
home_viewed → paywall_shown → subscribe_clicked → [subscription_activated, from the webhook]
```

`paywall_shown` carries a `reason` (`signed_out` vs `no_subscription`), which splits your paywall
hits into people who need an account and people who have one and need to pay. Those are different
problems with different fixes.

---

## Simulated traffic

`simulator/` drives scripted readers through the site in headless browsers (Playwright, with
Artillery for sustained load), so PostHog has funnels and experiments to look at. The bots read,
hit the paywall, sign up with Clerk test emails, and pay with Stripe test cards. The funnel odds,
personas and A/B test effects are all in `simulator/config.js`. Bot events are tagged
`synthetic = true`. See `simulator/README.md`.

## Notes

- **Clerk** is running on a keyless development app created by `npx clerk@latest init`. It works as
  is; run `clerk auth login` to claim it, or swap `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and
  `CLERK_SECRET_KEY` in `.env.local` for an app you already own.
- **`DEV_FORCE_ENTITLED`** should be deleted once real entitlements exist. A global unlock switch is
  exactly the kind of thing that survives to production.
- **Every route currently renders dynamically**, including the front page — `<ClerkProvider>` in the
  root layout reads request headers. See the comment in `app/page.tsx`; it's a real cost, and worth
  revisiting once the gate is proven.
