import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { publicPaths } from './pages';

test('the sitemap lists the public pages and nothing private', async ({ request }) => {
  const paths = await publicPaths(request);
  expect(paths).toContain('/');
  expect(paths).toContain('/contact/');
  expect(paths.filter((p) => /^\/(admin|api)\//.test(p))).toEqual([]);
});

test('every public page is accessible, private and complete', async ({
  page,
  request,
  baseURL,
}) => {
  const paths = await publicPaths(request);
  const origin = new URL(baseURL ?? '').origin;

  for (const path of paths) {
    await test.step(path, async () => {
      const foreign: string[] = [];
      const listener = (req: { url(): string }) => {
        const url = new URL(req.url());
        if (url.protocol.startsWith('http') && url.origin !== origin) foreign.push(url.href);
      };
      page.on('request', listener);

      const response = await page.goto(path, { waitUntil: 'networkidle' });
      expect(response?.status(), 'status').toBe(200);

      // Content: one h1, a title and a description for search results.
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page).toHaveTitle(/Burbank Lodge No\. 406/);
      await expect(page.locator('meta[name="description"]')).toHaveAttribute(
        'content',
        /^.{40,160}$/,
      );

      // Copy: no link glued to the word before or after it ("on theevents page").
      const glued = await page.locator('main a, footer a').evaluateAll((links) =>
        links.flatMap((link) => {
          const text = (node: ChildNode | null) =>
            node?.nodeType === Node.TEXT_NODE ? (node.textContent ?? '') : '';
          const before = text(link.previousSibling);
          const after = text(link.nextSibling);
          return /[A-Za-z0-9]$/.test(before) || /^[A-Za-z0-9]/.test(after)
            ? [`${before.slice(-12)}[${link.textContent}]${after.slice(0, 12)}`]
            : [];
        }),
      );
      expect.soft(glued, 'links glued to text').toEqual([]);

      // Accessibility: no WCAG 2.1 A or AA failures that axe can detect.
      const axe = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();
      expect.soft(axe.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);

      // Privacy: nothing stored on the visitor's device and no third-party requests.
      expect.soft(await page.context().cookies()).toEqual([]);
      expect.soft(await page.evaluate(() => localStorage.length + sessionStorage.length)).toBe(0);
      expect.soft(foreign).toEqual([]);

      page.off('request', listener);
    });
  }
});

test('the footer shows the lodge address, phone and email', async ({ page }) => {
  await page.goto('/');
  const footer = page.getByRole('contentinfo');
  await expect(footer).toContainText('406 Irving Dr');
  await expect(footer.getByRole('link', { name: '(818) 848-3750' })).toHaveAttribute(
    'href',
    'tel:+18188483750',
  );
  await expect(footer.getByRole('link', { name: 'info@burbankmasons.org' })).toHaveAttribute(
    'href',
    'mailto:info@burbankmasons.org',
  );
});

test('an unknown address answers 404 with the site layout', async ({ page }) => {
  const response = await page.goto('/no-such-page/');
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found');
});

test('robots.txt points to the sitemap and keeps the dashboard out', async ({ request }) => {
  const body = await (await request.get('/robots.txt')).text();
  expect(body).toContain('Disallow: /admin/');
  expect(body).toMatch(/Sitemap: https?:\/\/\S+\/sitemap-index\.xml/);
});

test('the events page says so when no public event is posted', async ({ page }) => {
  await page.goto('/events/');
  const empty = page.getByText('No public events are posted right now.');
  if ((await page.locator('[data-events] > li:not([hidden])').count()) === 0) {
    await expect(empty).toBeVisible();
  } else {
    await expect(empty).toBeHidden();
  }
});
