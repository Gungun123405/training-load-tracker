const express = require('express');
const { protect } = require('../middleware/auth');
const { createLog, listLogs, getLog, updateLog, deleteLog } = require('../controllers/logController');

const router = express.Router();

router.use(protect); // every log route requires a logged-in user

router.route('/').post(createLog).get(listLogs);
router.route('/:id').get(getLog).put(updateLog).delete(deleteLog);

module.exports = router;