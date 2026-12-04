---
name: api-contract
description: BahAI REST API conventions — URL versioning, request/response envelope, error format, status codes, pagination, dates and money fields. Use when designing, implementing, consuming or testing any API endpoint, or when editing docs/api-contract.md.
---

# API contract

The contract lives in `docs/api-contract.md`. It is the source of truth. Code follows it, not the other way round.

## URLs and versioning
- [ ] Prefix every route with `/api/v1`. Breaking changes go to `/api/v2`; additive changes stay in v1.
- [ ] Plural, kebab-case resources. Household data nests under the household:
      `/api/v1/households/{household}/chores/{chore}`.
- [ ] IDs are opaque strings in JSON (ULIDs). Clients never build IDs.

## Requests
- [ ] JSON bodies, `Content-Type: application/json`, `Accept: application/json`.
- [ ] Auth: `Authorization: Bearer <sanctum token>`.
- [ ] Field names are `snake_case`. Unknown fields are ignored, never mass-assigned.

## Success responses
- [ ] Single: `{ "data": { ... } }`. List: `{ "data": [ ... ], "meta": { ... } }`.
- [ ] `201` on create (with the resource), `200` on read/update, `204` on delete.

## Errors (one shape everywhere)
```json
{ "message": "Human readable", "code": "machine_code", "errors": { "field": ["..."] } }
```
| Status | When | `code` example |
|---|---|---|
| 401 | no/invalid token | `unauthenticated` |
| 403 | authenticated but not allowed | `forbidden` |
| 404 | not found **or** belongs to another household (do not leak existence) | `not_found` |
| 409 | state conflict (e.g. already a member) | `conflict` |
| 422 | validation failed (`errors` filled) | `validation_failed` |
| 429 | rate limited (`Retry-After` header) | `too_many_requests` |
| 503 | dependency down where no fallback exists | `service_unavailable` |

## Pagination
- [ ] Cursor pagination on lists: `?cursor=...&per_page=20` (max 100).
- [ ] `meta: { "next_cursor": "...|null", "per_page": 20 }`.

## Data types
- [ ] Timestamps: ISO 8601 UTC (`2026-01-31T09:00:00Z`). Date-only fields: `YYYY-MM-DD`.
- [ ] Money: `amount` integer in minor units + `currency` (ISO 4217, from the household).
      `{ "amount": 150000, "currency": "PHP" }` = ₱1,500.00. Never floats or formatted strings.
- [ ] Enums are lowercase strings (`owner`, `admin`, `member`).

## Changing the contract
- [ ] Planner/backend update `docs/api-contract.md` in the same change as the code.
- [ ] Each endpoint entry: method + path, auth + role, request fields with rules, response example,
      error statuses, rate limit.
- [ ] Frontend never edits the contract; it reports gaps.
