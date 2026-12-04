# Bug: A late 401 for an old token signs out a newer session

- **Phase:** 1
- **Severity:** low
- **Owner:** frontend
- **Area:** `mobile/src/api/client.ts` (401 handling), `mobile/src/features/auth/AuthProvider.tsx`
- **Status:** fixed (2026-12-05)

## Steps to reproduce
1. Start an authenticated request with token A (for example `me`).
2. Before it returns, sign out and sign in again (token B is stored), or reset the password.
3. The request for token A comes back 401.

## Expected
Only a 401 for the token that is still the current one clears the session.

## Actual
`apiRequest` calls the unauthorized handler for any 401 where `sentToken` was set, without comparing it to the current token, so the fresh session is wiped and the user lands on Welcome.

## Evidence
Skipped Jest test `mobile/src/__tests__/auth/hardening.test.ts` "a 401 for an old token must not sign out a newer session" (fails when unskipped: handler called once).

## Notes
Fix direction: compare `sentToken` with `await tokenStore.get()` before calling the handler. Remove `it.skip` when fixed.

## Fix
`apiRequest` (`mobile/src/api/client.ts`) now calls the unauthorized handler only if `await tokenStore.get()` still equals the token the request was sent with. Un-skipped test: `hardening.test.ts` "a 401 for an old token must not sign out a newer session" (passes). The existing session-401 and client tests still pass.
