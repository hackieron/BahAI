# Data model

Draft. Each phase plan refines its tables before the backend builds them.
Conventions: ULID primary keys, `timestamps()`, FKs indexed, money as `bigint` minor units,
every household-owned table has `household_id` (FK, indexed).

## Identity
**users** (phase 1): id (ULID), name (string 80), email (string 255, unique, stored lowercase),
email_verified_at (nullable), password (nullable for Google-only), google_sub (string, unique, nullable),
avatar_url (nullable), timezone (string, default `UTC`), remember_token, timestamps.
Phase 1 edits the phase 0 users migration in place (no real data yet) and drops `password_reset_tokens`.

**personal_access_tokens** (phase 1): Sanctum default with `ulidMorphs('tokenable')`. Tokens expire after 60 days
(`SANCTUM_EXPIRATION`); expired tokens pruned daily.

**email_codes** (phase 1): id (ULID), user_id (FK users, cascade delete), purpose (`verify_email|reset_password`),
code_hash (string), attempts (smallint, default 0), expires_at, consumed_at (nullable), timestamps.
Unique (user_id, purpose): one active code per purpose; issuing a new code overwrites the row.
A code is valid when not consumed, not expired (15 min) and attempts < 5.

**push_tokens** (phase 7): id, user_id, token (unique), platform (`ios|android`), last_used_at.

## Households
**households**: id, name, currency (char(3), ISO 4217, default `PHP`), timezone, created_by.

**household_user**: id, household_id, user_id, role (`owner|admin|member`), joined_at.
Unique (household_id, user_id).

**household_invitations**: id, household_id, invited_by, email (nullable), code (unique, hashed or random),
role, expires_at, accepted_at, accepted_by. Index (household_id, expires_at).

**member_availability**: id, household_id, user_id, weekday (0–6) or date range (starts_on, ends_on), note.

## Chores
**chores**: id, household_id, title, description, weight (effort points, int), recurrence (`none|weekly|monthly|custom`),
recurrence_rule (json: days, interval), starts_on, ends_on, assignment_mode (`manual|auto`), created_by, archived_at.

**chore_assignments**: id, household_id, chore_id, user_id, due_on, status (`pending|done|skipped`),
completed_at, completed_by, source (`manual|gemini|groq|rules`).
Index (household_id, due_on), (user_id, status), (chore_id, due_on) unique.

## Bills
**bills**: id, household_id, name, amount (bigint), currency (copied from household), due_on,
recurrence (`none|weekly|monthly|yearly|custom`), recurrence_rule (json), payer_id (who pays the biller),
split_type (`equal|amount|percent|none`), created_by, archived_at.

**bill_shares**: id, household_id, bill_id, user_id, amount (bigint). Sum of shares = bill amount.

**bill_payments**: id, household_id, bill_id, period_due_on, paid_by, amount (bigint), paid_at, note.
Status per period is derived: unpaid / partially paid / paid / overdue.

## Groceries
**grocery_items** (to-buy list): id, household_id, name, quantity (decimal(10,2)), unit, category,
added_by, bought_at, bought_by, moved_to_inventory_item_id.

**inventory_items** (storage): id, household_id, name, quantity (decimal(10,2)), unit, category, location,
low_stock_threshold, expires_on. Index (household_id, name).

Quantities may be fractional (e.g. 1.5 kg) — they are not money, so decimal is allowed.

## Relations
```
users ─< household_user >─ households
households ─< chores ─< chore_assignments >─ users
households ─< bills ─< bill_shares >─ users
                 └─< bill_payments
households ─< grocery_items, inventory_items, household_invitations, member_availability
users ─< push_tokens, email_codes
```

> Phase 0 (setup) adds no domain tables, only Laravel/Sanctum defaults (users, jobs, personal_access_tokens).
