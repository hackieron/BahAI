# Deploy and local setup

## Local development (Docker)

Requires Docker Desktop. From the repo root:

```
docker compose up --build
```

Services:

| Service  | What                                   | Port            |
|----------|----------------------------------------|-----------------|
| postgres | PostgreSQL 16, volume `pgdata`         | 127.0.0.1:5432  |
| api      | migrates, then `php artisan serve`     | 8000            |
| queue    | `php artisan queue:work` (database)    | none            |
| reverb   | `php artisan reverb:start` (WebSocket) | 8080            |
| mailpit  | dev mail catcher (SMTP 1025 inside)    | 127.0.0.1:8025  |
| web      | Expo web dev server (hot reload)       | 8082 (-> 8081)  |

Check: `curl http://localhost:8000/api/v1/health`.
Mail: api and queue send through Mailpit (`MAIL_MAILER=smtp`, host `mailpit`, port 1025). Read verification and
reset codes at http://127.0.0.1:8025. Set `GOOGLE_CLIENT_IDS` (comma list) to enable Google sign-in.

Real email in dev (optional): put SMTP settings in the gitignored root `.env`, then
`docker compose up -d api queue`. Example for Gmail (needs 2-Step Verification and an App Password from
https://myaccount.google.com/apppasswords; the from address must be that Gmail account):
```
MAIL_HOST=smtp.gmail.com
MAIL_PORT=587
MAIL_USERNAME=you@gmail.com
MAIL_PASSWORD=<16-character app password>
MAIL_FROM_ADDRESS=you@gmail.com
```
Remove those lines to go back to Mailpit. Never commit `.env`.
Web app: http://localhost:8082 (override with `WEB_PORT`; 8081 is left free for native Metro).

Notes:
- Containers get `DB_*` and `REVERB_*` from `docker-compose.yml` defaults. No `api/.env` is needed.
  Override with shell env or a gitignored root `.env` (see `api/.env.example` for key names).
- `APP_KEY` is generated once into the `app_key` volume (local only). Export `APP_KEY` to override.
- `./api` is bind-mounted; `vendor` lives in the `api_vendor` volume. After changing
  `composer.lock`, run `docker compose build` then `docker compose down -v` (resets the DB too).
- Run tests against Postgres without touching dev data:
  `docker compose exec -e DB_DATABASE=bahai_test api php artisan test`
  (create the DB first: `docker compose exec postgres createdb -U bahai bahai_test`).
- Stop: `docker compose down` (add `-v` to wipe data).

Without Docker: `cd api && composer install && cp .env.example .env && php artisan key:generate`,
point `DB_HOST` at your own Postgres.

## CI (`.github/workflows/ci.yml`)

Runs on every PR and on pushes to `main`:
- api: Postgres service, `pint --test`, `php artisan test`, `composer audit` (PHP 8.3).
- mobile: `npm ci`, `npx tsc --noEmit`, `npm test`, `npm audit --audit-level=high`
  (skipped until `mobile/package.json` exists).
- secret-scan: gitleaks over full history.

No repository secrets are required today. The CI Postgres password is a throwaway for the job container.

## Production processes (to be filled before first release)

Each runs as its own process under a supervisor (systemd or Supervisor), restarted on failure:
- web: PHP-FPM or Octane behind HTTPS reverse proxy.
- queue: `php artisan queue:work --tries=3 --timeout=90`; restart on deploy with `php artisan queue:restart`.
- Reverb: `php artisan reverb:start`; proxy WSS to port 8080; restart on deploy.
- scheduler: cron `* * * * * php artisan schedule:run`.

Required env (set on the host, never in git): `APP_KEY`, `APP_ENV=production`, `APP_DEBUG=false`,
`APP_URL`, `DB_*`, `REVERB_*`, `QUEUE_CONNECTION`, mail settings, and AI keys (`GEMINI_API_KEY`,
`GROQ_API_KEY`, server-side only).

Also set:
- `TRUSTED_PROXIES`: the reverse proxy's IP(s) or CIDR, comma-separated. Without it every request seems to come
  from the proxy and the per-IP rate limits apply to all users together. Never `*` on a host reachable directly.
- `GOOGLE_CLIENT_IDS` (server) and `SANCTUM_EXPIRATION` (minutes, default 60 days).
- PHP ini: `expose_php=Off`, `display_errors=Off`, `zend.exception_ignore_args=On` (the dev image sets these).
- Log rotation: `LOG_STACK=daily` with `LOG_DAILY_DAYS`, or logrotate on `storage/logs`.
- `BCRYPT_ROUNDS` stays 12; if it changes, regenerate the constant in `app/Services/DummyHash.php`.

Rollback: deploy the previous release artifact, run `php artisan queue:restart` and restart Reverb.
Migrations must be backward compatible for one release; roll back schema only with a reviewed
down migration. Any deploy needs explicit user approval.

## Testing on a physical phone (LAN)

By default api (8000) and reverb (8080) bind to `127.0.0.1` only (debug is on locally).
The Android emulator reaches them via 10.0.2.2. For a physical device, opt in:
`BIND_HOST=0.0.0.0 docker compose up` and set the mobile `EXPO_PUBLIC_*` host values to your
machine's LAN IP. Only do this on a trusted network.

## Web build (local dev)

`docker compose up -d --build web`, then `docker compose watch web` (or `docker compose up --watch`)
serves the Expo web app at http://localhost:8082 (`WEB_PORT`, bound to `BIND_HOST`). Details:
- Source is copied into the image and `npm ci` runs there; the host's Windows `node_modules` is
  never used. There is no bind mount: Windows bind mounts do not deliver file events, so Metro
  would never see edits.
- Hot reload: `watch` syncs `mobile/src`, `assets`, `app.json` and `tsconfig.json` into the
  container (Metro then rebuilds), and rebuilds the image when `package.json` or
  `package-lock.json` change. Without `watch` running, the app shows the code from the last build.
  Do not set `CI=1` on this service: Expo then disables reloads.
- The browser calls the API directly: `EXPO_PUBLIC_API_URL=http://localhost:8000/api/v1`, and the
  api service allows the origins `http://localhost:${WEB_PORT}` and `http://127.0.0.1:${WEB_PORT}`
  via `CORS_ALLOWED_ORIGINS`. Changing `EXPO_PUBLIC_*` needs `docker compose up -d web`.
- No `depends_on`: web only serves bundles and does not call api at startup.

## Android dev build (local, Windows)
Verified 2026-12-04 on the Pixel_9 emulator (Android 15).
1. One-time machine setup:
   - JDK 17 and the Android SDK (`ANDROID_HOME`), emulator image booted.
   - CMake 3.31.6 in `%ANDROID_HOME%\cmake\3.31.6` (Ninja 1.12 handles paths over 260 chars;
     the SDK's CMake 3.22.1 / Ninja 1.10 fails on react-native-gesture-handler). Point the build at it
     in `mobile/android/local.properties` (generated, gitignored): `cmake.dir=C:/Android/Sdk/cmake/3.31.6`.
   - If Gradle fails with "Unable to establish loopback connection" (Windows user folder with a space),
     set `JAVA_TOOL_OPTIONS=-Djdk.net.unixdomain.tmpdir=C:/dev/BahAI/mobile/android/.jtmp` (any path
     without spaces) before building.
2. Build and install: `cd mobile && npx expo run:android --no-bundler`
3. Start Metro: `cd mobile && npx expo start --dev-client --port 8081`
4. Connect the emulator: `adb reverse tcp:8081 tcp:8081`, then open the app (or the dev launcher's
   `http://localhost:8081` entry).

`npx expo prebuild --clean` regenerates `mobile/android/` and drops `local.properties`; re-add `cmake.dir`.
