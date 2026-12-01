import { requireModuleAccess } from '@/lib/auth/require-module-access';
import { getCalendarEvents } from '@/lib/calendar/calendarService';
import { getCalendarGridRange } from '@/lib/calendar/calendarDateUtils';
import { getDepartmentsForCalendarEventCreation } from '@/lib/departments/departmentService';
import { StatusLine } from '@/components/mobiglas/StatusLine';

import { CalendarEventModal } from './_components/CalendarEventModal';

interface CalendarPageProps {
    searchParams: Promise<{
        year?: string;
        month?: string;
    }>;
}

function getCurrentOrganizationMonth() {
    const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Europe/Berlin',
        year: 'numeric',
        month: '2-digit',
    }).formatToParts(new Date());

    const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));

    return {
        year: Number(values.year),
        month: Number(values.month),
    };
}

function getValidMonth(yearParam?: string, monthParam?: string): { year: number; month: number } {
    const currentMonth = getCurrentOrganizationMonth();

    const year = Number(yearParam);
    const month = Number(monthParam);

    if (
        !Number.isInteger(year) ||
        !Number.isInteger(month) ||
        year < 2000 ||
        year > 2100 ||
        month < 1 ||
        month > 12
    ) {
        return currentMonth;
    }

    return { year, month };
}

export default async function CalendarPage({ searchParams }: CalendarPageProps) {
    const session = await requireModuleAccess('calendar');

    const departments =
        session.user.status === 'ACTIVE'
            ? await getDepartmentsForCalendarEventCreation(session.user.id, session.user.role)
            : [];

    const params = await searchParams;
    const { year, month } = getValidMonth(params.year, params.month);

    const range = getCalendarGridRange(year, month);

    const events = await getCalendarEvents(session.user, range);

    const serializedEvents = events.map((event) => ({
        id: event.id,
        title: event.title,
        description: event.description,
        visibility: event.visibility,
        status: event.status,
        isAllDay: event.isAllDay,
        startAt: event.startAt?.toISOString() ?? null,
        endAt: event.endAt?.toISOString() ?? null,
        startDate: event.startDate?.toISOString() ?? null,
        endDate: event.endDate?.toISOString() ?? null,
        location: event.location,
        externalUrl: event.externalUrl,
        canManage: event.canManage,
        department: {
            id: event.department.id,
            name: event.department.name,
            color: event.department.color,
        },
    }));

    return (
        <div className="mx-auto max-w-7xl space-y-8">
            <section className="border-b border-line pb-8">
                <p className="eyebrow">
                    <span className="eyebrow-dot" />
                    Organization
                </p>

                <h1 className="mt-3 font-display text-3xl uppercase tracking-[0.06em] text-text md:text-4xl">
                    Organisationskalender
                </h1>

                <p className="mt-3 max-w-3xl text-sm leading-6 text-text-dim">
                    Termine und Veranstaltungen deiner Organisation.
                </p>
            </section>

            <section className="w-full min-w-0 border border-line bg-panel p-4 md:p-6">
                <StatusLine>{serializedEvents.length} Termine geladen</StatusLine>

                <div className="mt-5">
                    <CalendarEventModal
                        departments={departments}
                        year={year}
                        month={month}
                        events={serializedEvents}
                    />
                </div>
            </section>
        </div>
    );
}
