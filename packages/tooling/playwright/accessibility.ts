import { createRequire } from 'node:module';
import type { Page } from '@playwright/test';
import type { AxeResults } from 'axe-core';

const axePath = createRequire(import.meta.url).resolve('axe-core');

/**
 * The WCAG 2.2 A and AA problems axe finds on the page, one line per element,
 * to compare with `[]`. In a real browser, so also contrast. Axe can't find
 * every problem: test the keyboard and the names in the flows too.
 *
 * With `within`, a CSS selector, only in that part of the page.
 */
export async function accessibilityProblems(
  page: Page,
  within?: string,
): Promise<string[]> {
  // A fade or a slide would show other colors.
  await page.evaluate(() =>
    Promise.allSettled(
      document
        .getAnimations()
        .filter(
          (animation) =>
            animation.effect?.getComputedTiming().endTime !== Infinity,
        )
        .map((animation) => animation.finished),
    ),
  );
  await page.addScriptTag({ path: axePath });
  const { violations } = await page.evaluate(
    (selector) =>
      (
        window as unknown as {
          axe: { run: (context: unknown, options: unknown) => AxeResults };
        }
      ).axe.run(selector ?? document, {
        runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
      }) as AxeResults,
    within,
  );
  return violations.flatMap(({ id, nodes }) =>
    nodes.map(
      ({ target, failureSummary }) =>
        `${id}: ${target.join(' ')}: ${failureSummary?.split('\n')[1]?.trim()}`,
    ),
  );
}
