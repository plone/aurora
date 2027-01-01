import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Locator, Page } from '@playwright/test';
import { PLONE_BLOCK_TYPE } from '@plone/helpers';
import { expect, test } from '../../../tooling/playwright/test';
import { login } from '../../../tooling/playwright/login';
import {
  createContent,
  setWorkflowSeven,
} from '../../../tooling/playwright/content';
import { plainElementMargin } from '../../../tooling/playwright/resets';
import { waitForPlateEditorReady } from '../../../tooling/playwright/plate';

// The Public UI built without Agave, so without Tailwind: the framework's
// own CSS and the token contract of @plone/theming have to carry the page.
// The `with a plain CSS theme` block then injects the CSS of a plain theme,
// from `fixtures/`, to prove a theme only has to set contract values.
//
// Run it locally with the acceptance backend started
// (`make ci-acceptance-backend-start`):
//
//   PLONE_NO_AGAVE=1 make acceptance-frontend-prod-start
//   PLONE_NO_AGAVE=1 pnpm exec playwright test --project=no-agave
//
// CI runs it in the `Aurora (no-agave)` job of the acceptance workflow.

const WIDTHS = [375, 1440];

const PAGE_ID = 'frame-page';

// A title block and a paragraph: content created through the API has no
// blocks otherwise, so the views would render no title and no body.
const withBlocks =
  (title: string) =>
  <T extends Record<string, unknown>>(body: T) => ({
    ...body,
    blocks: {
      main: {
        '@type': 'plate',
        value: [
          { type: 'title', children: [{ text: title }] },
          { type: 'p', children: [{ text: `The body of ${title}.` }] },
        ],
      },
    },
  });

test.beforeEach(async ({ page }) => {
  await createContent(page, {
    contentType: 'Document',
    contentId: PAGE_ID,
    contentTitle: 'Frame page',
    bodyModifier: withBlocks('Frame page'),
  });
  // Published with an expiry date in the future: the helper's default
  // one is in the past, and anonymous search leaves expired items out.
  await setWorkflowSeven(page, {
    path: PAGE_ID,
    review_state: 'publish',
    expires: '2099-12-31T00:00:00',
  });
});

/** Visible, and inside the viewport horizontally. */
const expectInViewport = async (page: Page, locator: Locator, name: string) => {
  await expect(locator, `${name} is visible`).toBeVisible();
  const box = await locator.boundingBox();
  const width = page.viewportSize()!.width;
  expect(box, `${name} has a box`).not.toBeNull();
  expect(box!.x, `${name} starts inside the viewport`).toBeGreaterThanOrEqual(
    -1,
  );
  expect(
    box!.x + box!.width,
    `${name} ends inside the viewport`,
  ).toBeLessThanOrEqual(width + 1);
};

const tokens = (page: Page, names: string[]) =>
  page
    .locator('.content-area')
    .first()
    .evaluate((element, properties) => {
      const style = getComputedStyle(element);
      return Object.fromEntries(
        properties.map((name) => [name, style.getPropertyValue(name).trim()]),
      );
    }, names);

for (const width of WIDTHS) {
  test(`the frame renders at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`/${PAGE_ID}`);

    await expectInViewport(page, page.locator('#header'), 'header');
    await expectInViewport(page, page.locator('#header .logo'), 'logo');

    const navigation = page.locator('#header #navigation');
    if (width < 768) {
      const toggle = navigation.locator('.navigation-toggle');
      await expectInViewport(page, toggle, 'navigation toggle');
      await expect(page.locator('#navigation-panel')).toBeHidden();
      await toggle.click();
      await expectInViewport(
        page,
        page.locator('#navigation-panel'),
        'navigation panel',
      );
    } else {
      await expectInViewport(page, navigation, 'navigation');
      await expect(navigation.locator('.navigation-toggle')).toBeHidden();
    }

    await expectInViewport(
      page,
      page.locator('#header .searchwidget'),
      'search widget',
    );
    await expectInViewport(
      page,
      page.locator('#header .breadcrumbs'),
      'breadcrumbs',
    );
    await expectInViewport(page, page.locator('.content-area'), 'content area');
    await expectInViewport(
      page,
      page.locator('.content-area h1', { hasText: 'Frame page' }),
      'page title',
    );
    await expectInViewport(page, page.locator('#footer'), 'footer');
    await expectInViewport(
      page,
      page.locator('#footer .main-footer'),
      'main footer',
    );
  });
}

test('the layout CSS loaded: header and footer keep the contract gutter', async ({
  page,
}) => {
  await page.goto(`/${PAGE_ID}`);
  for (const selector of ['#header .section', '#footer .section']) {
    await expect(page.locator(selector).first()).toHaveCSS(
      'padding-inline-start',
      '16px',
    );
  }
});

test('the content area resolves the contract defaults', async ({ page }) => {
  await page.goto(`/${PAGE_ID}`);
  expect(
    await tokens(page, [
      '--gutter',
      '--content-spacing',
      '--block-spacing',
      '--default-container-width',
    ]),
  ).toEqual({
    '--gutter': '1rem',
    '--content-spacing': '2rem',
    '--block-spacing': '1.25rem',
    '--default-container-width': '940px',
  });
});

// Without a theme no surface sets its own colours, so what the recompute does
// per surface is tested in the plain-theme block, with a dark header. Here:
// only the attribute that marks the header as a surface.
test('the header is marked as a surface', async ({ page }) => {
  await page.goto(`/${PAGE_ID}`);
  await expect(page.locator('#header')).toHaveAttribute(
    'data-surface',
    'header',
  );
});

test.describe('views', () => {
  test.beforeEach(async ({ page }) => {
    await createContent(page, {
      contentType: 'News Item',
      contentId: 'frame-news',
      contentTitle: 'Frame news',
      transition: 'publish',
      bodyModifier: withBlocks('Frame news'),
    });
    await createContent(page, {
      contentType: 'Event',
      contentId: 'frame-event',
      contentTitle: 'Frame event',
      transition: 'publish',
      bodyModifier: (body) => ({
        ...withBlocks('Frame event')(body),
        start: '2030-01-01T10:00:00+00:00',
        end: '2030-01-01T12:00:00+00:00',
      }),
    });
  });

  const views: [string, string, string][] = [
    ['document', `/${PAGE_ID}`, 'Frame page'],
    ['news item', '/frame-news', 'Frame news'],
    ['event', '/frame-event', 'Frame event'],
    ['search', '/search?SearchableText=frame', 'Search'],
    ['sitemap', '/sitemap', 'Sitemap'],
  ];

  for (const [name, path, title] of views) {
    test(`${name} renders a title and a body`, async ({ page }) => {
      await page.goto(path);
      const heading = page.locator('.content-area h1');
      await expect(heading).toBeVisible();
      await expect(heading).toContainText(new RegExp(title, 'i'));
      const body = page.locator('.content-area');
      expect(
        (await body.innerText()).replace(await heading.innerText(), '').trim()
          .length,
        `${name} has more than its title`,
      ).toBeGreaterThan(0);
    });
  }
});

test('the search page is styled without Tailwind', async ({ page }) => {
  await page.goto('/search?SearchableText=frame');
  const content = page.locator('.content-area');
  // The field's one border is its wrapper's, from the search page's module
  const field = content.getByRole('searchbox', { name: 'Search terms' });
  await expect(field).toHaveCSS('border-top-style', 'none');
  await expect(field.locator('..')).toHaveCSS('border-top-style', 'solid');
  await expect(field.locator('..')).toHaveCSS('border-top-width', '1px');
  // A result reads as a link in the contract's --brand, without underline
  const link = content
    .getByRole('region', { name: 'Search results' })
    .getByRole('link', { name: 'Frame page' });
  await expect(link).toBeVisible();
  await expect(link).toHaveCSS('text-decoration-line', 'none');
  const brand = await link.evaluate((element) => {
    const probe = document.createElement('span');
    probe.style.color = 'var(--brand)';
    element.append(probe);
    const value = getComputedStyle(probe).color;
    probe.remove();
    return value;
  });
  await expect(link).toHaveCSS('color', brand);
});

test('there is no horizontal scroll at 375px', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  for (const path of ['/', `/${PAGE_ID}`]) {
    await page.goto(path);
    await expect(page.locator('.content-area')).toBeVisible();
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    expect(overflow, `${path} doesn't scroll sideways`).toBeLessThanOrEqual(0);
  }
});

test('there is no Tailwind preflight, and the minimal base is present', async ({
  page,
}) => {
  await page.goto(`/${PAGE_ID}`);
  // Preflight zeroes the margin of headings; the browser's own stays.
  expect(await plainElementMargin(page, 'h1')).toBe('21.44px 0px');
  expect(await plainElementMargin(page, 'p')).toBe('16px 0px');
  await expect(page.locator('html')).toHaveCSS('font-family', /system-ui/);
});

const fixture = (name: string) =>
  readFileSync(
    fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url)),
    'utf-8',
  );

// The theme's CSS, in the layers a theme's files land in: the opt-in reset
// of @plone/theming in `base` (as its `reset.css` imports it, so in the
// nested `base.reset` layer), the frame in `custom` and the token values in
// `theme`. The layer order is the app's own: an injected layer joins the one
// it declares.
const THEME_CSS = [
  `@layer base {\n${readFileSync(
    fileURLToPath(
      new URL('../../../theming/styles/simple/reset.css', import.meta.url),
    ),
    'utf-8',
  )}\n}`,
  fixture('plain-theme.publicui.css'),
  fixture('plain-theme.tokens.css'),
];

/** Navigates, then injects the theme: a new document drops injected styles. */
const gotoThemed = async (page: Page, url: string) => {
  await page.goto(url);
  for (const content of THEME_CSS) {
    await page.addStyleTag({ content });
  }
};

test.describe('with a plain CSS theme', () => {
  const THEME_PAGE_ID = 'theme-page';
  const THEME_TITLE = 'Theme page';

  const p = (text: string) => ({ type: 'p', children: [{ text }] });

  test.beforeEach(async ({ page }) => {
    await createContent(page, {
      contentType: 'Document',
      contentId: THEME_PAGE_ID,
      contentTitle: THEME_TITLE,
      bodyModifier: (body) => ({
        ...body,
        blocks: {
          main: {
            '@type': 'plate',
            value: [
              { type: 'title', children: [{ text: THEME_TITLE }] },
              { type: 'h2', children: [{ text: 'A heading' }] },
              p('First paragraph.'),
              p('Second paragraph.'),
            ],
          },
        },
      }),
    });
    // Published with an expiry date in the future: the helper's default
    // one is in the past, and anonymous search leaves expired items out.
    await setWorkflowSeven(page, {
      path: THEME_PAGE_ID,
      review_state: 'publish',
      expires: '2099-12-31T00:00:00',
    });
  });

  test('the theme sets the tokens, and they reach what they drive', async ({
    page,
  }) => {
    await gotoThemed(page, `/${THEME_PAGE_ID}`);
    await page.locator('[data-slate-editor]').first().waitFor();

    const values = await tokens(page, [
      '--brand',
      '--background',
      '--foreground',
      '--gutter',
      '--block-spacing',
      '--default-container-width',
    ]);
    expect(values).toEqual({
      '--brand': '#b0154f',
      '--background': '#fdfaf3',
      '--foreground': '#1c1b19',
      '--gutter': '2.5rem',
      '--block-spacing': '2rem',
      '--default-container-width': '800px',
    });

    // --gutter: the frame's inline padding
    await expect(page.locator('#header .section').first()).toHaveCSS(
      'padding-inline',
      '40px',
    );
    // --block-spacing: the gap after a paragraph block
    await expect(
      page.locator('[data-block-type="p"]:has(+ [data-block-type="p"])'),
    ).toHaveCSS('padding-bottom', '32px');
    // --default-container-width: the title block is default-width (text
    // blocks such as headings and paragraphs are narrow)
    await expect(
      page.locator('[data-block-type="title"] .block-inner-container').first(),
    ).toHaveCSS('max-width', '800px');
    // --background, --foreground: the minimal base of @plone/theming paints
    // the page on .app-slot, where the theme sets them. --brand: see the
    // search page test.
    await expect(page.locator('.app-slot')).toHaveCSS(
      'background-color',
      'rgb(253, 250, 243)',
    );
    await expect(page.locator('.app-slot')).toHaveCSS(
      'color',
      'rgb(28, 27, 25)',
    );
  });

  test("the search page reads the theme's tokens", async ({ page }) => {
    await gotoThemed(page, '/search?SearchableText=theme');
    const content = page.locator('.content-area');
    const field = content.getByRole('searchbox', { name: 'Search terms' });
    await expect(field).toHaveCSS('border-top-style', 'none');
    await expect(field.locator('..')).toHaveCSS('border-top-style', 'solid');
    // --brand: the result titles
    await expect(
      content
        .getByRole('region', { name: 'Search results' })
        .getByRole('link', { name: THEME_TITLE }),
    ).toHaveCSS('color', 'rgb(176, 21, 79)');
    // --primary: the submit button
    await expect(content.getByRole('button', { name: 'Search' })).toHaveCSS(
      'background-color',
      'rgb(43, 76, 126)',
    );
  });

  test("the theme's rule in the custom layer beats the frame's", async ({
    page,
  }) => {
    await gotoThemed(page, `/${THEME_PAGE_ID}`);
    await expect(page.locator('#footer .section').first()).toHaveCSS(
      'padding-top',
      '48px',
    );
  });

  test('the theming reset is active, and there is no Tailwind preflight', async ({
    page,
  }) => {
    await gotoThemed(page, `/${THEME_PAGE_ID}`);
    // The simple reset removes the body's margin; the browser's is 8px.
    await expect(page.locator('body')).toHaveCSS('margin', '0px');
    // Its h1 keeps a 0.67em margin of a 2rem font, which preflight would zero.
    expect(await plainElementMargin(page, 'h1')).toBe('21.44px 0px');
  });

  test("the editor loads the theme's content tokens", async ({ page }) => {
    await login(page);
    // The editor is the CMS UI, a page of its own: the fixtures go in it too
    await gotoThemed(page, `/@@edit/${THEME_PAGE_ID}`);
    await waitForPlateEditorReady(page);
    expect(
      await tokens(page, ['--gutter', '--block-spacing', '--brand']),
    ).toEqual({
      '--gutter': '2.5rem',
      '--block-spacing': '2rem',
      '--brand': '#b0154f',
    });
  });

  test.describe('surfaces', () => {
    const SURFACES_ID = 'theme-surfaces';
    const TARGET_ID = 'theme-target';

    test.beforeEach(async ({ page }) => {
      await createContent(page, {
        contentType: 'Document',
        contentId: TARGET_ID,
        contentTitle: 'Theme target',
        transition: 'publish',
      });
      await createContent(page, {
        contentType: 'Document',
        contentId: SURFACES_ID,
        contentTitle: 'Theme surfaces',
        transition: 'publish',
        bodyModifier: (body) => ({
          ...body,
          blocks: {
            main: {
              '@type': 'plate',
              value: [
                { type: 'title', children: [{ text: 'Theme surfaces' }] },
                {
                  type: 'callout',
                  variant: 'info',
                  icon: '💡',
                  children: [{ text: 'A callout.' }],
                },
                {
                  type: PLONE_BLOCK_TYPE,
                  '@type': 'teaser',
                  title: 'T',
                  description: 'D',
                  href: [{ '@id': `/${TARGET_ID}`, title: 'Theme target' }],
                  children: [{ text: '' }],
                },
              ],
            },
          },
        }),
      });
    });

    const surfaces: [string, string][] = [
      ['header', '#header[data-surface="header"]'],
      ['footer', '#footer[data-surface="footer"]'],
    ];

    test("a theme's --border-mix and --primary reach every surface", async ({
      page,
    }) => {
      await gotoThemed(page, `/${SURFACES_ID}`);
      await page.locator('[data-slate-editor]').first().waitFor();

      for (const [name, selector] of surfaces) {
        const surface = page.locator(selector).first();
        await expect(surface, `the ${name} is a surface`).toBeAttached();
        const values = await surface.evaluate((element) => {
          // The colour a value resolves to on this surface, through a probe.
          const resolve = (color: string) => {
            const probe = document.createElement('span');
            probe.style.color = color;
            element.append(probe);
            const value = getComputedStyle(probe).color;
            probe.remove();
            return value;
          };
          const mix = (percentage: string) =>
            resolve(
              `color-mix(in oklab, var(--foreground) ${percentage}, var(--background))`,
            );
          const style = getComputedStyle(element);
          return {
            primary: style.getPropertyValue('--primary').trim(),
            border: style.getPropertyValue('--border').trim(),
            resolvedBorder: resolve('var(--border)'),
            themeMix: mix('20%'),
            defaultMix: mix('12%'),
          };
        });

        expect(values.primary, `--primary on the ${name}`).toBe('#2b4c7e');
        // Recomputed on the surface, with the theme's knob
        expect(values.border, `--border on the ${name}`).toContain('20%');
        expect(values.resolvedBorder, `--border on the ${name}`).toBe(
          values.themeMix,
        );
        expect(values.themeMix).not.toBe(values.defaultMix);
      }
    });

    test("the header's derived tokens follow its own colours", async ({
      page,
    }) => {
      await gotoThemed(page, `/${SURFACES_ID}`);
      const read = (selector: string) =>
        page
          .locator(selector)
          .first()
          .evaluate((element) => {
            const resolve = (color: string) => {
              const probe = document.createElement('span');
              probe.style.color = color;
              element.append(probe);
              const value = getComputedStyle(probe).color;
              probe.remove();
              return value;
            };
            const style = getComputedStyle(element);
            const mix = style.getPropertyValue('--border-mix').trim();
            return {
              background: style.getPropertyValue('--background').trim(),
              paint: style.backgroundColor,
              text: style.color,
              border: resolve('var(--border)'),
              // The contract's formula, on the surface's own colours
              formula: resolve(
                `color-mix(in oklab, var(--foreground) ${mix}, var(--background))`,
              ),
            };
          });
      const header = await read('#header');
      const slot = await read('.app-slot');
      expect(header.background).toBe('#1c1b19');
      expect(slot.background).toBe('#fdfaf3');
      // The frame paints the surface with its own colours
      expect(header.paint).toBe('rgb(28, 27, 25)');
      expect(header.text).toBe('rgb(253, 250, 243)');
      // Recomputed on the header: not the page's value, but the formula's
      expect(header.border).toBe(header.formula);
      expect(header.border).not.toBe(slot.border);
    });

    // A block theme, as the style fields render one: the `--theme-*`
    // properties on the block's element, and `data-surface="block"`. The
    // block is injected into the page's stack (`.slate-editor`).
    type Fixture = {
      tag?: string;
      // inside another block, not a piece of the stack
      nested?: boolean;
      // a plain piece of the stack after it
      next?: boolean;
    };
    const readBlockTheme = (page: Page, style: string, fixture: Fixture = {}) =>
      page
        .locator('.content-area .slate-editor')
        .first()
        .evaluate(
          (editor, { inline, tag, nested, next }) => {
            const block = document.createElement(tag ?? 'div');
            block.className = 'block';
            block.dataset.surface = 'block';
            block.setAttribute('style', inline);
            const child = document.createElement('p');
            child.textContent = 'Inside a block theme.';
            block.append(child);
            const root = document.createElement('div');
            root.className = 'block';
            let after: HTMLElement | undefined;
            if (nested) {
              root.append(block);
              editor.append(root);
            } else {
              // What `@plone/plate` sets on a piece of the stack, where the
              // theme changes
              block.dataset.themePrevious = 'different';
              block.dataset.themeNext = 'different';
              editor.append(block);
              if (next) {
                after = document.createElement('p');
                after.className = 'block';
                after.dataset.themePrevious = 'different';
                after.textContent = 'After the band.';
                editor.append(after);
              }
            }
            // A colour as its pixel, whatever syntax it computes to
            const canvas = document.createElement('canvas');
            canvas.width = 1;
            canvas.height = 1;
            const context = canvas.getContext('2d', {
              willReadFrequently: true,
            })!;
            const pixel = (color: string) => {
              context.clearRect(0, 0, 1, 1);
              // a sentinel, kept when the colour is invalid
              context.fillStyle = 'rgb(1, 2, 3)';
              context.fillStyle = color;
              context.fillRect(0, 0, 1, 1);
              return context.getImageData(0, 0, 1, 1).data.join(',');
            };
            const resolve = (element: Element, color: string) => {
              const probe = document.createElement('span');
              probe.style.color = color;
              element.append(probe);
              const value = getComputedStyle(probe).color;
              probe.remove();
              return pixel(value);
            };
            // a custom property of the element itself
            const own = (element: Element, name: string) =>
              pixel(getComputedStyle(element).getPropertyValue(name).trim());
            const around = editor;
            const style = getComputedStyle(block);
            const values = {
              pagePrimary: resolve(around, 'var(--primary)'),
              pagePrimaryForeground: resolve(
                around,
                'var(--primary-foreground)',
              ),
              pageBackground: resolve(around, 'var(--background)'),
              pageBorder: resolve(around, 'var(--border)'),
              paint: pixel(style.backgroundColor),
              text: pixel(style.color),
              paddingTop: style.paddingTop,
              paddingBottom: style.paddingBottom,
              afterPaddingTop: after
                ? getComputedStyle(after).paddingTop
                : undefined,
              ownBackground: own(block, '--background'),
              ownForeground: own(block, '--foreground'),
              ownBorder: own(block, '--border'),
              // the contract's formula, on the element's own colours
              formula: resolve(
                block,
                'color-mix(in oklab, var(--foreground) var(--border-mix), var(--background))',
              ),
              primary: resolve(child, 'var(--primary)'),
              ring: resolve(child, 'var(--ring)'),
            };
            root.remove();
            block.remove();
            after?.remove();
            return values;
          },
          { inline: style, ...fixture },
        );

    test('a block theme paints its element and colours what is inside', async ({
      page,
    }) => {
      await gotoThemed(page, `/${SURFACES_ID}`);
      const theme = await readBlockTheme(
        page,
        '--theme-color: #204060; --theme-foreground-color: #f0e0d0',
      );
      const background = '32,64,96,255';
      const foreground = '240,224,208,255';
      // The element is painted with the theme, and its own tokens are its
      expect(theme.paint).toBe(background);
      expect(theme.text).toBe(foreground);
      expect(theme.ownBackground).toBe(background);
      expect(theme.ownForeground).toBe(foreground);
      // The derived tokens are recomputed on it, not the page's
      expect(theme.ownBorder).toBe(theme.formula);
      expect(theme.ownBorder).not.toBe(theme.pageBorder);
      // The roles are the theme's foreground, on the children
      expect(theme.primary).toBe(foreground);
      expect(theme.ring).toBe(foreground);
    });

    test("a block theme that points at the roles gets the page's", async ({
      page,
    }) => {
      await gotoThemed(page, `/${SURFACES_ID}`);
      const theme = await readBlockTheme(
        page,
        '--theme-color: var(--primary); --theme-foreground-color: var(--primary-foreground)',
      );
      // The roles are only re-pointed on the children, so the values
      // resolve to the page's
      expect(theme.pagePrimary).toBe('43,76,126,255');
      expect(theme.paint).toBe(theme.pagePrimary);
      expect(theme.text).toBe(theme.pagePrimaryForeground);
      expect(theme.ownBackground).toBe(theme.pagePrimary);
      expect(theme.primary).toBe(theme.pagePrimaryForeground);
    });

    test("a heading that is a block theme shows the theme's text colour", async ({
      page,
    }) => {
      await gotoThemed(page, `/${SURFACES_ID}`);
      const theme = await readBlockTheme(
        page,
        '--theme-color: #204060; --theme-foreground-color: #f0e0d0',
        { tag: 'h2' },
      );
      expect(theme.paint).toBe('32,64,96,255');
      expect(theme.text).toBe('240,224,208,255');
    });

    test('a block theme in the stack is a band with room around it', async ({
      page,
    }) => {
      await gotoThemed(page, `/${SURFACES_ID}`);
      const style = '--theme-color: #204060; --theme-foreground-color: #f0e0d0';
      const band = await readBlockTheme(page, style, { next: true });
      // The same room at the top as at the bottom
      expect(band.paddingTop).toBe(band.paddingBottom);
      expect(band.paddingTop).not.toBe('0px');
      // The piece after it does not sit flush under the colour
      expect(band.afterPaddingTop).not.toBe('0px');
    });

    test('a block theme inside another block gets no room at the top', async ({
      page,
    }) => {
      await gotoThemed(page, `/${SURFACES_ID}`);
      const nested = await readBlockTheme(
        page,
        '--theme-color: #204060; --theme-foreground-color: #f0e0d0',
        { nested: true },
      );
      expect(nested.paddingTop).toBe('0px');
      expect(nested.paint).toBe('32,64,96,255');
    });

    test('a block that paints its theme itself turns the band off', async ({
      page,
    }) => {
      await gotoThemed(page, `/${SURFACES_ID}`);
      const theme = await readBlockTheme(
        page,
        '--theme-color: #204060; --theme-foreground-color: #f0e0d0; --block-theme-paint: transparent; --block-theme-spacing-before: 0; --block-theme-spacing-after: var(--block-gap)',
      );
      expect(theme.paint).toBe('0,0,0,0');
      expect(theme.paddingTop).toBe('0px');
      // Its tokens still follow the theme
      expect(theme.ownBackground).toBe('32,64,96,255');
    });
  });
});

// The role tokens are the theme's, never recomputed per surface: with no
// theme they are the contract's literals, and the header and footer read the
// same values as the page. (That a role aliasing another token does not
// follow a surface is a rule of the contract, not tested here.)
test('the header and footer inherit the page roles, as literals', async ({
  page,
}) => {
  await page.goto(`/${PAGE_ID}`);
  const read = (selector: string) =>
    page
      .locator(selector)
      .first()
      .evaluate((element) => {
        const resolve = (property: string) => {
          const probe = document.createElement('span');
          probe.style.color = `var(${property})`;
          element.append(probe);
          const value = getComputedStyle(probe).color;
          probe.remove();
          return value;
        };
        return { primary: resolve('--primary'), accent: resolve('--accent') };
      });
  const root = await read('body');
  for (const selector of ['#header', '#footer']) {
    expect(await read(selector), `the roles on ${selector}`).toEqual(root);
  }
});
