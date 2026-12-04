---
name: mobile-standards
description: BahAI React Native / Expo standards — folder structure, TypeScript strict, Expo Router, TanStack Query data fetching, react-hook-form + zod forms, SecureStore tokens, loading/empty/error/offline states, live updates and accessibility. Use when writing or reviewing any code in mobile/.
---

# Mobile standards

## Structure
```
mobile/src/
  app/          Expo Router routes only (thin screens)
  features/     <feature>/{components,hooks,api.ts,schemas.ts}
  api/          client.ts (fetch wrapper, auth header, error mapping), types.ts
  components/   shared UI
  hooks/        shared hooks
  lib/          secure-store, money formatting, dates, realtime (Reverb/Echo)
  theme/        tokens from DESIGN.md (colors day/night, spacing, type, radius, shadows, motion)
  scene/        Scene, SceneObject, objects/ (lamp, window, door, cabinet, grocery-note)
  __tests__/ or co-located *.test.tsx
mobile/.maestro/  E2E flows
```

## TypeScript
- [ ] `strict: true`, no `any` (use `unknown` + narrowing), no `@ts-ignore` without a comment.
- [ ] API response types match `docs/api-contract.md`; parse untrusted responses with zod where it matters.

## Data fetching (TanStack Query)
- [ ] All server data via `useQuery` / `useMutation` in `features/<x>/hooks`. No fetch in components.
- [ ] Query keys include the household ID: `['households', id, 'chores']`.
- [ ] Invalidate or update caches on mutation success and on Reverb events.
- [ ] Use `onlineManager` with NetInfo; queries pause offline and refetch on reconnect.
- [ ] Map API errors once in `api/client.ts`: 401 → sign out, 403/404 → message, 422 → form errors, 429 → retry later.

## Forms
- [ ] react-hook-form + zod schema per form; show server 422 errors on the matching fields.
- [ ] Disable submit while pending; prevent double submit.
- [ ] Money input converts to integer minor units before sending; format with `Intl.NumberFormat` and the household currency.

## Screen states (every screen)
- [ ] Loading (skeleton or spinner), Empty (message + primary action), Error (message + retry), Offline (banner, cached data if any).

## Security
- [ ] Auth token only in `expo-secure-store`. Never AsyncStorage, never logged, never in URLs.
- [ ] No secrets in the bundle. Only `EXPO_PUBLIC_API_URL` and other public config.
- [ ] Clear tokens, query cache and push token registration on sign-out.
- [ ] Google sign-in sends only the ID token to the API; the API decides.

## UI, motion and design
- [ ] Look and interactions follow the `bahai-design` skill and `DESIGN.md`. No hardcoded colors or fonts.
- [ ] Libraries: `react-native-reanimated` 4 + `react-native-worklets`, `react-native-gesture-handler`,
      `expo-haptics`, `expo-image` (WebP scenes), `react-native-svg`, `@shopify/react-native-skia` (glows),
      `expo-linear-gradient`, `expo-blur`, `expo-font`. Add others only with a reason in the feature doc.
- [ ] Animations on the UI thread, transform/opacity only, respect `useReducedMotion()`.

## Accessibility
- [ ] `accessibilityLabel` / `accessibilityRole` on interactive elements and icons.
- [ ] Touch targets ≥ 44×44; respect font scaling; color is never the only signal.
- [ ] Contrast meets WCAG AA in light and dark mode.

## Quality
- [ ] Components small and typed props; business logic in hooks, not JSX.
- [ ] Jest + RNTL tests for hooks and components with logic; query by role/label, not test IDs, where possible.
