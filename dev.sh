#!/usr/bin/env bash
# Local development: Next.js dev server + Stripe and Clerk webhook listeners.
# Usage: ./dev.sh        (Ctrl-C stops all three)
#        ./dev.sh --prod   production build instead of `next dev`, for the traffic
#                          simulator (simulator/): no doubled events from React
#                          Strict Mode, and simulator traffic switched on
set -uo pipefail
cd "$(dirname "$0")"

PORT=3001
ENV_FILE=.env.local
STRIPE_EVENTS=checkout.session.completed,customer.subscription.created,customer.subscription.updated,customer.subscription.deleted,invoice.payment_failed

[[ -f $ENV_FILE ]] || { echo "Missing $ENV_FILE (see .env.example)" >&2; exit 1; }

# Read one key from .env.local without sourcing the whole file.
env_get() {
  sed -n "s/^$1=//p" "$ENV_FILE" | tail -n1 | sed -e 's/^"\(.*\)"$/\1/' -e "s/^'\(.*\)'$/\1/"
}

STRIPE_SECRET_KEY=$(env_get STRIPE_SECRET_KEY)
STRIPE_WEBHOOK_SECRET=$(env_get STRIPE_WEBHOOK_SECRET)
CLERK_RELAY_TOKEN=$(env_get CLERK_WEBHOOK_RELAY_TOKEN)
[[ -n $STRIPE_SECRET_KEY ]] || { echo "STRIPE_SECRET_KEY is empty in $ENV_FILE" >&2; exit 1; }

# Always pass --api-key: the global stripe CLI login points at fakenews's sandbox, not the lab's.
listen_secret=$(stripe listen --api-key "$STRIPE_SECRET_KEY" --print-secret 2>/dev/null | grep -o 'whsec_[A-Za-z0-9]*' | head -n1)
if [[ -n $listen_secret && $listen_secret != "$STRIPE_WEBHOOK_SECRET" ]]; then
  echo "WARNING: STRIPE_WEBHOOK_SECRET in $ENV_FILE doesn't match the stripe listen secret." >&2
  echo "         Set STRIPE_WEBHOOK_SECRET=$listen_secret or Stripe webhooks will fail verification." >&2
fi

# Stop every child when this script exits (Ctrl-C, or one process dying).
trap 'trap - EXIT INT TERM; kill 0 2>/dev/null' EXIT INT TERM

prefix() { sed -u "s/^/[$1] /"; }

if [[ ${1:-} == --prod ]]; then
  # Overrides .env.local, and must be set at build time: Next bakes
  # NEXT_PUBLIC_* values into the client bundle.
  export NEXT_PUBLIC_SIMULATOR_ENABLED=true
  npx next build 2>&1 | prefix build
  [[ ${PIPESTATUS[0]} -eq 0 ]] || { echo "Build failed." >&2; exit 1; }
  npx next start -p "$PORT" 2>&1 | prefix next &
else
  npx next dev -p "$PORT" 2>&1 | prefix next &
fi

stripe listen --api-key "$STRIPE_SECRET_KEY" \
  --events "$STRIPE_EVENTS" \
  --forward-to "localhost:$PORT/api/stripe/webhook" 2>&1 | prefix stripe &

clerk_args=(--forward-to "http://localhost:$PORT/api/clerk/webhook")
[[ -n $CLERK_RELAY_TOKEN ]] && clerk_args+=(--token "$CLERK_RELAY_TOKEN")
npx clerk --mode human webhooks listen "${clerk_args[@]}" 2>&1 | prefix clerk &

echo "Running on http://localhost:$PORT — Ctrl-C to stop."
wait -n   # if any one of them exits, tear the rest down
echo "A process exited; stopping the others." >&2
