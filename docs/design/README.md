# Design references

- `moodboard.webp`: mood only (palette, light, materials, shapes). Ignore its screens, features and text.
- Design system: `/DESIGN.md`. Interactive objects: `.claude/skills/bahai-design/reference/interactive-scenes.md`.

## External skills (enabled in `.claude/settings.json`, pinned to reviewed commits)
| Plugin | Source | License | Use |
|---|---|---|---|
| `impeccable@impeccable` | github.com/pbakaus/impeccable @ 63469aa | Apache-2.0 | design critique, audit, polish, animate (has iOS/Android references) |
| `expo@expo-plugins` | github.com/expo/skills @ 1223b9b | MIT | `expo-animation`, `expo-design-system`, `expo-native-ui`, `expo-router`, … |
| `skills@swmansion` | github.com/software-mansion-labs/skills @ c8b363d | MIT | `react-native-best-practices` (Reanimated 4, Gesture Handler, SVG, worklets) |

Notes:
- Pinning a marketplace to a commit needs Claude Code v2.1.324 or later. The swmansion plugin entry
  itself points at its repo's default branch, so its content can still change on update.
- Impeccable adds hooks (session start, after Edit/Write, on stop) that run its launcher, which downloads
  a self-contained binary on first run. Disable the plugin in `/plugin` if you don't want that.
- To bump a pin: review the new commit, then update `ref` in `.claude/settings.json`.
