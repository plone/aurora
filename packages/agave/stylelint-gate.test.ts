import { fileURLToPath } from 'node:url';
import stylelint from 'stylelint';
import { describe, expect, it } from 'vitest';

// Agave's rules have zero specificity: the package .stylelintrc gates it with
// `selector-max-specificity`. Lint snippets through the Node API, so the repo
// doesn't need a CSS file that fails on purpose.
const configFile = fileURLToPath(new URL('.stylelintrc', import.meta.url));
const codeFilename = fileURLToPath(
  new URL('styles/publicui.css', import.meta.url),
);

async function specificityWarnings(code: string) {
  const { results } = await stylelint.lint({ code, configFile, codeFilename });
  return results[0].warnings.filter(
    (warning) => warning.rule === 'selector-max-specificity',
  );
}

describe('the selector-max-specificity gate', () => {
  it('rejects a selector with specificity', async () => {
    expect(
      await specificityWarnings('.content-area .x { color: red; }\n'),
    ).toHaveLength(1);
  });

  it('rejects a nested pseudo-class outside :where()', async () => {
    expect(
      await specificityWarnings(
        ':where(.content-area .x) {\n  &:hover {\n    color: red;\n  }\n}\n',
      ),
    ).toHaveLength(1);
  });

  it('accepts :where() with a trailing pseudo-element', async () => {
    expect(
      await specificityWarnings(
        ':where(.content-area .x)::marker {\n  color: red;\n}\n',
      ),
    ).toHaveLength(0);
  });

  it('accepts nested rules wrapped in :where()', async () => {
    expect(
      await specificityWarnings(
        ':where(.content-area .x) {\n  &:where(:hover) :where(.y) {\n    color: red;\n  }\n}\n',
      ),
    ).toHaveLength(0);
  });

  it('accepts keyframe selectors', async () => {
    expect(
      await specificityWarnings(
        '@keyframes fade {\n  from {\n    opacity: 0;\n  }\n\n  50% {\n    opacity: 0.5;\n  }\n\n  to {\n    opacity: 1;\n  }\n}\n',
      ),
    ).toHaveLength(0);
  });
});
