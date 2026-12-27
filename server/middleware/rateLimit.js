const { rateLimit } = require('express-rate-limit');

// Builds a rate limiter that answers with the same { message } JSON shape as every other error.
// It is skipped when NODE_ENV is "test", so the API tests are never throttled.
const createLimiter = ({ windowMs, limit, message, skip }) =>
    rateLimit({
        windowMs,
        limit,
        standardHeaders: 'draft-7',
        legacyHeaders: false,
        message: { message },
        skip: skip || (() => process.env.NODE_ENV === 'test'),
    });

// login and register: a small number of attempts, to slow down password guessing
const authLimiter = createLimiter({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    message: 'Too many login or registration attempts. Please try again in a few minutes.',
});

// everything else under /api: generous, but stops a single client from hammering the server
const apiLimiter = createLimiter({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    message: 'Too many requests. Please slow down.',
});

module.exports = { createLimiter, authLimiter, apiLimiter };
