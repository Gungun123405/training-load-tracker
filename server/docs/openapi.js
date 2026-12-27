// OpenAPI 3 description of the API, served as interactive docs at /docs
const errorResponse = (description) => ({
    description,
    content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } },
});

const secured = [{ bearerAuth: [] }];

const idParam = {
    name: 'id',
    in: 'path',
    required: true,
    description: 'The log id (24 hex characters)',
    schema: { type: 'string', example: '6b1d2692e35eaa5d9916bfe9' },
};

module.exports = {
    openapi: '3.0.3',
    info: {
        title: 'Training Load Tracker API',
        version: '1.0.0',
        description:
            'REST API for logging training sessions and computing the acute:chronic workload ratio (ACWR). ' +
            'Log in or register to get a token, then press **Authorize** and paste it to try the protected endpoints.',
    },
    servers: [{ url: '/' }],
    tags: [
        { name: 'Auth' },
        { name: 'Logs' },
        { name: 'Summary' },
        { name: 'Health' },
    ],
    paths: {
        '/health': {
            get: {
                tags: ['Health'],
                summary: 'Liveness check',
                responses: {
                    200: {
                        description: 'The server process is running',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: { status: { type: 'string', example: 'ok' } },
                                },
                            },
                        },
                    },
                },
            },
        },
        '/ready': {
            get: {
                tags: ['Health'],
                summary: 'Readiness check (is the database connected?)',
                responses: {
                    200: { description: 'Connected to MongoDB' },
                    503: { description: 'Not connected to MongoDB' },
                },
            },
        },
        '/api/auth/register': {
            post: {
                tags: ['Auth'],
                summary: 'Create an account',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': { schema: { $ref: '#/components/schemas/RegisterInput' } },
                    },
                },
                responses: {
                    201: {
                        description: 'Account created',
                        content: { 'application/json': { schema: { $ref: '#/components/schemas/AuthResponse' } } },
                    },
                    400: errorResponse('Validation failed or the email already exists'),
                },
            },
        },
        '/api/auth/login': {
            post: {
                tags: ['Auth'],
                summary: 'Log in and receive a token',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': { schema: { $ref: '#/components/schemas/LoginInput' } },
                    },
                },
                responses: {
                    200: {
                        description: 'Logged in',
                        content: { 'application/json': { schema: { $ref: '#/components/schemas/AuthResponse' } } },
                    },
                    400: errorResponse('Missing or malformed fields'),
                    401: errorResponse('Invalid email or password'),
                },
            },
        },
        '/api/auth/me': {
            get: {
                tags: ['Auth'],
                summary: 'The logged-in user',
                security: secured,
                responses: {
                    200: {
                        description: 'Current user',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: { user: { $ref: '#/components/schemas/User' } },
                                },
                            },
                        },
                    },
                    401: errorResponse('Missing, invalid or expired token'),
                },
            },
        },
        '/api/logs': {
            get: {
                tags: ['Logs'],
                summary: "List the caller's sessions, newest first",
                security: secured,
                parameters: [
                    { name: 'sport', in: 'query', schema: { $ref: '#/components/schemas/Sport' } },
                    { name: 'from', in: 'query', description: 'First date to include (YYYY-MM-DD)', schema: { type: 'string', example: '2026-12-01' } },
                    { name: 'to', in: 'query', description: 'Last date to include (YYYY-MM-DD)', schema: { type: 'string', example: '2026-12-31' } },
                    { name: 'page', in: 'query', description: 'Whole number from 1 to 10000', schema: { type: 'integer', default: 1 } },
                    { name: 'limit', in: 'query', description: 'Page size, capped at 100', schema: { type: 'integer', default: 20 } },
                ],
                responses: {
                    200: {
                        description: 'A page of sessions',
                        content: { 'application/json': { schema: { $ref: '#/components/schemas/LogPage' } } },
                    },
                    400: errorResponse('Invalid filter or page'),
                    401: errorResponse('Not logged in'),
                },
            },
            post: {
                tags: ['Logs'],
                summary: 'Create a session',
                security: secured,
                requestBody: {
                    required: true,
                    content: { 'application/json': { schema: { $ref: '#/components/schemas/LogInput' } } },
                },
                responses: {
                    201: {
                        description: 'Session created',
                        content: {
                            'application/json': {
                                schema: { type: 'object', properties: { log: { $ref: '#/components/schemas/Log' } } },
                            },
                        },
                    },
                    400: errorResponse('Validation failed, or the date is in the future'),
                    401: errorResponse('Not logged in'),
                },
            },
        },
        '/api/logs/{id}': {
            get: {
                tags: ['Logs'],
                summary: 'One session',
                security: secured,
                parameters: [idParam],
                responses: {
                    200: {
                        description: 'The session',
                        content: {
                            'application/json': {
                                schema: { type: 'object', properties: { log: { $ref: '#/components/schemas/Log' } } },
                            },
                        },
                    },
                    400: errorResponse('Invalid id'),
                    401: errorResponse('Not logged in'),
                    404: errorResponse('Not found, or it belongs to another user'),
                },
            },
            put: {
                tags: ['Logs'],
                summary: 'Update a session (send only the fields to change)',
                security: secured,
                parameters: [idParam],
                requestBody: {
                    required: true,
                    content: { 'application/json': { schema: { $ref: '#/components/schemas/LogInput' } } },
                },
                responses: {
                    200: {
                        description: 'The updated session',
                        content: {
                            'application/json': {
                                schema: { type: 'object', properties: { log: { $ref: '#/components/schemas/Log' } } },
                            },
                        },
                    },
                    400: errorResponse('Validation failed or invalid id'),
                    401: errorResponse('Not logged in'),
                    404: errorResponse('Not found, or it belongs to another user'),
                },
            },
            delete: {
                tags: ['Logs'],
                summary: 'Delete a session',
                security: secured,
                parameters: [idParam],
                responses: {
                    200: { description: 'Deleted' },
                    400: errorResponse('Invalid id'),
                    401: errorResponse('Not logged in'),
                    404: errorResponse('Not found, or it belongs to another user'),
                },
            },
        },
        '/api/summary': {
            get: {
                tags: ['Summary'],
                summary: 'Workload ratios: rolling 7 vs 28 days, and the exponentially weighted version',
                description:
                    'Everything is calculated from the logs on each request, using "today" in the user\'s own time zone. ' +
                    'The status is `insufficient_data` until the first log is at least 28 days old.',
                security: secured,
                responses: {
                    200: {
                        description: 'The summary',
                        content: { 'application/json': { schema: { $ref: '#/components/schemas/Summary' } } },
                    },
                    401: errorResponse('Not logged in'),
                },
            },
        },
        '/api/summary/weekly': {
            get: {
                tags: ['Summary'],
                summary: 'Total load per 7-day block, oldest first',
                security: secured,
                parameters: [
                    { name: 'weeks', in: 'query', description: 'Whole number from 1 to 12', schema: { type: 'integer', default: 8 } },
                ],
                responses: {
                    200: {
                        description: 'Weekly totals',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        today: { type: 'string', example: '2026-12-13' },
                                        weeks: {
                                            type: 'array',
                                            items: {
                                                type: 'object',
                                                properties: {
                                                    weekStart: { type: 'string', example: '2026-12-07' },
                                                    weekEnd: { type: 'string', example: '2026-12-13' },
                                                    totalLoad: { type: 'number', example: 1500 },
                                                    sessions: { type: 'integer', example: 4 },
                                                },
                                            },
                                        },
                                    },
                                },
                            },
                        },
                    },
                    400: errorResponse('weeks must be a whole number from 1 to 12'),
                    401: errorResponse('Not logged in'),
                },
            },
        },
    },
    components: {
        securitySchemes: {
            bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
        },
        schemas: {
            Error: {
                type: 'object',
                properties: {
                    message: { type: 'string', example: 'Validation failed' },
                    details: { type: 'array', items: { type: 'string' }, example: ['RPE must be between 0 and 10'] },
                },
            },
            Sport: { type: 'string', enum: ['football', 'run', 'gym', 'other'] },
            User: {
                type: 'object',
                properties: {
                    id: { type: 'string', example: '6b1d2692e35eaa5d9916bfe9' },
                    name: { type: 'string', example: 'Gungun' },
                    email: { type: 'string', example: 'me@example.com' },
                    timezone: { type: 'string', example: 'Asia/Kolkata' },
                },
            },
            RegisterInput: {
                type: 'object',
                required: ['name', 'email', 'password'],
                properties: {
                    name: { type: 'string', example: 'Gungun' },
                    email: { type: 'string', example: 'me@example.com' },
                    password: { type: 'string', minLength: 8, description: '8 to 72 bytes', example: 'password123' },
                    timezone: { type: 'string', description: 'IANA time zone name; defaults to UTC', example: 'Asia/Kolkata' },
                },
            },
            LoginInput: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                    email: { type: 'string', example: 'me@example.com' },
                    password: { type: 'string', example: 'password123' },
                },
            },
            AuthResponse: {
                type: 'object',
                properties: {
                    token: { type: 'string' },
                    user: { $ref: '#/components/schemas/User' },
                },
            },
            LogInput: {
                type: 'object',
                required: ['date', 'sport', 'durationMinutes', 'rpe'],
                properties: {
                    date: { type: 'string', description: 'YYYY-MM-DD, not in the future in your time zone', example: '2026-12-11' },
                    sport: { $ref: '#/components/schemas/Sport' },
                    durationMinutes: { type: 'number', minimum: 1, maximum: 600, example: 60 },
                    rpe: { type: 'number', minimum: 0, maximum: 10, description: 'How hard it felt', example: 7 },
                    notes: { type: 'string', maxLength: 500 },
                },
            },
            Log: {
                allOf: [
                    { $ref: '#/components/schemas/LogInput' },
                    {
                        type: 'object',
                        properties: {
                            _id: { type: 'string', example: '6b1d2692e35eaa5d9916bfe9' },
                            load: { type: 'number', description: 'rpe x durationMinutes', example: 420 },
                            createdAt: { type: 'string', format: 'date-time' },
                            updatedAt: { type: 'string', format: 'date-time' },
                        },
                    },
                ],
            },
            LogPage: {
                type: 'object',
                properties: {
                    logs: { type: 'array', items: { $ref: '#/components/schemas/Log' } },
                    page: { type: 'integer', example: 1 },
                    limit: { type: 'integer', example: 20 },
                    total: { type: 'integer', example: 15 },
                    pages: { type: 'integer', example: 1 },
                },
            },
            RatioStatus: {
                type: 'string',
                enum: ['low', 'optimal', 'caution', 'high', 'insufficient_data', 'no_recent_load'],
            },
            Ewma: {
                type: 'object',
                properties: {
                    acute: { type: 'number', example: 188.69 },
                    chronic: { type: 'number', example: 165.99 },
                    ratio: { type: 'number', nullable: true, example: 1.14 },
                    status: { $ref: '#/components/schemas/RatioStatus' },
                    historyDays: { type: 'integer', example: 33 },
                },
            },
            Summary: {
                type: 'object',
                properties: {
                    today: { type: 'string', example: '2026-12-13' },
                    timezone: { type: 'string', example: 'Asia/Kolkata' },
                    acute: { type: 'number', example: 214.29 },
                    chronic: { type: 'number', example: 153.39 },
                    ratio: { type: 'number', nullable: true, example: 1.4 },
                    status: { $ref: '#/components/schemas/RatioStatus' },
                    historyDays: { type: 'integer', example: 33 },
                    daily: {
                        type: 'array',
                        description: 'The last 28 days, oldest first; rest days have load 0',
                        items: {
                            type: 'object',
                            properties: {
                                date: { type: 'string', example: '2026-12-12' },
                                load: { type: 'number', example: 160 },
                            },
                        },
                    },
                    ewma: { $ref: '#/components/schemas/Ewma' },
                },
            },
        },
    },
};
