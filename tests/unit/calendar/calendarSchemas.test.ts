import { describe, expect, it } from 'vitest';

import { CalendarEventVisibility } from '@/lib/generated/enums';
import { createCalendarEventSchema } from '@/lib/calendar/calendarSchemas';

const validAllDayEvent = {
    title: 'Orga-Meeting',
    departmentId: '123e4567-e89b-42d3-a456-426614174000',
    visibility: CalendarEventVisibility.PUBLIC,
    isAllDay: true,
    startDate: '2026-12-01',
    endDate: '2026-12-02',
};

const validTimedEvent = {
    title: 'Orga-Meeting',
    departmentId: '123e4567-e89b-42d3-a456-426614174000',
    visibility: CalendarEventVisibility.DEPARTMENT,
    isAllDay: false,
    startAt: '2026-12-01T10:00',
    endAt: '2026-12-01T11:00',
};

describe('createCalendarEventSchema', () => {
    describe('valid events', () => {
        it('accepts a valid all-day event', () => {
            expect(createCalendarEventSchema.safeParse(validAllDayEvent).success).toBe(true);
        });

        it('accepts a valid timed event', () => {
            expect(createCalendarEventSchema.safeParse(validTimedEvent).success).toBe(true);
        });

        it('trims title and optional text fields', () => {
            const result = createCalendarEventSchema.safeParse({
                ...validAllDayEvent,
                title: '  Meeting  ',
                description: '  Beschreibung  ',
                location: '  Gelsenkirchen  ',
            });

            expect(result.success).toBe(true);

            if (result.success) {
                expect(result.data.title).toBe('Meeting');
                expect(result.data.description).toBe('Beschreibung');
                expect(result.data.location).toBe('Gelsenkirchen');
            }
        });

        it('accepts an empty external URL', () => {
            expect(
                createCalendarEventSchema.safeParse({
                    ...validAllDayEvent,
                    externalUrl: '',
                }).success
            ).toBe(true);
        });

        it('accepts a valid external URL', () => {
            expect(
                createCalendarEventSchema.safeParse({
                    ...validAllDayEvent,
                    externalUrl: 'https://example.com',
                }).success
            ).toBe(true);
        });
    });

    describe('required fields', () => {
        it('rejects an empty title', () => {
            expect(
                createCalendarEventSchema.safeParse({
                    ...validAllDayEvent,
                    title: '   ',
                }).success
            ).toBe(false);
        });

        it('rejects a missing department ID', () => {
            const event = { ...validAllDayEvent, departmentId: undefined };

            expect(createCalendarEventSchema.safeParse(event).success).toBe(false);
        });

        it('rejects an invalid department ID', () => {
            expect(
                createCalendarEventSchema.safeParse({
                    ...validAllDayEvent,
                    departmentId: 'invalid',
                }).success
            ).toBe(false);
        });

        it('requires start and end dates for all-day events', () => {
            expect(
                createCalendarEventSchema.safeParse({
                    ...validAllDayEvent,
                    startDate: undefined,
                    endDate: undefined,
                }).success
            ).toBe(false);
        });

        it('requires start and end times for timed events', () => {
            expect(
                createCalendarEventSchema.safeParse({
                    ...validTimedEvent,
                    startAt: undefined,
                    endAt: undefined,
                }).success
            ).toBe(false);
        });
    });

    describe('date and time validation', () => {
        it('rejects an end date before the start date', () => {
            expect(
                createCalendarEventSchema.safeParse({
                    ...validAllDayEvent,
                    endDate: '2026-11-30',
                }).success
            ).toBe(false);
        });

        it('rejects an end date equal to the start date', () => {
            expect(
                createCalendarEventSchema.safeParse({
                    ...validAllDayEvent,
                    endDate: validAllDayEvent.startDate,
                }).success
            ).toBe(false);
        });

        it('rejects an end time before the start time', () => {
            expect(
                createCalendarEventSchema.safeParse({
                    ...validTimedEvent,
                    endAt: '2026-12-01T09:00',
                }).success
            ).toBe(false);
        });

        it('rejects an end time equal to the start time', () => {
            expect(
                createCalendarEventSchema.safeParse({
                    ...validTimedEvent,
                    endAt: validTimedEvent.startAt,
                }).success
            ).toBe(false);
        });

        it('rejects an invalid calendar date in a timed event', () => {
            expect(
                createCalendarEventSchema.safeParse({
                    ...validTimedEvent,
                    startAt: '2026-02-31T10:00',
                }).success
            ).toBe(false);
        });

        it('rejects an invalid time in a timed event', () => {
            expect(
                createCalendarEventSchema.safeParse({
                    ...validTimedEvent,
                    startAt: '2026-12-01T25:00',
                }).success
            ).toBe(false);
        });

        it('rejects a nonexistent local time during the DST transition', () => {
            expect(
                createCalendarEventSchema.safeParse({
                    ...validTimedEvent,
                    startAt: '2026-03-29T02:30',
                    endAt: '2026-03-29T04:00',
                }).success
            ).toBe(false);
        });
    });

    describe('field limits', () => {
        it('rejects titles longer than 100 characters', () => {
            expect(
                createCalendarEventSchema.safeParse({
                    ...validAllDayEvent,
                    title: 'a'.repeat(101),
                }).success
            ).toBe(false);
        });

        it('rejects descriptions longer than 5000 characters', () => {
            expect(
                createCalendarEventSchema.safeParse({
                    ...validAllDayEvent,
                    description: 'a'.repeat(5001),
                }).success
            ).toBe(false);
        });

        it('rejects locations longer than 150 characters', () => {
            expect(
                createCalendarEventSchema.safeParse({
                    ...validAllDayEvent,
                    location: 'a'.repeat(151),
                }).success
            ).toBe(false);
        });

        it('rejects invalid external URLs', () => {
            expect(
                createCalendarEventSchema.safeParse({
                    ...validAllDayEvent,
                    externalUrl: 'not-a-url',
                }).success
            ).toBe(false);
        });
    });
});
