# Bug: Scene lamp cannot be tapped (content layer covers the scene)

- **Phase:** 0
- **Severity:** high
- **Owner:** frontend
- **Area:** `SceneScreen` / Home demo scene (web, likely native too)
- **Status:** fixed

## Steps to reproduce
1. `cd mobile && npx expo start --web`, open http://localhost:8081 at 375x812.
2. Tap the pendant lamp in the scene header (around x=187, y=60).

## Expected
Lamp toggles day/night; "Right now:" text changes.

## Actual
Nothing happens. "Right now: night" stays. The "Night mode" Switch works.

## Evidence
- `document.elementFromPoint(187, 60)` returns a `DIV` with `flex-grow: 1`,
  `pointer-events: auto`, which sits above the scene and takes the tap.
- Browser automation: clicking the "Living room lamp" switch reports it is covered by another `<div>`.

## Notes
The frontend report flagged this risk (`pointerEvents="box-none"` on the spacer). Some wrapper above the
scene (likely the ScrollView content container or a flex: 1 sibling) still has `pointer-events: auto`.
Fix so scene objects in the visible header area receive taps on web and Android, while the sheet still
scrolls. Add a test that would catch this if possible. Also verify the Maestro smoke flow on Android.

Related, low: in night mode the Switch thumb renders teal (web default `thumbColor`/`activeThumbColor`),
a cool color DESIGN.md forbids. Set warm thumb/track colors for both platforms.

## Fix note
- Cause: the ScrollView content container (`flexGrow: 1`, pointer-events auto on web) covered the whole
  scene; `pointerEvents="box-none"` on the ScrollView alone does not reach that inner DIV.
- Fix: `SceneScreen` content container style now has `pointerEvents: 'box-none'`; the cream sheet stays
  hit-testable so it still scrolls. Switch gets warm `activeThumbColor`/`activeTrackColor` for web
  (not in RN types, passed via a spread) plus the existing thumb/track colors.
- Test: `src/__tests__/SceneScreen.test.tsx` asserts both layers are box-none. Jest cannot hit-test, so
  confirm with `document.elementFromPoint(187, 60)` on web and the Maestro smoke on Android.
- Trade-off: dragging on the bare header area does not scroll; scroll by dragging the sheet.
