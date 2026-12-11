require('dotenv').config();
const app = require('./app');
const connectdb = require('./config/db');


const PORT = process.env.PORT || 5000;

const start = async () => {
    await connectdb();
    app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
    });
};

start();