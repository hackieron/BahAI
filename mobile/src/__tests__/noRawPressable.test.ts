/// <reference types="node" />
/**
 * Rule (docs/features/clay-ui.md): every button squashes. Only ClayPressable may import the
 * raw touchables, so a new screen cannot ship a button that does not.
 */
import fs from 'fs';
import path from 'path';

const SRC = path.join(__dirname, '..');
const ALLOWED = path.join('components', 'ClayPressable.tsx');
const TEST_ONLY = /(^|[\\/])(__tests__|test)[\\/]|\.test\.tsx?$/;

/** Names of raw touchables that `source` imports or re-exports. */
function rawTouchables(source: string): string[] {
  const statements = source.matchAll(
    /(?:import|export)\s+(?!type\b)[^'";]*?\{([^}]*)\}\s*from\s*['"](?:react-native|react-native-gesture-handler)['"]/g,
  );
  return [...statements]
    .flatMap((match) => match[1].split(','))
    .map((name) => name.trim().split(/\s+as\s+/)[0])
    .filter((name) => /^(Pressable|Touchable\w*)$/.test(name));
}

describe('every button squashes', () => {
  it('spots a raw touchable import', () => {
    const source = "import React from 'react';\nimport {\n  View,\n  Pressable as P,\n  TouchableOpacity,\n} from 'react-native';";
    expect(rawTouchables(source)).toEqual(['Pressable', 'TouchableOpacity']);
    expect(rawTouchables("import { type PressableProps, View } from 'react-native';")).toEqual([]);
  });

  it('has no raw Pressable or Touchable outside ClayPressable', () => {
    const files = (fs.readdirSync(SRC, { recursive: true }) as string[]).filter(
      (file) => /\.[jt]sx?$/.test(file) && !TEST_ONLY.test(file) && file !== ALLOWED,
    );
    expect(files.length).toBeGreaterThan(20);
    const offenders = files.filter((file) => rawTouchables(fs.readFileSync(path.join(SRC, file), 'utf8')).length > 0);
    // Build these on ClayPressable (or Button) instead.
    expect(offenders).toEqual([]);
  });
});
