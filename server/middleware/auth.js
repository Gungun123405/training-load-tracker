const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');

const protect = async (req, res, next) => {
    const header = req.headers.authorization;

    // 1. the request must carry "Authorization: Bearer <token>"
    if (!header || !header.startsWith('Bearer ')) {
        throw new AppError('Not authorised: no token', 401);
    }

    const token = header.split(' ')[1];

    // 2. check the signature and expiry (throws if tampered with or expired)
    let decoded;
    try {
        decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
        throw new AppError('Not authorised: invalid or expired token', 401);
    }

    // 3. the token must belong to a user that still exists
    const user = await User.findById(decoded.id);
    if (!user) {
        throw new AppError('Not authorised: user no longer exists', 401);
    }

    // 4. attach the user so later handlers know who is asking
    req.user = user;
    next();
};

module.exports = { protect };