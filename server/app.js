const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const authRoutes = require('./routes/authRoutes');
const logRoutes = require('./routes/logRoutes');
const summaryRoutes = require('./routes/summaryRoutes');
const swaggerUi = require('swagger-ui-express');
const openapi = require('./docs/openapi');

app.use('/docs', swaggerUi.serve, swaggerUi.setup(openapi));


const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();
app.use(cors());
app.use(express.json());

app.get('/health', (req, res) => {
    res.json({ status: 'ok' });
});

app.get('/ready', (req, res) => {
    if (mongoose.connection.readyState === 1) {
        return res.json({ status: 'ready' });
    }
    res.status(503).json({ status: 'not ready' });
});

app.use('/api/auth', authRoutes);
app.use('/api/logs', logRoutes);
app.use('/api/summary', summaryRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app