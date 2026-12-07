import { dayColors, nightColors } from '@/theme';

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) =>
    v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function ratio(a: string, b: string) {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

describe.each([
  ['day', dayColors],
  ['night', nightColors],
])('%s palette WCAG AA text contrast', (_name, c) => {
  const primaryIt = it;
  it('body ink and muted ink on surface >= 4.5', () => {
    expect(ratio(c.ink, c.surface)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(c.inkMuted, c.surface)).toBeGreaterThanOrEqual(4.5);
  });
  primaryIt('primary text (tab label) on surface >= 4.5', () => {
    expect(ratio(c.primary, c.surface)).toBeGreaterThanOrEqual(4.5);
  });
  it('active tab icon on its primarySoft pill >= 3 (non-text)', () => {
    expect(ratio(c.primary, c.primarySoft)).toBeGreaterThanOrEqual(3);
  });
  primaryIt('onPrimary on primary >= 4.5', () => {
    expect(ratio(c.onPrimary, c.primary)).toBeGreaterThanOrEqual(4.5);
  });
  it('secondary and danger button labels on their clay >= 4.5', () => {
    expect(ratio(c.onClaySecondary, c.claySecondary)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(c.onDangerSoft, c.dangerSoft)).toBeGreaterThanOrEqual(4.5);
  });
});
