const { addDays, daysBetween, isValidDateString } = require('./dates');

const ACUTE_DAYS = 7;
const CHRONIC_DAYS = 28;

const round2 = (n) => Math.round(n * 100) / 100;

// bands are conventions from the sports-science literature, not medical thresholds
const statusFor = (ratio) => {
    if (ratio < 0.8) return 'low';
    if (ratio <= 1.3) return 'optimal';
    if (ratio <= 1.5) return 'caution';
    return 'high';
};

/**
 * dailyTotals:  [{ date: 'YYYY-MM-DD', load: number }]  (only days that had a session)
 * today:        'YYYY-MM-DD' in the user's time zone
 * firstLogDate: date of the user's first ever log, or null if they have none
 */
const computeAcwr = ({ dailyTotals = [], today, firstLogDate = null }) => {
    if (!isValidDateString(today)) {
        throw new Error('today must be a YYYY-MM-DD date string');
    }

    const byDate = new Map(dailyTotals.map((d) => [d.date, d.load]));

    // the last 28 days, oldest first; rest days count as 0 load
    const daily = [];
    for (let i = CHRONIC_DAYS - 1; i >= 0; i--) {
        const date = addDays(today, -i);
        daily.push({ date, load: byDate.get(date) || 0 });
    }

    const sum = (arr) => arr.reduce((total, d) => total + d.load, 0);
    const acute = sum(daily.slice(-ACUTE_DAYS)) / ACUTE_DAYS;
    const chronic = sum(daily) / CHRONIC_DAYS;
    const ratio = chronic === 0 ? null : round2(acute / chronic);

    const historyDays =
        firstLogDate && isValidDateString(firstLogDate)
            ? Math.max(daysBetween(firstLogDate, today) + 1, 0)
            : 0;

    let status;
    if (historyDays < CHRONIC_DAYS) status = 'insufficient_data';
    else if (ratio === null) status = 'no_recent_load';
    else status = statusFor(ratio);

    return {
        acute: round2(acute),
        chronic: round2(chronic),
        ratio,
        status,
        historyDays,
        daily,
    };
};

module.exports = { computeAcwr, statusFor };