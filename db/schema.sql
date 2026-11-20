-- The join between Clerk and Stripe. The only place this mapping exists.
CREATE TABLE users (
  clerk_user_id       TEXT PRIMARY KEY,
  stripe_customer_id  TEXT UNIQUE,
  email               TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- The materialised view over Stripe's subscription events.
CREATE TABLE subscriptions (
  stripe_subscription_id  TEXT PRIMARY KEY,
  clerk_user_id           TEXT NOT NULL REFERENCES users(clerk_user_id),
  stripe_customer_id      TEXT NOT NULL,
  status                  TEXT NOT NULL,
  price_id                TEXT,
  current_period_end      TIMESTAMPTZ,
  cancel_at_period_end    BOOLEAN NOT NULL DEFAULT false,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX subscriptions_by_user ON subscriptions (clerk_user_id);

-- The deduplication ledger. See Chapter 6.
CREATE TABLE webhook_events (
  stripe_event_id  TEXT PRIMARY KEY,
  type             TEXT NOT NULL,
  received_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
