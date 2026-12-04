# Feature: Auth (phase 1)

## Goal
People can create an account with email and password or Google, verify their email with a code,
sign in and out, and reset a forgotten password. Tokens live in SecureStore. No user enumeration.

## User stories
- As a new user, I sign up with name, email and password, get a 6-digit code by email, enter it, and I'm in.
- As a returning user, I sign in with email and password, or with Google.
- As a user who forgot my password, I get a code by email and set a new password.
- As a user with an email/password account, I link Google from Account settings while signed in.
- As a user, I sign out and the token is revoked on the server and wiped from the device.

## Scope
In:
- Register, verify email (code), resend code, login, logout, me, forgot/reset password (code).
- Google sign-in (`POST /auth/google`), explicit link/unlink while signed in.
- Account screen: name, email, Google status, link/unlink Google, sign out.
- Rate limits for every public auth endpoint.
- Users table moves to ULID ids (phase 0 has no real data). Sanctum token expiry.
- Mailpit container for reading dev mail at http://localhost:8025.
- Mobile auth screens, auth gate in the root layout, API client with bearer token.

Out (decided 2026-12-04):
- Push tokens (`POST/DELETE /push-tokens`) move to phase 7.
- Google button on web (native module only; web shows email/password).
- Change password while signed in, change email, delete account, "sign out everywhere"
  (reset already revokes all tokens). Profile editing beyond what register sets.
- Real Google client IDs: server and app read them from env; the user adds them later.
  Phase 1 tests Google with faked keys only.

## Decisions
1. Email verification and password reset use **6-digit codes** typed in the app, not links.
2. **Unverified users** get a token at login, but every authenticated route except `GET /auth/me`
   and `POST /auth/logout` returns `403 email_unverified`. The app routes them to the verify screen.
3. **No enumeration**: `register`, `forgot-password` and `email/verification-notification` always
   answer `202` the same way. If the email already has an account, register sends an
   "you already have an account" email instead of creating one. Register returns no token;
   the token comes from `POST /auth/email/verify`.
4. Codes: 6 random digits (`random_int`), stored as a hash, single active code per user and
   purpose, valid 15 minutes, 5 wrong attempts burn the code. A new code replaces the old one.
   Wrong, expired, burned and unknown-email codes all return the same `422 invalid_code`.
5. Password: 8–72 chars (bcrypt limit). No external breach check (no server calls to third parties).
6. Emails are trimmed and lowercased before storage and lookup.
7. Sanctum tokens expire after 60 days (`SANCTUM_EXPIRATION=86400` minutes); expired tokens are
   pruned daily by the scheduler. Logout deletes the current token. Reset password deletes all tokens.
8. Mail is queued. Tests use `Mail::fake()`.
9. Web build: SecureStore is not available on web, so the token is kept in memory only there
   (lost on reload). Native builds use SecureStore only.
10. Google ID tokens are verified with Google's JWKS (`https://www.googleapis.com/oauth2/v3/certs`,
    cached per its `Cache-Control`) using `firebase/php-jwt`, behind a `GoogleIdTokenVerifier`
    interface so tests use a local RSA key.

## Data model changes
- `users`: `id` becomes ULID; `password` nullable; add `google_sub` (string, unique, nullable),
  `avatar_url` (nullable), `timezone` (string, default `UTC`). Email stored lowercase.
- `personal_access_tokens`: `tokenable` becomes `ulidMorphs`.
- `sessions.user_id`: ULID. Drop the unused `password_reset_tokens` table.
- New `email_codes`: id (ULID), user_id (FK, cascade), purpose (`verify_email|reset_password`),
  code_hash, attempts (smallint, default 0), expires_at, consumed_at (nullable), timestamps.
  Unique (user_id, purpose) — one active code per purpose; a new code overwrites the row.
Details in `docs/data-model.md`.

## API
Full shapes in `docs/api-contract.md` (Phase 1). Summary:

| Method | Path | Auth | Rate limit |
|---|---|---|---|
| POST | `/auth/register` | public | `auth-register` |
| POST | `/auth/email/verify` | public | `auth-code` |
| POST | `/auth/email/verification-notification` | public | `auth-mail` |
| POST | `/auth/login` | public | `auth-login` |
| POST | `/auth/google` | public | `auth-google` |
| POST | `/auth/forgot-password` | public | `auth-mail` |
| POST | `/auth/reset-password` | public | `auth-code` |
| GET | `/auth/me` | token (unverified ok) | — |
| POST | `/auth/logout` | token (unverified ok) | — |
| POST | `/auth/google/link` | token, verified | `auth-google` |
| DELETE | `/auth/google/link` | token, verified | — |

Rate limiters (429 `too_many_requests`):
- `auth-login`: 5/min per (email, IP) and 30/min per IP.
- `auth-register`: 5/min per IP.
- `auth-mail` (resend, forgot): 3/min per email and 10/min per IP.
- `auth-code` (verify, reset): 10/min per (email, IP), 30/min per IP, and per email regardless of IP
  10/hour and 20/day (on top of the 5-attempt burn). The per-email caps bound total guesses per account
  no matter how many codes are issued (bug 1-4, 2026-12-05): ≤ 20 guesses/day against 10^6 codes.
  Trade-off accepted: someone who knows an email can block code entry for that email for up to a day.
- `auth-google`: 10/min per IP.

## Authorization rules
No households yet. Rules:
- Public endpoints never reveal whether an email exists (except `409 account_exists` on Google,
  which needs a valid Google token for that email).
- `verified` middleware (JSON `403 email_unverified`) on every authenticated route except `me` and `logout`.
  Phase 2+ routes are behind it by default.
- Google: verify signature, `aud` ∈ configured client IDs, `iss` ∈ {`accounts.google.com`,
  `https://accounts.google.com`}, `exp`, `email_verified === true`. Match by `sub` only.
  - Known `sub` → sign in.
  - New `sub`, email unused → create a verified user with no password.
  - New `sub`, email belongs to an account → `409 account_exists`. No automatic linking.
- Link: signed in + verified; if the account has a password, it must be sent and correct;
  Google token passes all checks; `sub` not on another user (`409 google_already_linked`);
  account not already linked (`409 google_already_linked`). The Google email may differ from the account email.
- Unlink: only if the account has a password (`409 cannot_unlink`), so no one locks themselves out.
- Reset password also sets `email_verified_at` if null (the code proves the email), so a person
  who owns an email can always take back an account someone else registered with it.
- Verify email needs the code **and** the account password (security review, 2026-12-05). Otherwise someone
  could register another person's email, keep a token and the password, and get full access once the real
  owner verifies. The password is checked only after the code is valid; a wrong password counts as a
  failed attempt and returns `422 invalid_credentials`. A successful verify deletes all other tokens.
  An owner who doesn't know the password (someone else registered the email) uses forgot password instead.

## Mobile screens
Route groups in `mobile/src/app`: `(auth)` for signed-out, `(verify)` for unverified, `(tabs)` for signed-in,
chosen by `Stack.Protected` guards from an `AuthProvider` (token + `me` query).
- **Welcome**: warm doorway scene header (placeholder art, a door you can tap + plain buttons):
  "Sign in", "Create account", "Continue with Google" (native only).
- **Sign in**: email, password, "Forgot password?". Errors inline.
- **Create account**: name, email, password (show/hide). On 202 → Verify with the email prefilled.
- **Verify email** also sends the password: right after register it is carried in memory from the form
  (never in route params or storage); otherwise the screen shows a password field. On `invalid_credentials`
  it says "This email already has an account with a different password" and offers "Forgot password".
- **Verify email**: 6-digit code field (one-time-code autofill), "Resend code" with 60 s cooldown,
  "Use a different account" (signs out / back). Success stores token → tabs.
- **Forgot password** → **Reset password**: email → code + new password → token → tabs.
- **Account** (opened from the Home header, not a new tab): name, email, Google linked state,
  Link Google (asks for password if the account has one), Unlink, Sign out.
- Forms: react-hook-form + zod mirroring server rules; server 422 `errors` mapped to fields.
- States: submit buttons show progress and block double submit; offline shows "You're offline" and
  disables submit; 429 shows "Too many tries, wait a minute"; 503/500 show a retry message.
- API client: base URL from `EXPO_PUBLIC_API_URL`, bearer token from SecureStore, a 401 on an
  authenticated call clears the token and the query cache and returns to Welcome.
- Sign out: `POST /auth/logout` (best effort), then clear SecureStore, query cache, Google session.
- Google native: `@react-native-google-signin/google-signin` config plugin; `webClientId` from
  `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`. Button hidden when the ID is not set. `409 account_exists`
  shows "This email already has an account. Sign in with your password, then link Google in Account."
- Accessibility: labels on all fields, errors announced, code field works with screen readers,
  font scale 1.3x usable. Design per `bahai-design` skill.

## Realtime and notifications
None. Emails: verification code, reset code, "you already have an account" (queued, plain text + simple HTML,
no tracking links).

## Edge cases
- Register twice with the same email → second gets 202 and the "already have an account" email; no new row.
- Register with an email someone squatted unverified → same as above; the owner uses forgot password.
- Login with a Google-only account (no password) → `422 invalid_credentials` (same as wrong password).
- Code for the wrong purpose (verify code used on reset) → `422 invalid_code`.
- Already verified user calls verify → `422 invalid_code` (no active code); resend → 202, sends nothing.
- Expired Sanctum token → 401, app signs out.
- Timing: login checks a dummy hash when the email is unknown, so response time doesn't leak existence.
- Google token with `email_verified: false`, wrong `aud`, wrong `iss`, expired, bad signature,
  unknown `kid`, malformed → `422 invalid_google_token`.
- Google JWKS unreachable → `503 service_unavailable`.

## Test plan
**Pest** (feature, SQLite + CI Postgres):
- Register: 202, user created unverified, code mail queued; duplicate email → 202, existing-account
  mail, no new user; 422 per field; email normalized; 429 on the 6th try.
- Verify: right code → 200 token + verified; wrong code ×5 → code burned (right code then fails);
  expired code; code for other purpose; unknown email → same 422; 429.
- Resend: 202 for unknown/verified/unverified emails with identical body; new code replaces old.
- Login: 200 token; wrong password, unknown email, Google-only → identical 422; unverified → token,
  then a verified-only route → 403 `email_unverified`; 429 per email+IP.
- Me/logout: 401 without token; logout deletes only the current token; expired token → 401.
- Forgot/reset: 202 identical for any email; reset with right code → token, all old tokens gone,
  password changed, `email_verified_at` set; bad code → 422; 429.
- Google: new user created verified with no password; known `sub` signs in; existing email → 409
  `account_exists` and no change to the account; each bad-token case above → 422; JWKS failure → 503.
- Link/unlink: wrong/missing password → 422; `sub` on another user → 409; already linked → 409;
  unverified → 403; unlink without password → 409; success cases.
- Responses never include `password`, `google_sub`, `remember_token`, codes or hashes.
**Unit**: code generator/hasher, Google verifier with local RSA keys and JWKS cache.
**Jest/RNTL**: form validation messages; register → verify navigation; verify success stores token;
401 clears token and returns to Welcome; sign-out clears SecureStore and cache; Google button hidden
without config; 409 account_exists message; offline disables submit.
**Manual on Android dev build**: sign up → read code in Mailpit → verify → sign out → sign in → reset.
Maestro stays skipped until phase 8 (driver crash on Android 15).
**Security**: `/security-review` before commit.

## Open questions
None. Answered 2026-12-04: codes over links; verify-only access while unverified; Google built now with keys later;
push tokens → phase 7; Mailpit for dev mail.
