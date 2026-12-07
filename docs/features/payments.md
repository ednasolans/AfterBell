# Feature guide: in-app payment of accepted enrolments (C4)

A family pays an accepted enrolment inside the app with Stripe, in test mode. This guide explains the payments table (#176). The Edge Functions (#177, #178) and the screens (#179, #180) are added as they are done.

## 1. Rules

- Only an **accepted** enrolment can be paid, and only by the family that made the request.
- A payment is **one period** of the activity price: an activity of 30 € per month is paid with 30 € (the first month). Recurring payments (Stripe Subscriptions) are future work (team decision).
- **Free activities** (price 0) are not paid: Stripe does not accept less than 0.50 €.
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

## 3. Files

| File | Content |
|---|---|
| `supabase/migrations/…_create_payments.sql` | The table, its RLS, `enrolment_paid_at`, the cancellation rule and the lists with `paid_at`. |
| `supabase/tests/payments.sql` | Who reads and writes, every constraint, the lists and the cancellation (32 checks, rolled back). |

## 4. Tests

```bash
docker exec -i supabase_db_AfterBell psql -U postgres -d postgres < supabase/tests/payments.sql
```

Every line must start with `ok`. They also run with `npx supabase test db`.
