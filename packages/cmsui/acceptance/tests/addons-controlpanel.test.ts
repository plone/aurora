import type { APIRequestContext } from '@playwright/test';
import { expect, test, type Page } from '../../../tooling/playwright/test';
import { login } from '../../../tooling/playwright/login';
import {
  acceptanceApiURL,
  acceptanceAuthorization,
} from '../../../tooling/playwright/backend';

type Addon = {
  id: string;
  title?: string;
  description?: string;
  is_installed: boolean;
  uninstall_profile_id?: string | null;
};

const API = acceptanceApiURL();

// Which add-ons a site offers depends on the backend: Plone ships optional
// products, while a Nick site may have none to install or uninstall. Read
// them first and prefer the ones these tests were written for.
async function getAddons(request: APIRequestContext): Promise<Addon[]> {
  const response = await request.get(`${API}/@addons`, {
    headers: {
      Accept: 'application/json',
      Authorization: await acceptanceAuthorization(
        request,
        API,
        'admin',
        'secret',
      ),
    },
  });
  expect(response.ok()).toBe(true);
  return (await response.json()).items;
}

const titleOf = (addon: Addon) => addon.title || addon.id;

function pick(addons: Addon[], preferred: string): Addon | undefined {
  return addons.find((addon) => titleOf(addon) === preferred) ?? addons[0];
}

const group = (page: Page, name: 'Installed' | 'Available') =>
  page.getByRole('region', { name: new RegExp(`^${name}`) });

const row = (page: Page, title: string) =>
  page.getByRole('listitem').filter({
    has: page.getByRole('heading', { name: title, exact: true }),
  });

test('As an anonymous visitor, I cannot open the add-ons control panel', async ({
  page,
}) => {
  await page.goto('/@@controlpanel/addons');

  await expect(page).toHaveURL(/\/login/);
});

test('As a site administrator, I can open the add-ons control panel from the site setup', async ({
  page,
}) => {
  await login(page);
  await page.goto('/@@controlpanel');

  await page.getByRole('link', { name: 'Add-ons', exact: true }).click();

  await expect(page).toHaveURL(/\/@@controlpanel\/addons$/);
  await expect(page.locator('h1', { hasText: 'Add-ons' })).toBeVisible();
});

test('As a site administrator, I can install an add-on', async ({
  page,
  request,
}) => {
  const addon = pick(
    (await getAddons(request)).filter((addon) => !addon.is_installed),
    'Session refresh support',
  );
  test.skip(!addon, 'The site has no add-on to install');
  const title = titleOf(addon!);

  await login(page);
  // Wait for hydration, otherwise pressing a button does nothing.
  await page.goto('/@@controlpanel/addons', { waitUntil: 'networkidle' });

  await expect(row(page, title)).toBeVisible();
  await expect(
    group(page, 'Available').getByRole('heading', { name: title, exact: true }),
  ).toBeVisible();

  await row(page, title).getByRole('button', { name: 'Install' }).click();

  await expect(
    group(page, 'Installed').getByRole('heading', { name: title, exact: true }),
  ).toBeVisible();
  await expect(
    group(page, 'Available').getByRole('heading', { name: title, exact: true }),
  ).toHaveCount(0);
});

test('As a site administrator, I am asked before an add-on is uninstalled', async ({
  page,
  request,
}) => {
  const addon = pick(
    (await getAddons(request)).filter(
      (addon) => addon.is_installed && addon.uninstall_profile_id,
    ),
    'Discussion Support',
  );
  test.skip(!addon, 'The site has no add-on that can be uninstalled');
  const title = titleOf(addon!);

  await login(page);
  await page.goto('/@@controlpanel/addons', { waitUntil: 'networkidle' });

  await expect(
    group(page, 'Installed').getByRole('heading', { name: title, exact: true }),
  ).toBeVisible();

  const openUninstall = async () => {
    await page.getByRole('button', { name: `Actions for ${title}` }).click();
    await page.getByRole('menuitem', { name: 'Uninstall' }).click();
    return page.getByRole('dialog', { name: `Uninstall ${title}?` });
  };

  // Cancelling keeps it installed.
  let dialog = await openUninstall();
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
  await expect(
    group(page, 'Installed').getByRole('heading', { name: title, exact: true }),
  ).toBeVisible();

  dialog = await openUninstall();
  await dialog.getByRole('button', { name: 'Uninstall' }).click();

  await expect(
    group(page, 'Available').getByRole('heading', { name: title, exact: true }),
  ).toBeVisible();
  await expect(
    group(page, 'Installed').getByRole('heading', { name: title, exact: true }),
  ).toHaveCount(0);
});

test('As a site administrator, I can find an add-on', async ({
  page,
  request,
}) => {
  const addons = await getAddons(request);
  const wanted = pick(addons, 'Session refresh support');
  test.skip(!wanted, 'The site lists no add-ons');
  const title = titleOf(wanted!);
  // Search for a word of its title, and expect an add-on without it to go.
  const word =
    title === 'Session refresh support' ? 'session' : title.toLowerCase();
  const text = (addon: Addon) =>
    `${titleOf(addon)} ${addon.id} ${addon.description ?? ''}`.toLowerCase();
  const other = addons.find((addon) => !text(addon).includes(word));

  await login(page);
  await page.goto('/@@controlpanel/addons', { waitUntil: 'networkidle' });

  await page.getByRole('searchbox', { name: 'Find an add-on' }).fill(word);

  await expect(row(page, title)).toBeVisible();
  if (other) await expect(row(page, titleOf(other))).toHaveCount(0);

  await page
    .getByRole('searchbox', { name: 'Find an add-on' })
    .fill('no add-on is called this');
  await expect(page.getByText('No add-ons match your search.')).toBeVisible();
});
