'use server';

import { revalidatePath } from 'next/cache';

import { requireAppSession } from '@/lib/auth/require-session';
import { prisma } from '@/lib/prisma';
import { canCreateCalendarEvent, canManageCalendarEvent } from '@/lib/calendar/calendarPermissions';
import { createCalendarEventSchema } from '@/lib/calendar/calendarSchemas';
import { Role, UserStatus, CalendarEventStatus } from '@/lib/generated/enums';
import { calendarLocalDateTimeToUtc } from '@/lib/calendar/calendarDateUtils';

export interface CalendarActionResult {
    success: boolean;
    message: string;
}

export async function createCalendarEvent(input: unknown): Promise<CalendarActionResult> {
    const session = await requireAppSession();

    if (
        session.user.status !== UserStatus.ACTIVE ||
        (session.user.role !== Role.MEMBER && session.user.role !== Role.ADMIN)
    ) {
        return {
            success: false,
            message: 'Du darfst keine Termine erstellen.',
        };
    }

    const validation = createCalendarEventSchema.safeParse(input);

    if (!validation.success) {
        return {
            success: false,
            message: validation.error.issues[0]?.message ?? 'Die Termineingaben sind ungültig.',
        };
    }

    const data = validation.data;

    try {
        const department = await prisma.department.findUnique({
            where: {
                id: data.departmentId,
            },
            select: {
                archivedAt: true,
                memberships: {
                    where: {
                        userId: session.user.id,
                    },
                    select: {
                        role: true,
                    },
                },
            },
        });

        if (!department) {
            return {
                success: false,
                message: 'Die Abteilung wurde nicht gefunden.',
            };
        }

        const canCreate = canCreateCalendarEvent(
            {
                id: session.user.id,
                role: session.user.role,
                status: session.user.status,
            },
            {
                archivedAt: department.archivedAt,
                role: department.memberships[0]?.role ?? null,
            }
        );

        if (!canCreate) {
            return {
                success: false,
                message: 'Du hast keine Berechtigung, in dieser Abteilung Termine zu erstellen.',
            };
        }

        let startDate: Date | null = null;
        let endDate: Date | null = null;
        let startAt: Date | null = null;
        let endAt: Date | null = null;

        try {
            if (data.isAllDay) {
                startDate = new Date(`${data.startDate}T00:00:00.000Z`);

                // Das Formular-Enddatum ist inklusiv, die DB-Grenze exklusiv.
                endDate = new Date(`${data.endDate}T00:00:00.000Z`);
                endDate.setUTCDate(endDate.getUTCDate() + 1);
            } else {
                startAt = calendarLocalDateTimeToUtc(data.startAt!);
                endAt = calendarLocalDateTimeToUtc(data.endAt!);
            }
        } catch (error) {
            return {
                success: false,
                message:
                    error instanceof Error ? error.message : 'Datum oder Uhrzeit ist ungültig.',
            };
        }

        await prisma.calendarEvent.create({
            data: {
                title: data.title,
                description: data.description || null,
                visibility: data.visibility,
                isAllDay: data.isAllDay,
                startDate,
                endDate,
                startAt,
                endAt,
                location: data.location || null,
                externalUrl: data.externalUrl || null,
                departmentId: data.departmentId,
                createdById: session.user.id,
            },
        });

        revalidatePath('/calendar');

        return {
            success: true,
            message: 'Termin erfolgreich erstellt.',
        };
    } catch (error) {
        console.error('Kalendertermin konnte nicht erstellt werden.', error);

        return {
            success: false,
            message: 'Der Termin konnte nicht erstellt werden.',
        };
    }
}

export async function updateCalendarEvent(
    eventId: string,
    input: unknown
): Promise<CalendarActionResult> {
    try {
        const session = await requireAppSession();

        if (session.user.status !== UserStatus.ACTIVE) {
            return {
                success: false,
                message: 'Du darfst keine Termine bearbeiten.',
            };
        }

        const parsed = createCalendarEventSchema.safeParse(input);

        if (!parsed.success) {
            return {
                success: false,
                message: 'Die eingegebenen Termindaten sind ungültig.',
            };
        }

        const existingEvent = await prisma.calendarEvent.findUnique({
            where: { id: eventId },
            include: {
                department: {
                    select: {
                        id: true,
                        archivedAt: true,
                        memberships: {
                            where: { userId: session.user.id },
                            select: { role: true },
                        },
                    },
                },
            },
        });

        if (!existingEvent) {
            return {
                success: false,
                message: 'Der Termin wurde nicht gefunden.',
            };
        }

        const canManage = canManageCalendarEvent(session.user, {
            createdById: existingEvent.createdById,
            visibility: existingEvent.visibility,
            departmentArchivedAt: existingEvent.department.archivedAt,
            departmentRole: existingEvent.department.memberships[0]?.role ?? null,
        });

        if (!canManage) {
            return {
                success: false,
                message: 'Du darfst diesen Termin nicht bearbeiten.',
            };
        }

        if (parsed.data.departmentId !== existingEvent.departmentId) {
            return {
                success: false,
                message: 'Die Abteilung eines bestehenden Termins kann nicht geändert werden.',
            };
        }

        const data = parsed.data;

        const dateFields = data.isAllDay
            ? {
                  startAt: null,
                  endAt: null,
                  startDate: new Date(`${data.startDate}T00:00:00.000Z`),
                  endDate: (() => {
                      const endDate = new Date(`${data.endDate}T00:00:00.000Z`);
                      endDate.setUTCDate(endDate.getUTCDate() + 1);
                      return endDate;
                  })(),
              }
            : {
                  startAt: calendarLocalDateTimeToUtc(data.startAt!),
                  endAt: calendarLocalDateTimeToUtc(data.endAt!),
                  startDate: null,
                  endDate: null,
              };

        await prisma.calendarEvent.update({
            where: { id: eventId },
            data: {
                title: data.title,
                description: data.description || null,
                visibility: data.visibility,
                isAllDay: data.isAllDay,
                ...dateFields,
                location: data.location || null,
                externalUrl: data.externalUrl || null,
            },
        });

        revalidatePath('/calendar');

        return {
            success: true,
            message: 'Termin erfolgreich aktualisiert.',
        };
    } catch {
        return {
            success: false,
            message: 'Der Termin konnte nicht aktualisiert werden.',
        };
    }
}

export async function setCalendarEventCancellation(
    eventId: string,
    cancelled: boolean
): Promise<CalendarActionResult> {
    try {
        const session = await requireAppSession();

        if (session.user.status !== UserStatus.ACTIVE) {
            return {
                success: false,
                message: 'Du darfst den Terminstatus nicht ändern.',
            };
        }

        const existingEvent = await prisma.calendarEvent.findUnique({
            where: { id: eventId },
            include: {
                department: {
                    select: {
                        archivedAt: true,
                        memberships: {
                            where: { userId: session.user.id },
                            select: { role: true },
                        },
                    },
                },
            },
        });

        if (!existingEvent) {
            return { success: false, message: 'Der Termin wurde nicht gefunden.' };
        }

        const canManage = canManageCalendarEvent(session.user, {
            createdById: existingEvent.createdById,
            visibility: existingEvent.visibility,
            departmentArchivedAt: existingEvent.department.archivedAt,
            departmentRole: existingEvent.department.memberships[0]?.role ?? null,
        });

        if (!canManage) {
            return { success: false, message: 'Du darfst diesen Termin nicht verwalten.' };
        }

        await prisma.calendarEvent.update({
            where: { id: eventId },
            data: {
                status: cancelled ? CalendarEventStatus.CANCELLED : CalendarEventStatus.SCHEDULED,
            },
        });

        revalidatePath('/calendar');

        return {
            success: true,
            message: cancelled ? 'Termin wurde abgesagt.' : 'Absage wurde zurückgenommen.',
        };
    } catch (error) {
        console.error('Terminstatus konnte nicht geändert werden.', error);

        return {
            success: false,
            message: 'Der Terminstatus konnte nicht geändert werden.',
        };
    }
}

export async function deleteCalendarEvent(eventId: string): Promise<CalendarActionResult> {
    try {
        const session = await requireAppSession();

        if (session.user.status !== UserStatus.ACTIVE) {
            return {
                success: false,
                message: 'Du darfst keine Termine löschen.',
            };
        }

        const existingEvent = await prisma.calendarEvent.findUnique({
            where: { id: eventId },
            include: {
                department: {
                    select: {
                        archivedAt: true,
                        memberships: {
                            where: { userId: session.user.id },
                            select: { role: true },
                        },
                    },
                },
            },
        });

        if (!existingEvent) {
            return {
                success: false,
                message: 'Der Termin wurde nicht gefunden.',
            };
        }

        const canManage = canManageCalendarEvent(session.user, {
            createdById: existingEvent.createdById,
            visibility: existingEvent.visibility,
            departmentArchivedAt: existingEvent.department.archivedAt,
            departmentRole: existingEvent.department.memberships[0]?.role ?? null,
        });

        if (!canManage) {
            return {
                success: false,
                message: 'Du darfst diesen Termin nicht löschen.',
            };
        }

        await prisma.calendarEvent.delete({
            where: { id: eventId },
        });

        revalidatePath('/calendar');

        return {
            success: true,
            message: 'Termin erfolgreich gelöscht.',
        };
    } catch (error) {
        console.error('Kalendertermin konnte nicht gelöscht werden.', error);

        return {
            success: false,
            message: 'Der Termin konnte nicht gelöscht werden.',
        };
    }
}
