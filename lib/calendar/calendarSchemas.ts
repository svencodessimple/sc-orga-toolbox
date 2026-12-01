import { z } from 'zod';
import { CalendarEventVisibility } from '@/lib/generated/enums';
import { calendarLocalDateTimeToUtc } from '@/lib/calendar/calendarDateUtils';

const dateSchema = z.iso.date('Bitte ein gültiges Datum angeben.');

const dateTimeSchema = z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, 'Bitte eine gültige Uhrzeit angeben.')
    .refine((value) => {
        try {
            calendarLocalDateTimeToUtc(value);
            return true;
        } catch {
            return false;
        }
    }, 'Bitte eine gültige Uhrzeit angeben.');

export const createCalendarEventSchema = z
    .object({
        title: z.string().trim().min(1, 'Bitte einen Titel angeben.').max(100),
        description: z.string().trim().max(5000).optional(),
        departmentId: z.uuid('Bitte eine gültige Abteilung auswählen.'),
        visibility: z.nativeEnum(CalendarEventVisibility),
        isAllDay: z.boolean(),

        startDate: dateSchema.optional(),
        endDate: dateSchema.optional(),

        startAt: dateTimeSchema.optional(),
        endAt: dateTimeSchema.optional(),

        location: z.string().trim().max(150).optional(),
        externalUrl: z
            .string()
            .trim()
            .url('Bitte eine gültige URL angeben.')
            .max(2048)
            .or(z.literal(''))
            .optional(),
    })
    .superRefine((data, ctx) => {
        if (data.isAllDay) {
            if (!data.startDate || !data.endDate) {
                ctx.addIssue({
                    code: 'custom',
                    message: 'Bitte Start- und Enddatum angeben.',
                    path: ['startDate'],
                });
                return;
            }

            if (data.endDate <= data.startDate) {
                ctx.addIssue({
                    code: 'custom',
                    message: 'Das Enddatum muss nach dem Startdatum liegen.',
                    path: ['endDate'],
                });
            }

            return;
        }

        if (!data.startAt || !data.endAt) {
            ctx.addIssue({
                code: 'custom',
                message: 'Bitte Start- und Endzeit angeben.',
                path: ['startAt'],
            });
            return;
        }

        let startAt: Date;
        let endAt: Date;

        try {
            startAt = calendarLocalDateTimeToUtc(data.startAt);
            endAt = calendarLocalDateTimeToUtc(data.endAt);
        } catch {
            // Die Feldvalidierung meldet bereits ungültige Datums- oder Zeitwerte.
            return;
        }

        if (endAt.getTime() <= startAt.getTime()) {
            ctx.addIssue({
                code: 'custom',
                message: 'Das Ende muss nach dem Start liegen.',
                path: ['endAt'],
            });
        }
    });

export type CreateCalendarEventInput = z.infer<typeof createCalendarEventSchema>;
