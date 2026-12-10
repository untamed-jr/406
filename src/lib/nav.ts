export type NavLink = { href: string; label: string };

/** Main navigation. A page joins this list in the same change that creates it. */
export const mainNav: readonly NavLink[] = [{ href: '/contact/', label: 'Visit & contact' }];

/** Footer links to the site's policies. */
export const legalNav: readonly NavLink[] = [];

export function isCurrent(href: string, pathname: string): boolean {
  const path = pathname.endsWith('/') ? pathname : `${pathname}/`;
  return href === '/' ? path === '/' : path.startsWith(href);
}
