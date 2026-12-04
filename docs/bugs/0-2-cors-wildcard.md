# Bug: CORS allows every origin (Access-Control-Allow-Origin: *)

- **Phase:** 0
- **Severity:** low
- **Owner:** backend
- **Area:** `api/config` (no `cors.php`), all `api/*` routes
- **Status:** resolved
- **Fix:** added `api/config/cors.php`; `allowed_origins` comes from `CORS_ALLOWED_ORIGINS` (default empty = none), `supports_credentials=false`. Test un-skipped and passing. `routes/web.php` welcome view left as is.

## Steps to reproduce
1. `GET /api/v1/health` with header `Origin: https://evil.example`.

## Expected
Restricted origins (security-checklist API8). The mobile app uses bearer tokens and needs no browser CORS; allowlist should be empty or env-driven.

## Actual
`Access-Control-Allow-Origin: *` from the framework default config.

## Evidence
`HealthSecurityTest` "does not allow any cross-origin caller (wildcard CORS)" (skipped with this bug id).

## Notes
Low impact today (bearer tokens, no cookies). Publish `config/cors.php` with `allowed_origins` from env, `supports_credentials=false`. Also note `routes/web.php` still serves the Laravel `welcome` view at `/`; consider removing for an API-only app.
