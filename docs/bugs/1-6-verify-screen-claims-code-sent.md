# Bug: Verify screen says "We sent a 6-digit code" after a plain sign-in of an unverified account

- **Phase:** 1
- **Severity:** low
- **Owner:** frontend
- **Area:** Verify email screen (`mobile/src/features/auth/screens`)
- **Status:** fixed (2026-12-05)

## Steps to reproduce
1. Register, do not verify, tap "Use a different account".
2. Sign in with the same email and password.

## Expected
Honest copy: no code was sent by sign-in, and the register code may have expired (15 min). Resend should be obvious.

## Actual
The screen reads "We sent a 6-digit code to <email>. Enter it below. It works for 15 minutes." and no code was sent. Resend is enabled immediately (that part is fine). Someone who waited more than 15 minutes sees a wrong claim and only learns from "invalid or expired".

## Evidence
Browser run on http://localhost:8082 (Mailpit had only the original code).

## Notes
Suggest different copy for the signed-in-unverified path, or auto-trigger a resend on arrival (the endpoint is public and throttled).

## Fix
`VerifyEmailScreen` keeps a `codeSent` state, true initially only when `justSent` (after register). Otherwise it shows "Your email ... is not verified yet. Send a code ..." and the action is labelled "Send code"; after a successful send it shows "We sent you a code", the "We sent a 6-digit code" copy and "Resend code". A failed send keeps the neutral copy. No auto-send on arrival. Tests in `screens.test.tsx`: "says a code was sent only after register", "uses neutral copy and a \"Send code\" action on a plain sign-in of an unverified account", "keeps neutral copy when the send fails".
