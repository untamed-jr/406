import { expect, test } from '@playwright/test';

test('the history page shows the three books and is in the main navigation', async ({ page }) => {
  await page.goto('/history/');
  const nav = page.getByRole('navigation', { name: 'Main' });
  await expect(nav.getByRole('link', { name: 'History', includeHidden: true })).toHaveAttribute(
    'aria-current',
    'page',
  );

  const books = page.getByRole('main').getByRole('listitem');
  await expect(books).toHaveCount(3);
  for (const [name, href] of [
    [/Book I Burbank Lodge No\. 406/, '/history/burbank-lodge/'],
    [/Book II Freemasonry in California/, '/history/california/'],
    [/Book III Freemasonry/, '/history/freemasonry/'],
  ] as const) {
    await expect(page.getByRole('link', { name })).toHaveAttribute('href', href);
  }
});

test('a book lists its entries, each with its sources, and says it is a draft', async ({
  page,
}) => {
  await page.goto('/history/california/');
  const main = page.getByRole('main');
  await expect(main.locator('[data-draft-note]')).toContainText('has not yet approved');

  const entries = main.locator('[data-register] > li > article');
  await expect(entries).toHaveCount(12);
  for (const entry of await entries.all()) {
    const sources = entry.locator('.sources a');
    expect(await sources.count()).toBeGreaterThan(0);
    for (const href of await sources.evaluateAll((links) =>
      links.map((l) => l.getAttribute('href') ?? ''),
    )) {
      expect(href).toMatch(/^https:\/\//);
    }
  }

  // The contents jump to an entry.
  const contents = page.getByRole('navigation', { name: 'Contents' });
  await contents.getByRole('link', { name: /Gold country/ }).click();
  await expect(page).toHaveURL(/#gold-country$/);
  await expect(page.getByRole('heading', { level: 2, name: 'Gold country' })).toBeInViewport();
});

test('source titles in Spanish are marked as Spanish', async ({ page }) => {
  await page.goto('/history/freemasonry/');
  const spanish = page.locator('.sources a[lang="es"]');
  expect(await spanish.count()).toBeGreaterThanOrEqual(3);
  await expect(spanish.filter({ hasText: 'Estatutos de Schaw' })).toHaveCount(1);
});

test('the lodge’s own book says it is still being written', async ({ page }) => {
  await page.goto('/history/burbank-lodge/');
  await expect(page.getByRole('main')).toContainText('June 28, 1909');
  await expect(page.getByRole('main')).toContainText('This book is being written with the lodge.');
  const others = page.getByRole('navigation', { name: 'The other books' });
  await expect(others.getByRole('link')).toHaveCount(2);
});
