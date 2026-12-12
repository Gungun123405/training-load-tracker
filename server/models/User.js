const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
    {
        name: { type: String, required: [true, 'Name is required'], trim: true },
        email: {
            type: String,
            required: [true, 'Email is required'],
            unique: true,
            lowercase: true,
            trim: true,
            match: [/^\S+@\S+\.\S+$/, 'Enter a valid email'],
        },
        password: {
            type: String,
            required: [true, 'Password is required'],
            select: false,
        },
        timezone: { type: String, default: 'UTC' },
    },
    { timestamps: true }
);

module.exports = mongoose.model('User', userSchema);