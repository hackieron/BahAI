# Bug: Expected auth failures are logged as ERROR with stack traces that contain passwords and codes

- **Phase:** 1
- **Severity:** high
- **Owner:** backend (bootstrap/app.php), devops (PHP ini in the image)
- **Area:** `api/app/Exceptions/ApiException.php`, `api/bootstrap/app.php` (exception reporting), `storage/logs/laravel.log`
- **Status:** fixed (see Fix)

## Steps to reproduce
1. `curl -X POST http://localhost:8000/api/v1/auth/google/link ...` with a bad token and a `password`, or `POST /auth/reset-password` with a wrong code and a new password.
2. `docker compose exec api grep -n "newpassword99\|password123" storage/logs/laravel.log`

## Expected
`ApiException` (invalid credentials, invalid code, invalid Google token, ...) is a normal 4xx outcome: not reported, or at most logged at info level without a stack trace. Passwords, codes and tokens never reach logs.

## Actual
Every wrong password, wrong code and bad Google token writes a `local.ERROR` entry with a full stack trace. The trace arguments hold plaintext values, for example
`PasswordResetController.php(27): AuthService->resetPassword('tess.probe@exam...', '000000', 'newpassword99', NULL)` and `GoogleAuthService->link(Object(User), 'a.b.c', 'password123')`.
After a short test session the dev log was 26 MB / 158k lines (about 4,300 ApiException entries), so an attacker at 30 req/min/IP can also fill the disk. The Docker image has no php.ini, so `zend.exception_ignore_args` is off and this applies outside local too.

## Evidence
`docker compose exec api grep -c ApiException storage/logs/laravel.log` -> 4282. Matches on lines 149614 and 150455.

## Notes
Backend: `$exceptions->dontReport(ApiException::class)` (or a `report(): bool { return false; }` on the class). Devops: set `zend.exception_ignore_args=On` and `display_errors=Off` in the production image; log rotation. Rotate/clear the existing dev log (contains test passwords only).

## Fix
- Status: fixed in `api/` (backend). The PHP ini part (devops) is covered at runtime; see below.
- `bootstrap/app.php`: `dontReport(ApiException)` (validation/auth/authorization/404/HTTP exceptions are already ignored by the framework), `dontFlash(['code','id_token'])`, and `ini_set('zend.exception_ignore_args','1')` so traces never hold call arguments in any environment, whatever the image's php.ini says. Real 500s still log, without arguments and without request input.
- Tests (`AuthBugfixTest.php`): "writes nothing containing passwords, codes or tokens to the log on failed auth requests" (verified to fail without the fix), "does not report ApiException at all", "keeps call arguments out of stack traces".
- Still open for devops (optional hardening): `zend.exception_ignore_args=On`, `display_errors=Off` and log rotation in the production image; clear the old dev log.
