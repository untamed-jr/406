import { expect, test } from '@playwright/test';

test('the Past Masters page explains that names appear only with permission', async ({ page }) => {
  await page.goto('/past-masters/');
  await expect(page.getByRole('heading', { level: 1, name: 'Past Masters' })).toBeVisible();
  // No one has agreed yet, so the wall is empty and says why.
  await expect(page.locator('[data-wall-empty]')).toBeVisible();
  await expect(page.locator('[data-wall]')).toHaveCount(0);
  await expect(
    page.getByRole('heading', { level: 2, name: 'Named only with permission' }),
  ).toBeVisible();

  await page.goto('/about/');
  await expect(page.getByRole('main').getByRole('link', { name: 'Past Masters' })).toHaveAttribute(
    'href',
    '/past-masters/',
  );
});
