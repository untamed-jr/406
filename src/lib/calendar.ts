import ICAL from 'ical.js';
import { business } from './business';

/**
 * One entry on the public calendar page. Only these fields ever leave the
 * parser: a feed's descriptions, locations, attendees and organizers are
 * never read, so they cannot reach the page.
 */
export type CalendarEntry = {
  title: string;
  /** The day it falls on in the lodge's time zone, as YYYY-MM-DD. */
  day: string;
  allDay: boolean;
  /** Exact times; for all-day entries, midnight UTC of the first and last day. */
  start: Date;
  end?: Date;
};

const DAY = 24 * 60 * 60 * 1000;
const MAX_TITLE = 100;
/** Stops a runaway recurrence rule from using up the Worker's CPU time. */
const MAX_OCCURRENCES = 2000;

const dayKey = new Intl.DateTimeFormat('en-CA', {
  timeZone: business.timeZone,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** YYYYMMDD of a date in UTC, the form an iCalendar date starts with. */
const compactDate = (date: Date) => date.toISOString().slice(0, 10).replaceAll('-', '');

/**
 * Drops events that ended long ago before the expensive parse. A feed holds
 * years of history; only recurring events and recent ones can still matter.
 * Anything it cannot read is kept, so the parser makes the final call.
 */
export function trimFeed(ics: string, now: Date): string {
  const cutoff = compactDate(new Date(now.getTime() - 2 * DAY));
  const first = ics.indexOf('BEGIN:VEVENT');
  if (first === -1) return ics;
  const parts = [ics.slice(0, first)];
  let at = first;
  while (at !== -1) {
    const close = ics.indexOf('END:VEVENT', at);
    if (close === -1) break;
    const block = ics.slice(at, close + 'END:VEVENT'.length);
    if (keep(block, cutoff)) parts.push(block, '\r\n');
    at = ics.indexOf('BEGIN:VEVENT', close);
  }
  parts.push('END:VCALENDAR\r\n');
  return parts.join('');
}

function keep(block: string, cutoff: string): boolean {
  if (/\nRRULE[;:]/.test(block)) {
    const until = /UNTIL=(\d{8})/.exec(block)?.[1];
    return until === undefined || until >= cutoff;
  }
  const end = /\nDTEND[^:\r\n]*:(\d{8})/.exec(block)?.[1];
  const start = /\nDTSTART[^:\r\n]*:(\d{8})/.exec(block)?.[1];
  const last = end ?? start;
  return last === undefined || last >= cutoff;
}

function cleanTitle(summary: unknown): string | undefined {
  if (typeof summary !== 'string') return undefined;
  const title = summary.replace(/\s+/g, ' ').trim();
  if (!title || /^busy$/i.test(title)) return undefined;
  return title.length > MAX_TITLE ? `${title.slice(0, MAX_TITLE - 1).trimEnd()}…` : title;
}

function hidden(component: ICAL.Component): boolean {
  const status = String(component.getFirstPropertyValue('status') ?? '').toUpperCase();
  const privacy = String(component.getFirstPropertyValue('class') ?? 'PUBLIC').toUpperCase();
  return status === 'CANCELLED' || privacy === 'PRIVATE' || privacy === 'CONFIDENTIAL';
}

function toEntry(
  title: string,
  startTime: ICAL.Time,
  endTime: ICAL.Time | null,
): CalendarEntry | undefined {
  if (startTime.isDate) {
    const day = startTime.toString().slice(0, 10);
    const start = new Date(`${day}T00:00:00Z`);
    // An all-day DTEND is exclusive: the event ends the day before it.
    const last = endTime ? new Date(`${endTime.toString().slice(0, 10)}T00:00:00Z`) : undefined;
    const end =
      last && last.getTime() - DAY > start.getTime() ? new Date(last.getTime() - DAY) : undefined;
    return { title, day, allDay: true, start, ...(end && { end }) };
  }
  const start = startTime.toJSDate();
  if (Number.isNaN(start.getTime())) return undefined;
  const end = endTime?.toJSDate();
  return {
    title,
    day: dayKey.format(start),
    allDay: false,
    start,
    ...(end && end.getTime() > start.getTime() && { end }),
  };
}

/** When an entry stops being upcoming: its end, or the end of its day. */
function over(entry: CalendarEntry): number {
  if (entry.allDay) return (entry.end ?? entry.start).getTime() + DAY;
  return (entry.end ?? entry.start).getTime();
}

/**
 * The public calendar: every entry from now until `days` ahead, soonest first,
 * with only its title, day and time. Cancelled, private and "Busy" entries are
 * left out.
 */
export function calendarEntries(ics: string, now: Date, days = 180): CalendarEntry[] {
  const root = new ICAL.Component(ICAL.parse(trimFeed(ics, now)));
  for (const zone of root.getAllSubcomponents('vtimezone')) {
    ICAL.TimezoneService.register(zone);
  }
  const horizon = now.getTime() + days * DAY;
  const until = ICAL.Time.fromJSDate(new Date(horizon), true);

  const events = root.getAllSubcomponents('vevent').map((c) => new ICAL.Event(c));
  const masters = new Map<string, ICAL.Event>();
  for (const event of events) if (!event.isRecurrenceException()) masters.set(event.uid, event);
  for (const event of events) {
    if (event.isRecurrenceException()) masters.get(event.uid)?.relateException(event);
  }

  const entries: CalendarEntry[] = [];
  const add = (component: ICAL.Component, start: ICAL.Time, end: ICAL.Time | null) => {
    if (hidden(component)) return;
    const title = cleanTitle(component.getFirstPropertyValue('summary'));
    if (!title) return;
    const entry = toEntry(title, start, end);
    if (entry && over(entry) > now.getTime() && entry.start.getTime() <= horizon) {
      entries.push(entry);
    }
  };

  let budget = MAX_OCCURRENCES;
  for (const event of masters.values()) {
    if (!event.isRecurring()) {
      add(event.component, event.startDate, event.endDate);
      continue;
    }
    const iterator = event.iterator();
    for (let next = iterator.next(); next && budget > 0; next = iterator.next(), budget--) {
      if (next.compare(until) > 0) break;
      const details = event.getOccurrenceDetails(next);
      add(details.item.component, details.startDate, details.endDate);
    }
  }

  return entries.toSorted((a, b) => a.start.getTime() - b.start.getTime());
}
