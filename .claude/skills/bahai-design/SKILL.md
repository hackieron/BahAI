---
name: bahai-design
description: BahAI's visual world and interaction rules — warm golden-hour home palette, room scene headers, cream cards, terracotta actions, and interactive house objects (lamps, windows, doors, cabinets, grocery list) built with Reanimated, Gesture Handler, Skia and haptics. Use when building, styling, animating or reviewing any screen or component in mobile/.
---

# BahAI design

Source of truth: `DESIGN.md` (tokens + rules) and `PRODUCT.md`. Mood: `docs/design/moodboard.webp`
(essence only; never copy its screens, features or text). Interactive objects:
`reference/interactive-scenes.md` in this skill folder — read it before building any scene or object.

## Which skill for what
| Need | Use |
|---|---|
| BahAI look, tokens, scenes, house objects | this skill + `DESIGN.md` |
| Design quality: critique, audit, polish, delight, typeset (native) | `/impeccable` (plugin `impeccable`) |
| Building any animation or gesture, deciding if it should animate | `expo:expo-animation` |
| Reanimated 4, Gesture Handler, SVG, worklets details | `skills:react-native-best-practices` (references/animations, gestures, svg) |
| Theme/token file structure, component promotion | `expo:expo-design-system` |
| Platform conventions (HIG / Material) | `expo:expo-native-ui` |
These plugins come from `.claude/settings.json`. If one is not installed, say so and continue with this skill.

## Tokens
- [ ] All values come from `mobile/src/theme/` (colors, spacing, typography, radius, shadows, motion),
      generated from the `DESIGN.md` frontmatter. No hex codes, font names or magic numbers in screens.
- [ ] Day and night palettes both defined; screens read colors through the theme, never directly.
- [ ] Fonts Fredoka (display) + Nunito (text) via `expo-font`; numbers use tabular figures.

## Screen anatomy
- [ ] `<SceneScreen room="kitchen">`: room scene header + overlapping cream content sheet
      (top radius 32) that scrolls over the scene with parallax (scene moves at ~0.4× and fades).
- [ ] Header text on the scene: greeting/title in `ink` on a soft cream scrim so contrast holds on any art.
- [ ] Bottom tabs: solid cream clay bar (no blur), 4 tabs + raised center FAB (terracotta gradient,
      plus icon, bouncy press). Active tab = raised clay pill + filled `primary` icon + heavier label.
- [ ] Cards: `surface`, radius 22, `shadow.card`, padding 16–20, hairline row dividers.
- [ ] One primary (terracotta pill) action per view.

## Interactive objects (summary — details in reference)
- [ ] **Lamp**: tap or pull the chain to toggle; light cone + warm glow fade; scene dims/brightens.
- [ ] **Window**: shows real time of day for the household timezone; tap to open curtains/shutters.
- [ ] **Door**: household switcher and room-to-room transitions; door swings open, camera moves through.
- [ ] **Cabinet**: storage/inventory; doors swing open to reveal shelves; low-stock shelves glow amber.
- [ ] **Grocery list**: paper note; tap to strike through with a drawn line; swipe to remove;
      drag bought items into the bag, then the bag into the cabinet to move them to storage.
- [ ] Every button and object is built on `ClayPressable` (clay squash + haptic; rule in
      `docs/features/clay-ui.md`). Every object has press feedback, an
      `accessibilityRole`/`accessibilityLabel`/`accessibilityState`, and an equivalent plain control
      elsewhere on screen. Scene interactions are shortcuts and delight, never the only path.

## Motion rules
- [ ] Reanimated 4 on the UI thread; Gesture Handler for touch; transform/opacity only.
- [ ] Springs from `theme.motion`; durations ≤ 320ms for UI, ≤ 600ms for scene transitions.
- [ ] Interruptible: a second tap mid-animation reverses from the current value, never restarts.
- [ ] `useReducedMotion()`: replace movement with cross-fades, stop ambient loops, keep state changes.
- [ ] Ambient loops (plants, dust, lamp sway) pause when the screen blurs or the app backgrounds.
- [ ] Haptics: selection for toggles, light impact for completes, success notification for "all done".
- [ ] Profile on a mid-range Android device; drop ambient layers before dropping frame rate.

## Content states in this world
- [ ] Loading: scene shows, sheet shows shaped skeletons in `surfaceSunk` with a soft shimmer.
- [ ] Empty: mascot in the room with one friendly line and the primary action.
- [ ] Error: plain card, `danger` icon, what happened, Retry. No mascot jokes.
- [ ] Offline: slim cream banner "You're offline — showing saved data"; the room's lamp dims.

## Review before done
- [ ] Run `/impeccable critique` (or `audit`) on the new screen and fix what it finds.
- [ ] Check with Reduce Motion on, font scale 1.3×, screen reader, night palette, small Android screen.
