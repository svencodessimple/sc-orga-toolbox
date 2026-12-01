'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { CalendarEventStatus } from '@/lib/generated/enums';

export interface CalendarEvent {
    id: string;
    title: string;
    description: string | null;
    visibility: 'PUBLIC' | 'DEPARTMENT';
    status: CalendarEventStatus;
    isAllDay: boolean;
    startAt: string | null;
    endAt: string | null;
    startDate: string | null;
    endDate: string | null;
    location: string | null;
    externalUrl: string | null;
    canManage: boolean;
    department: {
        id: string;
        name: string;
        color: string;
    };
}

interface CalendarMonthViewProps {
    year: number;
    month: number;
    events: CalendarEvent[];
    onEventClick: (event: CalendarEvent) => void;
}

interface CalendarDay {
    dateKey: string;
    day: number;
    isCurrentMonth: boolean;
}

interface EventSegment {
    event: CalendarEvent;
    startColumn: number;
    endColumn: number;
    lane: number;
    isFirstSegment: boolean;
    isLastSegment: boolean;
    isFirstDay: boolean;
    isLastDay: boolean;
}

interface CalendarWeek {
    days: CalendarDay[];
    segments: EventSegment[];
    laneCount: number;
}

const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const TIMEZONE = 'Europe/Berlin';

function formatDateKey(date: Date): string {
    return [
        date.getUTCFullYear(),
        String(date.getUTCMonth() + 1).padStart(2, '0'),
        String(date.getUTCDate()).padStart(2, '0'),
    ].join('-');
}

function getLocalDateKey(value: string): string {
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: TIMEZONE,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).formatToParts(new Date(value));

    const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));

    return `${values.year}-${values.month}-${values.day}`;
}

function addDays(dateKey: string, days: number): string {
    const date = new Date(`${dateKey}T00:00:00.000Z`);
    date.setUTCDate(date.getUTCDate() + days);
    return formatDateKey(date);
}

function getEventRange(event: CalendarEvent): { start: string; end: string } | null {
    if (event.isAllDay) {
        if (!event.startDate || !event.endDate) return null;

        return {
            start: event.startDate.slice(0, 10),
            end: addDays(event.endDate.slice(0, 10), -1),
        };
    }

    if (!event.startAt || !event.endAt) return null;

    const start = getLocalDateKey(event.startAt);
    const endInstant = new Date(event.endAt);

    // Das Ende ist exklusiv: Bei Mitternacht zählt der Endtag nicht mehr.
    endInstant.setTime(endInstant.getTime() - 1);

    return {
        start,
        end: getLocalDateKey(endInstant.toISOString()),
    };
}

function formatTime(value: string | null): string {
    if (!value) return '';

    return new Intl.DateTimeFormat('de-DE', {
        timeZone: TIMEZONE,
        hour: '2-digit',
        minute: '2-digit',
    }).format(new Date(value));
}

function getMonthLabel(year: number, month: number): string {
    return new Intl.DateTimeFormat('de-DE', {
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
    }).format(new Date(Date.UTC(year, month - 1, 1)));
}

function getMonthHref(year: number, month: number): string {
    return `/calendar?year=${year}&month=${month}`;
}

function getEventLabel(segment: EventSegment): string {
    const { event, isFirstDay, isLastDay } = segment;

    if (event.isAllDay) {
        return isFirstDay ? `Ganztägig · ${event.title}` : event.title;
    }

    const startTime = isFirstDay ? formatTime(event.startAt) : '';
    const endTime = isLastDay ? formatTime(event.endAt) : '';

    if (startTime && endTime) {
        return `${startTime}–${endTime} ${event.title}`;
    }

    if (startTime) return `${startTime} ${event.title}`;
    if (endTime) return `${endTime} ${event.title}`;

    return event.title;
}

function createWeeks(cells: CalendarDay[], events: CalendarEvent[]): CalendarWeek[] {
    const weeks: CalendarWeek[] = [];

    for (let weekIndex = 0; weekIndex < cells.length / 7; weekIndex++) {
        const days = cells.slice(weekIndex * 7, weekIndex * 7 + 7);
        const weekStart = days[0].dateKey;
        const weekEnd = days[6].dateKey;

        const candidates = events.flatMap((event) => {
            const range = getEventRange(event);

            if (!range || range.end < weekStart || range.start > weekEnd) {
                return [];
            }

            const startColumn = Math.max(
                0,
                days.findIndex((day) => day.dateKey === range.start)
            );

            const endColumn = Math.min(
                6,
                days.findIndex((day) => day.dateKey === range.end) === -1
                    ? 6
                    : days.findIndex((day) => day.dateKey === range.end)
            );

            return [
                {
                    event,
                    range,
                    startColumn,
                    endColumn,
                    isFirstSegment: range.start >= weekStart,
                    isLastSegment: range.end <= weekEnd,
                },
            ];
        });

        candidates.sort((a, b) => {
            if (a.startColumn !== b.startColumn) {
                return a.startColumn - b.startColumn;
            }

            return b.endColumn - a.endColumn;
        });

        const laneEndColumns: number[] = [];

        const segments = candidates.map((candidate) => {
            let lane = laneEndColumns.findIndex((endColumn) => endColumn < candidate.startColumn);

            if (lane === -1) {
                lane = laneEndColumns.length;
                laneEndColumns.push(candidate.endColumn);
            } else {
                laneEndColumns[lane] = candidate.endColumn;
            }

            return {
                event: candidate.event,
                startColumn: candidate.startColumn,
                endColumn: candidate.endColumn,
                lane,
                isFirstSegment: candidate.isFirstSegment,
                isLastSegment: candidate.isLastSegment,
                isFirstDay: candidate.range.start >= weekStart,
                isLastDay: candidate.range.end <= weekEnd,
            };
        });

        weeks.push({
            days,
            segments,
            laneCount: laneEndColumns.length,
        });
    }

    return weeks;
}

export function CalendarMonthView({ year, month, events, onEventClick }: CalendarMonthViewProps) {
    const cells = useMemo(() => {
        const firstDay = new Date(Date.UTC(year, month - 1, 1));
        const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
        const offset = (firstDay.getUTCDay() + 6) % 7;
        const totalCells = Math.ceil((offset + daysInMonth) / 7) * 7;
        const gridStart = new Date(Date.UTC(year, month - 1, 1 - offset));

        return Array.from({ length: totalCells }, (_, index) => {
            const date = new Date(gridStart);
            date.setUTCDate(gridStart.getUTCDate() + index);

            return {
                dateKey: formatDateKey(date),
                day: date.getUTCDate(),
                isCurrentMonth: date.getUTCMonth() === month - 1,
            };
        });
    }, [year, month]);

    const weeks = useMemo(() => createWeeks(cells, events), [cells, events]);

    const previous = new Date(Date.UTC(year, month - 2, 1));
    const next = new Date(Date.UTC(year, month, 1));

    const today = getLocalDateKey(new Date().toISOString());

    return (
        <div className="w-full min-w-0 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1">
                        <Link
                            href={getMonthHref(
                                previous.getUTCFullYear(),
                                previous.getUTCMonth() + 1
                            )}
                            className="flex h-9 w-9 items-center justify-center border border-line bg-panel-alt font-mono text-lg text-text-dim transition-colors hover:border-cyan hover:text-cyan focus-visible:outline-2 focus-visible:outline-cyan"
                            aria-label="Vorheriger Monat"
                        >
                            ‹
                        </Link>

                        <Link
                            href={getMonthHref(next.getUTCFullYear(), next.getUTCMonth() + 1)}
                            className="flex h-9 w-9 items-center justify-center border border-line bg-panel-alt font-mono text-lg text-text-dim transition-colors hover:border-cyan hover:text-cyan focus-visible:outline-2 focus-visible:outline-cyan"
                            aria-label="Nächster Monat"
                        >
                            ›
                        </Link>
                    </div>

                    <h2 className="min-w-40 font-display text-xl uppercase tracking-wider text-text">
                        {getMonthLabel(year, month)}
                    </h2>
                </div>

                <Link
                    href={getMonthHref(Number(today.slice(0, 4)), Number(today.slice(5, 7)))}
                    className="flex h-9 items-center gap-2 border border-cyan-dim bg-panel-alt px-4 font-mono text-xs uppercase tracking-wider text-cyan transition-all hover:border-cyan hover:shadow-glow focus-visible:outline-2 focus-visible:outline-cyan"
                >
                    <span aria-hidden="true">⌖</span>
                    Heute
                </Link>
            </div>

            <div>
                <div className="grid grid-cols-7 border-l border-t border-line">
                    {WEEKDAYS.map((day) => (
                        <div
                            key={day}
                            className="border-b border-r border-line bg-panel px-2 py-3 text-center font-mono text-xs uppercase text-text-dim"
                        >
                            {day}
                        </div>
                    ))}
                </div>

                <div className="border-l border-line">
                    {weeks.map((week, weekIndex) => (
                        <div
                            key={week.days[0].dateKey}
                            className="grid grid-cols-7 border-b border-line"
                        >
                            {week.days.map((day) => (
                                <div
                                    key={day.dateKey}
                                    className={`min-h-24 min-w-0 border-r border-line p-2 ${
                                        day.dateKey === today ? 'bg-cyan/5' : 'bg-panel/40'
                                    } ${!day.isCurrentMonth ? 'opacity-40' : ''}`}
                                >
                                    <div
                                        className={`font-mono text-xs ${
                                            day.dateKey === today ? 'text-cyan' : 'text-text-dim'
                                        }`}
                                    >
                                        {day.day}
                                    </div>
                                </div>
                            ))}

                            <div
                                className="col-span-7 grid grid-cols-7 gap-y-1 px-0 pb-2"
                                style={{
                                    gridTemplateRows: `repeat(${Math.max(week.laneCount, 1)}, 22px)`,
                                    marginTop: '-72px',
                                }}
                            >
                                {week.segments.map((segment) => {
                                    const { event } = segment;

                                    return (
                                        <button
                                            key={`${event.id}-${weekIndex}`}
                                            type="button"
                                            title={`${event.title} · ${event.department.name} · Details anzeigen`}
                                            aria-label={`${getEventLabel(segment)} · ${event.department.name}`}
                                            className={`z-10 min-w-0 truncate border-y border-l px-1 text-left font-mono text-[10px] leading-5 text-text hover:brightness-125 focus-visible:outline-1 focus-visible:outline-cyan ${
                                                segment.isFirstSegment ? 'rounded-l-sm' : ''
                                            } ${segment.isLastSegment ? 'border-r rounded-r-sm' : ''} ${
                                                event.status === CalendarEventStatus.CANCELLED
                                                    ? 'opacity-50 line-through'
                                                    : ''
                                            }`}
                                            style={{
                                                gridColumn: `${segment.startColumn + 1} / ${segment.endColumn + 2}`,
                                                gridRow: segment.lane + 1,
                                                borderColor: event.department.color,
                                                backgroundColor: `${event.department.color}30`,
                                            }}
                                            onClick={() => onEventClick(event)}
                                        >
                                            {getEventLabel(segment)}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
