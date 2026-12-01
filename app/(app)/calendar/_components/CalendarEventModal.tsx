'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
    const [hiddenDepartmentIds, setHiddenDepartmentIds] = useState<string[]>([]);

    const modalRef = useRef<HTMLDivElement>(null);
    const activeElementRef = useRef<HTMLElement | null>(null);

    const isOpen = isCreateMode || selectedEvent !== null;

    const filterDepartments = useMemo(() => {
        const uniqueDepartments = new Map<string, CalendarEventDepartmentOption>();

        events.forEach((event) => {
            uniqueDepartments.set(event.department.id, event.department);
        });

        return Array.from(uniqueDepartments.values()).sort((a, b) =>
            a.name.localeCompare(b.name, 'de')
        );
    }, [events]);

    const hiddenDepartmentCount = filterDepartments.filter((department) =>
        hiddenDepartmentIds.includes(department.id)
    ).length;

    const visibleEvents = useMemo(
        () => events.filter((event) => !hiddenDepartmentIds.includes(event.department.id)),
        [events, hiddenDepartmentIds]
    );

    function toggleDepartment(departmentId: string, isVisible: boolean) {
        setHiddenDepartmentIds((current) =>
            isVisible ? current.filter((id) => id !== departmentId) : [...current, departmentId]
        );
    }

    function showAllDepartments() {
        setHiddenDepartmentIds([]);
    }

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
            <details className="mb-4 border border-line bg-panel/40">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-4 py-3 transition-colors hover:bg-panel-alt [&::-webkit-details-marker]:hidden">
                    <span className="flex items-center gap-3">
                        <span className="font-display text-sm uppercase tracking-wider text-text">
                            Filter
                        </span>
                    </span>

                    <span
                        aria-hidden="true"
                        className="text-text-dim transition-transform duration-200 [&_details[open]_&]:rotate-180"
                    >
                        ▼
                    </span>
                </summary>

                <div className="space-y-3 border-t border-line px-4 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <h3 className="font-mono text-xs uppercase tracking-wider text-text-dim">
                            Abteilungen
                        </h3>

                        {hiddenDepartmentCount > 0 && (
                            <button
                                type="button"
                                onClick={showAllDepartments}
                                className="font-mono text-xs uppercase text-cyan transition-colors hover:text-text focus-visible:outline-2 focus-visible:outline-cyan cursor-pointer"
                            >
                                Alle anzeigen
                            </button>
                        )}
                    </div>

                    <div className="flex flex-wrap gap-x-6 gap-y-3">
                        {filterDepartments.length === 0 && (
                            <p className="font-mono text-xs text-text-dim">
                                Keine Abteilungen mit Terminen in diesem Monat.
                            </p>
                        )}

                        {filterDepartments.map((department) => {
                            const isVisible = !hiddenDepartmentIds.includes(department.id);

                            return (
                                <label
                                    key={department.id}
                                    className="flex cursor-pointer items-center gap-2 font-mono text-xs text-text-dim transition-colors hover:text-text"
                                >
                                    <input
                                        type="checkbox"
                                        checked={isVisible}
                                        onChange={(event) =>
                                            toggleDepartment(department.id, event.target.checked)
                                        }
                                        className="size-4 accent-cyan"
                                    />

                                    <span
                                        aria-hidden="true"
                                        className="size-2 shrink-0 rounded-full"
                                        style={{ backgroundColor: department.color }}
                                    />

                                    <span>{department.name}</span>
                                </label>
                            );
                        })}
                    </div>
                </div>
            </details>

            <CalendarMonthView
                year={year}
                month={month}
                events={visibleEvents}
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
