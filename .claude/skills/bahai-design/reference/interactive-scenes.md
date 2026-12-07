# Interactive scenes

How BahAI's rooms and house objects are built. Read with `DESIGN.md`.

## Rooms map to app areas
| Room | App area | Key objects |
|---|---|---|
| Entryway / front door | Onboarding, sign-in, household switcher, invites | front door, door bell, mascot |
| Living room | Home / today | pendant lamp, window, plants, mascot |
| Laundry & cleaning nook | Chores | chore objects that look messy → tidy, calendar on the wall |
| Study desk | Bills | bill envelopes, coin jar, wall calendar |
| Kitchen | Groceries + storage | fridge (cold items) with grocery list note, grocery bag, pantry cabinet (dry goods, cleaning, bathroom) |
| Hallway | Settings / profile | doors to rooms, family photo frames |

## Scene build
- **Layers, not one picture.** Each room is a back plate plus separate transparent layers for every
  object that changes: `base.webp`, `lamp-off.webp`, `lamp-on.webp`, `light-cone.webp`,
  `door-closed.webp`, `door-open.webp`, `cabinet-door-left.webp`, ... 2× and 3× WebP via `expo-image`.
- Folder: `mobile/assets/scenes/<room>/` + `scene.ts` manifest:
  ```ts
  export const livingRoom: SceneManifest = {
    base: require('./base.webp'),
    aspect: 390 / 360,
    objects: {
      lamp: { frame: { x: 0.38, y: 0.0, w: 0.26, h: 0.34 }, layers: { off, on, cone }, label: 'Living room lamp' },
      window: { frame: { x: 0.62, y: 0.12, w: 0.30, h: 0.38 }, layers: { sky, curtainL, curtainR } },
    },
  };
  ```
  Frames are normalized 0–1 so one manifest fits every screen width.
- `<Scene manifest>` renders the base and positions each `<SceneObject>` from its frame.
  Objects are absolutely positioned `Animated.View`s wrapped in a `GestureDetector`.
- Glows and light cones: `@shopify/react-native-skia` radial gradients with blend mode `screen`,
  or a pre-rendered glow layer whose opacity animates (cheaper; prefer this).
- Depth: on scroll, base moves at 0.4× and foreground plants at 0.6× (`useAnimatedScrollHandler`).
- Until final art exists, use simple vector placeholders (react-native-svg) with the same frames and
  layer names, so code does not change when art lands. Art is supplied by a designer or the user;
  agents do not invent final illustrations.
- Optional: for an object with many states and a designer who animates, a Rive file (`rive-react-native`,
  needs a dev build) may replace the layers. The object's props and a11y stay the same.

## Objects
Each object is a component in `mobile/src/scene/objects/` with props `{ state, onChange, disabled }`,
fully controlled by the screen. Scene objects never call the API directly.

### Lamp
- Tap toggles. Or drag the pull chain down > 24pt and release: chain stretches with the finger,
  springs back, toggles at the bottom (haptic selection at the threshold).
- On: `lamp-on` + light cone + glow fade in (200ms), scene warms slightly (cream overlay 0 → 0.08).
  Off: reverse, scene dims (night overlay 0 → 0.25 in evening).
- Idle: slow pendulum sway (±1.5°, 4s) when the list scrolls fast, settles with `springGentle`.
- Meaning: on the Home scene the lamp is "focus mode" (show only my tasks); offline dims it automatically.
- a11y: role `switch`, label "Living room lamp", state `{ checked }`.

### Window
- Sky layer from the household's local time: dawn, day, golden hour, dusk, night (cross-fade between
  pre-made sky images; recompute each minute while focused).
- Tap: curtains slide open/closed (translateX, `springGentle`). Opening reveals a small card in the
  window ("3 things due today" / weather-free summary).
- a11y: role `button`, label "Window, today's summary".

### Door
- Household switcher: each household is a front door with its name plate. Tap → door swings open
  (rotateY 0 → -75° around the hinge edge with perspective 800), warm light spills out, then the
  camera scales into the doorway (1 → 1.6) and cross-fades to that household's home. ≤ 600ms.
- Room-to-room: tab changes in the main tabs stay standard; doors are for entering a detail room
  (e.g., Groceries → Pantry). Use a shared-element style zoom from the door frame.
- Invites: a new invite shows the door bell with a small swing; tapping opens the invite sheet.
- a11y: role `button`, label "Enter Santos Family home".

### Cabinet (storage / inventory)
- Pantry cabinet with shelves per category (Kitchen, Bathroom, Cleaning, Others).
- Closed doors show a small counter badge. Tap or swipe doors apart → both doors rotate open around
  their hinges (rotateY ±100°, `springGentle`), shelves slide in with a 40ms stagger.
- Items stand on shelves as illustrated icons with name + quantity. Tap an item → bottom sheet to edit
  quantity (stepper) or mark used. Quantity change animates the stack height.
- Low stock: item gets an amber glow + small tag; shelf with low items shows the tag on the closed door.
- a11y: the open cabinet is a list; each item `button` "Rice, 2 kilograms, low stock". Shelf filter chips exist as normal controls.

### Fridge (cold storage)
- Chilled and frozen stock lives in the fridge; dry and household stock lives in the cabinet.
  Each item has one storage place, chosen when it is added (plain picker too).
- Tap or pull the handle → the door swings open (rotateY, `springGentle`), the inner light fades on,
  shelves and door racks show items as clay icons with name + quantity. Freezer is the top drawer.
- Low stock and "use soon" items glow amber; the closed door shows a small count badge.
- a11y: open fridge is a list like the cabinet; a "Fridge" filter chip is the plain control.

### Grocery list (to-buy)
- A paper note on the fridge (slight tilt, lined paper, handwritten-style title in Fredoka).
- Tap the note → it lifts and expands into a full sheet (shared transform), fridge dims behind.
- Each row: round checkbox; tick → a hand-drawn strike line draws across the text (SVG path
  `strokeDashoffset` 200ms), row fades to `inkMuted`, haptic light. Untick reverses.
- Swipe left to remove (Gesture Handler `ReanimatedSwipeable`, with an undo toast).
- Add item: the new row "writes in" (opacity + translateY 6pt) at the top.
- Bought items collect in a grocery bag at the bottom; **drag the bag onto the cabinet** (or tap
  "Put away") to move them to storage: bag hops to the cabinet, each item flies to its own place (fridge or cabinet) with stagger.
  The drag is a shortcut; the button is always there.
- Reorder: long-press and drag rows.
- a11y: list rows are checkboxes with labels; "Put away 4 items" is a normal button.

### Chores (in-room feedback)
- Rooms reflect today's chores: e.g., a small dust cloud near the sofa while "Clean living room" is open.
- Completing a chore: the check bounces, sparkles burst at the object (6–8 particles, 500ms), the mess
  layer fades out. "All done today" → mascot cheers once + success haptic.

### Bills (study desk)
- Envelopes stack on the desk for unpaid bills; marking paid stamps the envelope ("Paid" stamp scale 1.4 → 1)
  and it slides into the folder. Coin jar fill level = paid this month / total.

## Household motion
Feedback animations borrow real chores, so finishing something feels like tidying the house.
| Action | Motion |
|---|---|
| Complete a chore / clear a list | a clay sponge or cloth wipes across the card; a clean shine follows the stroke |
| Delete / remove a row | a broom sweeps it off to the side, a few dust specks puff and fade |
| Reset, refresh, "all done" | a short water rinse: droplets fall, a few bubbles pop, the surface dries to clean |
| Put groceries away | items are carried into the fridge or cabinet, door closes with a soft bump |
| Mark a bill paid | the stamp presses down like clay, then the envelope is filed |
- Keep each one short: ≤ 600ms, interruptible, transform/opacity only (Skia for the wipe mask and droplets).
- Reduce Motion: no wipe, sweep or water; cross-fade to the end state. Haptics stay.
- Never let the animation block the next action; state changes at the start, not the end.

## Performance budget
- ≤ 6 animated layers moving at once; ambient loops ≤ 3 per scene.
- Scene images ≤ 250 KB each at 3×; preload the next room's base with `Image.prefetch`.
- No JS-thread work per frame; no `setState` in gesture callbacks (use shared values, `scheduleOnRN` only on end).
- Low-power / low-end: `ambient={false}` turns off loops and particles; interactions still work.

## Testing
- RNTL: each object toggles via its accessible role and calls `onChange`; reduced-motion path renders.
- Maestro: grocery flow ticks items and uses "Put away"; household switch via door button.
