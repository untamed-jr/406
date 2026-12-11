import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/** A cheap fingerprint of the picture: its average brightness and a sample of pixels. */
async function picture(page: Page) {
  return page.locator('[data-film-canvas]').evaluate((canvas: HTMLCanvasElement) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return { brightness: 0, sample: '' };
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    let total = 0;
    const sample: number[] = [];
    for (let i = 0; i < data.length; i += 4) total += (data[i] ?? 0) + (data[i + 1] ?? 0);
    for (let i = 0; i < data.length; i += Math.floor(data.length / 64 / 4) * 4) {
      sample.push(data[i] ?? 0);
    }
    return { brightness: total / (data.length / 2), sample: sample.join(',') };
  });
}

async function scrollToEnd(page: Page) {
  await page.evaluate(() => {
    const film = document.querySelector<HTMLElement>('[data-film]');
    if (film) scrollTo(0, film.offsetTop + film.offsetHeight - innerHeight);
  });
}

test('the film draws a picture that moves as the visitor scrolls', async ({ page }) => {
  await page.goto('/');
  const canvas = page.locator('[data-film-canvas]');
  await expect(canvas).toHaveAttribute('data-ready', '');
  const start = await picture(page);
  expect(start.brightness, 'not blank at the start').toBeGreaterThan(20);

  await scrollToEnd(page);
  await expect.poll(async () => (await picture(page)).sample).not.toBe(start.sample);
  expect((await picture(page)).brightness, 'not blank at the end').toBeGreaterThan(20);

  // The last chapter, over the end of the film, has no accessibility failures.
  await expect(page.getByRole('link', { name: 'Plan a visit' })).toBeInViewport();
  const axe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
});

test('with reduced motion the picture holds still', async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto('/');
  await expect(page.locator('[data-film-canvas]')).toHaveAttribute('data-ready', '');
  const before = await picture(page);
  expect(before.brightness).toBeGreaterThan(20);

  await scrollToEnd(page);
  await page.waitForTimeout(300);
  expect((await picture(page)).sample).toBe(before.sample);
  await context.close();
});

test('without JavaScript every chapter can still be read', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/');
  await expect(page.locator('[data-film-canvas]')).not.toHaveAttribute('data-ready', /.*/);
  for (const heading of ['How the lodge began', 'Brotherly love, relief and truth']) {
    await page.getByRole('heading', { name: heading }).scrollIntoViewIfNeeded();
    await expect(page.getByRole('heading', { name: heading })).toBeInViewport();
  }
  await expect(page.getByRole('link', { name: 'Plan a visit' })).toBeVisible();
  await context.close();
});

test('tabbing through the film brings each link into view', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Keyboard test');
  await page.goto('/');
  const target = page.getByRole('link', { name: 'Plan a visit' });
  for (let i = 0; i < 30 && !(await target.evaluate((el) => el === document.activeElement)); i++) {
    await page.keyboard.press('Tab');
  }
  await expect(target).toBeFocused();
  await expect(target).toBeInViewport();
});
