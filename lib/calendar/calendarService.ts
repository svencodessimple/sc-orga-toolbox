import 'server-only';

import { CalendarEventVisibility, Role, UserStatus } from '@/lib/generated/enums';
import { Prisma } from '@/lib/generated/client';
import { prisma } from '@/lib/prisma';

import type { CalendarUserContext } from './calendarPermissions';
import { canManageCalendarEvent } from './calendarPermissions';

interface CalendarDateRange {
    startAt: Date;
    endAt: Date;
    startDate: Date;
    endDate: Date;
}

export async function getCalendarEvents(user: CalendarUserContext, range: CalendarDateRange) {
    const isVerifiedGuest = user.status === UserStatus.VERIFIED && user.role === Role.GUEST;

    const isActiveMember = user.status === UserStatus.ACTIVE && user.role === Role.MEMBER;

    const isActiveAdmin = user.status === UserStatus.ACTIVE && user.role === Role.ADMIN;

    if (!isVerifiedGuest && !isActiveMember && !isActiveAdmin) {
        return [];
    }

    let visibilityFilter: Prisma.CalendarEventWhereInput = {};

    if (isVerifiedGuest) {
        visibilityFilter = {
            visibility: CalendarEventVisibility.PUBLIC,
            department: {
                is: { archivedAt: null },
            },
        };
    }

    if (isActiveMember) {
        visibilityFilter = {
            department: {
                is: { archivedAt: null },
            },
            OR: [
                { visibility: CalendarEventVisibility.PUBLIC },
                {
                    visibility: CalendarEventVisibility.DEPARTMENT,
                    department: {
                        is: {
                            archivedAt: null,
                            memberships: {
                                some: { userId: user.id },
                            },
                        },
                    },
                },
            ],
        };
    }

    const dateFilter: Prisma.CalendarEventWhereInput = {
        OR: [
            {
                isAllDay: true,
                startDate: { lt: range.endDate },
                endDate: { gt: range.startDate },
            },
            {
                isAllDay: false,
                startAt: { lt: range.endAt },
                endAt: { gt: range.startAt },
            },
        ],
    };

    const events = await prisma.calendarEvent.findMany({
        where: {
            AND: [visibilityFilter, dateFilter],
        },
        include: {
            department: {
                select: {
                    id: true,
                    name: true,
                    color: true,
                    archivedAt: true,
                    memberships: {
                        where: { userId: user.id },
                        select: { role: true },
                    },
                },
            },
            createdBy: {
                select: {
                    id: true,
                    sc_handle: true,
                },
            },
        },
    });

    return events
        .sort((a, b) => {
            const aStart = a.isAllDay ? a.startDate : a.startAt;
            const bStart = b.isAllDay ? b.startDate : b.startAt;

            return (aStart?.getTime() ?? 0) - (bStart?.getTime() ?? 0);
        })
        .map((event) => ({
            ...event,
            canManage: canManageCalendarEvent(user, {
                createdById: event.createdById,
                visibility: event.visibility,
                departmentArchivedAt: event.department.archivedAt,
                departmentRole: event.department.memberships[0]?.role ?? null,
            }),
        }));
}
