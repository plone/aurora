import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// The repo root, from `packages/theming/tokens.test.ts`.
const root = fileURLToPath(new URL('../..', import.meta.url));
const tokensPath = join(root, 'packages/theming/styles/tokens.css');

// Read without a fallback, defined by something other than tokens.css.
const allowList: Record<string, string> = {
  '--quanta-cobalt':
    'Quanta palette, imported unlayered by layout/styles/publicui.css',
  '--quanta-sapphire':
    'Quanta palette, read by the skip links, which render outside .app-slot',
  '--quanta-royal':
    'Quanta palette, read by the skip links, which render outside .app-slot',
  '--color-quanta-peacock':
    'Tailwind @theme, read by SearchResults.module.css; replaced in WP9',
  '--color-quanta-sapphire':
    'Tailwind @theme, read by SearchResults.module.css; replaced in WP9',
  '--theme-color':
    'Block themes, set on the block by the style fields or a theme; layout/styles/content.css reads it without a fallback on [data-surface="block"], which @plone/plate sets only when the block sets it and --theme-foreground-color',
  '--theme-foreground-color':
    'Block themes, set on the block by the style fields or a theme; layout/styles/content.css reads it without a fallback on [data-surface="block"], which @plone/plate sets only when the block sets it and --theme-color',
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
// Two rules and no `@layer`, since the styles loader imports the file into
// `theme`: the plain defaults on `:where(:root)`, then the derived tokens, a
// formula recomputed on every surface.
const shape = tokensCss.match(
  /^\s*:where\(:root\)\s*\{([^{}]*)\}\s*:where\(([^{}]*)\)\s*\{([^{}]*)\}\s*$/,
);
const parse = (block: string | undefined) => [
  ...(block ?? '').matchAll(/(--[\w-]+)\s*:([^;]*);/g),
];
const declarations = parse(shape?.[1]);
const derivedSelectors = (shape?.[2] ?? '')
  .split(',')
  .map((selector) => selector.trim());
const derived = parse(shape?.[3]);
const derivedNames = derived.map((match) => match[1]);
const tokenNames = [...declarations.map((match) => match[1]), ...derivedNames];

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

  it('keeps tokens.css to plain defaults on `:where(:root)`, with no `@layer`', () => {
    expect(
      shape,
      'tokens.css must be `:where(:root) { … } :where(<surfaces>) { … }`, with no `@layer`: the styles loader imports it into `theme`',
    ).not.toBeNull();
    expect(declarations.length).toBeGreaterThan(0);

    // Every `--x:` in the file is a declaration the parser found.
    const all = [...tokensCss.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]);
    expect(all).toEqual(tokenNames);

    const withVar = declarations
      .filter((match) => match[2].includes('var('))
      .map((match) => match[1]);
    expect(withVar, 'defaults must be plain values, not var()').toEqual([]);

    const knobs = declarations
      .filter((match) => /^--[\w-]+-mix$/.test(match[1]))
      .map((match) => [match[1], match[2].trim()]);
    expect(Object.fromEntries(knobs)).toEqual({
      '--border-mix': '12%',
      '--muted-mix': '4%',
      '--muted-foreground-mix': '65%',
    });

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

describe('derived tokens', () => {
  it('are recomputed on the root and on every surface', () => {
    expect(derivedSelectors).toEqual([
      ':root',
      '.app-slot',
      '.content-area',
      '[data-surface]',
    ]);
  });

  it('are only the lines, the subtle fill and the muted text', () => {
    expect(derivedNames).toEqual([
      '--border',
      '--input',
      '--muted',
      '--muted-foreground',
    ]);
  });

  it("mix the surface's own colours by their knob", () => {
    const formula = (knob: string) =>
      new RegExp(
        `^color-mix\\(\\s*in oklab,\\s*var\\(--foreground\\) var\\(${knob}\\),\\s*var\\(--background\\)\\s*\\)$`,
      );
    const values = Object.fromEntries(
      derived.map((match) => [match[1], match[2].trim()]),
    );
    expect(values['--border']).toMatch(formula('--border-mix'));
    expect(values['--muted']).toMatch(formula('--muted-mix'));
    expect(values['--muted-foreground']).toMatch(
      formula('--muted-foreground-mix'),
    );
    expect(values['--input']).toBe('var(--border)');
  });
});
