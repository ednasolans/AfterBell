# Feature guide: in-app payment of accepted enrolments (C4)

A family pays an accepted enrolment inside the app with Stripe, in test mode. This guide explains the payments table (#176) and the `create-payment-intent` Edge Function (#177). The webhook (#178) and the screens (#179, #180) are added as they are done.

## 1. Rules

- Only an **accepted** enrolment can be paid, and only by the family that made the request.
- A payment is **one period** of the activity price: an activity of 30 € per month is paid with 30 € (the first month). Recurring payments (Stripe Subscriptions) are future work (team decision).
- **Free activities** (price 0) are not paid. An activity costs 0 or at least 0,50 € (the Stripe minimum, team decision), so every other price can be charged.
- An activity that is **not published any more or has finished** cannot be paid (team decision).
- The amount always comes from the database, never from the app.
- An enrolment is **paid only when the Stripe webhook says so**, after verifying its signature. The app never marks a payment as paid.
- A **paid enrolment cannot be cancelled** from the app (team decision): the family talks to the provider. Refunds are future work.
- Paying providers directly (Stripe Connect) is out of scope and future work.

## 2. Payments table (#176)

`payments` keeps the payments of the enrolments. Families and providers only read it; only the Edge Functions write it, with the service role.

| Column | Content |
|---|---|
| `enrolment_request_id` | The enrolment that is paid. The payments go with it when it is deleted. |
| `amount_cents` | The amount in cents, 50 or more. |
| `currency` | Always `eur`. |
| `price_period` | The period of the price that is paid (`per_month`, `per_term`…). |
| `stripe_payment_intent_id` | The Stripe PaymentIntent, unique. |
| `status` | `pending` (created, not paid yet) or `succeeded` (confirmed by the webhook). |
| `paid_at` | When it was paid. Only when `succeeded`. |

- A declined card does not change the status: the PaymentIntent stays open, Stripe lets the family try again with it, and the PaymentSheet shows the error.
- An enrolment has **at most one pending payment** (a second tap reuses it) and **at most one succeeded payment** (it cannot be paid twice).
- **Who reads:** the family that made the request and the provider of the activity (RLS).

### Payment status of an enrolment

The enrolment has no payment column: it is paid when it has a succeeded payment. The lists return it as `paid_at` (`NULL` when it is not paid):

| Function | New columns |
|---|---|
| `my_enrolment_requests` | `activity_price`, `activity_price_period` (to show how much the family pays) and `paid_at`. |
| `provider_enrolment_requests` | `paid_at`. |

`cancel_enrolment_request` rejects a paid enrolment with `A paid enrolment cannot be cancelled`.

## 3. Edge Function `create-payment-intent` (#177)

`POST /functions/v1/create-payment-intent` with the session of the family and `{ "enrolmentRequestId": "…" }`.

It answers `{ clientSecret, amountCents, currency, pricePeriod }`: what the app needs to open the Stripe PaymentSheet (#179).

1. `prepare_enrolment_payment(p_request_id)` checks the rules with the family's session and returns the amount (one period of the price, in cents), the period, the activity and the payment in progress, if any.
2. **No payment in progress:** it creates a PaymentIntent in Stripe and saves it as `pending`. The description is the activity title; the metadata only has ids, nothing about the children.
3. **A payment in progress:** it reuses its PaymentIntent, so a second tap does not create a second charge.
   - If the provider changed the price since, the amount is updated in Stripe and in the table.
   - If it was cancelled in Stripe, its row is deleted and a new one is created.
   - If Stripe is already processing it or it succeeded, it answers `payment_in_progress`: the webhook (#178) will mark it as paid.
4. **Two calls at the same time:** the second one cannot save its payment (one pending payment per enrolment), so it cancels its PaymentIntent in Stripe and returns the first one.

| Answer | When |
|---|---|
| `200` | The PaymentIntent to pay |
| `400 invalid_request` | `enrolmentRequestId` is missing or is not a UUID |
| `401 unauthorized` | No session |
| `403 forbidden` | The enrolment belongs to another family |
| `404 not_found` | The enrolment does not exist |
| `409 not_accepted` | The enrolment is not accepted |
| `409 already_paid` | It is already paid |
| `409 not_available` | The activity was unpublished or has finished |
| `409 payment_in_progress` | Stripe is processing a payment of this enrolment |
| `422 free_activity` | The activity is free |
| `500 stripe_not_configured` | `STRIPE_SECRET_KEY` is not set |
| `502 stripe_error` | Stripe failed |

### Running it locally

1. Create a Stripe account in **test mode** and copy the secret key (*Developers → API keys*, `sk_test_…`).
2. Add it to `supabase/functions/.env` (ignored by git). It never goes to the app:
   ```
   STRIPE_SECRET_KEY=sk_test_...
   ```
3. Serve the function:
   ```bash
   npx supabase functions serve create-payment-intent --env-file supabase/functions/.env
   ```
4. Call it with the access token of a family that has an accepted enrolment. The PaymentIntent appears in the Stripe dashboard (test mode).

**Remote:** `npx supabase secrets set STRIPE_SECRET_KEY=sk_test_...` and `npx supabase functions deploy create-payment-intent`.

## 4. Files

| File | Content |
|---|---|
| `supabase/migrations/…_create_payments.sql` | The table, its RLS, `enrolment_paid_at`, the cancellation rule and the lists with `paid_at`. |
| `supabase/tests/payments.sql` | Who reads and writes, every constraint, the lists and the cancellation (32 checks, rolled back). |
| `supabase/migrations/…_prepare_enrolment_payment.sql` | The minimum price of activities and `prepare_enrolment_payment` (#177). |
| `supabase/tests/payment_preparation.sql` | The prices, which enrolments can be paid and how much (14 checks, rolled back). |
| `supabase/functions/create-payment-intent/handler.ts` | The logic, with its dependencies passed in. |
| `supabase/functions/create-payment-intent/index.ts` | Stripe (`npm:stripe`) and the Supabase clients. |
| `supabase/functions/tests/create_payment_intent.test.ts` | Deno tests with Stripe and the table in memory. |

## 5. Tests

```bash
docker exec -i supabase_db_AfterBell psql -U postgres -d postgres < supabase/tests/payments.sql
docker exec -i supabase_db_AfterBell psql -U postgres -d postgres < supabase/tests/payment_preparation.sql
```

Every line must start with `ok`. They also run with `npx supabase test db`.

The Edge Function: `deno test --allow-env` in `supabase/functions`. No test calls Stripe.
