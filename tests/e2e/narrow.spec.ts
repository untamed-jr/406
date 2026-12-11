import { expect, test } from '@playwright/test';
import { publicPaths } from './pages';

// WCAG 1.4.10 (Reflow): at 320 CSS pixels wide nothing should need sideways scrolling.
test('every public page fits a 320-pixel screen', async ({ browser, request, isMobile }) => {
  test.skip(isMobile, 'Sets its own screen size');
  const context = await browser.newContext({ viewport: { width: 320, height: 640 } });
  const page = await context.newPage();
  for (const path of await publicPaths(request)) {
    await page.goto(path);
    const wide = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('body *')]
        .filter((el) => el.getBoundingClientRect().right > document.documentElement.clientWidth + 1)
        .slice(0, 3)
        .map((el) => `${el.tagName.toLowerCase()}.${el.className}`),
    );
    const scroll = await page.evaluate(() => document.documentElement.scrollWidth);
    expect.soft(scroll, `${path} scrolls sideways (${wide.join(', ')})`).toBeLessThanOrEqual(320);
  }
  await context.close();
});
