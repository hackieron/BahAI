---
name: laravel-standards
description: BahAI Laravel coding standards — thin controllers, services, Form Requests, API Resources, Policies and household scoping, transactions, migrations and indexes, queues and Reverb broadcasting. Use when writing or reviewing any code in api/.
---

# Laravel standards

## Structure
```
app/Http/Controllers/Api/V1/   thin controllers
app/Http/Requests/             Form Requests (validation + authorize())
app/Http/Resources/            API Resources (all output)
app/Services/                  business logic, one service per domain
app/Policies/                  one Policy per household-scoped model
app/Models/                    Eloquent models
app/Jobs/ app/Events/          queued work, broadcast events
app/Ai/                        RecommendationProvider + Gemini/Groq/RuleBased
```

## Controllers
- [ ] At most: authorize, call a service, return a Resource. No queries or business rules.
- [ ] Use `$this->authorize()` / `Gate` or `can:` middleware on every household route.

## Validation and output
- [ ] Every write uses a Form Request. Validate types, lengths, enums, `exists` scoped to the household.
- [ ] Use `$request->validated()` only. Never `$request->all()` into a model.
- [ ] Every response uses an API Resource. Never return a model or array straight from a controller.
- [ ] Resources never expose emails of other users unless the contract says so, nor tokens or internal flags.

## Authorization and household scoping
- [ ] Every household-owned table has `household_id` (FK, indexed).
- [ ] Route-model bind nested resources scoped to the parent (`->scopeBindings()`), so
      `/households/A/chores/{chore-of-B}` returns 404.
- [ ] Policy checks membership **and** role. Owner > admin > member, as the feature plan defines.
- [ ] Queries for lists always start from the household relation: `$household->chores()`.

## Models
- [ ] `$fillable` lists allowed fields. Never `$guarded = []`.
- [ ] Money casts as `integer`. Dates cast to `immutable_datetime`.
- [ ] ULID primary keys (`HasUlids`) for public IDs.

## Services and data integrity
- [ ] Multi-row writes run in `DB::transaction()`.
- [ ] Use `lockForUpdate()` where races matter (joining via invite, marking payments).
- [ ] Dispatch broadcasts and push notifications **after commit** (`afterCommit()`).

## Migrations
- [ ] Never edit a migration that has been merged; add a new one.
- [ ] Foreign keys with explicit `cascadeOnDelete()` / `restrictOnDelete()`.
- [ ] Index every FK and every column used in `where` / `orderBy` on lists.
- [ ] Unique constraints for real invariants (e.g. `household_user (household_id, user_id)`).
- [ ] Money columns are `bigInteger`, never `decimal`/`float`.

## Queues, Reverb, external calls
- [ ] Slow work (AI, push, emails) goes to queued jobs with `tries`, `backoff`, `timeout`.
- [ ] Broadcast on `PrivateChannel('household.{id}')`; authorize in `routes/channels.php` by membership.
- [ ] External HTTP via `Http::timeout()->retry()`; never without a timeout.

## Config and quality
- [ ] Read env only in `config/*.php`; code uses `config()`.
- [ ] Rate limiters defined in `AppServiceProvider` and applied to auth, invites and AI routes.
- [ ] `pint` clean. Pest test for every endpoint you touch.
