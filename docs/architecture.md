# Architecture

## Components
```
 Expo app (mobile/) ──HTTPS /api/v1──▶ Laravel API (api/) ──▶ PostgreSQL
      ▲   │                                │  │
      │   └──WSS (private channels)──▶ Reverb  └──▶ Queue workers ──▶ Gemini / Groq
      │                                                  └────────▶ Expo Push service
      └──────────── push notifications ◀─────────────────────┘
```
| Component | Role |
|---|---|
| Laravel API | REST endpoints, auth, policies, business logic |
| PostgreSQL | Single source of truth |
| Queue workers | AI recommendations, push notifications, emails, recurring generation |
| Scheduler | Creates recurring chore/bill instances, due reminders |
| Reverb | Live in-app updates on private household channels |
| Expo app | UI; caches server data with TanStack Query |

## Request flow
Route (`/api/v1`, `auth:sanctum`, throttle) → Form Request (validate + authorize) → Controller
→ Policy → Service (transaction) → API Resource → JSON. After commit: broadcast event + queue push.

## Households and authorization
- A user can belong to many households (`household_user` with `role`: owner, admin, member).
- Every household-owned row has `household_id`. Nested routes use scoped bindings.
- Policies check membership and role. Another household's resource → 404.
- The app sends the active household in the URL, never as a trusted header.

## Auth flows
**Email/password**: register (202, no enumeration) → 6-digit code by email → `POST /auth/email/verify`
returns a Sanctum token → token stored in SecureStore. Unverified users can sign in but only reach `me`
and `logout`. Password reset via an emailed single-use 6-digit code; reset revokes all tokens.
Logout revokes the current token. Details: `docs/features/phase-1-auth.md`.

**Google**: app gets a Google ID token (native sign-in, dev build) → `POST /api/v1/auth/google`
→ API verifies signature, `aud`, `iss`, `exp`, `email_verified` → finds user by Google `sub`.
- New `sub`, email unused → create user.
- New `sub`, email belongs to an existing account → **do not link automatically**. Return `409 account_exists`;
  user signs in with their password and links Google from settings (explicit, authenticated linking flow).

## Realtime
- Channel: `private-household.{householdId}`. Authorized in `routes/channels.php` by membership.
- Events carry type + IDs + minimal fields (e.g. `chore.completed {chore_id, by}`); the app invalidates
  matching TanStack Query keys and refetches.
- When the app is backgrounded/closed, the same domain events trigger Expo push via a queued job.

## Push notifications
- Device registers its Expo push token: `POST /api/v1/push-tokens`. Removed on sign-out.
- Jobs send via Expo Push API with retries; invalid tokens are pruned from receipts.

## AI recommendations
```
interface RecommendationProvider {
    public function suggestAssignments(AssignmentInput $input): AssignmentResult;
}
Chain: GeminiProvider → GroqProvider → RuleBasedProvider
```
- Each remote provider: HTTP timeout (e.g. 8s), max 1 retry on 5xx/timeout, JSON response mode.
- Output validated against a schema; every member/chore ID must exist in the input; else next provider.
- Input contains only IDs, display names, chore list, recent history counts and availability. No emails.
- User text is passed as quoted data, never as instructions.
- RuleBasedProvider never fails: balances weighted workload, respects availability, avoids assigning
  the same chore to the same person consecutively.
- AI is called from a queued job or a rate-limited endpoint; results are suggestions a user can accept or edit.
- The provider used is recorded for debugging (`source: gemini|groq|rules`).

## Money
Integer minor units (`bigint`) + household `currency` (ISO 4217). Splits use integer math; remainder
centavos go to a deterministic member (e.g. the payer) so shares always sum to the total.

## Environments and secrets
Local (Docker), test (CI), production. Secrets only in server env / CI secrets. The mobile app gets
only public config (`EXPO_PUBLIC_API_URL`, Google client IDs, Reverb host/key).
