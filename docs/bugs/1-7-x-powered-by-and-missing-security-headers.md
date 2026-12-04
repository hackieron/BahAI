# Bug: API answers with X-Powered-By: PHP/8.3.14 and no nosniff header

- **Phase:** 1
- **Severity:** low
- **Owner:** devops (php ini / proxy) with backend (middleware)
- **Area:** all `/api/v1` responses
- **Status:** fixed (see Fix)

## Steps to reproduce
1. `curl -i http://localhost:8000/api/v1/auth/me`

## Expected
No version disclosure; `X-Content-Type-Options: nosniff` (checklist API8: security headers).

## Actual
`X-Powered-By: PHP/8.3.14` is sent and there are no security headers (no `X-Content-Type-Options`, no `Cache-Control: no-store` on token responses: login/verify/reset return `Cache-Control: no-cache, private`).

## Evidence
Response headers above (local Docker stack). The existing `HealthSecurityTest` passes because the test client does not run the PHP SAPI that adds the header.

## Notes
Set `expose_php=Off` in the image; add a small middleware for `X-Content-Type-Options: nosniff` and `Cache-Control: no-store` on auth responses. Also note for deploy: no trusted-proxy config exists, so behind a reverse proxy every client shares one IP and the 30/min per-IP limits would hit all users; configure `trustProxies` for the real proxy only.

## Fix
- Status: fixed in `api/` (backend); `expose_php=Off` in the Docker image is left to devops (outside backend scope).
- New global middleware `App\Http\Middleware\SecurityHeaders`: `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY`, removes `X-Powered-By` (response and `header_remove`), `Cache-Control: no-store, private` on `/api/v1/auth/*`. Documented in `docs/api-contract.md` Conventions.
- Trusted proxies: `TRUSTED_PROXIES` env (empty = trust none) via `config('app.trusted_proxies')` applied in `AppServiceProvider` with `TrustProxies::at()`; documented in `api/.env.example`. `docs/deploy.md` still needs the note (outside backend scope).
- Tests (`AuthBugfixTest.php`): "sends hardening headers and no X-Powered-By on API responses, including errors", "marks auth responses no-store", "trusts no proxy by default (TRUSTED_PROXIES empty)".
