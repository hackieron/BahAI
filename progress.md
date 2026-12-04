# Progress

Last updated: 2026-12-05

## Where we are
- **Phase 0 (Setup and CI):** done, merged to `main` (PR #1).
- **Phase 1 (Auth):** built, tested, security-reviewed. Open as PR #2
  (https://github.com/hackieron/BahAI/pull/2) on branch `phase-1-auth`. CI green
  (API, Mobile, gitleaks). Not merged yet.
  - Pest 177 passed (1 CI-only skip), Jest 119 passed, tsc/pint/audits clean.
  - Bugs `docs/bugs/1-1` to `1-7` all fixed.
  - Last commit (`2feae18`): dev builds show Google's error code under the sign-in error,
    to debug Android Google sign-in setup (e.g. `DEVELOPER_ERROR` = package/SHA-1/client ID mismatch).

## Left for phase 1 before merging
- [ ] Fresh Android dev build and try it on a device/emulator (nothing ran on Android yet).
- [ ] Get Google sign-in working on Android with real client IDs (`EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`,
      Android client with the build's SHA-1). Use the dev-build error code to diagnose.
- [ ] Smoke test sign up → verify (code from Mailpit) → sign out → sign in → forgot/reset on the device.
- [ ] Review and merge PR #2.

## Notes
- Local DBs need `php artisan migrate:fresh` (users/token tables were edited in place in phase 1).
- `app.json` has a placeholder iOS Google URL scheme; replace before any iOS build.
- Known minor issue: anyone knowing an email can use its 3 code emails/minute and delay codes for the owner.
- Maestro E2E still skipped (driver crash on Android 15 emulator); revisit in phase 8.

## Next
- **Phase 2: Households** (create, invite by code/link, join, leave, roles, switch, multi-household,
  policies). Start in plan mode: write `docs/features/phase-2-households.md`, update
  `docs/api-contract.md` and `docs/data-model.md`, get approval before any code.
