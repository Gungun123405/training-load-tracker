const isValidTimeZone = (tz) => {
    try {
        new Intl.DateTimeFormat('en-US', { timeZone: tz });
        return true;
    } catch {
        return false;
    }
};

// today's date as "YYYY-MM-DD" in the given time zone (en-CA formats this way).
// Falls back to UTC if a stored time zone is somehow invalid.
const todayInZone = (tz = 'UTC') => {
    try {
        return new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date());
    } catch {
        return new Intl.DateTimeFormat('en-CA', { timeZone: 'UTC' }).format(new Date());
    }
};

// true only for real calendar dates written as YYYY-MM-DD
const isValidDateString = (s) => {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    const [y, m, d] = s.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return (
        dt.getUTCFullYear() === y &&
        dt.getUTCMonth() === m - 1 &&
        dt.getUTCDate() === d
    );
};

module.exports = { isValidTimeZone, todayInZone, isValidDateString };