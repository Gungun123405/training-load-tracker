const bcrypt = require('bcryptjs');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const generateToken = require('../utils/generateToken');
const { isValidTimeZone } = require('../utils/dates');

const publicUser = (user) => ({
    id: user._id,
    name: user.name,
    email: user.email,
    timezone: user.timezone,
});

const register = async (req, res) => {
    const { name, email, password, timezone } = req.body || {};

    // all three required fields must be present
    if (!name || !email || !password) {
        throw new AppError('Name, email and password are required', 400);
    }

    // they must be plain text (blocks NoSQL injection and bcrypt errors)
    if (
        typeof name !== 'string' ||
        typeof email !== 'string' ||
        typeof password !== 'string'
    ) {
        throw new AppError('Name, email and password must be text', 400);
    }

    // if a timezone was sent, it must be a real one
    if (timezone !== undefined && !isValidTimeZone(timezone)) {
        throw new AppError('Invalid timezone', 400);
    }

    // check length BEFORE hashing (a hash is always long)
    if (password.length < 8) {
        throw new AppError('Password must be at least 8 characters', 400);
    }

    // bcrypt only reads the first 72 bytes, so reject anything longer
    if (Buffer.byteLength(password, 'utf8') > 72) {
        throw new AppError('Password must be at most 72 bytes', 400);
    }

    const hashed = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email, password: hashed, timezone });

    res.status(201).json({ token: generateToken(user._id), user: publicUser(user) });
};

const login = async (req, res) => {
    const { email, password } = req.body || {};

    // both fields must be present, and plain text
    if (!email || !password || typeof email !== 'string' || typeof password !== 'string') {
        throw new AppError('Email and password are required', 400);
    }

    // same vague message as a wrong password, so nothing is revealed
    if (Buffer.byteLength(password, 'utf8') > 72) {
        throw new AppError('Invalid email or password', 401);
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');
    const ok = user && (await bcrypt.compare(password, user.password));

    // same vague message whether the email or the password was wrong
    if (!ok) {
        throw new AppError('Invalid email or password', 401);
    }

    res.json({ token: generateToken(user._id), user: publicUser(user) });
};

// returns the logged-in user (req.user is set by the protect middleware)
const me = async (req, res) => {
    res.json({ user: publicUser(req.user) });
};

module.exports = { register, login, me };