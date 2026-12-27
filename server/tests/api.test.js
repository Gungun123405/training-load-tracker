process.env.JWT_SECRET = 'test-secret';
process.env.JWT_EXPIRES_IN = '1d';

const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const app = require('../app');
const User = require('../models/User');
const TrainingLog = require('../models/TrainingLog');
const { todayInZone, addDays } = require('../utils/dates');

jest.setTimeout(30000);

let mongod;

beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    // runtimeAdapters works around a MongoDB driver 7.6+ bug that appears inside Jest
    await mongoose.connect(mongod.getUri(), { runtimeAdapters: { os: require('os') } });
    // make sure the unique indexes exist before any test relies on them
    await Promise.all([User.init(), TrainingLog.init()]);
});

afterAll(async () => {
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
});

beforeEach(async () => {
    await Promise.all([User.deleteMany({}), TrainingLog.deleteMany({})]);
    const left = await User.countDocuments();
    if (left !== 0) {
        throw new Error(`Database was not cleared before the test (${left} users left)`);
    }
});

// ---------- helpers ----------
const TODAY = () => todayInZone('UTC');

let counter = 0;
const uniqueEmail = () => `user${++counter}@example.com`;

// raw registration request: use this when the test checks the response itself
const register = (overrides = {}) =>
    request(app)
        .post('/api/auth/register')
        .send({
            name: 'Test User',
            email: uniqueEmail(),
            password: 'password123',
            timezone: 'UTC',
            ...overrides,
        });

// creates a user and fails loudly if registration does not return 201
const makeUser = async (overrides = {}) => {
    const res = await register(overrides);
    if (res.status !== 201) {
        throw new Error(`Could not create test user: ${res.status} ${JSON.stringify(res.body)}`);
    }
    return { token: res.body.token, email: res.body.user.email, id: res.body.user.id };
};

const auth = (token) => ({ Authorization: `Bearer ${token}` });

const logBody = (overrides = {}) => ({
    date: TODAY(),
    sport: 'football',
    durationMinutes: 60,
    rpe: 7,
    ...overrides,
});

const createLog = (token, overrides) =>
    request(app).post('/api/logs').set(auth(token)).send(logBody(overrides));

// ---------- infrastructure and error handling ----------
describe('infrastructure and error handling', () => {
    test('/health returns ok and /ready returns ready when the database is connected', async () => {
        const health = await request(app).get('/health');
        expect(health.status).toBe(200);
        expect(health.body.status).toBe('ok');

        const ready = await request(app).get('/ready');
        expect(ready.status).toBe(200);
        expect(ready.body.status).toBe('ready');
    });

    test('an unknown route returns a JSON 404', async () => {
        const res = await request(app).get('/nonexistent');
        expect(res.status).toBe(404);
        expect(res.body.message).toMatch(/Route not found/);
    });

    test('a malformed JSON body returns 400', async () => {
        const res = await request(app)
            .post('/api/auth/login')
            .set('Content-Type', 'application/json')
            .send('{bad');
        expect(res.status).toBe(400);
        expect(res.body.message).toBe('Invalid JSON');
    });

    test('API docs are served at /docs', async () => {
        const res = await request(app).get('/docs/');
        expect(res.status).toBe(200);
    });
});

// ---------- auth ----------
describe('auth', () => {
    test('register returns 201 with a token and never exposes the password', async () => {
        const res = await register();
        expect(res.status).toBe(201);
        expect(typeof res.body.token).toBe('string');
        expect(res.body.user.password).toBeUndefined();
    });

    test('the stored password is a bcrypt hash, not plain text', async () => {
        const { email } = await makeUser();
        const user = await User.findOne({ email }).select('+password');
        expect(user.password).not.toBe('password123');
        expect(user.password).toMatch(/^\$2[aby]\$/);
    });

    test('a duplicate email is rejected', async () => {
        const email = uniqueEmail();
        await makeUser({ email });
        const res = await register({ email });
        expect(res.status).toBe(400);
        expect(res.body.message).toBe('That value already exists');
    });

    test.each([
        ['a short password', { password: '123' }],
        ['a password over 72 bytes', { password: 'a'.repeat(73) }],
        ['an invalid timezone', { timezone: 'Mars/Base' }],
        ['an invalid email', { email: 'notanemail' }],
    ])('register rejects %s', async (_label, overrides) => {
        const res = await register(overrides);
        expect(res.status).toBe(400);
    });

    test('login succeeds with the right password and fails the same way for a wrong password and an unknown email', async () => {
        const { email } = await makeUser();

        const ok = await request(app)
            .post('/api/auth/login')
            .send({ email, password: 'password123' });
        expect(ok.status).toBe(200);
        expect(typeof ok.body.token).toBe('string');

        const wrong = await request(app)
            .post('/api/auth/login')
            .send({ email, password: 'wrongpass1' });
        const unknown = await request(app)
            .post('/api/auth/login')
            .send({ email: 'nobody@example.com', password: 'password123' });

        expect(wrong.status).toBe(401);
        expect(unknown.status).toBe(401);
        expect(wrong.body.message).toBe(unknown.body.message);
    });

    test('login rejects an object in place of an email (NoSQL injection)', async () => {
        await makeUser();
        const res = await request(app)
            .post('/api/auth/login')
            .send({ email: { $gt: '' }, password: 'password123' });
        expect(res.status).toBe(400);
    });

    test('/me requires a valid token', async () => {
        const { token, email } = await makeUser();

        const none = await request(app).get('/api/auth/me');
        expect(none.status).toBe(401);

        const good = await request(app).get('/api/auth/me').set(auth(token));
        expect(good.status).toBe(200);
        expect(good.body.user.email).toBe(email);

        const tampered = token.slice(0, 40) + (token[40] === 'a' ? 'b' : 'a') + token.slice(41);
        const bad = await request(app).get('/api/auth/me').set(auth(tampered));
        expect(bad.status).toBe(401);
    });
});

// ---------- training logs ----------
describe('training logs', () => {
    test('create returns 201 with a computed load', async () => {
        const { token } = await makeUser();
        const res = await createLog(token);
        expect(res.status).toBe(201);
        expect(res.body.log.load).toBe(420);
    });

    test.each([
        ['RPE above 10', { rpe: 11 }],
        ['a duration of 0', { durationMinutes: 0 }],
        ['an unknown sport', { sport: 'chess' }],
        ['an impossible date', { date: '2026-02-31' }],
        ['a future date', { date: addDays(todayInZone('UTC'), 2) }],
    ])('create rejects %s', async (_label, overrides) => {
        const { token } = await makeUser();
        const res = await createLog(token, overrides);
        expect(res.status).toBe(400);
    });

    test('logs require authentication', async () => {
        const res = await request(app).get('/api/logs');
        expect(res.status).toBe(401);
    });

    test('update recalculates the load', async () => {
        const { token } = await makeUser();
        const created = await createLog(token);
        expect(created.status).toBe(201);
        const res = await request(app)
            .put(`/api/logs/${created.body.log._id}`)
            .set(auth(token))
            .send({ rpe: 8 });
        expect(res.status).toBe(200);
        expect(res.body.log.load).toBe(480);
    });

    test("a user cannot read, change or delete another user's log", async () => {
        const a = await makeUser();
        const b = await makeUser();
        const created = await createLog(a.token);
        expect(created.status).toBe(201);
        const id = created.body.log._id;

        const get = await request(app).get(`/api/logs/${id}`).set(auth(b.token));
        const put = await request(app).put(`/api/logs/${id}`).set(auth(b.token)).send({ rpe: 1 });
        const del = await request(app).delete(`/api/logs/${id}`).set(auth(b.token));
        expect(get.status).toBe(404);
        expect(put.status).toBe(404);
        expect(del.status).toBe(404);

        // user A's log is untouched
        const still = await request(app).get(`/api/logs/${id}`).set(auth(a.token));
        expect(still.status).toBe(200);
        expect(still.body.log.rpe).toBe(7);
    });

    test("the list only contains the caller's logs", async () => {
        const a = await makeUser();
        const b = await makeUser();
        await createLog(a.token);
        await createLog(a.token, { date: addDays(TODAY(), -1) });
        await createLog(b.token);

        const listA = await request(app).get('/api/logs').set(auth(a.token));
        const listB = await request(app).get('/api/logs').set(auth(b.token));
        expect(listA.body.total).toBe(2);
        expect(listB.body.total).toBe(1);
    });

    test('an invalid id, page or filter returns 400', async () => {
        const { token } = await makeUser();
        const badId = await request(app).get('/api/logs/abc').set(auth(token));
        const badPage = await request(app).get('/api/logs?page=0').set(auth(token));
        const badSport = await request(app).get('/api/logs?sport=chess').set(auth(token));
        expect(badId.status).toBe(400);
        expect(badPage.status).toBe(400);
        expect(badSport.status).toBe(400);
    });
});

// ---------- summary ----------
describe('summary', () => {
    test('matches the hand-calculated ACWR values', async () => {
        const { token } = await makeUser();
        // loads: 420 today, 270 yesterday, 450 eight days ago
        await createLog(token, { date: TODAY(), durationMinutes: 60, rpe: 7 });
        await createLog(token, { date: addDays(TODAY(), -1), durationMinutes: 45, rpe: 6 });
        await createLog(token, { date: addDays(TODAY(), -8), durationMinutes: 90, rpe: 5 });

        const res = await request(app).get('/api/summary').set(auth(token));
        expect(res.status).toBe(200);
        expect(res.body.acute).toBe(98.57); // (420 + 270) / 7
        expect(res.body.chronic).toBe(40.71); // (420 + 270 + 450) / 28
        expect(res.body.ratio).toBe(2.42);
        expect(res.body.historyDays).toBe(9);
        expect(res.body.status).toBe('insufficient_data');
        expect(res.body.daily).toHaveLength(28);
    });

    test('several sessions on one day are summed into one daily total', async () => {
        const { token } = await makeUser();
        await createLog(token, { durationMinutes: 60, rpe: 7 }); // 420
        await createLog(token, { durationMinutes: 30, rpe: 4 }); // 120

        const res = await request(app).get('/api/summary').set(auth(token));
        expect(res.status).toBe(200);
        const today = res.body.daily[res.body.daily.length - 1];
        expect(today.load).toBe(540);
    });

    test('a user only sees their own data in the summary', async () => {
        const a = await makeUser();
        const b = await makeUser();
        await createLog(a.token);

        const res = await request(app).get('/api/summary').set(auth(b.token));
        expect(res.status).toBe(200);
        expect(res.body.acute).toBe(0);
        expect(res.body.chronic).toBe(0);
        expect(res.body.ratio).toBeNull();
        expect(res.body.historyDays).toBe(0);
    });

    test('weekly totals are correct and the weeks parameter is validated', async () => {
        const { token } = await makeUser();
        await createLog(token, { date: TODAY(), durationMinutes: 60, rpe: 7 }); // 420
        await createLog(token, { date: addDays(TODAY(), -1), durationMinutes: 45, rpe: 6 }); // 270
        await createLog(token, { date: addDays(TODAY(), -8), durationMinutes: 90, rpe: 5 }); // 450

        const res = await request(app).get('/api/summary/weekly').set(auth(token));
        expect(res.status).toBe(200);
        expect(res.body.weeks).toHaveLength(8);
        expect(res.body.weeks[7].totalLoad).toBe(690);
        expect(res.body.weeks[6].totalLoad).toBe(450);

        const zero = await request(app).get('/api/summary/weekly?weeks=0').set(auth(token));
        const text = await request(app).get('/api/summary/weekly?weeks=abc').set(auth(token));
        expect(zero.status).toBe(400);
        expect(text.status).toBe(400);
    });

    test('summary requires authentication', async () => {
        const res = await request(app).get('/api/summary');
        expect(res.status).toBe(401);
    });

    test('summary includes an EWMA block', async () => {
        const { token } = await makeUser();
        await createLog(token, { durationMinutes: 60, rpe: 7 }); // 420 today
        const res = await request(app).get('/api/summary').set(auth(token));
        expect(res.status).toBe(200);
        expect(res.body.ewma.acute).toBe(420);
        expect(res.body.ewma.chronic).toBe(420);
        expect(res.body.ewma.ratio).toBe(1);
        expect(res.body.ewma.status).toBe('insufficient_data');
    });
});