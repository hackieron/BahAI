# Roadmap

One phase at a time: plan → approval → backend → frontend → tester → fixes → (security review) → commit.
A phase is done only when all tests pass and results are shown.

| # | Phase | Goal | Done when |
|---|---|---|---|
| 0 | Setup and CI | Scaffold Laravel in `api/` and Expo (dev build) in `mobile/`; Laravel Boost; Docker for Postgres + Reverb + queue; `.env.example`; GitHub Actions (pint, Pest, composer audit, tsc, Jest, npm audit, secret scan); design foundation: theme tokens from DESIGN.md (day/night), fonts, `SceneScreen`, `Scene`/`SceneObject` with placeholder art, tab bar + FAB | `docker compose up` works, CI green on an empty test, commands in CLAUDE.md verified, a demo scene with a working lamp passes Reduce Motion and screen reader checks |
| 1 | Auth | Register, verify email, login, logout, password reset, Google sign-in with safe linking, SecureStore tokens, rate limits | Pest covers all auth endpoints incl. bad Google tokens; app can sign up/in/out; `/security-review` done |
| 2 | Households | Create, invite (code/link), join, leave, roles, switch household, multi-household; policies | Cross-household tests for every endpoint; last owner cannot leave; `/security-review` done |
| 3 | Chores | Chores with weekly/monthly/custom recurrence, manual assignment, availability, completion tracking | Recurrence generation tested; completion updates the list |
| 4 | AI assignment | RecommendationProvider (Gemini → Groq → rules), suggest + apply, fair rule-based fallback | Fallback tests for timeout/error/invalid output; works with both AI keys unset |
| 5 | Bills | Bills, recurrence, payer, equal/amount/percent splits, payments, status, per-household currency | Split sums exact; money is integers end to end; `/security-review` done |
| 6 | Groceries | To-buy list (fridge note), storage inventory (pantry cabinet), move bought → storage (bag → cabinet), low-stock suggestions | Move flow is transactional; low-stock list tested |
| 7 | Live + push | Reverb private channels for all domain events; Expo push when app closed | Channel auth tests; other member sees changes live; push received on a dev build |
| 8 | Hardening | Final scene art in place, `/impeccable audit` + polish on every screen, security pass, performance (indexes, N+1), accessibility, error/offline polish, Maestro suite, release docs | Full test + audit run clean; Maestro main flows pass; deploy doc reviewed |

## Phase plan
Each phase starts with `docs/features/<name>.md` from `docs/features/_template.md`, plus
updates to `docs/api-contract.md` and `docs/data-model.md`.

## Art assets
Room illustrations (layered WebP per `bahai-design` reference) are needed before phases 2–6 look final.
Until then the frontend uses vector placeholders with the same layer names and frames.
