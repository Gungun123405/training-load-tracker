const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const swaggerUi = require('swagger-ui-express');
const openapi = require('./docs/openapi');
const authRoutes = require('./routes/authRoutes');
const logRoutes = require('./routes/logRoutes');
const summaryRoutes = require('./routes/summaryRoutes');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

app.use(cors());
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

app.use('/api/auth', authRoutes);
app.use('/api/logs', logRoutes);
app.use('/api/summary', summaryRoutes);


app.use(notFound);
app.use(errorHandler);

module.exports = app;