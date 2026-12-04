# Bug: CI hardening gaps

- **Phase:** 0
- **Severity:** low
- **Owner:** devops
- **Area:** `.github/workflows/ci.yml`
- **Status:** resolved

## Steps to reproduce
Read the workflow.

## Expected
Third-party actions pinned by commit SHA; gitleaks configured; Postgres use verified.

## Actual
1. `actions/*` and `shivammathur/setup-php` pinned by tag only (mutable).
2. gitleaks runs with defaults, no `.gitleaks.toml` (no allowlist for `.env.example` placeholders such as `change-me`, so a false positive may fail CI; unknown until run).
3. Nothing proved tests hit Postgres. phpunit.xml `<env>` does not use `force`, so job-level `DB_*` win (correct), but this was unasserted. I added `HealthSecurityTest` "runs the suite on PostgreSQL in CI" (uses the `CI` env GitHub sets). Please confirm it passes on the first CI run.
4. Workflow never executed (no Actions run available), so green status is unverified.

## Evidence
Static review of ci.yml. `npm audit --audit-level=high` exits 0 locally (20 moderate in the expo toolchain, minimatch chain; no fix without a breaking change).

## Notes
Consider Dependabot for actions and a pinned `npm ci` Node matching `.nvmrc`.

## Fix note (devops)
- All four third-party actions pinned to commit SHAs (tag kept in a comment); each tag confirmed via `git ls-remote`.
- Added `.gitleaks.toml` (extends defaults, allowlists `.env.example` paths only; v8.21.2 supports one allowlist). Local gitleaks run result above in the report.
- Items 3 and 4 need the first real CI run; not verifiable locally.
