const mongoose = require('mongoose');

mongoose.connection.on('disconnected', () => console.log('MongoDB disconnected'));
mongoose.connection.on('error', (err) => console.log(`MongoDB error: ${err.message}`));

const connectdb = async () => {
    try {
        const conn = await mongoose.connect(process.env.MONGO_URI);
        console.log(`MongoDB connected ${conn.connection.host}`);
    }
    catch (err) {
        console.error(`Error : ${err.message}`);
        process.exit(1);
    }
};

module.exports = connectdb;