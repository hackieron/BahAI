# Bug: docker-compose dev defaults are inconsistent / over-exposed

- **Phase:** 0
- **Severity:** low
- **Owner:** devops
- **Area:** `docker-compose.yml`, `mobile/.env.example`
- **Status:** resolved

## Steps to reproduce
1. Compare `REVERB_APP_KEY` default `bahai-local-key` (compose) with `EXPO_PUBLIC_REVERB_APP_KEY=local-reverb-key` (mobile example).
2. Read `ports:` for api and reverb.

## Expected
Mobile example key matches the compose default so realtime works out of the box. Dev ports bound to `127.0.0.1` (Postgres already is).

## Actual
Keys differ. api (APP_DEBUG=true) and reverb publish on `0.0.0.0` (8000, 8080), reachable on the LAN with debug traces.

## Evidence
Static review. Docker runtime not run (Docker Desktop off).

## Notes
Android emulator reaches host loopback via 10.0.2.2 so `127.0.0.1:` binding is fine; a physical device needs an explicit opt-in. Also `api_vendor` named volume goes stale after `composer.lock` changes (document `docker compose down -v`). Not verified at runtime: `docker compose up` health, entrypoint key sharing, migrate on start.

## Fix note (devops)
- `mobile/.env.example` `EXPO_PUBLIC_REVERB_APP_KEY` now `bahai-local-key`, matching the compose default.
- api and reverb ports bind `127.0.0.1` by default. Physical device on LAN: `BIND_HOST=0.0.0.0 docker compose up` (opt-in, documented in docs/deploy.md). `docker compose config -q` passes. Runtime still unverified.
