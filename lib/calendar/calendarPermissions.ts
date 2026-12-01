import { CalendarEventVisibility, DepartmentRole, Role, UserStatus } from '@/lib/generated/enums';

export interface CalendarUserContext {
    id: string;
    role: Role;
    status: UserStatus;
}

export interface CalendarEventPermissionContext {
    createdById: string;
    visibility: CalendarEventVisibility;
    departmentArchivedAt: Date | null;
    departmentRole: DepartmentRole | null;
}

/**
 * Prüft, ob ein Benutzer einen Kalendertermin sehen darf.
 */
export function canViewCalendarEvent(
    user: CalendarUserContext,
    event: CalendarEventPermissionContext
): boolean {
    const canAccessCalendar =
        (user.status === UserStatus.ACTIVE &&
            (user.role === Role.MEMBER || user.role === Role.ADMIN)) ||
        (user.status === UserStatus.VERIFIED && user.role === Role.GUEST);

    if (!canAccessCalendar) return false;

    // Archivierte Abteilungen und ihre Termine sind nur für Admins sichtbar.
    if (event.departmentArchivedAt !== null) {
        return user.role === Role.ADMIN && user.status === UserStatus.ACTIVE;
    }

    // Öffentliche Termine sind für alle berechtigten Kalendernutzer sichtbar.
    if (event.visibility === CalendarEventVisibility.PUBLIC) {
        return true;
    }

    // Interne Termine sind für Admins und Abteilungsmitglieder sichtbar.
    return user.role === Role.ADMIN || event.departmentRole !== null;
}

/**
 * Prüft, ob ein Benutzer einen bestehenden Termin bearbeiten oder löschen darf.
 */
export function canManageCalendarEvent(
    user: CalendarUserContext,
    event: CalendarEventPermissionContext
): boolean {
    if (user.status !== UserStatus.ACTIVE) return false;
    if (user.role === Role.ADMIN) return true;

    if (user.role !== Role.MEMBER) return false;
    if (event.departmentArchivedAt !== null) return false;

    return event.createdById === user.id || event.departmentRole === DepartmentRole.MANAGER;
}

/**
 * Prüft, ob ein Benutzer in einer Abteilung einen Termin erstellen darf.
 */
export function canCreateCalendarEvent(
    user: CalendarUserContext,
    department: {
        archivedAt: Date | null;
        role: DepartmentRole | null;
    }
): boolean {
    if (user.status !== UserStatus.ACTIVE) return false;
    if (department.archivedAt !== null) return false;

    if (user.role === Role.ADMIN) return true;
    if (user.role !== Role.MEMBER) return false;

    return department.role === DepartmentRole.MANAGER;
}
