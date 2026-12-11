import { describe, expect, it } from 'vitest';
import { endsAt, formatDate, formatTimeRange, recapped, upcoming } from '../../src/lib/event-time';

const at = (iso: string) => new Date(iso);

describe('event times', () => {
  it('shows dates and times in Burbank time, not UTC', () => {
    // 7 PM in Burbank in winter is 3 AM the next day in UTC.
    const event = { start: at('2027-01-15T19:00:00-08:00') };
    expect(formatDate(event.start)).toBe('Friday, January 15, 2027');
    expect(formatTimeRange(event)).toBe('7:00 PM');
  });

  it('follows daylight saving time', () => {
    const event = { start: at('2027-07-09T18:30:00-07:00'), end: at('2027-07-09T21:00:00-07:00') };
    expect(formatDate(event.start)).toBe('Friday, July 9, 2027');
    expect(formatTimeRange(event).replace(/\s/g, ' ')).toBe('6:30 – 9:00 PM');
  });

  it('treats an event with no end as over three hours after it starts', () => {
    expect(endsAt({ start: at('2027-01-15T19:00:00-08:00') }).toISOString()).toBe(
      '2027-01-16T06:00:00.000Z',
    );
  });

  it('keeps events until they are over, soonest first', () => {
    const now = at('2027-01-15T20:00:00-08:00');
    const tonight = { id: 'tonight', start: at('2027-01-15T19:00:00-08:00') };
    const lastWeek = { id: 'last-week', start: at('2027-01-08T19:00:00-08:00') };
    const nextMonth = { id: 'next-month', start: at('2027-02-12T19:00:00-08:00') };
    const ended = {
      id: 'ended',
      start: at('2027-01-15T17:00:00-08:00'),
      end: at('2027-01-15T19:30:00-08:00'),
    };
    expect(upcoming([nextMonth, lastWeek, ended, tonight], now).map((e) => e.id)).toEqual([
      'tonight',
      'next-month',
    ]);
  });

  it('lists past events that have a recap, newest first', () => {
    const now = at('2027-03-01T12:00:00-08:00');
    const older = { id: 'older', start: at('2027-01-08T19:00:00-08:00'), recap: 'A good night.' };
    const newer = { id: 'newer', start: at('2027-02-12T19:00:00-08:00'), recap: 'Another one.' };
    const noRecap = { id: 'no-recap', start: at('2027-02-20T19:00:00-08:00') };
    const tonight = { id: 'tonight', start: at('2027-03-01T11:00:00-08:00'), recap: 'Too soon.' };
    expect(recapped([older, noRecap, tonight, newer], now).map((e) => e.id)).toEqual([
      'newer',
      'older',
    ]);
  });
});
