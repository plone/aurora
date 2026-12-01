import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// The contract files are plain CSS: a skin opts into Tailwind by importing
// `styles/tailwind.css`, the contract never does.
const stylesDir = fileURLToPath(new URL('./styles', import.meta.url));

const contractFiles = [
  'tokens.css',
  'publicui.css',
  'cmsui.css',
  'reset.css',
  'simple/reset.css',
];

const forbidden: Record<string, RegExp> = {
  "@import 'tailwindcss'":
    /@import\s+(?:url\(\s*)?["']?tailwindcss(?:["'\s/)]|;|$)/,
  '@theme': /@theme\b/,
  '@utility': /@utility\b/,
  '@apply': /@apply\b/,
  '@plugin': /@plugin\b/,
  '@source': /@source\b/,
  '@custom-variant': /@custom-variant\b/,
  '@tailwind': /@tailwind\b/,
};

const stripComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');

describe('plain CSS contract files', () => {
  describe.each(contractFiles)('styles/%s', (file) => {
    const css = stripComments(readFileSync(join(stylesDir, file), 'utf-8'));

    it.each(Object.entries(forbidden))('has no %s', (_, pattern) => {
      expect(css).not.toMatch(pattern);
    });
  });
});
