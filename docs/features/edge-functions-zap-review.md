# Edge Function security review (#197)

Reviewed on 14 December 2026 on the C8 branch, based on commit `18216b0`.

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

## Pending

- Pass authenticated customer and provider traffic with synthetic data through ZAP to review successful JSON responses and application-level authorization. Exercise the external service paths with local test doubles or dedicated test configuration.
- Review the deployment gateway's CORS and server headers, then repeat the passive review for any Edge Functions that are added or changed before the C8 pull request is merged.
