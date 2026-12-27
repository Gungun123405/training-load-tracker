const { addDays, daysBetween, isValidDateString } = require('./dates');
const { statusFor } = require('./acwr');

const ACUTE_DAYS = 7;
const CHRONIC_DAYS = 28;
// how far back the calculation starts; old days fade to almost nothing by then
const WINDOW_DAYS = 84;
// an EWMA needs a starting value. One single day is lumpy, so the start is the
// average daily load of the first week of history instead.
const SEED_DAYS = 7;

// smoothing factor for an N-day EWMA: the common convention 2 / (N + 1)
const smoothing = (days) => 2 / (days + 1);
const ALPHA_ACUTE = smoothing(ACUTE_DAYS); // 0.25
const ALPHA_CHRONIC = smoothing(CHRONIC_DAYS); // about 0.069

const round2 = (n) => Math.round(n * 100) / 100;

const emptyResult = () => ({
    acute: 0,
    chronic: 0,
    ratio: null,
    status: 'insufficient_data',
    historyDays: 0,
});

/**
 * Exponentially weighted version of the workload ratio.
 *
 * Each day: ewma = alpha * todaysLoad + (1 - alpha) * yesterdaysEwma
 * It starts at the user's first log (or at the start of the window, if that is
 * later). Both averages are seeded with the mean daily load of the first week
 * (or of all available days if there are fewer than 7), then walk forward one
 * day at a time. Days with no session count as 0 load.
 *
 * The seed still matters for short histories (a "warm-up" effect), which is one
 * reason no status is shown until the user has 28 days of history.
 *
 * dailyTotals:  [{ date: 'YYYY-MM-DD', load }]  (only days that had a session)
 * today:        'YYYY-MM-DD' in the user's time zone
 * firstLogDate: the user's first ever log date, or null
 */
const computeEwma = ({ dailyTotals = [], today, firstLogDate = null }) => {
    if (!isValidDateString(today)) {
        throw new Error('today must be a YYYY-MM-DD date string');
    }
    if (!firstLogDate || !isValidDateString(firstLogDate) || firstLogDate > today) {
        return emptyResult();
    }

    const windowStart = addDays(today, -(WINDOW_DAYS - 1));
    const start = firstLogDate > windowStart ? firstLogDate : windowStart; // ISO dates compare as text
    const byDate = new Map(dailyTotals.map((d) => [d.date, d.load]));

    const span = daysBetween(start, today);
    const seedCount = Math.min(SEED_DAYS, span + 1);

    let seedTotal = 0;
    for (let i = 0; i < seedCount; i++) seedTotal += byDate.get(addDays(start, i)) || 0;
    let acute = seedTotal / seedCount;
    let chronic = acute;

    for (let i = seedCount; i <= span; i++) {
        const load = byDate.get(addDays(start, i)) || 0;
        acute = ALPHA_ACUTE * load + (1 - ALPHA_ACUTE) * acute;
        chronic = ALPHA_CHRONIC * load + (1 - ALPHA_CHRONIC) * chronic;
    }

    const historyDays = daysBetween(firstLogDate, today) + 1;
    const ratio = chronic === 0 ? null : round2(acute / chronic);

    let status;
    if (historyDays < CHRONIC_DAYS) status = 'insufficient_data';
    else if (ratio === null) status = 'no_recent_load';
    else status = statusFor(ratio);

    return { acute: round2(acute), chronic: round2(chronic), ratio, status, historyDays };
};

module.exports = { computeEwma, ALPHA_ACUTE, ALPHA_CHRONIC, WINDOW_DAYS, SEED_DAYS };
