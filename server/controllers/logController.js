const TrainingLog = require('../models/TrainingLog');
const AppError = require('../utils/AppError');
const { todayInZone, isValidDateString } = require('../utils/dates');

const SPORTS = ['football', 'run', 'gym', 'other'];

// only these fields can be set by the client (blocks sneaking in "user" etc.)
const pickFields = (body) => {
    if (body === null || typeof body !== 'object' || Array.isArray(body)) {
        throw new AppError('Request body must be a JSON object', 400);
    }
    const out = {};
    ['date', 'sport', 'durationMinutes', 'rpe', 'notes'].forEach((k) => {
        if (body[k] !== undefined) out[k] = body[k];
    });
    return out;
};

const assertNotFuture = (date, timezone) => {
    if (isValidDateString(date) && date > todayInZone(timezone)) {
        throw new AppError('Date cannot be in the future', 400);
    }
};

// page must be a whole number between 1 and 10000
const parsePage = (raw) => {
    if (raw === undefined) return 1;
    const page = Number(raw);
    if (!Number.isInteger(page) || page < 1 || page > 10000) {
        throw new AppError('Invalid page', 400);
    }
    return page;
};

const createLog = async (req, res) => {
    const data = pickFields(req.body);
    assertNotFuture(data.date, req.user.timezone);
    const log = await TrainingLog.create({ ...data, user: req.user._id });
    res.status(201).json({ log });
};

const listLogs = async (req, res) => {
    const { from, to, sport } = req.query;
    const filter = { user: req.user._id };

    if (from !== undefined || to !== undefined) {
        filter.date = {};
        if (from !== undefined) {
            if (!isValidDateString(from)) throw new AppError('Invalid "from" date', 400);
            filter.date.$gte = from;
        }
        if (to !== undefined) {
            if (!isValidDateString(to)) throw new AppError('Invalid "to" date', 400);
            filter.date.$lte = to;
        }
    }
    if (sport !== undefined) {
        if (!SPORTS.includes(sport)) throw new AppError('Invalid sport', 400);
        filter.sport = sport;
    }

    const page = parsePage(req.query.page);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);

    const [logs, total] = await Promise.all([
        TrainingLog.find(filter)
            .sort({ date: -1, createdAt: -1 })
            .skip((page - 1) * limit)
            .limit(limit),
        TrainingLog.countDocuments(filter),
    ]);

    res.json({ logs, page, limit, total, pages: Math.ceil(total / limit) });
};

// every lookup includes the owner, so one user can never touch another's data
const findOwned = async (req) => {
    const log = await TrainingLog.findOne({ _id: req.params.id, user: req.user._id });
    if (!log) throw new AppError('Log not found', 404);
    return log;
};

const getLog = async (req, res) => {
    res.json({ log: await findOwned(req) });
};

const updateLog = async (req, res) => {
    const log = await findOwned(req);
    const data = pickFields(req.body);
    if (data.date !== undefined) assertNotFuture(data.date, req.user.timezone);
    log.set(data);
    await log.save(); // save() runs the schema validators
    res.json({ log });
};

const deleteLog = async (req, res) => {
    const log = await findOwned(req);
    await log.deleteOne();
    res.json({ message: 'Log deleted' });
};

module.exports = { createLog, listLogs, getLog, updateLog, deleteLog };