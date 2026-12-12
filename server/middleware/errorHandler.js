const AppError = require('../utils/AppError');
// Runs when no route matched the URL
const notFound = (req, res, next) => {
    next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
};

// Runs when anything throws an error
const errorHandler = (err, req, res, next) => {
    let status = err.statusCode || 500;
    let message = err.message;
    let details;

    if (err.name === 'ValidationError') {
        status = 400;
        details = Object.values(err.errors).map((e) => e.message);
    }

    if (err.name === 'CastError') {
        status = 400;
        message = 'Invalid id';
    }

    if (err.code === 11000) {
        status = 400;
        message = 'That value already exists';
    }

    if (err.type === 'entity.parse.failed') {
        status = 400;
        message = 'Invalid JSON';
    }

    if (status === 500) {
        console.error(err);                  // the real error stays in terminal
        message = 'Something went wrong';    // user message
    }

    res.status(status).json({ message, details });
};

module.exports = { notFound, errorHandler };