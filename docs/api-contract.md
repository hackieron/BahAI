# API contract

Source of truth for the BahAI API. Conventions are in the `api-contract` skill and summarized here.
Endpoints marked **TBD** are placeholders; each phase plan fills in request/response details before code.

## Conventions
- Base URL: `/api/v1`. Auth: `Authorization: Bearer <token>` (Sanctum) unless marked public.
- Success: `{ "data": ... }`, lists add `"meta": { "next_cursor": string|null, "per_page": int }`.
- Error: `{ "message": string, "code": string, "errors"?: { field: [string] } }`.
- Statuses: 200, 201, 204, 401, 403, 404, 409, 422, 429, 503.
- IDs: ULID strings. Timestamps: ISO 8601 UTC. Dates: `YYYY-MM-DD`.
- Money: `{ "amount": int /* minor units */, "currency": "PHP" }`; currency comes from the household.
- Another household's resource returns 404.

## Endpoint entry template
```
### POST /households/{household}/chores
Auth: member+ · Rate limit: none
Request: { title: string(1..100) required, ... }
Response 201: { data: Chore }
Errors: 401, 403, 404, 422
```

## Phase 1: Auth — TBD
- `POST /auth/register` (public, throttled)
- `POST /auth/login` (public, throttled)
- `POST /auth/google` (public, throttled)
- `POST /auth/logout`
- `GET /auth/me`
- `POST /auth/email/verification-notification`, `GET /auth/email/verify/{id}/{hash}`
- `POST /auth/forgot-password`, `POST /auth/reset-password` (public, throttled)
- `POST /auth/google/link`
- `POST /push-tokens`, `DELETE /push-tokens/{token}`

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

## Phase 7: Realtime
- `POST /broadcasting/auth` (Reverb private channel auth)
- Channel `private-household.{id}` events — TBD per feature
