---
name: BahAI
world: "Cozy golden-hour home"
mode: operate
platforms: [ios, android]
colors:
  canvas: "#F6DCCB"        # warm peach page background
  canvasDeep: "#EBC3AA"    # gradient bottom / pressed canvas
  surface: "#FFF6EF"       # cream card
  surfaceGlass: "rgba(255,246,239,0.82)"  # text scrim over scene art
  surfaceSunk: "#FBE9DC"   # inset rows, chips, inputs
  primary: "#B15629"       # terracotta: CTAs, FAB, active tab (AA 4.65:1 on cream)
  primaryDeep: "#8E4220"   # primary gradient end, pressed
  primarySoft: "#F3C9AE"   # primary tint backgrounds
  ink: "#4A2817"           # headings and body text (cocoa)
  inkMuted: "#8A6552"      # secondary text, captions
  inkFaint: "#B89784"      # placeholders, disabled
  line: "#EED5C4"          # hairlines, dividers
  success: "#3E9B57"
  warning: "#E9962E"
  danger: "#D9573A"
  dangerSoft: "#F8D3C6"
  glow: "#FFD9A0"          # lamp light, highlights
  night: "#3A2A3F"         # window sky at night, dark scene overlay
typography:
  display: { family: "Fredoka", weights: [600, 700] }   # titles, numbers, greeting
  text: { family: "Nunito", weights: [500, 600, 700, 800] }
  scale: { caption: 12, footnote: 13, body: 15, callout: 16, title3: 20, title2: 24, title1: 30, hero: 40 }
radius: { chip: 12, control: 16, card: 22, sheet: 32, pill: 999 }
spacing: [4, 8, 12, 16, 20, 24, 32, 40]
shadow:
  card: { color: "#8E4220", opacity: 0.12, radius: 18, y: 8 }
  raised: { color: "#8E4220", opacity: 0.25, radius: 16, y: 6 }
motion:
  springGentle: { damping: 18, stiffness: 160 }
  springBouncy: { damping: 12, stiffness: 220 }
  durations: { tap: 120, small: 200, medium: 320, scene: 600 }
---

# BahAI design

Reference: `docs/design/moodboard.webp`. Take only its **essence**: palette, light, materials,
shapes and mood. Ignore its content (screens, features, names, copy). Feature content comes from
`docs/features/`.

## The world
BahAI feels like walking into a warm, tidy home at golden hour. Every main area is a **room**
painted in a soft, slightly 3D illustration style: warm wood, terracotta, cream walls, potted plants,
arched windows, pendant lamps, sunlight. UI sits on top of the room like cream paper cards on a table.

The house is not decoration. **Objects in the room are controls**: lamps switch, windows open,
doors lead somewhere, cabinets hold the inventory, the grocery list is a real list you tick off.
See `.claude/skills/bahai-design/reference/interactive-scenes.md`.

## Color
- Warm everything. No pure white, no pure black, no cool greys. Shadows are tinted terracotta.
- Canvas is a vertical peach gradient (`canvas` → `canvasDeep`). Cards are `surface`, also over
  illustration; `surfaceGlass` with a light blur is only for text scrims over the scene art.
- `primary` is for the one main action per view, the FAB and the active tab. Do not use it for
  decoration or large fills.
- Status: `success` green check, `warning` amber for low stock and due soon, `danger` for overdue and
  destructive actions (on `dangerSoft`). Color is never the only signal; pair with icon + text.
- Text on canvas or surface uses `ink` / `inkMuted`. Check AA contrast; `inkFaint` is never body text.
- Night mode is the same house at night (`night` sky, lamps glowing), not an inverted UI.
  Cards become warm dark cocoa (`#3B2519`), text cream. Define both in tokens from day one.

## Style: claymorphism
The whole app is **claymorphic**: everything looks like soft, matte modelling clay in warm colours.
- Shapes are puffy and rounded, as if pressed from clay: large radii, slightly thick, no sharp corners.
- Clay depth on cards, buttons, chips and objects = three layers: a soft terracotta-tinted outer shadow
  (`shadow.card` / `shadow.raised`), an inner highlight at the top-left (light from upper left) and an
  inner shade at the bottom-right. Build the inner layers with Skia or stacked gradient views, never
  blur-heavy filters.
- Pressed = the clay squashes deeply (shorter and wider), dents, then wobbles back. Every tappable
  thing does this; see the rule in `docs/features/clay-ui.md`.
- Matte, not glossy: no glass shine, no hard specular highlights. Night mode is the same clay in lamplight.
- Room scenes and object icons use the same clay look, so UI and illustration read as one world.
- Light frosted cream (`surfaceGlass`) is allowed only for text scrims over the scene art.

## Typography
- Fredoka for display: screen titles, greeting, big money numbers. Nunito for everything else.
- Titles are bold cocoa, sentence case. Greeting: small muted line + large bold name.
- Money uses tabular figures and the household currency symbol (`₱4,850`).
- Support Dynamic Type / font scaling; layouts must survive 1.3× text.

## Shape and surfaces
- Large soft radii: cards 22, sheets 32, buttons pill. Generous padding (16–20).
- Cards: `surface`, `shadow.card`, no borders. Rows inside cards split by `line` hairlines.
- A screen = **scene header** (room illustration, ~35–45% height) + **content sheet** that overlaps it
  with rounded top corners and scrolls over it (parallax on the scene).
- Bottom tab bar: solid cream clay (no blur), 4 tabs + center raised round FAB in `primary` gradient
  with a plus. The active tab sits on a raised clay pill with a filled icon and heavier label.
- Buttons: primary = terracotta gradient pill with cream text; secondary = cream pill with ink text.
- Checkboxes are round outlines that fill green with a drawn check.

## Iconography and illustration
- Icons for objects (chores, groceries, bills) are small glossy 3D-style illustrations, warm lit,
  consistent angle and light from upper left. Line icons only in the tab bar and settings rows.
- Mascot: a small friendly house-shaped robot with a screen face. Used in onboarding, empty states,
  AI suggestions and success moments. Never in error states that need attention.
- All illustrations share one light direction, one palette and one level of detail.

## Motion
- Springs, not linear. `springGentle` for layout and sheets, `springBouncy` for small delight (check, FAB).
- Scene life is subtle and slow: plant sway, dust motes in light, lamp sway when scrolling.
  Pause ambient motion when the screen is not focused and when Reduce Motion is on.
- Feedback motions are household activities: wiping a surface clean, sweeping, washing with water,
  folding, putting things away. See `interactive-scenes.md` "Household motion".
- Every interactive object gives instant feedback (clay squash + soft haptic) before its animation.
- 60fps on mid-range Android is the bar. Animate transform and opacity only.

## Voice
Warm, short, encouraging. "Your home is running smoothly." Not cute in errors: say what happened and
what to do.

## Do not
- Do not copy screens, features or copy from the mood board.
- No cold blues/greys as base colors, no flat white screens, no harsh drop shadows.
- No interaction that only exists in the illustration: every scene object has a normal labeled control too.
- No generic "AI app" look: gradient blobs, glassmorphism, neumorphism (pressed-in grey look), purple, emoji as icons.
