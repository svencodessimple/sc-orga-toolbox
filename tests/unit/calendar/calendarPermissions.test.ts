import { describe, expect, it } from 'vitest';

import { CalendarEventVisibility, DepartmentRole, Role, UserStatus } from '@/lib/generated/enums';
import {
    canCreateCalendarEvent,
    canManageCalendarEvent,
    canViewCalendarEvent,
    type CalendarEventPermissionContext,
    type CalendarUserContext,
} from '@/lib/calendar/calendarPermissions';

const users = {
    guest: {
        id: 'guest-1',
        role: Role.GUEST,
        status: UserStatus.VERIFIED,
    },
    pendingGuest: {
        id: 'guest-2',
        role: Role.GUEST,
        status: UserStatus.PENDING,
    },
    member: {
        id: 'member-1',
        role: Role.MEMBER,
        status: UserStatus.ACTIVE,
    },
    inactiveMember: {
        id: 'member-2',
        role: Role.MEMBER,
        status: UserStatus.VERIFIED,
    },
    admin: {
        id: 'admin-1',
        role: Role.ADMIN,
        status: UserStatus.ACTIVE,
    },
} satisfies Record<string, CalendarUserContext>;

const events = {
    public: {
        createdById: 'other-user',
        visibility: CalendarEventVisibility.PUBLIC,
        departmentArchivedAt: null,
        departmentRole: null,
    },
    internal: {
        createdById: 'other-user',
        visibility: CalendarEventVisibility.DEPARTMENT,
        departmentArchivedAt: null,
        departmentRole: null,
    },
    internalMember: {
        createdById: 'other-user',
        visibility: CalendarEventVisibility.DEPARTMENT,
        departmentArchivedAt: null,
        departmentRole: DepartmentRole.MEMBER,
    },
    internalManager: {
        createdById: 'other-user',
        visibility: CalendarEventVisibility.DEPARTMENT,
        departmentArchivedAt: null,
        departmentRole: DepartmentRole.MANAGER,
    },
    archived: {
        createdById: 'other-user',
        visibility: CalendarEventVisibility.PUBLIC,
        departmentArchivedAt: new Date('2026-01-01T00:00:00.000Z'),
        departmentRole: DepartmentRole.MANAGER,
    },
} satisfies Record<string, CalendarEventPermissionContext>;

describe('canViewCalendarEvent', () => {
    it.each([
        ['verified guest', users.guest, true],
        ['pending guest', users.pendingGuest, false],
        ['active member', users.member, true],
        ['inactive member', users.inactiveMember, false],
        ['active admin', users.admin, true],
    ] as const)('checks calendar access for %s', (_label, user, expected) => {
        expect(canViewCalendarEvent(user, events.public)).toBe(expected);
    });

    it('allows verified guests to see public events', () => {
        expect(canViewCalendarEvent(users.guest, events.public)).toBe(true);
    });

    it('does not allow verified guests to see internal events', () => {
        expect(canViewCalendarEvent(users.guest, events.internal)).toBe(false);
    });

    it('allows department members to see internal events', () => {
        expect(canViewCalendarEvent(users.member, events.internalMember)).toBe(true);
    });

    it('does not allow non-members to see internal events', () => {
        expect(canViewCalendarEvent(users.member, events.internal)).toBe(false);
    });

    it('allows admins to see internal events', () => {
        expect(canViewCalendarEvent(users.admin, events.internal)).toBe(true);
    });

    it('allows active admins to see events from archived departments', () => {
        expect(canViewCalendarEvent(users.admin, events.archived)).toBe(true);
    });

    it('does not allow members to see events from archived departments', () => {
        expect(canViewCalendarEvent(users.member, events.archived)).toBe(false);
    });

    it('does not allow guests to see events from archived departments', () => {
        expect(canViewCalendarEvent(users.guest, events.archived)).toBe(false);
    });
});

describe('canManageCalendarEvent', () => {
    it('allows a member to manage their own event', () => {
        const event = {
            ...events.public,
            createdById: users.member.id,
        };

        expect(canManageCalendarEvent(users.member, event)).toBe(true);
    });

    it('allows department managers to manage other members events', () => {
        const manager = {
            ...users.member,
            id: 'manager-1',
        };

        expect(canManageCalendarEvent(manager, events.internalManager)).toBe(true);
    });

    it('does not allow normal department members to manage other members events', () => {
        expect(canManageCalendarEvent(users.member, events.internalMember)).toBe(false);
    });

    it('does not allow members to manage events from archived departments', () => {
        const ownArchivedEvent = {
            ...events.archived,
            createdById: users.member.id,
        };

        expect(canManageCalendarEvent(users.member, ownArchivedEvent)).toBe(false);
    });

    it('allows active admins to manage events from archived departments', () => {
        expect(canManageCalendarEvent(users.admin, events.archived)).toBe(true);
    });

    it.each([
        ['guest', users.guest],
        ['pending guest', users.pendingGuest],
        ['inactive member', users.inactiveMember],
    ] as const)('does not allow a %s to manage events', (_label, user) => {
        expect(canManageCalendarEvent(user, events.public)).toBe(false);
    });

    it('does not allow an active guest to manage events', () => {
        const activeGuest = {
            ...users.guest,
            status: UserStatus.ACTIVE,
        };

        expect(canManageCalendarEvent(activeGuest, events.public)).toBe(false);
    });
});

describe('canCreateCalendarEvent', () => {
    const activeDepartment = {
        archivedAt: null,
        role: null,
    };

    it('allows active admins to create events in any active department', () => {
        expect(canCreateCalendarEvent(users.admin, activeDepartment)).toBe(true);
    });

    it('allows department managers to create events', () => {
        expect(
            canCreateCalendarEvent(users.member, {
                archivedAt: null,
                role: DepartmentRole.MANAGER,
            })
        ).toBe(true);
    });

    it('does not allow normal department members to create events', () => {
        expect(
            canCreateCalendarEvent(users.member, {
                archivedAt: null,
                role: DepartmentRole.MEMBER,
            })
        ).toBe(false);
    });

    it('does not allow members without department membership to create events', () => {
        expect(canCreateCalendarEvent(users.member, activeDepartment)).toBe(false);
    });

    it('does not allow members to create events in archived departments', () => {
        expect(
            canCreateCalendarEvent(users.member, {
                archivedAt: new Date('2026-01-01T00:00:00.000Z'),
                role: DepartmentRole.MANAGER,
            })
        ).toBe(false);
    });

    it('allows admins to create events in archived departments only if permitted by current policy', () => {
        expect(
            canCreateCalendarEvent(users.admin, {
                archivedAt: new Date('2026-01-01T00:00:00.000Z'),
                role: null,
            })
        ).toBe(false);
    });

    it.each([
        ['verified guest', users.guest],
        ['pending guest', users.pendingGuest],
        ['inactive member', users.inactiveMember],
    ] as const)('does not allow a %s to create events', (_label, user) => {
        expect(
            canCreateCalendarEvent(user, {
                archivedAt: null,
                role: DepartmentRole.MANAGER,
            })
        ).toBe(false);
    });
});
