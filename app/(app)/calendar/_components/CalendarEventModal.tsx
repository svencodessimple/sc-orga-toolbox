'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { TerminalButton } from '@/components/mobiglas/TerminalButton';
import type { CalendarEventDepartmentOption } from '@/lib/departments/departmentService';

import { CalendarEventDetails } from './CalendarEventDetails';
import { CalendarEventForm } from './CalendarEventForm';
import { CalendarMonthView, type CalendarEvent } from './CalendarMonthView';
import type { CalendarEventStatus } from '@/lib/generated/enums';

interface CalendarEventModalProps {
    departments: CalendarEventDepartmentOption[];
    year: number;
    month: number;
    events: CalendarEvent[];
}

export function CalendarEventModal({ departments, year, month, events }: CalendarEventModalProps) {
    const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
    const [isCreateMode, setIsCreateMode] = useState(false);
    const [isEditMode, setIsEditMode] = useState(false);

    const modalRef = useRef<HTMLDivElement>(null);
    const activeElementRef = useRef<HTMLElement | null>(null);

    const isOpen = isCreateMode || selectedEvent !== null;

    function openCreateModal() {
        activeElementRef.current = document.activeElement as HTMLElement | null;
        setSelectedEvent(null);
        setIsEditMode(false);
        setIsCreateMode(true);
    }

    function openDetailsModal(event: CalendarEvent) {
        activeElementRef.current = document.activeElement as HTMLElement | null;
        setIsCreateMode(false);
        setIsEditMode(false);
        setSelectedEvent(event);
    }

    function openEditMode() {
        setIsEditMode(true);
    }

    const closeModal = useCallback(() => {
        setIsCreateMode(false);
        setIsEditMode(false);
        setSelectedEvent(null);
    }, []);

    function handleCancelForm() {
        if (selectedEvent) {
            setIsEditMode(false);
            return;
        }

        closeModal();
    }

    function handleEventStatusChanged(status: CalendarEventStatus) {
        setSelectedEvent((current) => (current ? { ...current, status } : current));
    }

    useEffect(() => {
        if (!isOpen) return;

        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        const focusableSelector =
            'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href]';

        modalRef.current?.querySelector<HTMLElement>(focusableSelector)?.focus();

        function handleKeyDown(event: KeyboardEvent) {
            if (event.key === 'Escape') {
                closeModal();
                return;
            }

            if (event.key !== 'Tab' || !modalRef.current) return;

            const focusableElements =
                modalRef.current.querySelectorAll<HTMLElement>(focusableSelector);

            if (focusableElements.length === 0) return;

            const first = focusableElements[0];
            const last = focusableElements[focusableElements.length - 1];

            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        }

        document.addEventListener('keydown', handleKeyDown);

        return () => {
            document.removeEventListener('keydown', handleKeyDown);
            document.body.style.overflow = previousOverflow;
            activeElementRef.current?.focus();
        };
    }, [isOpen, closeModal]);

    return (
        <>
            <CalendarMonthView
                year={year}
                month={month}
                events={events}
                onEventClick={openDetailsModal}
            />

            {departments.length > 0 && (
                <div className="mt-4 flex justify-end">
                    <TerminalButton type="button" className="w-auto!" onClick={openCreateModal}>
                        + Termin erstellen
                    </TerminalButton>
                </div>
            )}

            {isOpen &&
                createPortal(
                    <div
                        className="fixed inset-0 z-100 flex items-center justify-center p-4"
                        role="presentation"
                        onMouseDown={(event) => {
                            if (event.target === event.currentTarget) {
                                closeModal();
                            }
                        }}
                    >
                        <div
                            className="absolute inset-0 bg-bg/80 backdrop-blur-sm"
                            aria-hidden="true"
                        />

                        <div
                            ref={modalRef}
                            role="dialog"
                            aria-modal="true"
                            aria-label={
                                isCreateMode
                                    ? 'Neuen Kalendertermin erstellen'
                                    : isEditMode
                                      ? 'Kalendertermin bearbeiten'
                                      : 'Kalendertermin-Details'
                            }
                            className="relative z-10 w-full max-w-3xl"
                        >
                            <div className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
                                {selectedEvent && !isEditMode ? (
                                    <CalendarEventDetails
                                        event={selectedEvent}
                                        onEdit={openEditMode}
                                        onClose={closeModal}
                                        onDeleted={closeModal}
                                        onStatusChanged={handleEventStatusChanged}
                                    />
                                ) : (
                                    <CalendarEventForm
                                        key={selectedEvent?.id ?? 'create'}
                                        departments={departments}
                                        event={selectedEvent ?? undefined}
                                        onSaved={closeModal}
                                        onCancel={handleCancelForm}
                                    />
                                )}
                            </div>
                        </div>
                    </div>,
                    document.body
                )}
        </>
    );
}
