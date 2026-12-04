# API contract

Source of truth for the BahAI API. Conventions are in the `api-contract` skill and summarized here.
Endpoints marked **TBD** are placeholders; each phase plan fills in request/response details before code.

## Conventions
- Base URL: `/api/v1`. Auth: `Authorization: Bearer <token>` (Sanctum) unless marked public.
- Success: `{ "data": ... }`, lists add `"meta": { "next_cursor": string|null, "per_page": int }`.
- Error: `{ "message": string, "code": string, "errors"?: { field: [string] } }`.
- Statuses: 200, 201, 204, 401, 403, 404, 409, 422, 429, 503.
- Generic error `code`s: `bad_request` (400), `unauthenticated` (401), `forbidden` (403), `not_found` (404),
  `method_not_allowed` (405), `conflict` (409), `payload_too_large` (413), `unsupported_media_type` (415),
  `validation_failed` (422), `too_many_requests` (429), `server_error` (500), `service_unavailable` (503),
  `http_error` (other). Features may add specific codes (e.g. `account_exists`). No traces in API errors.
- IDs: ULID strings. Timestamps: ISO 8601 UTC. Dates: `YYYY-MM-DD`.
- Money: `{ "amount": int /* minor units */, "currency": "PHP" }`; currency comes from the household.
- Another household's resource returns 404.
- Every response carries `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY` and no `X-Powered-By`; `/auth/*` responses add `Cache-Control: no-store, private`.

## Endpoint entry template
```
### POST /households/{household}/chores
Auth: member+ · Rate limit: none
Request: { title: string(1..100) required, ... }
Response 201: { data: Chore }
Errors: 401, 403, 404, 422
```

## Phase 0: Setup
### GET /health
Auth: public · Rate limit: throttled
Response 200: `{ "data": { "status": "ok" } }` (no database or config data exposed)
Errors: 429

## Phase 1: Auth
Plan: `docs/features/phase-1-auth.md`.

Types:
```
User      { id, name, email, email_verified: bool, has_password: bool, google_linked: bool,
            avatar_url: string|null, timezone: string, created_at }
AuthToken { token: string, user: User }
Accepted  { status: "accepted" }
```
Feature error codes: `invalid_credentials` (422), `invalid_code` (422), `invalid_google_token` (422),
`email_unverified` (403), `account_exists` (409), `google_already_linked` (409), `cannot_unlink` (409).
Email inputs are trimmed and lowercased. Public endpoints never reveal whether an email has an account.
Every authenticated route from phase 2 on also requires a verified email (`403 email_unverified`).

### POST /auth/register
Auth: public · Rate limit: `auth-register` (5/min per IP)
Request: `{ name: string(1..80) required, email: email(..255) required, password: string(8..72) required,
timezone?: IANA timezone }`
Response 202: `{ data: Accepted }` — the same for a new or an existing email. New email: user created
unverified and a verification code is mailed. Existing email: no change, an "account exists" email is sent.
Errors: 422, 429

### POST /auth/email/verify
Auth: public · Rate limit: `auth-code` (10/min per email+IP, 30/min per IP, 10/hour and 20/day per email)
Request: `{ email: email required, code: string(6 digits) required, password: string(..1000) required }`
Response 200: `{ data: AuthToken }` — marks the email verified, consumes the code, deletes every other
token of the account, returns a new token.
Errors: 422 (`validation_failed`; `invalid_code` for wrong/expired/burned/unknown; `invalid_credentials` when the
code is right but the password is not — this counts as a failed attempt and the user is told to use
forgot password), 429

### POST /auth/email/verification-notification
Auth: public · Rate limit: `auth-mail` (3/min per email, 10/min per IP)
Request: `{ email: email required }`
Response 202: `{ data: Accepted }` — sends a new code only if the account exists and is unverified.
Errors: 422, 429

### POST /auth/login
Auth: public · Rate limit: `auth-login` (5/min per email+IP, 30/min per IP)
Request: `{ email: email required, password: string(..1000) required, device_name?: string(..100) }`
Response 200: `{ data: AuthToken }` — also for unverified users (`user.email_verified: false`).
Errors: 422 (`validation_failed`, `invalid_credentials` for unknown email, wrong password or no password), 429

### POST /auth/google
Auth: public · Rate limit: `auth-google` (10/min per IP)
Request: `{ id_token: string(..4096) required, device_name?: string(..100) }`
Response 200: `{ data: AuthToken }` — known Google `sub`.
Response 201: `{ data: AuthToken }` — new user (verified, no password).
Errors: 409 `account_exists` (email belongs to an account not linked to this Google `sub`),
422 (`invalid_google_token`), 429, 503 (Google keys unreachable)

### POST /auth/forgot-password
Auth: public · Rate limit: `auth-mail`
Request: `{ email: email required }`
Response 202: `{ data: Accepted }` — sends a reset code only if the account exists.
Errors: 422, 429

### POST /auth/reset-password
Auth: public · Rate limit: `auth-code`
Request: `{ email: email required, code: string(6 digits) required, password: string(8..72) required }`
Response 200: `{ data: AuthToken }` — sets the password, deletes all existing tokens, marks the email verified.
Errors: 422 (`validation_failed`, `invalid_code`), 429

### GET /auth/me
Auth: token (unverified allowed) · Rate limit: none
Response 200: `{ data: User }`
Errors: 401

### POST /auth/logout
Auth: token (unverified allowed) · Rate limit: none
Response 204 — deletes the current token only.
Errors: 401

### POST /auth/google/link
Auth: token, verified · Rate limit: `auth-google`
Request: `{ id_token: string(..4096) required, password: string(..1000) (required when user.has_password) }`
Response 200: `{ data: User }`
Errors: 401, 403 `email_unverified`, 409 `google_already_linked` (this account or the Google account is
already linked), 422 (`validation_failed`, `invalid_credentials`, `invalid_google_token`), 429, 503

### DELETE /auth/google/link
Auth: token, verified · Rate limit: none
Response 200: `{ data: User }`
Errors: 401, 403 `email_unverified`, 409 `cannot_unlink` (account has no password)

## Phase 2: Households — TBD
- `GET|POST /households`, `GET|PATCH|DELETE /households/{household}`
- `GET /households/{household}/members`, `PATCH|DELETE /households/{household}/members/{user}`
- `POST /households/{household}/leave`
- `POST /households/{household}/invitations` (throttled), `DELETE .../invitations/{invitation}`
- `POST /invitations/accept` (throttled)

## Phase 3: Chores — TBD
- `GET|POST /households/{household}/chores`, `GET|PATCH|DELETE .../chores/{chore}`
- `GET /households/{household}/assignments?from=&to=&user=`
- `PATCH .../assignments/{assignment}` (complete, skip, reassign)
- `GET|PUT /households/{household}/members/{user}/availability`

## Phase 4: AI assignment — TBD
- `POST /households/{household}/assignments/suggest` (throttled) → suggestions with `source`
- `POST /households/{household}/assignments/apply`

## Phase 5: Bills — TBD
- `GET|POST /households/{household}/bills`, `GET|PATCH|DELETE .../bills/{bill}`
- `GET|POST .../bills/{bill}/payments`
- `GET /households/{household}/bills/summary?month=`

## Phase 6: Groceries — TBD
- `GET|POST /households/{household}/grocery-items`, `PATCH|DELETE .../grocery-items/{item}`
- `POST .../grocery-items/{item}/move-to-storage`
- `GET|POST /households/{household}/inventory`, `PATCH|DELETE .../inventory/{item}`
- `GET /households/{household}/inventory/low-stock`

## Phase 7: Realtime and push
- `POST /broadcasting/auth` (Reverb private channel auth)
- `POST /push-tokens`, `DELETE /push-tokens/{token}` (moved from phase 1)
- Channel `private-household.{id}` events — TBD per feature
