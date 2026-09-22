const express = require('express');
const router = express.Router();
const {
  lookupPincode,
  verifyCityAndPincode,
  lookupCity
} = require('../controllers/pincodeController');

// All pincode routes are public for fast UI auto-completion on both showcasing and billing sites
router.get('/:pincode', lookupPincode);
router.post('/verify', verifyCityAndPincode);
router.get('/city/:cityName', lookupCity);

module.exports = router;
