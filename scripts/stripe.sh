#!/usr/bin/env bash
# Runs the Stripe CLI with the test secret key of supabase/functions/.env, so
# it always uses the same Stripe account as the Edge Functions and the app,
# whatever account `stripe login` was linked to. The key is never printed.
#   ./scripts/stripe.sh listen --events payment_intent.succeeded,payment_intent.canceled \
#     --forward-to localhost:54321/functions/v1/stripe-webhook
#   ./scripts/stripe.sh events list --type payment_intent.succeeded --limit 1
set -euo pipefail

env_file="$(dirname "$0")/../supabase/functions/.env"
key="$(sed -n 's/^STRIPE_SECRET_KEY=//p' "$env_file" 2>/dev/null || true)"
if [[ "$key" != sk_test_* ]]; then
  echo "Add STRIPE_SECRET_KEY=sk_test_... to supabase/functions/.env first" >&2
  exit 1
fi

STRIPE_API_KEY="$key" exec stripe "$@"
