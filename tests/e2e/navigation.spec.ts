import { expect, test } from '@playwright/test';

test('the first Tab stop is a skip link that moves focus to the content', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Keyboard test');
  await page.goto('/contact/');
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to content' });
  await expect(skip).toBeFocused();
  await expect(skip).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main')).toBeFocused();
});

test('the current page is marked in the main navigation', async ({ page, isMobile }) => {
  await page.goto('/contact/');
  if (isMobile) await page.getByRole('button', { name: 'Menu' }).click();
  const nav = page.getByRole('navigation', { name: 'Main' });
  await expect(nav.getByRole('link', { name: 'Visit & contact' })).toHaveAttribute(
    'aria-current',
    'page',
  );
});

test('on a phone the menu opens and closes with the button and Escape', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'Phone layout only');
  await page.goto('/');
  const button = page.getByRole('button', { name: 'Menu' });
  const link = page.getByRole('navigation', { name: 'Main' }).getByRole('link').first();

  await expect(button).toHaveAttribute('aria-expanded', 'false');
  await expect(link).toBeHidden();

  await button.click();
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  await expect(link).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(button).toHaveAttribute('aria-expanded', 'false');
  await expect(link).toBeHidden();
  await expect(button).toBeFocused();
});

test('without JavaScript the menu links are always shown', async ({ browser }) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 800 },
  });
  const page = await context.newPage();
  await page.goto('/');
  await expect(
    page.getByRole('navigation', { name: 'Main' }).getByRole('link').first(),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Menu' })).toBeHidden();
  await context.close();
});
