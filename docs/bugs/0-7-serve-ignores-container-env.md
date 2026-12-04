# Bug: `artisan serve` workers ignore container env and read api/.env

- **Phase:** 0
- **Severity:** medium
- **Owner:** devops
- **Area:** `docker-compose.yml` (api command)
- **Status:** resolved

## Steps to reproduce
1. Have a local gitignored `api/.env` with `DB_HOST=127.0.0.1`, `DB_PORT=3306`.
2. `docker compose up -d --build`, then `curl http://127.0.0.1:8000/api/v1/health`.

## Expected
200 `{"data":{"status":"ok"}}`; container env (`DB_HOST=postgres`) wins.

## Actual
500, `SQLSTATE[08006] connection to server at "127.0.0.1", port 3306 failed`. Without `--no-reload`, `artisan serve` strips non-passthrough env vars from worker processes, so they load the bind-mounted `api/.env`.

## Evidence
`api/storage/logs/laravel.log`; PID 1 env had the right values.

## Fix note (devops)
api command is now `php artisan serve --no-reload ...`, which passes the container env through. `api/.env` untouched. Verified: api healthy, health returns 200 `{"data":{"status":"ok"}}`, Pest passes on Postgres database `bahai_test` (7 passed, 1 skipped CI-only test).
