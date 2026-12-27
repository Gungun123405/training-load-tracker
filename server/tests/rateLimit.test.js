const express = require('express');
const request = require('supertest');
const { createLimiter } = require('../middleware/rateLimit');

const appWith = (limiter) => {
    const app = express();
    app.set('trust proxy', 1);
    app.get('/x', limiter, (req, res) => res.json({ ok: true }));
    return app;
};

describe('rate limiter', () => {
    test('blocks requests over the limit with a 429 and the standard error shape', async () => {
        const app = appWith(
            createLimiter({ windowMs: 60000, limit: 2, message: 'Too many tries', skip: () => false })
        );
        expect((await request(app).get('/x')).status).toBe(200);
        expect((await request(app).get('/x')).status).toBe(200);
        const blocked = await request(app).get('/x');
        expect(blocked.status).toBe(429);
        expect(blocked.body).toEqual({ message: 'Too many tries' });
    });

    test('counts each client address separately when behind a proxy', async () => {
        const app = appWith(
            createLimiter({ windowMs: 60000, limit: 1, message: 'Too many tries', skip: () => false })
        );
        const a = () => request(app).get('/x').set('X-Forwarded-For', '203.0.113.1');
        const b = () => request(app).get('/x').set('X-Forwarded-For', '203.0.113.2');
        expect((await a()).status).toBe(200);
        expect((await a()).status).toBe(429);
        expect((await b()).status).toBe(200); // a different client is not affected
    });

    test('is skipped by default when NODE_ENV is "test", so API tests are not throttled', async () => {
        const app = appWith(createLimiter({ windowMs: 60000, limit: 1, message: 'Too many tries' }));
        expect((await request(app).get('/x')).status).toBe(200);
        expect((await request(app).get('/x')).status).toBe(200);
    });
});
