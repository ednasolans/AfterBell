# Feature guide: chat (C13)

Families and providers talk about an enrolment request, and buyers and sellers about a marketplace item, in one chat. New messages arrive in real time with Supabase Realtime. This guide explains the backend (#223) and the service of the app (#224); the screens (#225–#227) are added here when they are done.

## 1. Rules

- A conversation is about **one enrolment request** or **one marketplace item** (`context`: `enrolment` or `marketplace`).
- Only **two accounts** can read it and write in it (team decision): the account that made the request (or the buyer), stored in `customer_id`, and the provider of the activity (or the seller), stored in `owner_id`. Other members of the family do not see it.
- An enrolment request has **one conversation**. A buyer has one conversation per item.
- An enrolment chat can only be **opened while the request is pending or accepted** (team decision). When the request is rejected or cancelled, the chat becomes **read-only**: the old messages can still be read, but nobody can write.
- Messages have **1 to 2000 characters** and no spaces at the start or the end (the app trims them before sending). They **cannot be edited or deleted**.

## 2. API

| What | How | Who |
|---|---|---|
| Open a chat | `supabase.rpc("start_enrolment_conversation", { p_request_id })` returns the conversation id. If it already exists, it returns the same one. | The account that made the request, or the provider |
| List my chats | `supabase.rpc("my_conversations", { p_context?, p_limit?, p_offset? })`, most recent first. `p_context` shows only `enrolment` or `marketplace`. | Both |
| Read messages | `supabase.from("messages").select().eq("conversation_id", id).order("created_at")` | Both |
| Send a message | `supabase.from("messages").insert({ conversation_id, body })`. Only these two columns can be sent; the sender and the time are set by the database. | Both, while the chat is open |
| Receive messages | A Realtime channel on `postgres_changes`, event `INSERT`, table `messages`, filter `conversation_id=eq.<id>`. Realtime applies the same policies, so nobody else receives them. | Both |

`my_conversations` returns, for each conversation:

| Column | Content |
|---|---|
| `subject` | The title of the activity. Empty for the marketplace until #182. |
| `other_name` | The first name of the family profile (for the provider) or the name of the provider in its technical sheet (for the family). Empty for the marketplace until #182. |
| `is_owner` | `true` if the logged-in account is the provider or the seller. |
| `is_open` | `false` when the request was rejected or cancelled: the screen must hide the message box. |
| `last_message`, `last_message_sender_id`, `last_message_at` | The last message, to show under the name. Empty if nobody has written yet. |

Lists return 20 rows by default and 100 at most.

### Errors

| Message | When |
|---|---|
| `Request not found` | The request does not exist |
| `Not a participant of this request` | The caller did not make the request and is not its provider |
| `Only pending or accepted requests can start a chat` | The request was rejected or cancelled and has no chat yet |
| `new row violates row-level security policy for table "messages"` | Writing in someone else's chat, or in a read-only chat |
| `new row for relation "messages" violates check constraint "messages_body_check"` | Empty message, spaces around it or more than 2000 characters |

## 3. Marketplace

`marketplace_items` is created in #182. Until then, `conversations.marketplace_item_id` has **no foreign key** (team decision). When that table exists, a new migration must:

1. Add the foreign key `conversations.marketplace_item_id → marketplace_items.id` (`ON DELETE CASCADE`).
2. Add `start_marketplace_conversation(p_item_id)`: the buyer opens it, and `owner_id` is the seller of the item.
3. Fill `subject` (item title) and `other_name` for marketplace conversations in `my_conversations`.

## 4. Service of the app (#224)

Everything is in `mobile/src/features/chat/`. The screens use the hooks; they never call Supabase directly.

| Hook | What it does |
|---|---|
| `useConversations(context?)` | The list of conversations (`my_conversations`). It listens to every new message of the account and refreshes the list, so the last message and the order are always up to date. |
| `useMessages(conversationId)` | The last 50 messages, oldest first. It listens to the conversation and adds each new message to the cache, **without reloading**. It stops listening when the screen is closed. |
| `useSendMessage(conversationId)` | `mutate(text)` trims and validates the text, sends it, shows it at once and refreshes the list. |
| `useStartEnrolmentConversation()` | `mutateAsync(requestId)` returns the conversation id, to navigate to the chat. |

- The message you send also arrives through Realtime. `addMessage` (`messages.ts`) never adds a message twice and keeps them in order.
- `validateMessage` (`validation.ts`) has the same limits as the database, so the screen can show the error before sending.
- Each subscription opens its own Realtime channel, so two screens listening to the same conversation do not interfere.
- Realtime needs the session of the user, which `supabase-js` sends by itself after logging in.

### Testing

- Jest: `chatApi.test.ts` (queries, errors and the Realtime channel with a mocked client), `chatHooks.test.ts` (new messages without reloading, no duplicates, unsubscribing) and the tests of `messages.ts` and `validation.ts`.
- On two devices: log in as a family and as the provider of a request on each one, open the same chat and send a message; it appears on the other device without reloading. A third account never receives it.
- The first subscription after starting Supabase locally can take a few seconds, while Realtime prepares the database.

## 5. Files

| File | Content |
|---|---|
| `supabase/migrations/…_create_chat.sql` | Tables, policies, privileges, Realtime publication and functions. |
| `supabase/tests/chat.sql` | SQL tests: participants, a third user, another provider, another member of the family, visitors, closed chats and message limits. |
| `mobile/src/lib/database.types.ts` | Regenerated types. |
| `mobile/src/features/chat/` | Types, validation, API (`api/chatApi.ts`) and hooks of the chat (#224). |

Run the tests on the local database:

```bash
docker exec -i supabase_db_AfterBell psql -U postgres -d postgres < supabase/tests/chat.sql
```

Every line must start with `ok`.
