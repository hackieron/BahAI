# Bug: The 5-attempt burn can be bypassed by requesting new codes (reset-password takeover odds)

- **Phase:** 1
- **Severity:** medium
- **Owner:** backend
- **Area:** `EmailCodeService::issue` (resets `attempts` to 0), `AppServiceProvider` limiters `auth-mail` / `auth-code`
- **Status:** fixed (see Fix)

## Steps to reproduce
1. `POST /auth/forgot-password` for a victim email (3/min per email allowed).
2. Make 5 wrong `POST /auth/reset-password` guesses: the code is burned.
3. Repeat step 1 (a fresh code replaces the old one and resets `attempts` to 0), then 5 more guesses.

## Expected
Total guesses per account stay far below the 10^6 code space, whatever the caller does.

## Actual
Each new code gives 5 fresh guesses. `auth-mail` allows 3 codes/min per email regardless of IP, so about 15 guesses/min = about 21,600/day, roughly 2% daily chance of guessing a reset code (account takeover; reset also marks the email verified) for an attacker who only knows the email. `auth-code` is keyed per (email, IP), so rotating IPs lifts the per-IP cap too. The victim just gets 3 unwanted mails/min. Same for verify-email, which is lower impact.

## Evidence
Code reading plus existing tests ("a new code resets attempts"). Not exploited live.

## Notes
Fix direction: add an email-only `auth-code` limiter (for example 10/hour per email), or keep a per-user failed-attempt counter that does not reset when a new code is issued and locks resets for a cool-down; consider 8 digits or throttling `issue()` to one code per few minutes. Also note this lets anyone lock the owner out of forgot-password by spending the 3/min email bucket (DoS, minor).

## Fix
- Status: fixed (backend). `auth-code` limiter (`AppServiceProvider`) now also caps 10/hour and 20/day per email regardless of IP, shared by verify and reset; skipped only when no email is sent (request fails validation anyway). The 5-attempt burn is unchanged. Known and unknown emails behave identically.
- Tests (`AuthBugfixTest.php`): "caps code attempts per email across IPs: the 11th in an hour is 429" (verify and reset), "treats unknown emails exactly like known ones ...", "shares the per-email cap between verify and reset and caps the day at 20", "keeps the 5-attempt burn on a code".
- Not done: the `auth-mail` per-email lockout DoS noted above (minor).
