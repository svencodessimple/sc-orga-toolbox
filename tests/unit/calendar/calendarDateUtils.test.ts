import { describe, expect, it } from 'vitest';

import {
    calendarLocalDateTimeToUtc,
    getCalendarGridRange,
    getCalendarMonthRange,
} from '@/lib/calendar/calendarDateUtils';

describe('calendarLocalDateTimeToUtc', () => {
    it('converts a winter date from Berlin time to UTC', () => {
        expect(calendarLocalDateTimeToUtc('2026-01-15T12:00').toISOString()).toBe(
            '2026-01-15T11:00:00.000Z'
        );
    });

    it('converts a summer date from Berlin time to UTC', () => {
        expect(calendarLocalDateTimeToUtc('2026-07-15T12:00').toISOString()).toBe(
            '2026-07-15T10:00:00.000Z'
        );
    });

    it('handles the leap day in a leap year', () => {
        expect(calendarLocalDateTimeToUtc('2024-02-29T12:00').toISOString()).toBe(
            '2024-02-29T11:00:00.000Z'
        );
    });

    it.each([
        '2026-02-30T12:00',
        '2026-13-01T12:00',
        '2026-01-01T24:00',
        '2026-01-01T12:60',
        'invalid',
        '2026-01-01',
        '2026-01-01T12:00:00',
    ])('rejects invalid input: %s', (value) => {
        expect(() => calendarLocalDateTimeToUtc(value)).toThrow(
            'Ungültiges Datum oder Uhrzeitformat.'
        );
    });

    it('rejects a local time that does not exist when daylight saving time begins', () => {
        expect(() => calendarLocalDateTimeToUtc('2026-03-29T02:30')).toThrow(
            'Diese Uhrzeit existiert aufgrund der Zeitumstellung nicht.'
        );
    });

    it('uses the second occurrence of a duplicated local time when daylight saving time ends', () => {
        expect(calendarLocalDateTimeToUtc('2026-10-25T02:30').toISOString()).toBe(
            '2026-10-25T01:30:00.000Z'
        );
    });
});

describe('getCalendarMonthRange', () => {
    it('returns the correct UTC and date boundaries for a winter month', () => {
        const range = getCalendarMonthRange(2026, 1);

        expect(range.startAt.toISOString()).toBe('2025-12-31T23:00:00.000Z');
        expect(range.endAt.toISOString()).toBe('2026-01-31T23:00:00.000Z');
        expect(range.startDate.toISOString()).toBe('2026-01-01T00:00:00.000Z');
        expect(range.endDate.toISOString()).toBe('2026-02-01T00:00:00.000Z');
    });

    it('returns the correct UTC boundaries for a summer month', () => {
        const range = getCalendarMonthRange(2026, 7);

        expect(range.startAt.toISOString()).toBe('2026-06-30T22:00:00.000Z');
        expect(range.endAt.toISOString()).toBe('2026-07-31T22:00:00.000Z');
    });

    it('handles the daylight saving time change within a month', () => {
        const range = getCalendarMonthRange(2026, 3);

        expect(range.startAt.toISOString()).toBe('2026-02-28T23:00:00.000Z');
        expect(range.endAt.toISOString()).toBe('2026-03-31T22:00:00.000Z');
    });

    it('handles the transition from December to January', () => {
        const range = getCalendarMonthRange(2026, 12);

        expect(range.startDate.toISOString()).toBe('2026-12-01T00:00:00.000Z');
        expect(range.endDate.toISOString()).toBe('2027-01-01T00:00:00.000Z');
    });
});

describe('getCalendarGridRange', () => {
    it('returns complete calendar weeks starting on Monday', () => {
        const range = getCalendarGridRange(2026, 1);

        expect(range.startDate.toISOString()).toBe('2025-12-29T00:00:00.000Z');
        expect(range.endDate.toISOString()).toBe('2026-02-02T00:00:00.000Z');
    });

    it('returns the corresponding UTC boundaries for the calendar grid', () => {
        const range = getCalendarGridRange(2026, 1);

        expect(range.startAt.toISOString()).toBe('2025-12-28T23:00:00.000Z');
        expect(range.endAt.toISOString()).toBe('2026-02-01T23:00:00.000Z');
    });

    it('returns five complete weeks for February 2026', () => {
        const range = getCalendarGridRange(2026, 2);

        expect(range.startDate.toISOString()).toBe('2026-01-26T00:00:00.000Z');
        expect(range.endDate.toISOString()).toBe('2026-03-02T00:00:00.000Z');
    });
});
