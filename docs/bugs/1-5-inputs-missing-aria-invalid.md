# Bug: Form fields do not expose invalid state or link their error text

- **Phase:** 1
- **Severity:** low
- **Owner:** frontend
- **Area:** `mobile/src/components/TextField.tsx` (seen on the web build, Sign in screen)
- **Status:** fixed (2026-12-05)

## Steps to reproduce
1. Open http://localhost:8082, tap Sign in, tap Sign in again with empty fields.
2. Inspect the inputs: `aria-label` is set, but there is no `aria-invalid` and no `aria-describedby`/`accessibilityHint` tying the field to its error. The error text is a separate `role=alert` node.

## Expected
Plan: "errors announced, code field works with screen readers". A screen reader on focus should hear that the field is invalid and its message.

## Actual
Errors are announced once as live alerts (good), but when the user moves to the field again the invalid state and message are not read. Not checked with a real screen reader (TalkBack/VoiceOver), only the DOM.

## Evidence
DOM dump from the web build: inputs `{label:"Email", invalid:null, desc:null}`.

## Notes
Fix direction: pass `aria-invalid` and `accessibilityState`/`accessibilityHint` (or `aria-errormessage`) from TextField when an error exists.

## Fix
`TextField` sets `aria-invalid`, plus `aria-describedby` and `aria-errormessage` pointing at the error node (`FormMessage` gets a `nativeID`, generated with `useId`) when an error exists. React Native has no aria-describedby on native, so the error is appended to `accessibilityHint` (read on focus). `CodeField` uses `TextField`, so it inherits this. Tests: `src/__tests__/TextField.test.tsx` (4 tests) and `screens.test.tsx` "exposes the code field error to screen readers". Not checked with a real TalkBack/VoiceOver.
