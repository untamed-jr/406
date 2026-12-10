import type { APIRequestContext } from '@playwright/test';

async function locs(request: APIRequestContext, path: string): Promise<string[]> {
  const xml = await (await request.get(path)).text();
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, loc = '']) => new URL(loc).pathname);
}

/** Every public page, read from the built sitemap so a new page is tested without being listed here. */
export async function publicPaths(request: APIRequestContext): Promise<string[]> {
  const paths: string[] = [];
  for (const sitemap of await locs(request, '/sitemap-index.xml')) {
    paths.push(...(await locs(request, sitemap)));
  }
  return paths;
}
