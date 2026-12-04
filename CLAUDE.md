# BahAI

Mobile-first household management app: households, chores, bills, groceries, live updates.

## Stack
- **api/**: Laravel REST API, PostgreSQL, Sanctum, Reverb (WebSocket), queues, Pest
- **mobile/**: React Native + Expo (dev build), TypeScript strict, Expo Router,
  TanStack Query, react-hook-form + zod, SecureStore, Jest + RNTL, Maestro
- **AI**: RecommendationProvider chain: Gemini → Groq → rule-based

## Folder map
```
api/                 Laravel app
mobile/              Expo app
DESIGN.md            Visual world + tokens (cozy golden-hour home, interactive objects)
PRODUCT.md           Product truth for design work
docs/design/         Mood board (essence only, never copy its content)
docs/architecture.md System design, auth flows, channels, AI chain
docs/api-contract.md Source of truth for every endpoint
docs/data-model.md   Tables, relations, indexes
docs/roadmap.md      Phases 0–8
docs/features/       One plan per feature (<name>.md)
docs/bugs/           Bug reports from the tester
.claude/agents/      backend, frontend, tester, devops
.claude/skills/      api-contract, laravel-standards, mobile-standards, bahai-design,
                     security-checklist, testing-standards
.claude/settings.json  enables plugins: impeccable, expo, swmansion skills
```

## Commands
Verified in phase 0 (2026-12-04). E2E skipped in phase 0: Maestro driver crashes on the Android 15 emulator; revisit in phase 8.
- Local stack: `docker compose up -d --build` (postgres, api :8000, reverb :8080, queue); see docs/deploy.md
- Web (Expo web dev server, hot reload via compose watch): `docker compose up -d --build web && docker compose watch web` -> http://localhost:8082 (`WEB_PORT`); see docs/deploy.md
- API tests: `cd api && php artisan test` (SQLite in-memory; CI uses Postgres)
- API tests on Postgres: `docker compose exec -e DB_DATABASE=bahai_test api php artisan test` (never the dev DB)
- API lint: `cd api && ./vendor/bin/pint --test`
- API audit: `cd api && composer audit`
- Mobile tests: `cd mobile && npm test`
- Mobile types: `cd mobile && npx tsc --noEmit`
- Mobile audit: `cd mobile && npm audit --audit-level=high` (CI gate; moderate findings in Expo tooling are known)
- Android dev build (Windows): see docs/deploy.md "Android dev build"
- E2E: `cd mobile && maestro test .maestro/` (not passing yet; see .maestro/smoke.yaml)

## Key rules
- Every household record has `household_id` and is checked by a Laravel Policy.
  A user never reads or changes another household's data.
- Form Requests for all input; API Resources for all output.
- Money: integer minor units (`bigint`, e.g. centavos), never floats.
  Each household has a `currency` (ISO 4217); amounts are in that currency.
- Google sign-in: verify ID token signature, `aud`, `iss`, `exp`, `email_verified`.
  No account linking without a verified email and an explicit linking flow.
- Email/password requires email verification and password reset.
- Rate limit login, registration, invites and AI endpoints.
- Mobile tokens live in Expo SecureStore only.
- Reverb channels are private and authorized by household membership.
- AI: one `RecommendationProvider` interface; timeouts, limited retries, schema-validated
  output, reject unknown member/chore IDs, send no emails or unneeded personal data.
  The app must work with both AI services down.
- Rule-based assignment balances workload, respects availability, avoids repeats.
- No secrets in git or the mobile bundle. AI keys stay on the server. `.env` is never committed.

## Workflow
One phase at a time (see docs/roadmap.md):
1. **Plan** (main session, plan mode): write `docs/features/<name>.md`, update
   `docs/api-contract.md` and `docs/data-model.md`. No code until the user approves.
2. **backend** agent implements with Pest tests.
3. **frontend** agent implements against the contract.
4. **tester** agent tests and writes `docs/bugs/<phase>-<n>.md`. The owning agent fixes.
5. **/security-review** for auth, household and money features.
6. **Commit**, then `/clear`.

- Run agents one after another, never in parallel.
- A phase is done only when all tests pass and the results are shown to the user.
- **devops** runs for phase 0, then only for CI and releases. Never deploys without approval.
- Ask the user when a requirement is unclear. Do not guess.
- Keep reports short: what changed, test results, open questions.

## Design
- The app looks like a warm home at golden hour (`DESIGN.md`). Rooms are scene headers; lamps,
  windows, doors, cabinets and the grocery list are interactive, each with a plain control too.
- Plugin skills: `/impeccable` (design critique/audit/polish), `expo:expo-animation`,
  `skills:react-native-best-practices`, `expo:expo-design-system`.

## Notes
- Laravel Boost may add its own section below. Keep the rules above intact.
- Google native sign-in and remote push need an Expo development build, not Expo Go.
