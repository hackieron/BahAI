---
name: security-checklist
description: BahAI security checklist based on OWASP API Security Top 10 and OWASP Mobile Top 10 — cross-household authorization (BOLA), mass assignment, injection, token handling, Google ID token checks, rate limits, WebSocket channel auth, AI prompt injection, secrets and dependency audits. Use when building or reviewing auth, household, money, AI, realtime or CI features.
---

# Security checklist

Security testing runs only against local or test environments.

## API (OWASP API Top 10)
- [ ] **API1 BOLA**: every household-scoped route checks membership via Policy; nested IDs use scoped bindings;
      user of household A gets 404/403 for every resource of household B (read, update, delete, list).
- [ ] **API2 Broken auth**: Sanctum tokens hashed, revoked on logout and password change; email verification
      required where the plan says; password reset tokens single-use and expiring; no user enumeration in
      login/register/reset messages.
- [ ] **API3 Property-level auth / mass assignment**: `$fillable` only, `validated()` only; users cannot set
      `household_id`, `role`, `user_id`, `paid_at` etc. unless allowed; Resources hide private fields.
- [ ] **API4 Resource consumption**: rate limits on login, register, password reset, invites, AI; pagination max;
      request size limits; AI jobs have timeouts.
- [ ] **API5 Function-level auth**: role checks for owner/admin actions (invite, remove member, delete household, edit bills).
- [ ] **API6 Business flows**: invite codes are random, single-use or expiring; cannot join twice; last owner cannot leave.
- [ ] **API7 SSRF**: no user-controlled URLs fetched by the server.
- [ ] **API8 Misconfig**: `APP_DEBUG=false` outside local; CORS restricted; security headers; no stack traces in responses.
- [ ] **API9 Inventory**: every route is in `docs/api-contract.md`; no debug routes shipped.
- [ ] **API10 Unsafe consumption**: Gemini/Groq output treated as untrusted (see AI).

## Injection
- [ ] Eloquent / bindings only. No raw SQL with interpolated input. Sort/filter fields whitelisted.

## Google sign-in
- [ ] Verify ID token signature with Google certs, `aud` = our client IDs, `iss` = accounts.google.com,
      `exp` not passed, `email_verified` = true.
- [ ] Match accounts by Google `sub`. Never auto-link to an existing email/password account without a verified
      email and an explicit linking step.

## Realtime (Reverb)
- [ ] Only private channels `household.{id}`; `routes/channels.php` checks membership.
- [ ] Broadcast payloads carry IDs and minimal fields, no emails or tokens.
- [ ] Removed members lose channel access immediately (token/membership check on each auth).

## AI
- [ ] Prompt contains only needed data: member IDs, display names or aliases, chores, availability. No emails.
- [ ] User text (chore names, notes) is data in a delimited field, never instructions; output can't trigger actions beyond assignment.
- [ ] Output validated against a schema; unknown member/chore IDs rejected; invalid output → next provider.
- [ ] Keys only on the server, in env; never logged.

## Mobile (OWASP Mobile Top 10)
- [ ] M1 credentials: no secrets in the bundle or repo. M9 storage: tokens in SecureStore only.
- [ ] M5 communication: HTTPS only (except localhost dev). M3 auth: sign-out clears everything.
- [ ] M8 misconfig: no debug menus or verbose logs in release; minimal permissions.
- [ ] M4 input/output: validate deep link params; never render untrusted HTML.

## Secrets and dependencies
- [ ] `.env*` ignored (except `.env.example`); secret scanning (e.g. gitleaks) in CI.
- [ ] `composer audit` and `npm audit --audit-level=high` clean or exceptions documented.
- [ ] Run `/security-review` before committing auth, household and money phases.
