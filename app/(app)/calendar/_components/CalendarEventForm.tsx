'use client';

import { useState, useTransition, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

import { TerminalButton } from '@/components/mobiglas/TerminalButton';
import { TerminalInput } from '@/components/mobiglas/TerminalInput';
import { TerminalPanel } from '@/components/mobiglas/TerminalPanel';
import type { CalendarEventDepartmentOption } from '@/lib/departments/departmentService';

import { createCalendarEvent, updateCalendarEvent } from '../actions';

type EventVisibility = 'PUBLIC' | 'DEPARTMENT';

interface EditableCalendarEvent {
    id: string;
    title: string;
    description: string | null;
    visibility: EventVisibility;
    isAllDay: boolean;
    startAt: string | null;
    endAt: string | null;
    startDate: string | null;
    endDate: string | null;
    location: string | null;
    externalUrl: string | null;
    department: {
        id: string;
        name: string;
        color: string;
    };
}

interface CalendarEventFormProps {
    departments: CalendarEventDepartmentOption[];
    event?: EditableCalendarEvent;
    onSaved?: () => void;
    onCancel?: () => void;
}

function formatDateTimeLocal(value: string | null): string {
    if (!value) return '';

    const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Europe/Berlin',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
    }).formatToParts(new Date(value));

    const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));

    return `${values.year}-${values.month}-${values.day}T${values.hour}:${values.minute}`;
}

function formatInclusiveEndDate(value: string | null): string {
    if (!value) return '';

    const date = new Date(value);
    date.setUTCDate(date.getUTCDate() - 1);

    return date.toISOString().slice(0, 10);
}

export function CalendarEventForm({
    departments,
    event,
    onSaved,
    onCancel,
}: CalendarEventFormProps) {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();

    const [title, setTitle] = useState(event?.title ?? '');
    const [departmentId, setDepartmentId] = useState(
        event?.department.id ?? departments[0]?.id ?? ''
    );
    const [visibility, setVisibility] = useState<EventVisibility>(event?.visibility ?? 'PUBLIC');
    const [isAllDay, setIsAllDay] = useState(event?.isAllDay ?? false);
    const [startDate, setStartDate] = useState(event?.startDate?.slice(0, 10) ?? '');
    const [endDate, setEndDate] = useState(formatInclusiveEndDate(event?.endDate ?? null));
    const [startAt, setStartAt] = useState(formatDateTimeLocal(event?.startAt ?? null));
    const [endAt, setEndAt] = useState(formatDateTimeLocal(event?.endAt ?? null));
    const [location, setLocation] = useState(event?.location ?? '');
    const [externalUrl, setExternalUrl] = useState(event?.externalUrl ?? '');
    const [description, setDescription] = useState(event?.description ?? '');

    function handleSubmit(formEvent: FormEvent<HTMLFormElement>) {
        formEvent.preventDefault();

        startTransition(async () => {
            try {
                const input = {
                    title,
                    departmentId,
                    visibility,
                    isAllDay,
                    ...(isAllDay ? { startDate, endDate } : { startAt, endAt }),
                    location,
                    externalUrl,
                    description,
                };

                const result = event
                    ? await updateCalendarEvent(event.id, input)
                    : await createCalendarEvent(input);

                if (!result.success) {
                    toast.error(result.message);
                    return;
                }

                toast.success(result.message);
                onSaved?.();
                router.refresh();
            } catch {
                toast.error(
                    event
                        ? 'Der Termin konnte nicht aktualisiert werden.'
                        : 'Der Termin konnte nicht erstellt werden.'
                );
            }
        });
    }

    return (
        <TerminalPanel className="max-w-none">
            <div className="mb-5">
                <p className="eyebrow">
                    <span className="eyebrow-dot" />
                    Kalenderverwaltung
                </p>
                <h2 className="mt-2 text-lg font-semibold text-text">
                    {event ? 'Termin bearbeiten' : 'Neuen Termin erstellen'}
                </h2>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                    <TerminalInput
                        id="event-title"
                        label="Titel"
                        value={title}
                        onChange={(inputEvent) => setTitle(inputEvent.target.value)}
                        maxLength={100}
                        required
                        placeholder="z. B. Orga-Meeting"
                    />

                    <div>
                        <label htmlFor="event-department" className="label-terminal">
                            Abteilung
                        </label>
                        <select
                            id="event-department"
                            className="input-terminal w-full"
                            value={departmentId}
                            onChange={(inputEvent) => setDepartmentId(inputEvent.target.value)}
                            disabled={Boolean(event)}
                            required
                        >
                            {departments.map((department) => (
                                <option key={department.id} value={department.id}>
                                    {department.name}
                                </option>
                            ))}
                            {event &&
                                !departments.some(
                                    (department) => department.id === event.department.id
                                ) && (
                                    <option value={event.department.id}>
                                        {event.department.name}
                                    </option>
                                )}
                        </select>
                    </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                    <div>
                        <label htmlFor="event-visibility" className="label-terminal">
                            Sichtbarkeit
                        </label>
                        <select
                            id="event-visibility"
                            className="input-terminal w-full"
                            value={visibility}
                            onChange={(inputEvent) =>
                                setVisibility(inputEvent.target.value as EventVisibility)
                            }
                        >
                            <option value="PUBLIC">Öffentlich – gesamte Organisation</option>
                            <option value="DEPARTMENT">Nur Abteilungsmitglieder</option>
                        </select>
                    </div>

                    <label className="flex items-center gap-3 self-center text-sm text-text">
                        <input
                            type="checkbox"
                            checked={isAllDay}
                            onChange={(inputEvent) => setIsAllDay(inputEvent.target.checked)}
                            className="h-4 w-4 accent-cyan"
                        />
                        Ganztägiger Termin
                    </label>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                    {isAllDay ? (
                        <>
                            <TerminalInput
                                id="event-start-date"
                                label="Startdatum"
                                type="date"
                                value={startDate}
                                onChange={(inputEvent) => setStartDate(inputEvent.target.value)}
                                required
                            />
                            <TerminalInput
                                id="event-end-date"
                                label="Enddatum (einschließlich)"
                                type="date"
                                value={endDate}
                                onChange={(inputEvent) => setEndDate(inputEvent.target.value)}
                                min={startDate || undefined}
                                required
                            />
                        </>
                    ) : (
                        <>
                            <TerminalInput
                                id="event-start-at"
                                label="Beginn"
                                type="datetime-local"
                                value={startAt}
                                onChange={(inputEvent) => setStartAt(inputEvent.target.value)}
                                required
                            />
                            <TerminalInput
                                id="event-end-at"
                                label="Ende"
                                type="datetime-local"
                                value={endAt}
                                onChange={(inputEvent) => setEndAt(inputEvent.target.value)}
                                min={startAt || undefined}
                                required
                            />
                        </>
                    )}
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                    <TerminalInput
                        id="event-location"
                        label="Ort (optional)"
                        value={location}
                        onChange={(inputEvent) => setLocation(inputEvent.target.value)}
                        maxLength={150}
                        placeholder="z. B. Discord – Orga-Channel"
                    />
                    <TerminalInput
                        id="event-url"
                        label="Externer Link (optional)"
                        type="url"
                        value={externalUrl}
                        onChange={(inputEvent) => setExternalUrl(inputEvent.target.value)}
                        maxLength={2048}
                        placeholder="https://..."
                    />
                </div>

                <div>
                    <label htmlFor="event-description" className="label-terminal">
                        Beschreibung (optional)
                    </label>
                    <textarea
                        id="event-description"
                        className="input-terminal min-h-28 w-full resize-y"
                        value={description}
                        onChange={(inputEvent) => setDescription(inputEvent.target.value)}
                        maxLength={5000}
                        placeholder="Weitere Informationen zum Termin ..."
                    />
                </div>

                <div className="flex justify-end gap-3 border-t border-line pt-4">
                    <TerminalButton
                        type="button"
                        variant="secondary"
                        className="w-auto!"
                        onClick={onCancel}
                        disabled={isPending}
                    >
                        Abbrechen
                    </TerminalButton>

                    <TerminalButton
                        type="submit"
                        className="w-auto!"
                        disabled={isPending || !departmentId}
                    >
                        {isPending
                            ? 'Wird gespeichert ...'
                            : event
                              ? 'Änderungen speichern'
                              : 'Termin erstellen'}
                    </TerminalButton>
                </div>
            </form>
        </TerminalPanel>
    );
}
