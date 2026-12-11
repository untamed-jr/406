import { describe, expect, it, vi } from 'vitest';
import { calendarEntries, trimFeed } from '../../src/lib/calendar';
import { loadCalendar } from '../../src/server/calendar-feed';
import { SECRETS, buildFeed } from '../fixtures/calendar-feed';

// Wednesday, March 10, 2027, noon in Burbank. Daylight saving starts March 14.
const now = new Date('2027-03-10T20:00:00Z');
const feed = buildFeed(now);

describe('calendarEntries', () => {
  const entries = calendarEntries(feed, now);

  it('lists what is coming up, soonest first, with Pacific days and exact times', () => {
    expect(
      entries.map((e) => [e.day, e.allDay ? 'all day' : e.start.toISOString(), e.title]),
    ).toEqual([
      ['2027-03-11', '2027-03-11T21:00:00.000Z', 'Degree practice'],
      // 7:30 PM Pacific: UTC-8 before daylight saving, UTC-7 after.
      ['2027-03-13', '2027-03-14T03:30:00.000Z', 'Stated Meeting'],
      ['2027-03-20', 'all day', 'Dark'],
      ['2027-03-20', '2027-03-21T02:30:00.000Z', 'Stated Meeting'],
      ['2027-03-22', '2027-03-22T20:00:00.000Z', expect.stringMatching(/^Ladies, family/)],
      ['2027-03-25', '2027-03-25T22:00:00.000Z', 'Degree practice (moved)'],
      ['2027-03-30', 'all day', 'Grand Lodge Annual Communication'],
      ['2027-04-01', '2027-04-01T21:00:00.000Z', 'Degree practice'],
    ]);
  });

  it('keeps only the title, day and time of each entry', () => {
    for (const entry of entries) {
      expect(Object.keys(entry).toSorted()).toEqual(
        expect.arrayContaining(['allDay', 'day', 'start', 'title']),
      );
      expect(
        Object.keys(entry).every((k) => ['allDay', 'day', 'end', 'start', 'title'].includes(k)),
      ).toBe(true);
    }
    const json = JSON.stringify(entries);
    for (const secret of SECRETS) expect(json).not.toContain(secret);
  });

  it('gives all-day entries their last day, not the exclusive end', () => {
    const dark = entries.find((e) => e.title === 'Dark');
    const communication = entries.find((e) => e.title === 'Grand Lodge Annual Communication');
    expect(dark?.end).toBeUndefined();
    expect(communication?.end?.toISOString()).toBe('2027-04-01T00:00:00.000Z');
  });

  it('shortens very long titles', () => {
    const long = entries.find((e) => e.title.startsWith('Ladies'));
    expect(long?.title).toHaveLength(100);
    expect(long?.title.endsWith('…')).toBe(true);
  });

  it('keeps an event that is under way and drops one that has ended', () => {
    const during = new Date('2027-03-14T04:00:00Z'); // the first Stated Meeting is on
    expect(calendarEntries(feed, during)[0]?.title).toBe('Stated Meeting');
    const after = new Date('2027-03-14T05:30:00Z');
    expect(calendarEntries(feed, after).map((e) => e.start.toISOString())).not.toContain(
      '2027-03-14T03:30:00.000Z',
    );
  });

  it('looks only as far ahead as asked', () => {
    expect(calendarEntries(feed, now, 5).map((e) => e.title)).toEqual([
      'Degree practice',
      'Stated Meeting',
    ]);
    expect(calendarEntries(feed, now).some((e) => e.title === 'Far away')).toBe(false);
  });

  it('copes with an empty calendar', () => {
    expect(calendarEntries('BEGIN:VCALENDAR\r\nVERSION:2.0\r\nEND:VCALENDAR\r\n', now)).toEqual([]);
  });
});

describe('trimFeed', () => {
  it('drops past one-off events and keeps recurring and upcoming ones', () => {
    const trimmed = trimFeed(feed, now);
    expect(trimmed).not.toContain('Old dinner');
    expect(trimmed).toContain('Stated Meeting');
    expect(trimmed).toContain('Degree practice (moved)');
    expect(trimmed).toContain('BEGIN:VTIMEZONE');
    expect(trimmed.trimEnd().endsWith('END:VCALENDAR')).toBe(true);
  });
});

describe('loadCalendar', () => {
  const url = 'https://calendar.example.com/basic.ics';
  const ok = () =>
    vi.fn<typeof fetch>(
      async () => new Response(feed, { headers: { 'content-type': 'text/calendar' } }),
    );

  function memoryCache() {
    const store = new Map<string, Response>();
    return {
      store,
      match: vi.fn(async (key: string) => store.get(key)?.clone()),
      put: vi.fn(async (key: string, response: Response) => void store.set(key, response)),
    } as unknown as Cache & { store: Map<string, Response> };
  }

  it('says when no calendar is set up, without fetching', async () => {
    const fetch = ok();
    for (const bad of [undefined, '', 'javascript:alert(1)', 'file:///etc/passwd']) {
      expect(await loadCalendar({ url: bad, fetch, now })).toEqual({ status: 'not-configured' });
    }
    expect(fetch).not.toHaveBeenCalled();
  });

  it('returns the entries of a good feed', async () => {
    const result = await loadCalendar({ url, fetch: ok(), now });
    expect(result.status).toBe('ok');
    expect(result.status === 'ok' && result.entries).toHaveLength(8);
  });

  it('calls fetch unbound, as the Workers runtime requires', async () => {
    // Workers' fetch throws "Illegal invocation" when called as a method of another object.
    function strictFetch(this: unknown, ..._args: Parameters<typeof fetch>) {
      if (this !== undefined && this !== globalThis) throw new TypeError('Illegal invocation');
      return Promise.resolve(new Response(feed));
    }
    const result = await loadCalendar({ url, fetch: strictFetch as typeof fetch, now });
    expect(result.status).toBe('ok');
  });

  it('reports the calendar unavailable when the feed fails or is not a calendar', async () => {
    const failures: (typeof fetch)[] = [
      async () => new Response('nope', { status: 404 }),
      async () => new Response('<html>sign in</html>'),
      async () => {
        throw new TypeError('network down');
      },
      async () => new Response(feed, { headers: { 'content-length': String(5 * 1024 * 1024) } }),
    ];
    for (const fetch of failures) {
      expect(await loadCalendar({ url, fetch, now })).toEqual({ status: 'unavailable' });
    }
  });

  it('reuses a cached calendar and leaves out entries that have ended since', async () => {
    const cache = memoryCache();
    const fetch = ok();
    await loadCalendar({ url, fetch, cache, now });
    expect(fetch).toHaveBeenCalledTimes(1);

    const later = new Date('2027-03-14T05:30:00Z');
    const again = await loadCalendar({ url, fetch, cache, now: later });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(again.status === 'ok' && again.entries[0]?.start).toEqual(
      new Date('2027-03-20T00:00:00Z'),
    );
    expect(again.status === 'ok' && again.entries[0]?.title).toBe('Dark');
  });

  it('fetches again when the cached copy is damaged', async () => {
    const cache = memoryCache();
    cache.store.set(
      `https://calendar-cache.invalid/v1?feed=${encodeURIComponent(url)}`,
      new Response('not json'),
    );
    const fetch = ok();
    const result = await loadCalendar({ url, fetch, cache, now });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(result.status).toBe('ok');
  });
});
