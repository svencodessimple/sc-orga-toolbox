'use client';

import { useState } from 'react';
import { toast } from 'sonner';

import { ConfirmationModal } from '@/components/mobiglas/ConfirmationModal';
import { TerminalButton } from '@/components/mobiglas/TerminalButton';
import { TerminalPanel } from '@/components/mobiglas/TerminalPanel';
import { deleteCalendarEvent, setCalendarEventCancellation } from '../actions';
import type { CalendarEventStatus } from '@/lib/generated/enums';

import type { CalendarEvent } from './CalendarMonthView';

interface CalendarEventDetailsProps {
    event: CalendarEvent;
    onEdit: () => void;
    onClose: () => void;
    onDeleted: () => void;
    onStatusChanged: (status: CalendarEventStatus) => void;
}

function formatDate(value: string): string {
    return new Intl.DateTimeFormat('de-DE', {
        timeZone: 'Europe/Berlin',
        dateStyle: 'long',
    }).format(new Date(value));
}

function formatDateTime(value: string): string {
    return new Intl.DateTimeFormat('de-DE', {
        timeZone: 'Europe/Berlin',
        dateStyle: 'long',
        timeStyle: 'short',
    }).format(new Date(value));
}

function formatAllDayRange(startValue: string, endValue: string): string {
    const startDate = new Date(startValue);
    const endDate = new Date(endValue);
    endDate.setUTCDate(endDate.getUTCDate() - 1);

    const start = startDate.toISOString().slice(0, 10);
    const end = endDate.toISOString().slice(0, 10);

    if (start === end) {
        return formatDate(startValue);
    }

    return `${formatDate(startValue)} – ${formatDate(endDate.toISOString())}`;
}

export function CalendarEventDetails({
    event,
    onEdit,
    onClose,
    onDeleted,
    onStatusChanged,
}: CalendarEventDetailsProps) {
    const [isDeleteConfirmationOpen, setIsDeleteConfirmationOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [isStatusConfirmationOpen, setIsStatusConfirmationOpen] = useState(false);
    const [isChangingStatus, setIsChangingStatus] = useState(false);

    async function handleStatusChange() {
        if (isChangingStatus) return;

        const cancelled = event.status !== 'CANCELLED';
        setIsChangingStatus(true);

        try {
            const result = await setCalendarEventCancellation(event.id, cancelled);

            if (!result.success) {
                toast.error(result.message);
                return;
            }

            onStatusChanged(cancelled ? 'CANCELLED' : 'SCHEDULED');

            setIsStatusConfirmationOpen(false);
            toast.success(result.message);
        } catch {
            toast.error('Der Terminstatus konnte nicht geändert werden.');
        } finally {
            setIsChangingStatus(false);
        }
    }

    async function handleDelete() {
        if (isDeleting) return;

        setIsDeleting(true);

        try {
            const result = await deleteCalendarEvent(event.id);

            if (!result.success) {
                toast.error(result.message);
                return;
            }

            toast.success(result.message);
            onDeleted();
        } catch {
            toast.error('Der Termin konnte nicht gelöscht werden.');
        } finally {
            setIsDeleting(false);
        }
    }

    return (
        <>
            <TerminalPanel className="max-w-none">
                <div className="mb-5">
                    <p className="eyebrow">
                        <span className="eyebrow-dot" />
                        Kalender · Termindetails
                    </p>

                    <h2 className="mt-2 text-lg font-semibold text-text">{event.title}</h2>

                    {event.status === 'CANCELLED' && (
                        <p className="mt-2 text-sm font-semibold text-red-400">
                            Dieser Termin wurde abgesagt.
                        </p>
                    )}
                </div>

                <dl className="grid gap-4 sm:grid-cols-2">
                    <div>
                        <dt className="label-terminal">Abteilung</dt>
                        <dd className="mt-1 flex items-center gap-2 text-sm text-text">
                            <span
                                className="h-3 w-3 rounded-full"
                                style={{ backgroundColor: event.department.color }}
                            />
                            {event.department.name}
                        </dd>
                    </div>

                    <div>
                        <dt className="label-terminal">Sichtbarkeit</dt>
                        <dd className="mt-1 text-sm text-text">
                            {event.visibility === 'PUBLIC'
                                ? 'Öffentlich – gesamte Organisation'
                                : 'Nur Abteilungsmitglieder'}
                        </dd>
                    </div>

                    <div className="sm:col-span-2">
                        <dt className="label-terminal">Datum und Uhrzeit</dt>
                        <dd className="mt-1 text-sm text-text">
                            {event.isAllDay ? (
                                <>
                                    {event.startDate &&
                                        event.endDate &&
                                        formatAllDayRange(event.startDate, event.endDate)}
                                    <span className="ml-2 text-text-muted">· Ganztägig</span>
                                </>
                            ) : (
                                <>
                                    {event.startAt && formatDateTime(event.startAt)}
                                    {event.endAt && <> – {formatDateTime(event.endAt)}</>}
                                </>
                            )}
                        </dd>
                    </div>

                    {event.location && (
                        <div className="sm:col-span-2">
                            <dt className="label-terminal">Ort</dt>
                            <dd className="mt-1 text-sm text-text">{event.location}</dd>
                        </div>
                    )}

                    {event.externalUrl && (
                        <div className="sm:col-span-2">
                            <dt className="label-terminal">Externer Link</dt>
                            <dd className="mt-1 text-sm">
                                <a
                                    href={event.externalUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="break-all text-cyan hover:underline"
                                >
                                    {event.externalUrl}
                                </a>
                            </dd>
                        </div>
                    )}

                    {event.description && (
                        <div className="sm:col-span-2">
                            <dt className="label-terminal">Beschreibung</dt>
                            <dd className="mt-1 whitespace-pre-wrap text-sm text-text">
                                {event.description}
                            </dd>
                        </div>
                    )}
                </dl>

                <div className="mt-6 space-y-3 border-t border-line pt-4">
                    <div className="grid grid-cols-2 gap-3">
                        <TerminalButton
                            type="button"
                            variant="secondary"
                            className="w-full"
                            onClick={onClose}
                        >
                            Schließen
                        </TerminalButton>

                        {event.canManage ? (
                            <TerminalButton
                                type="button"
                                variant="primary"
                                className="w-full"
                                onClick={onEdit}
                            >
                                Bearbeiten
                            </TerminalButton>
                        ) : (
                            <div />
                        )}

                        {event.canManage && (
                            <>
                                <TerminalButton
                                    type="button"
                                    variant="secondary"
                                    className="w-full"
                                    onClick={() => setIsStatusConfirmationOpen(true)}
                                >
                                    {event.status === 'CANCELLED' ? 'Reaktivieren' : 'Absagen'}
                                </TerminalButton>

                                <TerminalButton
                                    type="button"
                                    variant="danger"
                                    className="w-full"
                                    onClick={() => setIsDeleteConfirmationOpen(true)}
                                >
                                    Löschen
                                </TerminalButton>
                            </>
                        )}
                    </div>
                </div>
            </TerminalPanel>

            <ConfirmationModal
                isOpen={isDeleteConfirmationOpen}
                title="Termin löschen?"
                message={`Möchtest du den Termin „${event.title}“ wirklich unwiderruflich löschen?`}
                onConfirm={handleDelete}
                onCancel={() => setIsDeleteConfirmationOpen(false)}
            />

            <ConfirmationModal
                isOpen={isStatusConfirmationOpen}
                title={event.status === 'CANCELLED' ? 'Absage zurücknehmen?' : 'Termin absagen?'}
                message={
                    event.status === 'CANCELLED'
                        ? `Möchtest du die Absage für „${event.title}“ wirklich zurücknehmen?`
                        : `Möchtest du „${event.title}“ wirklich absagen? Der Termin bleibt für alle bisher berechtigten Personen sichtbar.`
                }
                onConfirm={handleStatusChange}
                onCancel={() => setIsStatusConfirmationOpen(false)}
                isLoading={isChangingStatus}
            />
        </>
    );
}
