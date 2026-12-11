import { expect, test } from '@playwright/test';

test('past events are linked from the events page and wait for their first recap', async ({
  page,
}) => {
  await page.goto('/events/');
  await page.getByRole('link', { name: 'past events' }).click();
  await expect(page).toHaveURL(/\/events\/past\/$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Past events' })).toBeVisible();
  await expect(page.locator('[data-no-recaps]')).toBeVisible();
  await expect(page.getByRole('main').getByRole('link', { name: 'photo policy' })).toHaveAttribute(
    'href',
    '/photo-policy/',
  );
});
