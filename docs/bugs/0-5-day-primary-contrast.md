# Bug: day palette primary and onPrimary are 4.39:1 (below WCAG AA 4.5 for small text)

- **Phase:** 0
- **Severity:** low
- **Owner:** frontend
- **Area:** `mobile/src/theme/tokens.ts` (`dayColors.primary` #B65A2C), `DESIGN.md`, `TabBar` focused label
- **Status:** resolved

## Steps to reproduce
1. Compute contrast of `#B65A2C` on `#FFF6EF` (tab label) and `#FFF6EF` on `#B65A2C` (future button text).

## Expected
>= 4.5:1 for text under 18pt (12px caption tab labels).

## Actual
4.39:1 both ways. Night palette passes (5.5 and 6.7). Day `inkMuted` on canvas is 3.94 (only used on cream surfaces so far; verify when placed on the canvas).

## Evidence
`mobile/src/__tests__/contrast.test.ts` (day primary tests skipped with this bug id; un-skip when fixed).

## Notes
A slightly deeper terracotta (about #AE5428) or using `primaryDeep` for small text would pass. Design owner decides; update DESIGN.md too.

## Fix note (frontend)
Day `primary` darkened from `#B65A2C` to `#B15629` in `mobile/src/theme/tokens.ts` (4.65:1 on `#FFF6EF`, and `onPrimary` on `primary` 4.65:1). Still warm terracotta, used for both fills and text. The two skipped contrast tests are un-skipped and pass. DESIGN.md frontmatter (`primary`) still says `#B65A2C`; the design owner must update it to `#B15629` (frontend may not edit it).
