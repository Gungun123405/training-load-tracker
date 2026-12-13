const {
    todayInZone,
    isValidDateString,
    isValidTimeZone,
    addDays,
    daysBetween,
} = require('../utils/dates');

describe('addDays and daysBetween', () => {
    test('crosses month and year boundaries', () => {
        expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
        expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    });

    test('handles leap years', () => {
        expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
    });

    test('daysBetween counts whole days', () => {
        expect(daysBetween('2026-12-01', '2026-12-12')).toBe(11);
        expect(daysBetween('2026-12-12', '2026-12-12')).toBe(0);
    });
});

describe('isValidDateString', () => {
    test('accepts real dates and rejects impossible ones', () => {
        expect(isValidDateString('2026-12-12')).toBe(true);
        expect(isValidDateString('2026-02-31')).toBe(false);
        expect(isValidDateString('2026-1-5')).toBe(false);
        expect(isValidDateString(20261212)).toBe(false);
    });
});

describe('isValidTimeZone', () => {
    test('accepts real zones and rejects unknown ones', () => {
        expect(isValidTimeZone('Asia/Kolkata')).toBe(true);
        expect(isValidTimeZone('Mars/Base')).toBe(false);
    });
});

describe('todayInZone', () => {
    beforeAll(() => {
        jest.useFakeTimers();
        jest.setSystemTime(new Date('2026-12-12T20:00:00Z'));
    });
    afterAll(() => jest.useRealTimers());

    test('the same instant is a different calendar day in different zones', () => {
        expect(todayInZone('Asia/Kolkata')).toBe('2026-12-13');
        expect(todayInZone('Pacific/Auckland')).toBe('2026-12-13');
        expect(todayInZone('America/New_York')).toBe('2026-12-12');
        expect(todayInZone('Pacific/Pago_Pago')).toBe('2026-12-12');
    });

    test('output is always in YYYY-MM-DD format', () => {
        expect(todayInZone('Asia/Kolkata')).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });

    test('an invalid zone falls back to UTC', () => {
        expect(todayInZone('Mars/Base')).toBe('2026-12-12');
    });
});