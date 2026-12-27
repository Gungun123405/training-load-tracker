const TrainingLog = require('../models/TrainingLog');
const AppError = require('../utils/AppError');
const { computeAcwr } = require('../utils/acwr');
const { computeEwma, WINDOW_DAYS } = require('../utils/ewma');
const { todayInZone, addDays } = require('../utils/dates');

// One row per day that had sessions: { date, load, sessions }.
// The database does the grouping and summing, so only a short list comes back.
// Note: aggregate() does NOT cast ids for you. req.user._id is already an
// ObjectId here, but a plain string id would silently match nothing.
const dailyLoads = (userId, from, to) =>
    TrainingLog.aggregate([
        { $match: { user: userId, date: { $gte: from, $lte: to } } },
        {
            $group: {
                _id: '$date',
                load: { $sum: { $multiply: ['$rpe', '$durationMinutes'] } },
                sessions: { $sum: 1 },
            },
        },
        { $sort: { _id: 1 } },
        { $project: { _id: 0, date: '$_id', load: 1, sessions: 1 } },
    ]);

// GET /api/summary : rolling-window ratio, EWMA ratio and the last 28 days
const getSummary = async (req, res) => {
    const today = todayInZone(req.user.timezone);

    // one query covers both methods: the rolling window only looks at the last 28 days,
    // the EWMA walks forward from up to WINDOW_DAYS days ago
    const [dailyTotals, first] = await Promise.all([
        dailyLoads(req.user._id, addDays(today, -(WINDOW_DAYS - 1)), today),
        TrainingLog.findOne({ user: req.user._id }).sort({ date: 1 }).select('date'),
    ]);

    const firstLogDate = first ? first.date : null;
    const rolling = computeAcwr({ dailyTotals, today, firstLogDate });
    const ewma = computeEwma({ dailyTotals, today, firstLogDate });

    res.json({ today, timezone: req.user.timezone, ...rolling, ewma });
};

// GET /api/summary/weekly?weeks=8 : total load per 7-day block, oldest first
const getWeekly = async (req, res) => {
    const weeks = req.query.weeks === undefined ? 8 : Number(req.query.weeks);
    if (!Number.isInteger(weeks) || weeks < 1 || weeks > 12) {
        throw new AppError('weeks must be a whole number from 1 to 12', 400);
    }

    const today = todayInZone(req.user.timezone);
    const rows = await dailyLoads(req.user._id, addDays(today, -(weeks * 7 - 1)), today);
    const byDate = new Map(rows.map((r) => [r.date, r]));

    const result = [];
    for (let w = weeks - 1; w >= 0; w--) {
        const weekEnd = addDays(today, -7 * w);
        const weekStart = addDays(weekEnd, -6);
        let totalLoad = 0;
        let sessions = 0;
        for (let i = 0; i < 7; i++) {
            const row = byDate.get(addDays(weekStart, i));
            if (row) {
                totalLoad += row.load;
                sessions += row.sessions;
            }
        }
        result.push({ weekStart, weekEnd, totalLoad, sessions });
    }

    res.json({ today, weeks: result });
};

module.exports = { getSummary, getWeekly };
