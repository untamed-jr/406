import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import PastMastersWall from '../../src/components/PastMastersWall.astro';

describe('the Past Masters wall component', () => {
  it('names each Past Master with the years they served, in order', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(PastMastersWall, {
      props: {
        masters: [
          { name: 'Second Example', years: [2001, 1995] },
          { name: 'First Example', years: [1987] },
        ],
      },
    });
    const items = [...html.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)].map(([, inner = '']) =>
      inner
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim(),
    );
    expect(items).toEqual([
      'First Example Worshipful Master in 1987',
      'Second Example Worshipful Master in 1995 and 2001',
    ]);
    // Without a photo, the diamond is decoration only.
    expect(html).toMatch(/class="wall-mark[^"]*" aria-hidden="true"/);
  });

  it('renders an empty list when no one has agreed to be named yet', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(PastMastersWall, { props: { masters: [] } });
    expect(html).not.toContain('<li');
  });
});
