// @vitest-environment node
import { fileURLToPath } from 'node:url';
import stylelint from 'stylelint';
import { describe, expect, it } from 'vitest';

// The Public UI's rules have zero specificity: the package .stylelintrc
// gates `styles/publicui.css` and the search page's CSS Module with
// `selector-max-specificity`. Lint snippets through the Node API, so the
// repo doesn't need a CSS file that fails on purpose.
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
    'styles/publicui.css',
    'components/SearchResults/SearchResults.module.css',
  ])('rejects a selector with specificity in %s', async (file) => {
    expect(
      await specificityWarnings('.x .y {\n  color: red;\n}\n', file),
    ).toHaveLength(1);
  });

  it('rejects a nested pseudo-class outside :where()', async () => {
    expect(
      await specificityWarnings(
        ':where(.x) {\n  &:hover {\n    color: red;\n  }\n}\n',
        'components/SearchResults/SearchResults.module.css',
      ),
    ).toHaveLength(1);
  });

  it('accepts :global() and a trailing pseudo-element wrapped in :where()', async () => {
    expect(
      await specificityWarnings(
        ':where(.x) {\n  :where(:global(.y)) {\n    &:where(a:hover) {\n      color: red;\n    }\n  }\n}\n:where(.z)::placeholder {\n  color: red;\n}\n',
        'components/SearchResults/SearchResults.module.css',
      ),
    ).toHaveLength(0);
  });
});
