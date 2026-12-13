const express = require('express');
const { protect } = require('../middleware/auth');
const { getSummary, getWeekly } = require('../controllers/summaryController');

const router = express.Router();

router.use(protect);

router.get('/', getSummary);
router.get('/weekly', getWeekly);

module.exports = router;