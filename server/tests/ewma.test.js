const { computeEwma, ALPHA_ACUTE, ALPHA_CHRONIC } = require('../utils/ewma');
const { computeAcwr } = require('../utils/acwr');
const { addDays } = require('../utils/dates');

const TODAY = '2026-12-12';

// the same load on every day from `start` days ago down to `end` days ago
const fill = (start, end, load) => {
    const out = [];
    for (let i = start; i >= end; i--) out.push({ date: addDays(TODAY, -i), load });
    return out;
};

describe('smoothing factors', () => {
    test('use the 2 / (N + 1) convention', () => {
        expect(ALPHA_ACUTE).toBe(0.25);
        expect(ALPHA_CHRONIC).toBeCloseTo(2 / 29, 10);
    });
});

describe('computeEwma', () => {
    test('a constant load gives a ratio of 1 and status optimal', () => {
        const r = computeEwma({
            dailyTotals: fill(29, 0, 300),
            today: TODAY,
            firstLogDate: addDays(TODAY, -29),
        });
        expect(r.acute).toBe(300);
        expect(r.chronic).toBe(300);
        expect(r.ratio).toBe(1);
        expect(r.status).toBe('optimal');
    });

    test('matches a hand calculation: a steady first week at 100, then two rest days', () => {
        // the first 7 days average 100, so both EWMAs start at 100, then:
        // acute:   100 -> 75 -> 56.25
        // chronic: 100 -> 100 x 27/29 -> 100 x (27/29)^2 = 86.68
        const r = computeEwma({
            dailyTotals: fill(8, 2, 100),
            today: TODAY,
            firstLogDate: addDays(TODAY, -8),
        });
        expect(r.acute).toBe(56.25);
        expect(r.chronic).toBe(86.68);
        expect(r.ratio).toBe(0.65);
        expect(r.historyDays).toBe(9);
        expect(r.status).toBe('insufficient_data');
    });

    test('a short history is seeded with the average of the days available, not one day', () => {
        // 700 on the first of four days: the seed is 700 / 4 = 175, with nothing left to walk forward
        const r = computeEwma({
            dailyTotals: [{ date: addDays(TODAY, -3), load: 700 }],
            today: TODAY,
            firstLogDate: addDays(TODAY, -3),
        });
        expect(r.acute).toBe(175);
        expect(r.chronic).toBe(175);
        expect(r.ratio).toBe(1);
    });

    test('matches the closed-form answer after a step from 200 to 400 for seven days', () => {
        // after n days at the new level L from a steady level S:
        //   ewma = L - (L - S) x (1 - alpha)^n
        const acute = 400 - 200 * Math.pow(1 - 0.25, 7);
        const chronic = 400 - 200 * Math.pow(27 / 29, 7);
        const r = computeEwma({
            dailyTotals: [...fill(62, 7, 200), ...fill(6, 0, 400)],
            today: TODAY,
            firstLogDate: addDays(TODAY, -62),
        });
        expect(r.acute).toBeCloseTo(acute, 1);
        expect(r.chronic).toBeCloseTo(chronic, 1);
        expect(r.ratio).toBeCloseTo(acute / chronic, 1);
        expect(r.status).toBe('caution');
    });

    test('reads a spike less sharply than the rolling-window ratio', () => {
        const dailyTotals = [...fill(62, 7, 200), ...fill(6, 0, 400)];
        const firstLogDate = addDays(TODAY, -62);
        const ewma = computeEwma({ dailyTotals, today: TODAY, firstLogDate });
        const rolling = computeAcwr({ dailyTotals, today: TODAY, firstLogDate });
        expect(rolling.ratio).toBe(1.6);
        expect(ewma.ratio).toBeLessThan(rolling.ratio);
    });

    test('a hard day fades gradually instead of dropping out of the window all at once', () => {
        const spike = [{ date: addDays(TODAY, -40), load: 1000 }];
        const firstLogDate = addDays(TODAY, -40);
        // chronic EWMA on the day a rolling window would drop the spike, and the day before
        const day27 = computeEwma({ dailyTotals: spike, today: addDays(firstLogDate, 27), firstLogDate });
        const day28 = computeEwma({ dailyTotals: spike, today: addDays(firstLogDate, 28), firstLogDate });
        expect(day28.chronic).toBeGreaterThan(0);
        expect(day28.chronic / day27.chronic).toBeCloseTo(27 / 29, 2);
    });

    test('returns insufficient_data and zeros when there are no logs', () => {
        const r = computeEwma({ dailyTotals: [], today: TODAY, firstLogDate: null });
        expect(r.status).toBe('insufficient_data');
        expect(r.ratio).toBeNull();
        expect(r.acute).toBe(0);
        expect(r.chronic).toBe(0);
        expect(r.historyDays).toBe(0);
    });

    test('zero chronic load gives a null ratio and no_recent_load', () => {
        const r = computeEwma({
            dailyTotals: [{ date: addDays(TODAY, -90), load: 0 }],
            today: TODAY,
            firstLogDate: addDays(TODAY, -90),
        });
        expect(r.chronic).toBe(0);
        expect(r.ratio).toBeNull();
        expect(r.status).toBe('no_recent_load');
    });

    test('a first log in the future is ignored', () => {
        const r = computeEwma({ dailyTotals: [], today: TODAY, firstLogDate: addDays(TODAY, 3) });
        expect(r.status).toBe('insufficient_data');
        expect(r.historyDays).toBe(0);
    });

    test('an invalid today throws', () => {
        expect(() => computeEwma({ dailyTotals: [], today: '2026-02-31' })).toThrow();
    });
});
