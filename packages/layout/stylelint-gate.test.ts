// @vitest-environment node
import { fileURLToPath } from 'node:url';
import stylelint from 'stylelint';
import { describe, expect, it } from 'vitest';

// The page frame's rules have zero specificity: the package .stylelintrc
// gates the frame styles and the slot, view and EventDetails CSS Modules
// with `selector-max-specificity`. Lint snippets through the Node API, so
// the repo doesn't need a CSS file that fails on purpose.
const configFile = fileURLToPath(new URL('.stylelintrc', import.meta.url));

async function specificityWarnings(code: string, file: string) {
  const codeFilename = fileURLToPath(new URL(file, import.meta.url));
  const { results } = await stylelint.lint({ code, configFile, codeFilename });
  return results[0].warnings.filter(
    (warning) => warning.rule === 'selector-max-specificity',
  );
}

describe('the selector-max-specificity gate', () => {
  it.each([
    'styles/header.css',
    'styles/footer.css',
    'styles/content-area.css',
    'styles/content.css',
    'styles/publicui.css',
    'slots/Header/Header.module.css',
    'views/EventView.module.css',
    'components/EventDetails/EventDetails.module.css',
  ])('rejects a selector with specificity in %s', async (file) => {
    expect(
      await specificityWarnings('#header .x {\n  color: red;\n}\n', file),
    ).toHaveLength(1);
  });

  it('rejects a nested pseudo-class outside :where()', async () => {
    expect(
      await specificityWarnings(
        ':where(#header .x) {\n  &:hover {\n    color: red;\n  }\n}\n',
        'styles/header.css',
      ),
    ).toHaveLength(1);
  });

  it('accepts :where() with a trailing pseudo-element', async () => {
    expect(
      await specificityWarnings(
        ':where(.x a:not(:last-child))::after {\n  content: "|";\n}\n',
        'slots/Header/Header.module.css',
      ),
    ).toHaveLength(0);
  });

  it('accepts nested rules and :global() wrapped in :where()', async () => {
    expect(
      await specificityWarnings(
        ':where(.x) {\n  &:where(:hover) :where(:global(.y)) {\n    color: red;\n  }\n}\n',
        'slots/Header/Header.module.css',
      ),
    ).toHaveLength(0);
  });

  it('leaves the toolbar out of the gate', async () => {
    expect(
      await specificityWarnings(
        '#toolbar .x {\n  color: red;\n}\n',
        'components/Toolbar/Toolbar.module.css',
      ),
    ).toHaveLength(0);
  });
});
