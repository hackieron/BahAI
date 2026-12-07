# Feature: clay UI (design pass)

## Goal
Make every surface look like thick, soft, matte clay, and make every press feel like squashing it.

## User stories
- As a member, I can see which things are touchable because they stand up like pieces of clay.
- As a member, I feel each press: the piece squashes, dents, buzzes softly and springs back.

## Scope
In: shared clay surface and press behaviour, buttons, cards, inputs, switch, tab bar, account button,
content sheet, scene objects, auth and account screens.
Out: new features, new screens, final room and icon illustrations, sound.

Colours stay BahAI's warm palette. The references are followed for material and depth, not colour.

## Data model changes, API, authorization, realtime
None.

## The clay look
Each piece has four static shadow layers (`boxShadow`, including `inset`):
1. wide soft drop shadow, down and right (the piece floats);
2. tight contact shadow (it has weight);
3. inner highlight on the top-left edge;
4. inner shade on the bottom-right edge (it is rounded and thick).

Three shapes, all from tokens:
| Shape | Looks like | Used for |
|---|---|---|
| raised | a piece sitting on the table | buttons, cards, chips, tab bar, FAB |
| pressed | the same piece dented by a thumb | press state, selected tab |
| sunk | a hollow pressed into the clay | inputs, switch track, rows inside a card |

Bigger radii and no outlines: borders on buttons are replaced by depth.

## Rule: every button squashes
This applies to the whole app, now and for every new screen.
- Everything you can tap (buttons, text links, icon buttons, tabs, chips, tappable rows and cards,
  scene objects) is built on `ClayPressable`, directly or through `Button`. No bare `Pressable` or
  `Touchable*` in app code; a test enforces this.
- The squash is deep and obvious, never a subtle shrink. The values live only in `clay` in
  `theme/tokens.ts`; components do not define their own press animation or haptic.
- Exceptions: disabled controls do not squash; text inputs and the system switch are not buttons.

## The feel
- Press in: deep squash (about 16% shorter, 6% wider, 5px down), outer shadow tightens, dent fades
  in, soft haptic at the same moment.
- Release: bouncy spring that overshoots, so it wobbles back into shape.
- Large cards squash less than buttons. Scrolling over a card must not trigger it.
- Reduce Motion: no squash or wobble; the dent still fades in and the haptic stays.
- Only transform and opacity animate; the two shadow states cross-fade.

## Components
- `ClaySurface`: rebuilt on the layers above (replaces the gradient bevel).
- `ClayPressable` (new): the one place for squash, dent and haptic. Tabs, account button, `Button`,
  scene objects and tappable rows all use it.
- `ClayCard` (new): replaces the repeated `shadowStyle(shadow.card)` views.
- `TextField`: sunk. `Switch`: clay track and knob, keeping the `switch` role and state.

## Order of work (frontend agent)
1. `ClaySurface`, `ClayPressable`, `Button`. **Stop: you try it on a phone and tune the feel.**
2. Cards, inputs, switch, tab bar, account button, sheet, scene objects, remaining screens.
3. Update `DESIGN.md` and the `bahai-design` skill to match what was approved.

## Edge cases
- Android below 10 shows no inner shadow; below 9 no shadow at all. Fill colour must still separate pieces.
- Night mode: same clay in lamplight, with its own highlight and shade tokens.
- Disabled pieces are flat and faded and do not squash.
- Text contrast stays AA on shaded fills; 1.3x text must not clip.
- Many shadows can drop frames in long lists; check on a mid-range Android.

## Test plan
- Jest: roles, labels and states unchanged; disabled pieces do not fire press or haptic;
  Reduce Motion path; contrast of the new tokens.
- Manual on a real phone (web and emulators give no haptics): feel, frame rate, night mode.

## Open questions
- Add the sage green from the second reference as a second accent? Plan assumes no.
