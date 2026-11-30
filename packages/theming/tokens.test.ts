import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// The repo root, from `packages/theming/tokens.test.ts`.
const root = fileURLToPath(new URL('../..', import.meta.url));
const tokensPath = join(root, 'packages/theming/styles/tokens.css');

// Read without a fallback, defined by something other than tokens.css.
const allowList: Record<string, string> = {
  '--accent-color': 'from the @plone/components basic theme',
  '--quanta-cobalt':
    'Quanta palette, imported unlayered by layout/styles/publicui.css',
  '--color-quanta-peacock':
    'Tailwind @theme, read by SearchResults.module.css; replaced in WP9',
  '--color-quanta-sapphire':
    'Tailwind @theme, read by SearchResults.module.css; replaced in WP9',
};

// Toolbar shadow-DOM CSS reads its own variables.
const excludedNames = [
  'MoreMenu.css',
  'PersonalTools.css',
  'ToolbarSheet.css',
  'ContentTypesMenu.css',
];

const walk = (dir: string, recursive: boolean): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (
        !recursive ||
        entry.name === 'node_modules' ||
        entry.name === '.storybook'
      ) {
        return [];
      }
      return walk(path, recursive);
    }
    return entry.name.endsWith('.css') ? [path] : [];
  });

const scannedFiles = [
  ...walk(join(root, 'packages/layout'), true),
  ...walk(join(root, 'packages/plate/styles'), false),
  ...walk(join(root, 'packages/blocks/styles'), false),
  ...walk(join(root, 'packages/publicui'), true),
].filter(
  (file) =>
    !file.includes('Toolbar') &&
    !excludedNames.some((name) => file.endsWith(`/${name}`)),
);

const stripComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');

const tokensCss = stripComments(readFileSync(tokensPath, 'utf8'));
const shape = tokensCss.match(
  /^\s*@layer\s+theme\s*\{\s*:where\(:root\)\s*\{([^{}]*)\}\s*\}\s*$/,
);
const declarations = [
  ...(shape?.[1] ?? '').matchAll(/(--[\w-]+)\s*:([^;]*);/g),
];
const tokenNames = declarations.map((match) => match[1]);

describe('token contract', () => {
  it('defines every token the framework reads without a fallback', () => {
    const declared = new Set<string>(tokenNames);
    const reads = new Map<string, Set<string>>();

    for (const file of scannedFiles) {
      const css = stripComments(readFileSync(file, 'utf8'));
      for (const match of css.matchAll(/(--[\w-]+)\s*:/g)) {
        declared.add(match[1]);
      }
      for (const match of css.matchAll(/var\(\s*(--[\w-]+)\s*\)/g)) {
        const files = reads.get(match[1]) ?? new Set<string>();
        files.add(relative(root, file));
        reads.set(match[1], files);
      }
    }

    expect(scannedFiles.length).toBeGreaterThan(0);

    const missing = [...reads]
      .filter(([name]) => !declared.has(name) && !(name in allowList))
      .map(
        ([name, files]) =>
          `${name}\n    read by ${[...files].sort().join(', ')}`,
      );

    expect(
      missing,
      `Tokens read without a fallback and defined nowhere:\n  ${missing.join('\n  ')}\n`,
    ).toEqual([]);
  });

  it('keeps tokens.css to plain defaults in `@layer theme` and `:where(:root)`', () => {
    expect(
      shape,
      'tokens.css must be one `@layer theme { :where(:root) { … } }` block',
    ).not.toBeNull();
    expect(tokenNames.length).toBeGreaterThan(0);

    // Every `--x:` in the file is a declaration the parser found.
    const all = [...tokensCss.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]);
    expect(all).toEqual(tokenNames);

    const withVar = declarations
      .filter((match) => match[2].includes('var('))
      .map((match) => match[1]);
    expect(withVar, 'defaults must be plain values, not var()').toEqual([]);

    const tailwind =
      /^--(spacing|font-sans|font-serif|font-mono)$|^--(text|font-weight|radius|tracking|leading|color)-/;
    const clashing = tokenNames.filter((name) => tailwind.test(name));
    expect(clashing, 'names clash with the Tailwind default theme').toEqual([]);
  });

  it('declares each token once', () => {
    const duplicates = tokenNames.filter(
      (name, index) => tokenNames.indexOf(name) !== index,
    );
    expect(duplicates).toEqual([]);
  });
});
