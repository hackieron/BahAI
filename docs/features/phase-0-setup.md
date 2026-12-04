# Feature: Setup and CI (phase 0)

## Goal
Scaffold `api/` (Laravel) and `mobile/` (Expo dev build), run Postgres + Reverb + queue in Docker,
add CI, and lay the design foundation (tokens, fonts, scene components) with one working demo lamp.

## User stories
- As a developer, I run `docker compose up` and get Postgres, the API, Reverb and a queue worker.
- As a developer, CI runs lint, tests, audits and a secret scan on every push/PR.
- As a user (demo), I tap a lamp in a scene and the room switches between day and night, with a
  plain labeled switch doing the same and Reduce Motion / screen readers respected.

## Scope
In:
- **api/**: Laravel 12 (PHP 8.3), PostgreSQL, Sanctum, Reverb, Pest, Pint, Laravel Boost (dev dep).
  `GET /api/v1/health` -> `{ "data": { "status": "ok" } }` (no DB data, unauthenticated, throttled).
  Queue driver `database`. No domain tables yet (only Laravel defaults: users, jobs, sanctum tokens).
- **mobile/**: Expo SDK (latest stable) + dev build (`expo-dev-client`), TypeScript strict, Expo Router,
  TanStack Query, react-hook-form + zod, expo-secure-store, Jest + RNTL, Maestro folder `.maestro/`.
  Fonts: Fredoka, Nunito (`@expo-google-fonts`). Reanimated, Gesture Handler, expo-haptics, Skia
  installed; Skia used only if the demo needs it.
- **Design foundation** (`mobile/src/theme`, `mobile/src/components/scene`):
  - Tokens from `DESIGN.md` for day and night (colors, radii, spacing, shadows, springs, type scale),
    `ThemeProvider`, `useTheme`.
  - `SceneScreen` (scene header ~40% + overlapping scrolling content sheet, parallax),
    `Scene` (named layers, vector placeholder art), `SceneObject` (hit area, press scale 0.96, haptic,
    accessibility label/role/state, always paired with a plain control).
  - Tab bar (4 tabs, cream glass) with center raised FAB, placeholder screens.
  - Demo: Home scene with a lamp that toggles day/night; a labeled Switch does the same.
- **Docker**: `docker-compose.yml` with `postgres`, `api` (php artisan serve), `reverb`, `queue`.
  `api/.env.example` and `mobile/.env.example` (public config only).
- **CI** (`.github/workflows/ci.yml`): API job (pint --test, pest, composer audit) against a Postgres
  service; mobile job (tsc, jest, npm audit --audit-level=high); secret scan (gitleaks).
- Verify and fill the Commands section in `CLAUDE.md`.

Out: auth, households, any domain tables, real art, push, deployment, EAS cloud builds
(profiles only), Maestro flows beyond a smoke test.

## Data model changes
None beyond Laravel/Sanctum defaults. `docs/data-model.md` gets a note that phase 0 adds no domain tables.

## API
| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/api/v1/health` | none | throttled; returns status only. Add to `docs/api-contract.md`. |

## Authorization rules
None (health endpoint is public and exposes no data). Reverb has no channels yet.

## Mobile screens
- Tabs: Home, Chores, Bills, Groceries as placeholders, center FAB (no action yet).
- Home: demo scene + lamp + Switch. Loading/empty/error/offline states are specified in the
  mobile-standards skill; phase 0 ships a shared `ScreenState` stub component only.

## Realtime and notifications
Reverb running and reachable; no events or channels yet.

## Edge cases
- Windows dev host: Docker Desktop needed; `composer`/`php` are available locally (Laragon, PHP 8.3).
- Reduce Motion on: lamp change is an instant crossfade, no sway/ambient motion.
- Font scale 1.3x: tab bar and sheet remain usable.
- `.env` never committed; `.env.example` has placeholders only.

## Test plan
- Pest: `/api/v1/health` returns 200 with envelope; throttle returns 429; empty example test passes.
- Jest/RNTL: theme provides day and night tokens; lamp press toggles theme; Switch toggles theme;
  `SceneObject` exposes accessibilityLabel/role/state; Reduce Motion path skips animation.
- Maestro: smoke flow launches app and toggles the lamp. **Skipped in phase 0 (user decision,
  2026-12-04):** Maestro 2.13.0's driver crashes on the Android 15 emulator. The app was verified
  running on the Pixel_9 emulator and the lamp/switch were verified in the browser. Revisit in phase 8.
- Done check: `docker compose up` healthy, CI green, every command in CLAUDE.md run and verified,
  screen reader and Reduce Motion pass on the demo lamp.

## Decisions
1. Local DB: Docker Postgres only.
2. Expo dev build target: Android first.
3. Secret scan: gitleaks.
4. Package manager for mobile: npm.
5. The web build also runs in Docker (`web` service, http://localhost:8082, `docker compose watch web`).
6. Maestro E2E skipped for phase 0 (see Test plan).
