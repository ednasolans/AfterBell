# AI search summary (F14)

Above the search results, a customer sees a short summary of them written by
AI (at most 3 sentences). The results never wait for it: they are shown
first, and the summary appears when it is ready or does not appear at all.

## Flow

1. The search screen shows the results.
2. If there is at least one result, `SearchSummary` calls the
   `summarize-search` Edge Function with the same filters.
3. The function runs the same search again with the customer's session, so
   only published activities are used and the app cannot send its own results.
4. It sends the first 10 results to the LLM, validates the answer and returns
   it with a status.
5. The app shows the summary with an **AI summary** label, how many
   activities and which filters it was written from, a *How is this
   generated?* note and a note that it was written by AI. Every other status
   has its own message (#262).

## Edge Function `summarize-search`

`POST` with `{ query, categories, ageMin, ageMax, city, postalCode, priceMin, priceMax, pricePeriod }` (all optional; the same filters as `search_activities`, see [search-filters.md](search-filters.md)). Filters that the search rejects are answered with `400 invalid_request`.
Text is at most 100 characters (the search text also has at least 2, like `search_activities`) and prices are numbers ≥ 0.

| Status | Meaning | App |
|---|---|---|
| `READY` | `summary` and `activityCount` included | Shows it, with "Based on N activities" |
| `NO_RESULTS` | The search found nothing | "There are no activities to summarise for this search." |
| `UNAVAILABLE` | Disabled, timeout, LLM error or invalid answer | "The AI summary is not available right now." + *Try again* |
| `RATE_LIMITED` | Too many summaries for this user | "You have asked for many summaries…" (no retry: it would fail) |

`activityCount` (#262) is how many results the LLM saw: the results of the search, at most `SUMMARY_MAX_RESULTS` (10). It is also returned for cached summaries, because the cache key includes the result ids. It costs no tokens: it is not part of the prompt.

| Code | HTTP | Meaning |
|---|---|---|
| `invalid_request` | 400 | Invalid body or filters |
| `unauthorized` | 401 | No valid session |
| `method_not_allowed` | 405 | Not POST |
| `llm_not_configured` | 500 | Missing LLM secrets |
| `internal_error` | 500 | Unexpected error |

### Rules (#114)

- **Timeout:** 8 s and one attempt. The customer is already looking at the
  results.
- **Cache:** identical searches with the same results and locale reuse the summary for
  30 min (`search_summary_cache`). The key is a SHA-256 hash of the prompt
  version, the locale, the normalised filters and the result ids. The search text is never
  stored.
- **Rate limit:** `register_search_summary_request()` counts only real calls to
  the LLM. Cached summaries are free.
- **Service role:** only for the cache and the rate limit, two tables with no
  client access. A user who could write the shared cache could show a fake
  summary to other users. The search uses the caller's session (RLS).
- **Prompt injection:** activity data goes to the LLM inside `<data>…</data>`,
  with the instruction to ignore any instruction in it. `parseSummary` rejects
  answers with links, e-mails, phone numbers, markup or instructions, and
  answers of more than 3 sentences or 400 characters
  (`_shared/searchSummary.ts`, `SUMMARY_PROMPT_VERSION`).
- **Logs:** only `outcome` and `latency_ms`, never the search text or the user.
  Outcomes: `ready`, `cache_hit`, `no_results`, `rate_limited`, `disabled`,
  `timeout`, `llm_error`, `invalid_output`, `error`.

### Configuration

The same `LLM_*` secrets as `generate-profile`, plus optional settings:

| Secret | Default | Use |
|---|---|---|
| `SEARCH_SUMMARY_ENABLED` | `true` | `false` turns the summary off without deploying |
| `SEARCH_SUMMARY_MAX_REQUESTS` | `20` | LLM calls per user and window |
| `SEARCH_SUMMARY_WINDOW_MINUTES` | `60` | Length of the window |

## Mobile app

Code in `mobile/src/features/search-summary/`.

- `api/fetchSearchSummary.ts`: calls the function. Any answer the app does not
  understand is treated as `UNAVAILABLE`.
- `hooks/useSearchSummary.ts`: one query per search (`searchSummaryKeys`, with
  normalised filters). An answer that arrives after the customer changed the
  search is never shown, and the old request is cancelled. No retries.
- `components/SearchSummary.tsx` (#262): the four states.
  - **Loading** (also while trying again): placeholder with the AI label.
  - **Ready:** the summary, *Based on N activities* (left out if the function
    does not say it), *Filters: “swimming” · Lleida* (or *No filters*), a
    *How is this generated?* button that shows what the LLM reads (the search
    and the title, category, ages, town and price of up to 10 results, never
    the profile or the family), and the note that it was written by AI.
  - **Empty** (`NO_RESULTS`) and **rate limited:** a message.
  - **Error** (`UNAVAILABLE` or a failed request): a message and *Try again*
    (`refetch`). The results are never blocked.
- `summaryFilters.ts`: the labels of the filters used, with the same texts as
  the filter chips (`lib/filterChips.ts`) plus the search text and the postal
  code.

Usage on the search screen:

```tsx
<SearchSummary
  filters={filters}
  enabled={!results.isPending && results.data.length > 0}
/>
```

## How to test locally

```
npx supabase start
npx supabase functions serve --env-file supabase/functions/.env
cd mobile && npx expo start
```

1. Log in as a customer, search and check that the results appear first and
   the summary after them.
2. Repeat the same search: the answer is a `cache_hit` in the function logs.
3. Change the app language between Catalan, Spanish and English, then repeat
   the same search. Each language should show its own summary and reuse it on
   subsequent searches. The app sends its active locale. Requests that omit
   it default to English.
4. Add `SEARCH_SUMMARY_ENABLED=false` to `.env`, restart `functions serve`:
   the block disappears and the results still work.

Automated tests: `deno test --allow-env` in `supabase/functions` and
`npx jest src/features/search-summary` in `mobile`.