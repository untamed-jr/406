import { expect, test } from '@playwright/test';
import { SECRETS } from '../fixtures/calendar-feed';

test('the calendar shows titles, days and times from the lodge calendar, and nothing else', async ({
  page,
}) => {
  const response = await page.goto('/calendar/');
  expect(response?.status()).toBe(200);
  expect(response?.headers()['cache-control']).toBe('public, max-age=300');

  const main = page.getByRole('main');
  const list = main.locator('[data-calendar-month]');
  await expect(list.getByText('Stated Meeting')).toHaveCount(2);
  await expect(list.getByText('Dark', { exact: true })).toBeVisible();
  await expect(list.getByText('Degree practice (moved)')).toBeVisible();
  // Intl puts thin and narrow no-break spaces in time ranges.
  await expect(list.getByText(/^7:30\s–\s9:00\sPM$/).first()).toBeVisible();
  await expect(list.getByText(/^All day, until /)).toBeVisible();

  const html = await page.content();
  for (const secret of SECRETS) expect(html).not.toContain(secret);
  await expect(main.getByText('Old dinner')).toHaveCount(0);
  await expect(main.getByText('Far away')).toHaveCount(0);
});

test('the calendar is in the main navigation', async ({ page }) => {
  await page.goto('/calendar/');
  const nav = page.getByRole('navigation', { name: 'Main' });
  await expect(nav.getByRole('link', { name: 'Calendar', includeHidden: true })).toHaveAttribute(
    'aria-current',
    'page',
  );
});
