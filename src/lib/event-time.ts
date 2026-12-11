import { business } from './business';

/** The fields of an event that decide when it is shown. */
export type Timed = { start: Date; end?: Date | undefined };

const HOUR = 60 * 60 * 1000;

/** When an event is over: its end, or three hours after its start if no end is given. */
export function endsAt(event: Timed): Date {
  return event.end ?? new Date(event.start.getTime() + 3 * HOUR);
}

/** Events that are not over yet, soonest first. */
export function upcoming<T extends Timed>(events: readonly T[], now: Date): T[] {
  return events
    .filter((event) => endsAt(event).getTime() > now.getTime())
    .toSorted((a, b) => a.start.getTime() - b.start.getTime());
}

/** Events that are over and have a recap written, newest first. */
export function recapped<T extends Timed & { recap?: string | undefined }>(
  events: readonly T[],
  now: Date,
): T[] {
  return events
    .filter((event) => event.recap && endsAt(event).getTime() <= now.getTime())
    .toSorted((a, b) => b.start.getTime() - a.start.getTime());
}

const dateFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: business.timeZone,
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
});

const timeFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: business.timeZone,
  hour: 'numeric',
  minute: '2-digit',
});

/** "Saturday, January 16, 2027", in the lodge's time zone. */
export function formatDate(date: Date): string {
  return dateFormat.format(date);
}

/** "7:00 PM" or "7:00 – 9:30 PM", in the lodge's time zone. */
export function formatTimeRange(event: Timed): string {
  if (!event.end) return timeFormat.format(event.start);
  return timeFormat.formatRange(event.start, event.end);
}
