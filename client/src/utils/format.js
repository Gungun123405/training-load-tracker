// today's date as YYYY-MM-DD in the given IANA time zone (en-CA formats this way)
export const todayInZone = (tz) => {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date());
  } catch {
    return new Intl.DateTimeFormat('en-CA').format(new Date());
  }
};

export const detectTimeZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
};

export const shortDate = (iso) => iso.slice(5); // 2026-12-13 -> 12-13

export const SPORTS = ['football', 'run', 'gym', 'other'];

// how each ACWR status is shown and explained
export const STATUS_INFO = {
  optimal: {
    label: 'Optimal',
    tone: 'good',
    text: 'This week is in line with what your body is used to (ratio 0.8 to 1.3).',
  },
  low: {
    label: 'Low',
    tone: 'info',
    text: 'You are training less than usual (ratio below 0.8). Fine for a recovery week, but a big jump back up later carries more risk.',
  },
  caution: {
    label: 'Caution',
    tone: 'warn',
    text: 'This week is noticeably harder than your usual (ratio 1.3 to 1.5). Keep an eye on recovery.',
  },
  high: {
    label: 'High',
    tone: 'bad',
    text: 'Your load has risen sharply compared with what you are used to (ratio above 1.5). Consider easing off for a few days.',
  },
  insufficient_data: {
    label: 'Not enough data',
    tone: 'muted',
    text: 'The ratio needs 28 days of history to be meaningful. Keep logging sessions.',
  },
  no_recent_load: {
    label: 'No recent load',
    tone: 'muted',
    text: 'No training load was logged in the last 28 days.',
  },
};
