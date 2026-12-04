# Bug: Response time reveals whether an email has an account (register, login, forgot-password)

- **Phase:** 1
- **Severity:** medium
- **Owner:** backend
- **Area:** `api/app/Services/AuthService.php` (register, login, forgotPassword), `EmailCodeService::spendTime`
- **Status:** fixed (see Fix)

## Steps to reproduce
1. Against the local API, time the same request for a known and an unknown email (3 runs each):
   `curl -s -o /dev/null -w "%{time_total}\n" -H 'Content-Type: application/json' -X POST http://localhost:8000/api/v1/auth/login -d '{"email":"<email>","password":"wrongwrong1"}'`
2. Repeat for `/auth/forgot-password` and `/auth/register` (existing vs new email).

## Expected
Same work and about the same time for known and unknown emails (plan: "login checks a dummy hash ... so response time doesn't leak existence").

## Actual
Consistent gaps well above noise (bcrypt cost 12):
- login: known 0.59-0.62 s, unknown 0.76-0.78 s (unknown is SLOWER)
- forgot-password: known 0.38-0.58 s, unknown 0.92 s
- register: existing 0.59-0.63 s, new 0.77 s
verify and resend are balanced (not affected).

## Evidence
- `dummyHash()` caches in a `static` variable, which only lives for one request under PHP-FPM / `artisan serve`. Every unknown-email login therefore does `Hash::make` (dummy) plus `Hash::check` = 2 bcrypt operations; a known email does 1.
- `forgotPassword` unknown path: `spendTime()` (make + check) plus `Hash::make('000000')` = 2-3 operations; known path `issue()` = 1 make.
- `register` new user: `User::create` (1 hash) + `issue()` (1 hash) = 2; existing: 1 `Hash::make`.
- Skipped test (fails when unskipped): `api/tests/Feature/AuthHardeningTest.php` "does the same hashing work ... on login" and "... on forgot-password" (counts bcrypt operations; login unknown=2 vs known=1).

## Notes
Fix direction: use a precomputed constant bcrypt hash string (not generated per request) for the dummy check, and make each branch perform exactly the same number of hash operations (or move mail and hashing to the queue so the request does no per-branch hashing). Remove the `->skip(...)` on the two tests when fixed.

## Fix
- Status: fixed (backend). New `App\Services\DummyHash` holds a precomputed bcrypt (cost 12) constant; no dummy hash is computed per request.
- login: known, unknown and Google-only accounts do exactly 1 check. forgot-password / resend unknown: 1 `Hash::make` (`EmailCodeService::spendIssueTime`) = same as `issue()`. register existing: 2 makes (password + code), same as new user (create + issue).
- Unknown/no-op branches dispatch `App\Jobs\DiscardAuthMail` so each branch writes one queue entry like a real mail.
- Tests: un-skipped the two hash-count tests in `AuthHardeningTest.php` (login, forgot-password; `hashOps` helper now also mocks `isHashed`/`needsRehash`); added in `AuthBugfixTest.php`: "does the same hashing work for existing and new emails on register", "... Google-only account as for an unknown email", "never computes a dummy hash per request ...", "queues one entry on every branch ...".
- Note: the constant is cost 12; regenerate it if production `BCRYPT_ROUNDS` changes.
