# AI recommendations (C6, #190)

The customer's recommendations (see [recommendations.md](recommendations.md)) are
calculated by rules. This function takes the first 10 candidates and asks the
LLM to reorder them with the favourites, enrolments and interests of the family,
and to add a one-sentence reason to each one. If the AI cannot answer, the
rule-based list is returned, so the customer always has a list.

The "For you" section of the home that shows it is #191, and its tests #192.

## Flow

1. Read the 10 first candidates of `recommend_activities` (same session, same
   RLS, same missing-data statuses as `recommendations`).
2. If the AI is disabled, stop: the rules are returned.
3. Read the signals of the family (see **Signals**).
4. Look for the answer in the cache (key: see **Cache**). A hit is free.
5. Count the call against the limit of the customer. Over the limit: rules.
6. Ask the LLM once (8 s) and validate the answer strictly. Any failure: rules.
7. Save the answer in the cache and return it.
8. Before returning an AI list, the activities with `schedule_conflict` (they
   overlap an active enrolment of the family, #264) are moved after the others,
   keeping the order the AI gave them. The AI reorders the rest on top of the
   rules, and cannot bring a clash back to the top. This is done on every
   answer, cached or not, so the cache keeps the pure answer of the AI.

## Edge Function `ai-recommendations`

`POST` with the session of the customer. The body is optional:
`{ profile_id?, locale? }`.

| Field        | Meaning                                                          | Default |
| ------------ | ---------------------------------------------------------------- | ------- |
| `profile_id` | UUID of the active profile, passed as `p_profile_id`             | `null`  |
| `locale`     | Language of the reasons: `ca`, `es` or `en`                      | `en`    |

```json
{
  "status": "OK",
  "source": "ai",
  "activities": [
    {
      "activity": { "id": "…", "title": "…", "…": "a row of `activities`" },
      "matched_profiles": [{ "id": "…", "first_name": "Marc" }],
      "matched_count": 1,
      "distance_meters": 120,
      "reason": "It matches their interest in music."
    }
  ]
}
```

The list has at most 10 activities and **no pagination**. `activity` has the
same format as in `recommendations`, so the app reads it with `toActivity`.
`matched_profiles` goes back to the app (the card shows "Suitable for Marc"), but
it is never sent to the LLM.

### `status` and `source`

`status` is the same as in `recommendations`:

| `status`              | Meaning                                            |
| --------------------- | -------------------------------------------------- |
| `OK`                  | A list (see `source`)                              |
| `NO_MATCHES`          | Complete data, but nothing fits                    |
| `NO_CITY`             | The family has not saved its town                  |
| `NO_PROFILES`         | The family has no profiles                         |
| `INCOMPLETE_PROFILES` | No profile has interests                           |

| `source` | Meaning                                                  | `reason`            |
| -------- | -------------------------------------------------------- | ------------------- |
| `ai`     | Reordered by the LLM (or read from the cache)            | A sentence          |
| `rules`  | The order of `recommend_activities`                      | `null`              |

`source` is `rules` in every answer without AI, and also when `status` is not
`OK` (with an empty list). The app shows the **AI label** only when `source` is
`ai`. Why the AI was not used (disabled, over the limit, timeout…) is only in
the logs: the customer cannot do anything about it.

### Errors

| Code                 | HTTP | Meaning                                                     |
| -------------------- | ---- | ----------------------------------------------------------- |
| `invalid_request`    | 400  | Body not a JSON object, `profile_id` not a UUID, bad `locale` |
| `unauthorized`       | 401  | No valid session                                            |
| `forbidden`          | 403  | The account is not a customer (a provider)                  |
| `method_not_allowed` | 405  | Not POST                                                    |
| `internal_error`     | 500  | Unexpected error in the candidates (details only in logs)   |

A failure of the AI itself is **never** an error: it is the rule-based list.

## Signals

Read with the session of the customer, so RLS gives only their own family:

- `family_profiles`: age bracket and interests of each profile.
- `search_interests`: categories searched (at most 20, the latest first).
- `favourites` of every profile of the family (the 10 latest).
- `enrolment_requests` of the account in `pending` or `accepted` (the 10 latest).
  `rejected` and `cancelled` do not say the family likes it.

Free text typed by the customer is never used.

### What reaches the LLM

Family data is about minors. The LLM receives:

- Each profile as an alias (`p1`, `p2`…) with its **age bracket** (`7-9`) and interests.
- Categories searched, and the title, category and ages of favourites and enrolments.
- For each candidate (`c1`…`c10`): title, category, ages, type, price, which profiles
  it fits (aliases), distance in km, `is_favourite` and `already_enrolled`.

It never receives names, dates of birth, real ids, the town or contact data. The
date of birth does not even leave the function: only `ageBracket()` does, a copy in
TypeScript of the SQL function `age_bracket()` (keep them equal). The candidates
that the family is already enrolled in stay in the list, and the prompt asks to put
them last.

## Rules

- **Strict validation** (`parseRecommendations`): the LLM must return all the
  candidates, once each, with a reason of one sentence and at most 120
  characters. A reason with links, e-mails, phone numbers, markup, instructions or
  the aliases of the prompt (`p1`, `c3`) is rejected. Any failure uses the rules.
- **Prompt injection:** the data goes inside `<data>…</data>`, the prompt says it is
  not instructions, and the activity titles (written by providers) are cleaned and
  limited (`cleanText`). The LLM never sees real ids, so it cannot invent one.
- **Timeout:** 8 s and one attempt.
- **Cache:** table `ai_recommendation_cache`, **per user**, 6 hours. It stores only
  the ids of the activities and their reasons, and it is deleted with the
  account. The key is a SHA-256 of the prompt version, the user, the language,
  the active profile, the candidates (with their `updated_at`) and the signals, so
  any change gives a new key and a stale list is never shown. A cached list that
  does not have exactly the current candidates is ignored. This is not the
  decision of `recommendations` (no server cache): that function only runs a cheap
  query, this one pays for an LLM call.
- **Rate limit:** `register_ai_recommendation_request()` counts only real calls to
  the LLM. Cached answers are free.
- **Service role:** only for the cache and the rate limit, two tables with no
  client access. Everything about the family is read with the customer's session.
- **Logs:** only `outcome` and `latency_ms`. Outcomes: `ready`, `cache_hit`,
  `no_matches`, `missing_data`, `disabled`, `rate_limited`, `timeout`, `llm_error`,
  `invalid_output`, `ai_error` (a failure of the signals, the cache or the limit),
  `forbidden`, `unauthorized`, `invalid_request` and `error`.

### Configuration

The same `LLM_*` secrets as `generate-profile`, plus optional settings:

| Secret                              | Default | Use                                            |
| ----------------------------------- | ------- | ---------------------------------------------- |
| `AI_RECOMMENDATIONS_ENABLED`        | `true`  | `false` turns the AI off without deploying      |
| `AI_RECOMMENDATIONS_MAX_REQUESTS`   | `10`    | LLM calls per user and window                  |
| `AI_RECOMMENDATIONS_WINDOW_MINUTES` | `60`    | Length of the window                           |

## Files

| File                                                                | What it does                                                                         |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `supabase/migrations/…_create_ai_recommendation_tables.sql`         | Cache, request counter and `register_ai_recommendation_request()`                    |
| `supabase/tests/ai_recommendations.sql`                             | SQL tests (rolled back)                                                              |
| `supabase/functions/_shared/recommendationCandidates.ts`            | Candidates of the rules, shared with `recommendations`                               |
| `supabase/functions/_shared/aiRecommendations.ts`                   | Data for the LLM, prompt, `ageBracket()` and validation of the answer                |
| `supabase/functions/ai-recommendations/`                            | The Edge Function (`handler.ts` logic, `repository.ts` Supabase calls, `index.ts`)   |
| `supabase/functions/tests/ai_recommendations.test.ts`               | Deno tests of the handler, with fake dependencies                                    |
| `supabase/functions/tests/ai_recommendations_prompt.test.ts`        | Deno tests of the prompt data and the validation                                     |

## How to test

1. `npx supabase migration up --local` (or `npx supabase db reset` to start from zero).
2. `docker exec -i supabase_db_AfterBell psql -U postgres -d postgres < supabase/tests/ai_recommendations.sql`
   Every line must start with `ok`.
3. Deno is not installed on every machine; with Docker:
   `docker run --rm -v "$PWD/supabase/functions:/app" -w /app denoland/deno:latest test --allow-env tests/`
4. With the LLM secrets in `supabase/functions/.env`:
   `npx supabase functions serve --env-file supabase/functions/.env`, and call the
   function with the session of a customer that has a town, a profile with date
   of birth and interests. The same call twice: the second is a `cache_hit` in the
   logs. With `AI_RECOMMENDATIONS_ENABLED=false` the answer has `source: "rules"`.

## Pending

- Extra tests of the "Recommended for you" section (#192).
- A test with the real LLM: it needs `supabase/functions/.env` with the `LLM_*` secrets.

## In the app (#191)

`RecommendationsSection` on the home of the customer calls this function
through `useAiRecommendations` (`fetchAiRecommendations`), in the language of the
app. It is one list with no pages. The card shows the `reason` under the
details, and the title shows the AI label only when `source` is `ai`: with
`rules` the list has no reasons and no label. The four states are kept (loading,
error with retry, missing data or no matches with their action, data). "See all"
still opens `/recommendations`, which is the paginated list of the rules.
