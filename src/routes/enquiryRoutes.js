const express = require('express');
const router = express.Router();
const { submitEnquiry, getEnquiries, replyEnquiry } = require('../controllers/enquiryController');
const { protect, authorize } = require('../middlewares/authMiddleware');

// Public: submit enquiry
router.post('/', submitEnquiry);

// Admin-only: list all enquiries
router.get('/', protect, authorize('admin'), getEnquiries);

// Admin-only: reply to a specific enquiry
router.post('/:id/reply', protect, authorize('admin'), replyEnquiry);

module.exports = router;
