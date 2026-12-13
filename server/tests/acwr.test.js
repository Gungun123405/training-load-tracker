const { computeAcwr, statusFor } = require('../utils/acwr');
const { addDays } = require('../utils/dates');

const TODAY = '2026-12-12';

// load per day from `start` days ago down to `end` days ago (inclusive)
const fill = (start, end, load) => {
    const out = [];
    for (let i = start; i >= end; i--) out.push({ date: addDays(TODAY, -i), load });
    return out;
};

describe('computeAcwr', () => {
    test('28 equal days give a ratio of 1 and status optimal', () => {
        const r = computeAcwr({
            dailyTotals: fill(27, 0, 300),
            today: TODAY,
            firstLogDate: addDays(TODAY, -27),
        });
        expect(r.acute).toBe(300);
        expect(r.chronic).toBe(300);
        expect(r.ratio).toBe(1);
        expect(r.status).toBe('optimal');
    });

    test('no logs at all gives insufficient_data and does not crash', () => {
        const r = computeAcwr({ dailyTotals: [], today: TODAY });
        expect(r.status).toBe('insufficient_data');
        expect(r.ratio).toBeNull();
        expect(r.acute).toBe(0);
        expect(r.chronic).toBe(0);
        expect(r.historyDays).toBe(0);
    });

    test('a spike in the last week gives ratio 1.6 and status high', () => {
        // 21 days at 200, then 7 days at 400: chronic = 250, acute = 400
        const r = computeAcwr({
            dailyTotals: [...fill(27, 7, 200), ...fill(6, 0, 400)],
            today: TODAY,
            firstLogDate: addDays(TODAY, -27),
        });
        expect(r.chronic).toBe(250);
        expect(r.acute).toBe(400);
        expect(r.ratio).toBe(1.6);
        expect(r.status).toBe('high');
    });

    test('rest days count as zero load', () => {
        // one session of 700 today, nothing else: acute = 700/7, chronic = 700/28
        const r = computeAcwr({
            dailyTotals: [{ date: TODAY, load: 700 }],
            today: TODAY,
            firstLogDate: addDays(TODAY, -30),
        });
        expect(r.acute).toBe(100);
        expect(r.chronic).toBe(25);
        expect(r.ratio).toBe(4);
    });

    test('28 days of history is enough, 27 is not', () => {
        const enough = computeAcwr({
            dailyTotals: fill(27, 0, 300),
            today: TODAY,
            firstLogDate: addDays(TODAY, -27),
        });
        expect(enough.historyDays).toBe(28);
        expect(enough.status).toBe('optimal');

        const notEnough = computeAcwr({
            dailyTotals: fill(26, 0, 300),
            today: TODAY,
            firstLogDate: addDays(TODAY, -26),
        });
        expect(notEnough.historyDays).toBe(27);
        expect(notEnough.status).toBe('insufficient_data');
    });

    test('chronic load of zero gives a null ratio, not a divide-by-zero', () => {
        const r = computeAcwr({
            dailyTotals: [],
            today: TODAY,
            firstLogDate: addDays(TODAY, -40),
        });
        expect(r.chronic).toBe(0);
        expect(r.ratio).toBeNull();
        expect(r.status).toBe('no_recent_load');
    });

    test('logs older than 28 days are ignored', () => {
        const r = computeAcwr({
            dailyTotals: [{ date: addDays(TODAY, -30), load: 9999 }],
            today: TODAY,
            firstLogDate: addDays(TODAY, -30),
        });
        expect(r.acute).toBe(0);
        expect(r.chronic).toBe(0);
    });

    test('an invalid today throws', () => {
        expect(() => computeAcwr({ dailyTotals: [], today: '2026-02-31' })).toThrow();
    });
});

describe('statusFor boundaries', () => {
    test.each([
        [0.79, 'low'],
        [0.8, 'optimal'],
        [1.3, 'optimal'],
        [1.31, 'caution'],
        [1.5, 'caution'],
        [1.51, 'high'],
    ])('ratio %p is %s', (ratio, expected) => {
        expect(statusFor(ratio)).toBe(expected);
    });
});