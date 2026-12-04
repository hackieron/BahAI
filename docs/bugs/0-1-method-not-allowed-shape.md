# Bug: 405 on a known API route breaks the error contract and leaks a trace in debug

- **Phase:** 0
- **Severity:** medium
- **Owner:** backend
- **Area:** `api/bootstrap/app.php` exception rendering (e.g. `POST /api/v1/health`)
- **Status:** resolved
- **Fix:** `bootstrap/app.php` now maps every `HttpExceptionInterface` on `api/*` (400, 405, 409, 413, 415, 503, other) to the contract shape with a `code`, no trace. Test un-skipped and passing.

## Steps to reproduce
1. `APP_DEBUG=true` (local/docker default). `POST /api/v1/health` with `Accept: application/json`.

## Expected
`405` with `{ "message": ..., "code": "method_not_allowed" }` (contract error shape), no `exception`, `file`, `trace`.

## Actual
Laravel default body: `message`, `exception`, absolute `file` paths, `line` and a full `trace`. No `code`.
Only 503 is mapped in the generic `HttpExceptionInterface` handler.

## Evidence
`api/tests/Feature/HealthSecurityTest.php`, test "uses the contract error shape and no trace for a wrong method" (currently skipped with this bug id; remove `->skip(...)` when fixed).

## Notes
API8 misconfig: with debug off only the shape is wrong; with debug on (docker-compose sets `APP_DEBUG=true`) paths leak.
Suggest mapping all other `HttpExceptionInterface` statuses (405, 413, 415...) to the contract shape, and add the code to the contract table.
