import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const view = (page: Page) => page.locator('[data-tour-canvas]').getAttribute('data-view');

test('the 3D viewer downloads only when asked for, then works by keyboard', async ({ page }) => {
  const scripts: string[] = [];
  page.on('request', (request) => {
    if (request.resourceType() === 'script') scripts.push(request.url());
  });
  await page.goto('/tour/', { waitUntil: 'networkidle' });
  const before = scripts.length;
  await expect(page.locator('[data-tour-canvas]')).toBeHidden();

  await page.getByRole('button', { name: 'Load the 3D view' }).click();
  await expect(page.getByRole('status')).toHaveText('3D view loaded.');
  expect(scripts.length, 'three.js is fetched on click').toBeGreaterThan(before);

  const canvas = page.getByRole('application', { name: '3D view of the lodge room' });
  await expect(canvas).toBeVisible();
  await expect(canvas).toBeFocused();
  await expect(canvas).toHaveAttribute('data-view', /\S/);
  const start = await view(page);
  const firstFrame = await canvas.screenshot();

  await page.keyboard.press('ArrowRight');
  await expect.poll(() => view(page)).not.toBe(start);
  expect((await canvas.screenshot()).equals(firstFrame), 'the picture turns').toBe(false);

  await page.keyboard.press('+');
  // The view is redrawn on the next frame, so wait for it.
  await expect.poll(async () => Number((await view(page))?.split(' ')[2])).toBeLessThan(4);

  await page.getByRole('button', { name: 'Reset view' }).click();
  await expect.poll(() => view(page)).toBe(start);
  await page.getByRole('button', { name: 'Turn left' }).click();
  await expect.poll(() => view(page)).not.toBe(start);

  const axe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
});

test('without WebGL the page says so and stays usable', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      type: string,
      ...rest: unknown[]
    ) {
      if (type.startsWith('webgl')) return null;
      return (original as (...args: unknown[]) => unknown).call(this, type, ...rest);
    } as typeof original;
  });
  await page.goto('/tour/');
  await page.getByRole('button', { name: 'Load the 3D view' }).click();
  await expect(page.getByRole('status')).toContainText('could not start');
  await expect(page.getByRole('button', { name: 'Load the 3D view' })).toBeEnabled();
  await expect(page.locator('[data-tour-canvas]')).toBeHidden();
});

test('the home film ends at the tour', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Take the tour' }).click();
  await expect(page).toHaveURL(/\/tour\/$/);
});
