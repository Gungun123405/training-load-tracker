const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');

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

module.exports = app