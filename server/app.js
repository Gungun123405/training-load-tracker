const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const mongoose = require('mongoose');
const swaggerUi = require('swagger-ui-express');
const openapi = require('./docs/openapi');
const authRoutes = require('./routes/authRoutes');
const logRoutes = require('./routes/logRoutes');
const summaryRoutes = require('./routes/summaryRoutes');
const { authLimiter, apiLimiter } = require('./middleware/rateLimit');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

// The API runs behind nginx (and optionally Caddy), so the real client address arrives in the
// X-Forwarded-For header. TRUST_PROXY is how many proxies sit in front of the API. Without this,
// every visitor would look like the same address to the rate limiter.
app.set('trust proxy', Number(process.env.TRUST_PROXY ?? 1));

// standard security headers. The content security policy is off on purpose: this server only
// sends JSON and the Swagger page, and the policy's upgrade-insecure-requests rule would break
// /docs when it is served over plain http.
app.use(helmet({ contentSecurityPolicy: false }));

// The browser app and the API share one address (Vite proxy in development, nginx in Docker), so
// cross-origin calls are blocked unless CORS_ORIGIN lists the allowed origins (comma separated).
app.use(
    cors({
        origin: process.env.CORS_ORIGIN
            ? process.env.CORS_ORIGIN.split(',').map((origin) => origin.trim())
            : false,
    })
);
app.use(express.json());

// liveness: is the process running?
app.get('/health', (req, res) => {
    res.json({ status: 'ok' });
});

// readiness: is the database connected?
app.get('/ready', (req, res) => {
    if (mongoose.connection.readyState === 1) {
        return res.json({ status: 'ready' });
    }
    res.status(503).json({ status: 'not ready' });
});

// interactive API documentation
app.use('/docs', swaggerUi.serve, swaggerUi.setup(openapi));

// rate limits: a strict one on login and register, a generous one on the rest of the API
app.use('/api', apiLimiter);
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);

app.use('/api/auth', authRoutes);
app.use('/api/logs', logRoutes);
app.use('/api/summary', summaryRoutes);

// these two must come last
app.use(notFound);
app.use(errorHandler);

module.exports = app;
