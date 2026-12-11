export type NavLink = { href: string; label: string };

/** Main navigation. A page joins this list in the same change that creates it. */
export const mainNav: readonly NavLink[] = [
  { href: '/about/', label: 'About' },
  { href: '/history/', label: 'History' },
  { href: '/events/', label: 'Events' },
  { href: '/calendar/', label: 'Calendar' },
  { href: '/becoming-a-mason/', label: 'Becoming a Mason' },
  { href: '/contact/', label: 'Visit & contact' },
];

/** Footer links to the site's policies. */
export const legalNav: readonly NavLink[] = [
  { href: '/privacy/', label: 'Privacy policy' },
  { href: '/terms/', label: 'Terms of use' },
  { href: '/cookies/', label: 'Cookies' },
  { href: '/accessibility/', label: 'Accessibility' },
  { href: '/event-payments/', label: 'Event payments' },
  { href: '/photo-policy/', label: 'Photo policy' },
];

export function isCurrent(href: string, pathname: string): boolean {
  const path = pathname.endsWith('/') ? pathname : `${pathname}/`;
  return href === '/' ? path === '/' : path.startsWith(href);
}
