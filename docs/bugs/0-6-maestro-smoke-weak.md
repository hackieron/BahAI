# Bug: Maestro smoke flow does not prove the toggle happens

- **Phase:** 0
- **Severity:** low
- **Owner:** frontend
- **Area:** `mobile/.maestro/smoke.yaml`, `mobile/src/components/TabBar.tsx` FAB
- **Status:** resolved

## Steps to reproduce
Read the flow; it was not run (no device/emulator).

## Expected
Flow taps the lamp, asserts night, taps the switch, asserts day.

## Actual
`tapOn: "Night mode"` hits the label text, not the Switch, so it may not toggle. Nothing asserts state changed (only static text is asserted). The FAB ("Add new") is an enabled button with an empty `onPress` and no `disabled` state; its hint says "Not available yet" but screen readers announce it as active.

## Evidence
Static review. Maestro not run.

## Notes
Needs a testID or accessible state on a visible night indicator to assert. Set `accessibilityState={{disabled:true}}` on the FAB until it has an action. Also `userInterfaceStyle: "automatic"` in app.json while ThemeProvider ignores the system scheme (day default); decide intended behavior.

## Fix note (frontend)
- Maestro `smoke.yaml`: taps the lamp, asserts "Right now: night", taps the switch by `id: night-switch`, asserts "Right now: day". Home shows a live "Right now: day/night" line for this. Still not run on a device.
- FAB: now `disabled` with `accessibilityState.disabled`, dimmed, no haptic or press animation, until the add flow exists. Test in `TabBarFab.test.tsx`.
- System scheme: kept `userInterfaceStyle: "automatic"`. `ThemeProvider` now uses the system scheme (dark -> night) as the initial mode only; the lamp/switch then override it and later system changes do not. This matches DESIGN.md (night is the same house at night, driven by the lamp). Tests in `SystemScheme.test.tsx`.
