/**
 * Helpers for the Past Masters wall. A Past Master appears on the public site
 * only with their written permission (design, section 2); the collection's
 * schema refuses an entry without it.
 */
type Master = { name: string; years: readonly number[] };

/** First year of service, then name: the order the lodge installed them. */
export function wallOrder<T extends Master>(masters: readonly T[]): T[] {
  return [...masters].sort(
    (a, b) => Math.min(...a.years) - Math.min(...b.years) || a.name.localeCompare(b.name),
  );
}

/** "1987", "1987 and 2001", "1987, 1995 and 2003". */
export function formatYears(years: readonly number[]): string {
  const sorted = [...years].sort((a, b) => a - b).map(String);
  if (sorted.length < 2) return sorted.join('');
  return `${sorted.slice(0, -1).join(', ')} and ${sorted.at(-1)}`;
}
