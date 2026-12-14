# Feature guide: in-app payment of accepted enrolments (C4)

A family pays an accepted enrolment inside the app with Stripe, in test mode. This guide explains the payments table (#176), the `create-payment-intent` Edge Function (#177), the `stripe-webhook` Edge Function (#178), the family's Pay button (#179) and the payment status for the provider (#180).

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

## 4. Edge Function `stripe-webhook` (#178)

Stripe calls `POST /functions/v1/stripe-webhook` when a PaymentIntent changes. Stripe has no Supabase session, so the function has `verify_jwt = false` in `supabase/config.toml`: what proves that the event is real is the **Stripe signature** (`Stripe-Signature` header), checked with `STRIPE_WEBHOOK_SECRET` (`whsec_…`). A signature that is missing, wrong, for another body or older than 5 minutes is rejected with `400`, before anything is read.

| Event | What it does |
|---|---|
| `payment_intent.succeeded` | `mark_payment_succeeded` marks the payment as `succeeded`: the enrolment is paid. `paid_at` is the time of the event and `amount_cents` the amount Stripe charged. |
| `payment_intent.canceled` | Deletes the pending payment, so a new one can be started. |
| Any other | Ignored. |

`mark_payment_succeeded(p_payment_intent_id, p_amount_cents, p_paid_at)` can only be called with the service role. It locks the payment and returns:

| Result | Meaning |
|---|---|
| `marked` | The payment is now succeeded. |
| `already_paid` | Stripe sent the event again: nothing changes (**idempotent**). |
| `unknown` | No payment has this PaymentIntent, for example one of another environment that shares the Stripe test account. It is logged and ignored. |
| `duplicate` | The enrolment was already paid with another PaymentIntent. It is logged as an error, the payment stays pending, and the refund is done by hand in Stripe (refunds are future work). |

Stripe retries an event until it gets a `2xx`, so every handled or ignored event gets `200`, and only an error of ours (the database fails, the secret is missing) gets `500` and is sent again.

| Answer | When |
|---|---|
| `200 { received: true }` | The event was handled or ignored |
| `400 missing_signature` | No `Stripe-Signature` header |
| `400 invalid_signature` | The signature is not valid |
| `405 method_not_allowed` | Not a `POST` |
| `500 webhook_not_configured` | `STRIPE_WEBHOOK_SECRET` is not set |
| `500 internal_error` | Something else failed; Stripe retries |

**Known limitation:** if the family cancels the enrolment while the PaymentSheet is open and then pays, the payment is recorded on a cancelled enrolment. The provider sees it as paid and refunds it by hand.

### Running it locally

1. Install the [Stripe CLI](https://docs.stripe.com/stripe-cli) (`yay -S stripe-cli` on Arch).
2. Forward the events to the local function with `scripts/stripe.sh`. It runs the CLI with the `STRIPE_SECRET_KEY` of `supabase/functions/.env`, so it uses **the same Stripe account as the functions and the app**, whatever account `stripe login` is linked to. The first line prints the signing secret:
   ```bash
   ./scripts/stripe.sh listen --events payment_intent.succeeded,payment_intent.canceled \
     --forward-to localhost:54321/functions/v1/stripe-webhook
   ```
3. Add it to `supabase/functions/.env`. It only changes if the Stripe account changes:
   ```
   STRIPE_WEBHOOK_SECRET=whsec_...
   ```
4. Serve the functions: `npx supabase functions serve --env-file supabase/functions/.env`. Serve them again after changing the `.env`.
5. Pay a PaymentIntent created by `create-payment-intent` with a test card, from the app (section 5) or with the CLI:
   ```bash
   ./scripts/stripe.sh payment_intents confirm pi_... --payment-method pm_card_visa --return-url https://example.com
   ```
   The `stripe listen` terminal shows the event and `[200]`, and the enrolment has `paid_at`.

**Troubleshooting:**

- **No event arrives:** the listener is on another Stripe account than the keys (`stripe listen` alone uses the account of `stripe login`). Use `./scripts/stripe.sh`.
- **`[400]` in the listener:** `STRIPE_WEBHOOK_SECRET` is not the secret of this listener, or the functions were not served again after changing it.
- **Every request to `localhost:54321` hangs after serving the functions again:** Kong lost the address of the functions container. `docker restart supabase_kong_AfterBell`.
- **An event was lost** (the functions were down): Stripe has the payment, so send the event again. `./scripts/stripe.sh events list --type payment_intent.succeeded --limit 1` gives its `evt_…` id, then `./scripts/stripe.sh events resend evt_…`. The webhook is idempotent and `paid_at` keeps the time of the payment.

**Remote:** in the Stripe dashboard (test mode), *Developers → Webhooks → Add endpoint* with `https://<project>.supabase.co/functions/v1/stripe-webhook` and the events `payment_intent.succeeded` and `payment_intent.canceled`. Its signing secret is different from the local one: `npx supabase secrets set STRIPE_WEBHOOK_SECRET=whsec_...` and `npx supabase functions deploy stripe-webhook` (it reads `verify_jwt = false` from `config.toml`).

## 5. Paying in the app (#179)

The family pays in the **My requests** tab of the **Profile**. Each request card shows its payment:

| Request | What the card shows |
|---|---|
| Accepted, with a price, activity available | **Pay 35 € per month** |
| Accepted, free activity | *Free* |
| Paid | *Paid on 10/12/2026*, with a card icon. *Cancel request* is hidden. |
| Not accepted, or the activity is no longer available | Nothing about payment |

1. **Pay** calls `create-payment-intent` and opens the **Stripe PaymentSheet** with the `clientSecret`. The card data goes straight to Stripe: it never touches the app code or our database.
2. A **declined card** is shown inside the sheet, which lets the family try again. **Closing the sheet** does nothing: the next tap reuses the same PaymentIntent.
3. When Stripe accepts the payment, the card shows *Payment received, confirming…* and the list is loaded again **every 2 s**, until the webhook marks the enrolment as paid (*Paid on …*). After **20 s** it stops and says *Your payment is being confirmed. It will appear here shortly.*: the payment appears the next time the list loads.
4. **Errors** of the function have their own message in en/es/ca (`paymentErrors.ts`). After `already_paid` or `payment_in_progress` the list is loaded again, because it is out of date.
5. **Web:** the PaymentSheet only exists on Android and iOS, so the web shows *Payment is only available in the mobile app* instead of the button (team decision). `paymentSheet.web.ts` and `PaymentsProvider.web.tsx` keep Stripe out of the web bundle.

**Setup:** `@stripe/stripe-react-native` is included in Expo Go, so no build is needed. `PaymentsProvider` (in the root layout) sets up Stripe with `EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY` (`pk_test_…`) in `mobile/.env`. The publishable key and the secret key must be **of the same Stripe account**. Restart Expo with `npx expo start -c` after changing it. Without the key the app works and paying shows an error. If paying shows *The payment could not be completed*, the Metro console shows the reason Stripe gave (`Stripe initPaymentSheet failed: …`), for example a wrong publishable key.

### Trying it on the phone

1. Run the functions and `./scripts/stripe.sh listen …` as in section 4.
2. Log in as a family with an accepted enrolment of a paid activity, open **My requests** and tap **Pay**.
3. Pay with the test card `4242 4242 4242 4242`, any future date, any CVC and any postal code. `4000 0000 0000 0002` is declined and `4000 0025 0000 3155` asks for 3-D Secure.
4. The card changes to *Paid on …* a few seconds later.

## 6. Payment status for the provider (#180)

In **Enrolment requests** (`/requests`), a paid request shows the same *Paid on 12/12/2026* badge (`PaidBadge`) under its status. `provider_enrolment_requests` returns `paid_at` since #176, so no database change was needed.

An accepted request that is not paid shows nothing about payment (team decision): the list does not have the price, so it cannot tell "waiting for payment" from "free". There is no filter by payment; the badge is enough.

## 7. Files

| File | Content |
|---|---|
| `supabase/migrations/…_create_payments.sql` | The table, its RLS, `enrolment_paid_at`, the cancellation rule and the lists with `paid_at`. |
| `supabase/tests/payments.sql` | Who reads and writes, every constraint, the lists and the cancellation (32 checks, rolled back). |
| `supabase/migrations/…_prepare_enrolment_payment.sql` | The minimum price of activities and `prepare_enrolment_payment` (#177). |
| `supabase/tests/payment_preparation.sql` | The prices, which enrolments can be paid and how much (14 checks, rolled back). |
| `supabase/functions/create-payment-intent/handler.ts` | The logic, with its dependencies passed in. |
| `supabase/functions/create-payment-intent/index.ts` | Stripe (`npm:stripe`) and the Supabase clients. |
| `supabase/functions/tests/create_payment_intent.test.ts` | Deno tests with Stripe and the table in memory. |
| `supabase/migrations/…_mark_payment_succeeded.sql` | `mark_payment_succeeded`, only for the service role (#178). |
| `supabase/tests/payment_webhook.sql` | Who can mark a payment, idempotency, unknown and duplicate payments (10 checks, rolled back). |
| `supabase/functions/stripe-webhook/handler.ts` | The logic of the webhook, with its dependencies passed in. |
| `supabase/functions/stripe-webhook/verify.ts` | The Stripe signature check. |
| `supabase/functions/stripe-webhook/index.ts` | The service role client. |
| `supabase/functions/tests/stripe_webhook.test.ts` | Deno tests of the events, and of real signatures made with a test secret. |
| `scripts/stripe.sh` | The Stripe CLI with the key of `supabase/functions/.env`, for local tests. |
| `mobile/src/features/payments/api/createPaymentIntent.ts` | Calls `create-payment-intent` and keeps its error code (#179). |
| `mobile/src/features/payments/paymentSheet.ts` | Opens the Stripe PaymentSheet: `paid` or `cancelled`. `.web.ts`: payments are not available. |
| `mobile/src/features/payments/PaymentsProvider.tsx` | `StripeProvider` with the publishable key. `.web.tsx`: nothing. |
| `mobile/src/features/payments/paymentErrors.ts` | `PaymentError` and the messages for the family. |
| `mobile/src/features/enrolments/hooks/usePayEnrolment.ts` | Pays and waits for the webhook. |
| `mobile/src/features/enrolments/components/EnrolmentPayment.tsx` | The payment part of a request card. |
| `mobile/src/features/enrolments/components/PaidBadge.tsx` | *Paid on …*, in the lists of the family and of the provider (#180). |

## 8. Tests

```bash
docker exec -i supabase_db_AfterBell psql -U postgres -d postgres < supabase/tests/payments.sql
docker exec -i supabase_db_AfterBell psql -U postgres -d postgres < supabase/tests/payment_preparation.sql
docker exec -i supabase_db_AfterBell psql -U postgres -d postgres < supabase/tests/payment_webhook.sql
```

Every line must start with `ok`. They also run with `npx supabase test db`.

The Edge Functions: `deno test --allow-env` in `supabase/functions`. No test calls Stripe.

The app: `npx jest src/features/payments src/features/enrolments` in `mobile`, with the Edge Function and the PaymentSheet mocked (paying, waiting for the webhook, closing the sheet, errors, free and paid requests, the web).
