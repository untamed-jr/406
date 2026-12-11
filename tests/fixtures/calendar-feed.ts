/**
 * A made-up Google Calendar feed for tests, with dates relative to `now`.
 * It holds what a real feed holds and the page must never show: descriptions,
 * locations, attendees, private, cancelled and "Busy" entries.
 */

const DAY = 24 * 60 * 60 * 1000;

/** Words that appear only in fields the site must never show. */
export const SECRETS = [
  'Secret agenda',
  'Secret room',
  'secret.person@example.com',
  'Secret Person',
  'Officers only',
  'Cancelled dinner',
  'Busy',
];

const pacificDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Los_Angeles',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** YYYYMMDD of the Pacific date `days` after `now`. */
const localDay = (now: Date, days: number) =>
  pacificDate.format(new Date(now.getTime() + days * DAY)).replaceAll('-', '');

/** YYYYMMDDTHHMMSSZ, `days` and `hours` after `now`. */
const utc = (now: Date, days: number, hours = 0) =>
  new Date(now.getTime() + days * DAY + hours * 3_600_000)
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');

const event = (uid: string, lines: string[]) => [
  'BEGIN:VEVENT',
  `UID:${uid}@example.com`,
  'DTSTAMP:20260101T000000Z',
  ...lines,
  'END:VEVENT',
];

export function buildFeed(now: Date): string {
  const stated = localDay(now, 3);
  const practice = utc(now, 1, 1);
  const secondPractice = utc(now, 8, 1);
  const thirdPractice = utc(now, 15, 1);
  const lines = [
    'BEGIN:VCALENDAR',
    'PRODID:-//Test//Calendar//EN',
    'VERSION:2.0',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-TIMEZONE:America/Los_Angeles',
    'BEGIN:VTIMEZONE',
    'TZID:America/Los_Angeles',
    'BEGIN:DAYLIGHT',
    'TZOFFSETFROM:-0800',
    'TZOFFSETTO:-0700',
    'TZNAME:PDT',
    'DTSTART:19700308T020000',
    'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU',
    'END:DAYLIGHT',
    'BEGIN:STANDARD',
    'TZOFFSETFROM:-0700',
    'TZOFFSETTO:-0800',
    'TZNAME:PST',
    'DTSTART:19701101T020000',
    'RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU',
    'END:STANDARD',
    'END:VTIMEZONE',
    // Two weekly meetings at 7:30 PM Pacific, with everything a page must not show.
    ...event('stated', [
      `DTSTART;TZID=America/Los_Angeles:${stated}T193000`,
      `DTEND;TZID=America/Los_Angeles:${stated}T210000`,
      'RRULE:FREQ=WEEKLY;COUNT=2',
      'SUMMARY:Stated Meeting',
      'DESCRIPTION:Secret agenda',
      'LOCATION:Secret room',
      'ORGANIZER;CN=Secret Person:mailto:secret.person@example.com',
      'ATTENDEE;CN=Secret Person;PARTSTAT=ACCEPTED:mailto:secret.person@example.com',
      'CLASS:PUBLIC',
    ]),
    ...event('dark', [
      `DTSTART;VALUE=DATE:${localDay(now, 10)}`,
      `DTEND;VALUE=DATE:${localDay(now, 11)}`,
      'SUMMARY:Dark',
    ]),
    ...event('communication', [
      `DTSTART;VALUE=DATE:${localDay(now, 20)}`,
      `DTEND;VALUE=DATE:${localDay(now, 23)}`,
      'SUMMARY:Grand Lodge Annual Communication',
    ]),
    ...event('busy', [`DTSTART:${utc(now, 5)}`, `DTEND:${utc(now, 5, 1)}`, 'SUMMARY:Busy']),
    ...event('private', [
      `DTSTART:${utc(now, 6)}`,
      `DTEND:${utc(now, 6, 1)}`,
      'SUMMARY:Officers only',
      'CLASS:PRIVATE',
    ]),
    ...event('cancelled', [
      `DTSTART:${utc(now, 7)}`,
      `DTEND:${utc(now, 7, 1)}`,
      'SUMMARY:Cancelled dinner',
      'STATUS:CANCELLED',
    ]),
    // Weekly, four times: the second is skipped and the third is moved and renamed.
    ...event('practice', [
      `DTSTART:${practice}`,
      `DTEND:${utc(now, 1, 2)}`,
      'RRULE:FREQ=WEEKLY;COUNT=4',
      `EXDATE:${secondPractice}`,
      'SUMMARY:Degree practice',
    ]),
    ...event('practice', [
      `RECURRENCE-ID:${thirdPractice}`,
      `DTSTART:${utc(now, 15, 2)}`,
      `DTEND:${utc(now, 15, 3)}`,
      'SUMMARY:Degree practice (moved)',
    ]),
    // A long title, folded across lines, with an escaped comma.
    ...event('family', [
      `DTSTART:${utc(now, 12)}`,
      `DTEND:${utc(now, 12, 3)}`,
      'SUMMARY:Ladies\\, family and friends night at the lodge with dinner and a short ta',
      ' lk on the history of the building',
    ]),
    ...event('old', [
      `DTSTART:${utc(now, -400)}`,
      `DTEND:${utc(now, -400, 2)}`,
      'SUMMARY:Old dinner',
    ]),
    ...event('far', [`DTSTART:${utc(now, 300)}`, `DTEND:${utc(now, 300, 2)}`, 'SUMMARY:Far away']),
    'END:VCALENDAR',
  ];
  return `${lines.join('\r\n')}\r\n`;
}
