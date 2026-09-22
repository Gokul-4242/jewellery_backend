const express = require('express');
const router = express.Router();
const { login, register, updatePassword, getMe } = require('../controllers/authController');
const { protect } = require('../middlewares/authMiddleware');

router.post('/login', login);
router.post('/register', register);
router.post('/signup', register); // Alias for signup
router.get('/me', protect, getMe);
router.put('/updatepassword', protect, updatePassword);

module.exports = router;
