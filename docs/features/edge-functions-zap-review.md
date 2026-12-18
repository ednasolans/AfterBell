# Edge Function security review (#197)

Initial review on 14 December 2026 on the C8 branch, based on commit `18216b0`. Final review on 18 December 2026 after merging the delivered `main` (`1e2c1b4`) into C8 (`b222baa`).

## Scope and method

ZAP 2.17.1 passively inspected HTTP traffic sent to the local Supabase CLI stack through the proxy. The Edge Functions runtime was started without the project's Edge Function secrets file. Each pass included four requests per route: a browser-style CORS preflight, a plain `OPTIONS`, and an unauthenticated `GET` and `POST`. Each pass used a fresh ZAP session and the passive scan queue was empty when alerts were collected. See the [ZAP passive scanning documentation](https://www.zaproxy.org/docs/api/#passive-scanning).

| Edge Function | Browser preflight | Plain OPTIONS | GET and POST without a session |
| --- | --- | --- | --- |
| `ai-recommendations` | 200 | 200 | 401 each |
| `generate-listing-from-photo` | 200 | 200 | 401 each |
| `generate-profile` | 200 | 200 | 401 each |
| `notify-new-activity` | 200 | 200 | 401 each |
| `recommendations` | 200 | 200 | 401 each |
| `remove-photo-background` | 200 | 200 | 401 each |
| `summarize-search` | 200 | 200 | 401 each |
| `translate-provider-description` | 200 | 200 | 401 each |

The browser preflight was answered by Kong. The plain `OPTIONS` reached the application handlers. The Edge runtime returned the unauthenticated `401` responses before the handlers ran.

## Findings and follow-up

| ZAP rule | Severity | Before | After | Evidence and disposition |
| --- | --- | ---: | ---: | --- |
| 10021 · X-Content-Type-Options Header Missing | Low | 8 | 0 | All eight plain `OPTIONS` responses now include `X-Content-Type-Options: nosniff`. The shared response helper also applies the header to JSON responses. |
| 10036 · Server Leaks Version Information | Low | 8 | 8 | Kong returned `Server: kong/2.8.1` on browser preflights. Confirm the header on the intended deployment gateway before deciding where to remove it. |
| 10098 · Cross-Domain Misconfiguration | Medium | 32 | 32 | The sampled responses advertised `Access-Control-Allow-Origin: *`. No sampled response advertised credentialed CORS, and every unauthenticated data request returned 401. Confirm which browser origins the application needs and review the policy at both the gateway and handler levels with authenticated traffic. |

The counts are alert instances across the eight routes. The shared response helper also sets `Cache-Control: no-store`, which was verified on all eight plain `OPTIONS` responses. All 253 Edge Function tests passed, including assertions for the new response headers.

## Final review (18 December)

The existing local database had a different migration history, so a separate Supabase CLI project was initialized with all the migrations from the delivered version. It listened on port 55321 and contained only seed data and synthetic customer and provider accounts. ZAP 2.17.1 observed 71 requests in each of two fresh sessions. AI summarization, photo processing and AI ranking were disabled with the existing configuration flags. No production service credentials were loaded. Stripe used a local signing secret and a synthetic event of an unsubscribed type, which required no real payment or external request.

The ten session-protected functions all returned 200 for plain `OPTIONS`, 401 for anonymous `POST`, and 405 for authenticated `GET` (both roles). Each also returned 200 for a browser preflight handled by Kong. Application-level responses for the authenticated requests and the two public routes are listed below. Both passes returned the expected status for every request.

| Edge Function | Customer POST | Provider POST | Public route checks |
| --- | --- | --- | --- |
| `ai-recommendations` | 200 (`NO_CITY`) | — | — |
| `create-payment-intent` | 404 for nonexistent request, 400 for missing request ID | 404 for nonexistent request | — |
| `generate-listing-from-photo` | 200 (`UNAVAILABLE` with processing disabled) | — | — |
| `generate-profile` | 403 (`forbidden`) | 409 (`no_technical_sheet`) | — |
| `join-family` | — | — | 400 without token, 302 with a synthetic token, 405 for POST |
| `notify-enrolment-accepted` | 200 (`NOTHING_TO_SEND`) | 200 (`NOTHING_TO_SEND`) | — |
| `notify-new-activity` | 404 for nonexistent activity | 404 for nonexistent activity | — |
| `recommendations` | 200 (`NO_CITY`) | — | — |
| `remove-photo-background` | 200 (`UNAVAILABLE` with processing disabled) | — | — |
| `stripe-webhook` | — | — | 400 without signature, 405 for GET, 200 for the signed fixture |
| `summarize-search` | 200 (`UNAVAILABLE` with summarization disabled) | — | — |
| `translate-provider-description` | 404 for nonexistent approved profile | — | — |

### Final ZAP findings

| Rule | Risk | Before | After | Disposition |
| --- | --- | ---: | ---: | --- |
| 10021 · X-Content-Type-Options Header Missing | Low | 4 | 0 | Fixed in the new payment, accepted-enrolment notification and webhook functions. The public family link also uses the shared security headers. |
| 10036 · Server Leaks Version Information | Low | 10 | 10 | Kong adds its version to the ten browser preflights. This is a local gateway response before the handler runs. The managed deployment has its own gateway and its header configuration is outside the local Edge Functions. |
| 10098 · Cross-Domain Misconfiguration | Medium | 57 | 57 | The gateway and app API allow browser origins with explicit bearer authorization. The Expo client persists its session on the device and supplies the access token to the API. No sampled response used `Access-Control-Allow-Credentials`, and all ten anonymous POST requests from another origin returned 401. Wildcard CORS supports the app's local web development and does not by itself grant access to private data. A hosted web client with a fixed origin can use a deployment-specific origin allowlist. |
| 10024 · Information Disclosure - Sensitive Information in URL | Informational | 1 | 1 | The public family invitation intentionally carries an opaque token in the shared URL. It expires after seven days and can be used once. Joining still requires an authenticated adult. The link response has `Cache-Control: no-store` and `Referrer-Policy: no-referrer`, including errors. Avoid including real invitation URLs in reports or logs. |
| Total | | 72 | 68 | No high-risk alerts in the sampled traffic. |

All 51 application-handler responses in the final pass included `Cache-Control: no-store` and `X-Content-Type-Options: nosniff`. Before the follow-up, only 37 and 34 respectively included those headers. The ten browser preflights and ten anonymous POST responses were produced by the gateway or runtime before the application handlers. Their headers are controlled by that infrastructure.

The new function handlers share the existing response headers. The Stripe webhook and family link use only the common security headers, because their public endpoints have different HTTP contracts. Unit tests cover successful payments with a Stripe fake, valid and invalid webhook signatures, expiry and changed bodies, push delivery with a fake sender, AI responses with fake LLM dependencies, family link validation and error responses. All 322 Deno tests passed, including the header assertions. This complements the live HTTP review without requiring paid AI, payment or notification service credentials.

The local review covers all twelve functions at the delivered revision. The remaining alerts are documented with their scope and rationale. Hosted gateway headers and real third-party service integration were outside the local scan and should be checked when validating a deployment.
