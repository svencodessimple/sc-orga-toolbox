import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CalendarEventVisibility, DepartmentRole, Role, UserStatus } from '@/lib/generated/enums';

const {
    mockRequireAppSession,
    mockRevalidatePath,
    mockDepartmentFindUnique,
    mockCalendarEventCreate,
    mockCalendarEventFindUnique,
    mockCalendarEventUpdate,
    mockCalendarEventDelete,
} = vi.hoisted(() => ({
    mockRequireAppSession: vi.fn(),
    mockRevalidatePath: vi.fn(),
    mockDepartmentFindUnique: vi.fn(),
    mockCalendarEventCreate: vi.fn(),
    mockCalendarEventFindUnique: vi.fn(),
    mockCalendarEventUpdate: vi.fn(),
    mockCalendarEventDelete: vi.fn(),
}));

vi.mock('next/cache', () => ({
    revalidatePath: mockRevalidatePath,
}));

vi.mock('@/lib/auth/require-session', () => ({
    requireAppSession: mockRequireAppSession,
}));

vi.mock('@/lib/prisma', () => ({
    prisma: {
        department: {
            findUnique: mockDepartmentFindUnique,
        },
        calendarEvent: {
            create: mockCalendarEventCreate,
            findUnique: mockCalendarEventFindUnique,
            update: mockCalendarEventUpdate,
            delete: mockCalendarEventDelete,
        },
    },
}));

import {
    createCalendarEvent,
    updateCalendarEvent,
    setCalendarEventCancellation,
    deleteCalendarEvent,
} from '@/app/(app)/calendar/actions';

const memberSession = {
    user: {
        id: 'member-1',
        role: Role.MEMBER,
        status: UserStatus.ACTIVE,
    },
};

const validEvent = {
    title: 'Orga-Meeting',
    departmentId: '123e4567-e89b-42d3-a456-426614174000',
    visibility: CalendarEventVisibility.PUBLIC,
    isAllDay: true,
    startDate: '2026-12-01',
    endDate: '2026-12-02',
};

const existingEvent = {
    createdById: 'member-1',
    visibility: CalendarEventVisibility.PUBLIC,
    departmentId: validEvent.departmentId,
    department: {
        archivedAt: null,
        memberships: [{ role: DepartmentRole.MANAGER }],
    },
};

describe('createCalendarEvent', () => {
    beforeEach(() => {
        vi.clearAllMocks();

        mockRequireAppSession.mockResolvedValue(memberSession);

        mockDepartmentFindUnique.mockResolvedValue({
            archivedAt: null,
            memberships: [{ role: DepartmentRole.MANAGER }],
        });

        mockCalendarEventCreate.mockResolvedValue({});

        mockCalendarEventFindUnique.mockResolvedValue(existingEvent);

        mockCalendarEventUpdate.mockResolvedValue({});
    });

    it('creates an all-day event successfully', async () => {
        const result = await createCalendarEvent(validEvent);

        expect(result).toEqual({
            success: true,
            message: 'Termin erfolgreich erstellt.',
        });

        expect(mockCalendarEventCreate).toHaveBeenCalledOnce();

        const createArgs = mockCalendarEventCreate.mock.calls[0][0];

        expect(createArgs.data).toEqual(
            expect.objectContaining({
                title: 'Orga-Meeting',
                departmentId: validEvent.departmentId,
                createdById: 'member-1',
                startDate: new Date('2026-12-01T00:00:00.000Z'),
                endDate: new Date('2026-12-03T00:00:00.000Z'),
            })
        );

        expect(mockRevalidatePath).toHaveBeenCalledWith('/calendar');
    });

    it('rejects invalid input', async () => {
        const result = await createCalendarEvent({
            ...validEvent,
            title: '   ',
        });

        expect(result.success).toBe(false);
        expect(mockDepartmentFindUnique).not.toHaveBeenCalled();
        expect(mockCalendarEventCreate).not.toHaveBeenCalled();
        expect(mockRevalidatePath).not.toHaveBeenCalled();
    });

    it('returns an error if the department does not exist', async () => {
        mockDepartmentFindUnique.mockResolvedValue(null);

        const result = await createCalendarEvent(validEvent);

        expect(result).toEqual({
            success: false,
            message: 'Die Abteilung wurde nicht gefunden.',
        });

        expect(mockCalendarEventCreate).not.toHaveBeenCalled();
    });

    it('rejects members without department manager permissions', async () => {
        mockDepartmentFindUnique.mockResolvedValue({
            archivedAt: null,
            memberships: [],
        });

        const result = await createCalendarEvent(validEvent);

        expect(result).toEqual({
            success: false,
            message: 'Du hast keine Berechtigung, in dieser Abteilung Termine zu erstellen.',
        });

        expect(mockCalendarEventCreate).not.toHaveBeenCalled();
    });

    it('returns a generic error if the database operation fails', async () => {
        const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

        mockCalendarEventCreate.mockRejectedValue(new Error('Database error'));

        const result = await createCalendarEvent(validEvent);

        expect(result).toEqual({
            success: false,
            message: 'Der Termin konnte nicht erstellt werden.',
        });

        expect(mockRevalidatePath).not.toHaveBeenCalled();

        consoleError.mockRestore();
    });

    it('propagates authentication redirects', async () => {
        mockRequireAppSession.mockRejectedValue(new Error('NEXT_REDIRECT'));

        await expect(createCalendarEvent(validEvent)).rejects.toThrow('NEXT_REDIRECT');

        expect(mockDepartmentFindUnique).not.toHaveBeenCalled();
        expect(mockCalendarEventCreate).not.toHaveBeenCalled();
    });
});

describe('updateCalendarEvent', () => {
    beforeEach(() => {
        vi.clearAllMocks();

        mockRequireAppSession.mockResolvedValue(memberSession);
        mockCalendarEventFindUnique.mockResolvedValue(existingEvent);
        mockCalendarEventUpdate.mockResolvedValue({});
    });

    it('updates an existing event successfully', async () => {
        const result = await updateCalendarEvent('event-1', {
            ...validEvent,
            title: 'Aktualisiertes Meeting',
        });

        expect(result.success).toBe(true);
        expect(mockCalendarEventFindUnique).toHaveBeenCalledOnce();
        expect(mockCalendarEventUpdate).toHaveBeenCalledOnce();

        expect(mockCalendarEventUpdate).toHaveBeenCalledWith(
            expect.objectContaining({
                where: { id: 'event-1' },
                data: expect.objectContaining({
                    title: 'Aktualisiertes Meeting',
                }),
            })
        );

        expect(mockRevalidatePath).toHaveBeenCalledWith('/calendar');
    });

    it('returns an error if the event does not exist', async () => {
        mockCalendarEventFindUnique.mockResolvedValue(null);

        const result = await updateCalendarEvent('missing-event', validEvent);

        expect(result.success).toBe(false);
        expect(mockCalendarEventUpdate).not.toHaveBeenCalled();
    });

    it('rejects users without management permissions', async () => {
        mockRequireAppSession.mockResolvedValue({
            user: {
                id: 'other-member',
                role: Role.MEMBER,
                status: UserStatus.ACTIVE,
            },
        });

        mockCalendarEventFindUnique.mockResolvedValue({
            ...existingEvent,
            department: {
                archivedAt: null,
                memberships: [],
            },
        });

        const result = await updateCalendarEvent('event-1', validEvent);

        expect(result.success).toBe(false);
        expect(mockCalendarEventUpdate).not.toHaveBeenCalled();
    });

    it('does not allow changing the department', async () => {
        const result = await updateCalendarEvent('event-1', {
            ...validEvent,
            departmentId: '223e4567-e89b-42d3-a456-426614174000',
        });

        expect(result.success).toBe(false);
        expect(mockCalendarEventUpdate).not.toHaveBeenCalled();
    });

    it('rejects invalid input', async () => {
        const result = await updateCalendarEvent('event-1', {
            ...validEvent,
            title: '   ',
        });

        expect(result.success).toBe(false);
        expect(mockCalendarEventFindUnique).not.toHaveBeenCalled();
        expect(mockCalendarEventUpdate).not.toHaveBeenCalled();
    });

    it('returns an error if the database update fails', async () => {
        mockCalendarEventUpdate.mockRejectedValue(new Error('Database error'));

        const result = await updateCalendarEvent('event-1', validEvent);

        expect(result.success).toBe(false);
        expect(mockRevalidatePath).not.toHaveBeenCalled();
    });

    it('propagates authentication redirects', async () => {
        mockRequireAppSession.mockRejectedValue(new Error('NEXT_REDIRECT'));

        await expect(updateCalendarEvent('event-1', validEvent)).rejects.toThrow('NEXT_REDIRECT');

        expect(mockCalendarEventFindUnique).not.toHaveBeenCalled();
    });
});

const eventContext = {
    id: 'event-1',
    createdById: 'member-1',
    visibility: CalendarEventVisibility.PUBLIC,
    departmentId: validEvent.departmentId,
    department: {
        archivedAt: null,
        memberships: [{ role: DepartmentRole.MANAGER }],
    },
};

describe('setCalendarEventCancellation', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockRequireAppSession.mockResolvedValue(memberSession);
        mockCalendarEventFindUnique.mockResolvedValue(eventContext);
        mockCalendarEventUpdate.mockResolvedValue({});
    });

    it('cancels an event successfully', async () => {
        const result = await setCalendarEventCancellation('event-1', true);

        expect(result).toEqual({
            success: true,
            message: 'Termin wurde abgesagt.',
        });

        expect(mockCalendarEventUpdate).toHaveBeenCalledWith({
            where: { id: 'event-1' },
            data: { status: 'CANCELLED' },
        });

        expect(mockRevalidatePath).toHaveBeenCalledWith('/calendar');
    });

    it('restores a cancelled event successfully', async () => {
        const result = await setCalendarEventCancellation('event-1', false);

        expect(result).toEqual({
            success: true,
            message: 'Absage wurde zurückgenommen.',
        });

        expect(mockCalendarEventUpdate).toHaveBeenCalledWith({
            where: { id: 'event-1' },
            data: { status: 'SCHEDULED' },
        });
    });

    it('returns an error if the event does not exist', async () => {
        mockCalendarEventFindUnique.mockResolvedValue(null);

        const result = await setCalendarEventCancellation('event-1', true);

        expect(result.success).toBe(false);
        expect(mockCalendarEventUpdate).not.toHaveBeenCalled();
    });

    it('rejects users without management permissions', async () => {
        mockCalendarEventFindUnique.mockResolvedValue({
            ...eventContext,
            department: {
                archivedAt: null,
                memberships: [],
            },
            createdById: 'another-user',
        });

        const result = await setCalendarEventCancellation('event-1', true);

        expect(result.success).toBe(false);
        expect(mockCalendarEventUpdate).not.toHaveBeenCalled();
    });

    it('returns an error if the database update fails', async () => {
        const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
        mockCalendarEventUpdate.mockRejectedValue(new Error('Database error'));

        const result = await setCalendarEventCancellation('event-1', true);

        expect(result.success).toBe(false);
        expect(mockRevalidatePath).not.toHaveBeenCalled();

        consoleError.mockRestore();
    });

    it('propagates authentication redirects', async () => {
        mockRequireAppSession.mockRejectedValue(new Error('NEXT_REDIRECT'));

        await expect(setCalendarEventCancellation('event-1', true)).rejects.toThrow(
            'NEXT_REDIRECT'
        );
    });
});

describe('deleteCalendarEvent', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockRequireAppSession.mockResolvedValue(memberSession);
        mockCalendarEventFindUnique.mockResolvedValue(eventContext);
        mockCalendarEventDelete.mockResolvedValue({});
    });

    it('deletes an event successfully', async () => {
        const result = await deleteCalendarEvent('event-1');

        expect(result).toEqual({
            success: true,
            message: 'Termin erfolgreich gelöscht.',
        });

        expect(mockCalendarEventDelete).toHaveBeenCalledWith({
            where: { id: 'event-1' },
        });

        expect(mockRevalidatePath).toHaveBeenCalledWith('/calendar');
    });

    it('returns an error if the event does not exist', async () => {
        mockCalendarEventFindUnique.mockResolvedValue(null);

        const result = await deleteCalendarEvent('event-1');

        expect(result.success).toBe(false);
        expect(mockCalendarEventDelete).not.toHaveBeenCalled();
    });

    it('rejects users without management permissions', async () => {
        mockCalendarEventFindUnique.mockResolvedValue({
            ...eventContext,
            department: {
                archivedAt: null,
                memberships: [],
            },
            createdById: 'another-user',
        });

        const result = await deleteCalendarEvent('event-1');

        expect(result.success).toBe(false);
        expect(mockCalendarEventDelete).not.toHaveBeenCalled();
    });

    it('returns an error if the database delete fails', async () => {
        const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
        mockCalendarEventDelete.mockRejectedValue(new Error('Database error'));

        const result = await deleteCalendarEvent('event-1');

        expect(result.success).toBe(false);
        expect(mockRevalidatePath).not.toHaveBeenCalled();

        consoleError.mockRestore();
    });

    it('propagates authentication redirects', async () => {
        mockRequireAppSession.mockRejectedValue(new Error('NEXT_REDIRECT'));

        await expect(deleteCalendarEvent('event-1')).rejects.toThrow('NEXT_REDIRECT');
    });
});
