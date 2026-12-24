import type { Locator, Page } from '@playwright/test';

/**
 * Waits until the page is visually stable: no pending network requests, web
 * fonts loaded, and images decoded and painted. Animations and the caret are
 * disabled by the visual config's `toHaveScreenshot` defaults.
 */
export async function settle(page: Page) {
  await page.waitForLoadState('networkidle');
  await page.evaluate(async () => {
    await document.fonts.ready;
    // Images use `decoding="async"`: Chrome can paint a quick, rougher scale
    // of a large image before the full decode. Lazy images that haven't
    // started loading are skipped, since they never would.
    const images = [...document.images].filter(
      (image) => image.complete || image.loading !== 'lazy',
    );
    await Promise.all(
      images.map((image) => image.decode().catch(() => undefined)),
    );
    // Two frames: the decoded images are painted in the next one.
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
  });
}

/**
 * Shows the images that `locator` matches from their `src` only, and loads
 * them now. Call it once the page has settled, so that the images aren't
 * replaced afterwards, and settle again.
 *
 * With a `srcset`, the candidate Chromium shows can differ between runs, which
 * changes the pixels of the downscaled image. A lazy image with
 * `sizes="auto"` that is discarded before layout, such as a server rendered
 * copy that hydration replaces, has no width, so it falls back to the other
 * `sizes` and fetches a larger candidate. If that candidate is in the memory
 * cache when the image that stays picks its source, Chromium shows it instead
 * of the one that fits, so the result depends on timing.
 */
export async function pinImageSource(locator: Locator) {
  await locator.evaluateAll((images) => {
    for (const image of images as HTMLImageElement[]) {
      image.removeAttribute('srcset');
      image.removeAttribute('sizes');
      image.loading = 'eager';
    }
  });
}
