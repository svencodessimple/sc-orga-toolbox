'use client';

import { CalendarEventStatus, CalendarEventVisibility } from '@/lib/generated/enums';

interface CalendarEventListItem {
    id: string;
    title: string;
    description: string | null;
    visibility: CalendarEventVisibility;
    status: CalendarEventStatus;
    isAllDay: boolean;
    startAt: string | null;
    endAt: string | null;
    startDate: string | null;
    endDate: string | null;
    location: string | null;
    externalUrl: string | null;
    department: {
        name: string;
        color: string;
    };
    createdBy: {
        name: string;
    };
}

interface CalendarEventListProps {
    events: CalendarEventListItem[];
}

function formatEventDate(event: CalendarEventListItem): string {
    if (event.isAllDay && event.startDate && event.endDate) {
        const start = new Date(event.startDate);
        const endExclusive = new Date(event.endDate);

        // Intern ist das Ende exklusiv; für die Anzeige ziehen wir
        // einen Kalendertag ab.
        endExclusive.setUTCDate(endExclusive.getUTCDate() - 1);

        const formatter = new Intl.DateTimeFormat('de-DE', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            timeZone: 'UTC',
        });

        if (start.getTime() === endExclusive.getTime()) {
            return formatter.format(start);
        }

        return `${formatter.format(start)} – ${formatter.format(endExclusive)}`;
    }

    if (!event.startAt || !event.endAt) {
        return 'Terminzeit nicht verfügbar';
    }

    const formatter = new Intl.DateTimeFormat('de-DE', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });

    return `${formatter.format(new Date(event.startAt))} – ${new Intl.DateTimeFormat('de-DE', {
        hour: '2-digit',
        minute: '2-digit',
    }).format(new Date(event.endAt))}`;
}

export function CalendarEventList({ events }: CalendarEventListProps) {
    if (events.length === 0) {
        return (
            <p className="py-8 text-center font-mono text-sm text-text-dim">
                Keine Termine in diesem Zeitraum.
            </p>
        );
    }

    return (
        <div className="space-y-3">
            {events.map((event) => (
                <article
                    key={event.id}
                    className={`border border-line bg-panel p-4 ${
                        event.status === CalendarEventStatus.CANCELLED ? 'opacity-50' : ''
                    }`}
                >
                    <div className="flex items-start gap-3">
                        <span
                            className="mt-1 h-10 w-1 shrink-0"
                            style={{ backgroundColor: event.department.color }}
                        />

                        <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                                <h2 className="font-display text-lg uppercase tracking-wide text-text">
                                    {event.title}
                                </h2>

                                {event.status === CalendarEventStatus.CANCELLED && (
                                    <span className="font-mono text-xs text-text-dim">
                                        Abgesagt
                                    </span>
                                )}
                            </div>

                            <p className="mt-1 font-mono text-xs text-text-dim">
                                {formatEventDate(event)}
                            </p>

                            <p className="mt-1 text-xs text-text-dim">
                                {event.department.name}
                                {' · '}
                                {event.visibility === CalendarEventVisibility.PUBLIC
                                    ? 'Öffentlich'
                                    : 'Abteilungsintern'}
                            </p>

                            {event.location && (
                                <p className="mt-2 text-sm text-text-dim">{event.location}</p>
                            )}

                            {event.description && (
                                <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-text">
                                    {event.description}
                                </p>
                            )}
                        </div>
                    </div>
                </article>
            ))}
        </div>
    );
}
