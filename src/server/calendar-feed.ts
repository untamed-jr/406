import { calendarEntries, type CalendarEntry } from '../lib/calendar';

export type CalendarResult =
  | { status: 'ok'; entries: CalendarEntry[] }
  | { status: 'not-configured' }
  | { status: 'unavailable' };

export type CalendarDeps = {
  /** The iCalendar (.ics) address of the lodge's public Google Calendar. */
  url: string | undefined;
  fetch: typeof fetch;
  /** Cloudflare's edge cache; absent in tests and where caching is off. */
  cache?: Cache | undefined;
  now: Date;
};

/** How long a parsed calendar is reused before the feed is read again. */
export const CACHE_SECONDS = 15 * 60;
/** A feed larger than this is refused rather than parsed. */
const MAX_BYTES = 2 * 1024 * 1024;
const TIMEOUT_MS = 5000;

/** Cloudflare's shared edge cache, where the runtime has one. */
export function edgeCache(): Cache | undefined {
  return (globalThis.caches as { default?: Cache } | undefined)?.default;
}

type Stored = { title: string; day: string; allDay: boolean; start: string; end?: string };

const cacheKey = (url: string) =>
  `https://calendar-cache.invalid/v1?feed=${encodeURIComponent(url)}`;

function revive(stored: Stored[]): CalendarEntry[] {
  return stored.map(({ start, end, ...rest }) => ({
    ...rest,
    start: new Date(start),
    ...(end && { end: new Date(end) }),
  }));
}

/**
 * The lodge's public calendar from now on. A failed or odd feed gives
 * `unavailable`, never an error page: the calendar is a convenience.
 */
export async function loadCalendar(deps: CalendarDeps): Promise<CalendarResult> {
  // Called unbound: Cloudflare's fetch throws "Illegal invocation" as a method of `deps`.
  const { url, cache, now, fetch: request } = deps;
  if (!url || !/^https?:\/\//.test(url)) return { status: 'not-configured' };

  const key = cacheKey(url);
  const cached = await cache?.match(key).catch(() => undefined);
  if (cached) {
    try {
      const stored = (await cached.json()) as Stored[];
      // Entries may have ended since they were stored.
      const entries = revive(stored).filter(
        (e) => (e.end ?? e.start).getTime() + (e.allDay ? 86_400_000 : 0) > now.getTime(),
      );
      return { status: 'ok', entries };
    } catch {
      // A damaged cache entry is ignored and replaced below.
    }
  }

  try {
    const response = await request(url, {
      headers: { accept: 'text/calendar' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) return { status: 'unavailable' };
    const length = Number(response.headers.get('content-length') ?? 0);
    if (length > MAX_BYTES) return { status: 'unavailable' };
    const text = await response.text();
    if (text.length > MAX_BYTES || !text.startsWith('BEGIN:VCALENDAR')) {
      return { status: 'unavailable' };
    }
    const entries = calendarEntries(text, now);
    await cache
      ?.put(
        key,
        new Response(JSON.stringify(entries), {
          headers: {
            'content-type': 'application/json',
            'cache-control': `max-age=${CACHE_SECONDS}`,
          },
        }),
      )
      .catch(() => undefined);
    return { status: 'ok', entries };
  } catch {
    return { status: 'unavailable' };
  }
}
