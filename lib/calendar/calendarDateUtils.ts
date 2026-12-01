const ORGANIZATION_TIMEZONE = 'Europe/Berlin';

interface CalendarDateRange {
    startAt: Date;
    endAt: Date;
    startDate: Date;
    endDate: Date;
}

/**
 * Wandelt eine lokale Uhrzeit in einer IANA-Zeitzone
 * in einen UTC-Zeitpunkt um.
 */
function zonedDateTimeToUtc(
    year: number,
    month: number,
    day: number,
    hour: number,
    minute: number
): Date {
    const targetUtc = Date.UTC(year, month - 1, day, hour, minute);
    let result = targetUtc;

    const formatter = new Intl.DateTimeFormat('en-GB', {
        timeZone: ORGANIZATION_TIMEZONE,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
    });

    // Iterativ den UTC-Zeitpunkt an die lokale Org-Zeit anpassen.
    for (let i = 0; i < 3; i++) {
        const parts = formatter.formatToParts(new Date(result));
        const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));

        const representedUtc = Date.UTC(
            Number(values.year),
            Number(values.month) - 1,
            Number(values.day),
            Number(values.hour),
            Number(values.minute)
        );

        result += targetUtc - representedUtc;
    }

    return new Date(result);
}

/**
 * Liefert den Monatszeitraum für den Kalender.
 *
 * Zeitstempel: UTC-Grenzen entsprechend Europe/Berlin.
 * Ganztägige Termine: reine Datumsgrenzen in UTC-Mitternacht.
 * Beide Endgrenzen sind exklusiv.
 */
export function getCalendarMonthRange(year: number, month: number): CalendarDateRange {
    // month: 1 = Januar, 12 = Dezember
    const nextMonth = new Date(Date.UTC(year, month, 1));

    const nextYear = nextMonth.getUTCFullYear();
    const nextMonthNumber = nextMonth.getUTCMonth() + 1;

    const startAt = zonedDateTimeToUtc(year, month, 1, 0, 0);
    const endAt = zonedDateTimeToUtc(nextYear, nextMonthNumber, 1, 0, 0);

    return {
        startAt,
        endAt,
        startDate: new Date(Date.UTC(year, month - 1, 1)),
        endDate: new Date(Date.UTC(nextYear, nextMonthNumber - 1, 1)),
    };
}
