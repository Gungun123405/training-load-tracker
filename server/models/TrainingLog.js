const mongoose = require('mongoose');
const { isValidDateString } = require('../utils/dates');

const SPORTS = ['football', 'run', 'gym', 'other'];

const trainingLogSchema = new mongoose.Schema(
    {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        date: {
            type: String,
            required: [true, 'Date is required'],
            validate: {
                validator: isValidDateString,
                message: 'Date must be a real date in YYYY-MM-DD format',
            },
        },
        sport: {
            type: String,
            required: [true, 'Sport is required'],
            enum: { values: SPORTS, message: `Sport must be one of: ${SPORTS.join(', ')}` },
        },
        durationMinutes: {
            type: Number,
            required: [true, 'Duration is required'],
            min: [1, 'Duration must be at least 1 minute'],
            max: [600, 'Duration cannot exceed 600 minutes'],
        },
        rpe: {
            type: Number,
            required: [true, 'RPE is required'],
            min: [0, 'RPE must be between 0 and 10'],
            max: [10, 'RPE must be between 0 and 10'],
        },
        notes: { type: String, trim: true, maxlength: [500, 'Notes cannot exceed 500 characters'] },
    },
    { timestamps: true, toJSON: { virtuals: true } }
);

// load = how hard x how long (computed, never stored)
trainingLogSchema.virtual('load').get(function () {
    return this.rpe * this.durationMinutes;
});

// speeds up "this user's logs in a date range"
trainingLogSchema.index({ user: 1, date: 1 });

module.exports = mongoose.model('TrainingLog', trainingLogSchema);