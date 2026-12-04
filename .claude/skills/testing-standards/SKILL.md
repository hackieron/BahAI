---
name: testing-standards
description: BahAI testing standards — Pest API and unit tests with 401/403/422/cross-household cases, AI fallback tests with faked HTTP, Jest + React Native Testing Library, Maestro end-to-end flows, and bug report format. Use when writing, running or reviewing tests or filing bugs.
---

# Testing standards

Tests run only against local or test environments. All external HTTP (Google, Gemini, Groq, Expo push) is faked.

## API and unit (Pest)
- [ ] Feature test per endpoint with these cases at minimum:
  - happy path (status + JSON shape from the contract)
  - **401** without token
  - **403** wrong role in the same household
  - **404/403** member of another household (read, update, delete, list) — cross-household
  - **422** each important validation rule
  - **429** on rate-limited routes
- [ ] Unit tests for services with real logic (splits, recurrence, assignment balancing).
- [ ] Money: assert integers and that splits sum exactly to the total (no lost centavos).
- [ ] Use factories and `RefreshDatabase`; tests run on PostgreSQL, not SQLite, so behavior matches.
- [ ] Assert broadcasts with `Event::fake()` / `Broadcast` and jobs with `Queue::fake()`.

## AI fallback
Use `Http::fake()` and `Http::preventStrayRequests()`.
- [ ] Gemini OK → Gemini result used.
- [ ] Gemini timeout / 5xx / invalid JSON / schema mismatch / unknown member or chore ID → Groq used.
- [ ] Both fail → rule-based result, request still succeeds.
- [ ] Retries are limited (assert request count). Prompt contains no emails.
- [ ] Rule-based: balances workload, respects availability, avoids repeating the same chore for the same person.

## Mobile (Jest + React Native Testing Library)
- [ ] Hooks and components with logic; mock the API client, not fetch internals.
- [ ] Each screen: loading, empty, error (retry works), offline states.
- [ ] Forms: client validation, server 422 mapping, no double submit.
- [ ] Query by role/label/text. Avoid snapshot-only tests.

## End to end (Maestro)
- [ ] Flows in `mobile/.maestro/`: sign up/sign in, create household, invite/join, create and complete chore,
      add bill and mark paid, grocery buy → storage.
- [ ] Run against a local API with seeded test data.

## Running
`cd api && php artisan test` · `cd mobile && npm test && npx tsc --noEmit` · `maestro test mobile/.maestro/`

## Bug reports
One file per bug: `docs/bugs/<phase>-<n>-<slug>.md` using `docs/bugs/_template.md`.
Include severity, owner agent, steps, expected vs actual, and the failing test if any.
