const pincodeService = require('../services/pincodeService');
const logger = require('../utils/logger');

// @desc    Lookup city, district, state & delivery info from PIN code
// @route   GET /api/pincode/:pincode
// @access  Public
exports.lookupPincode = async (req, res, next) => {
  try {
    const { pincode } = req.params;
    const result = await pincodeService.lookupPincode(pincode);

    if (!result.valid) {
      return res.status(400).json({
        success: false,
        valid: false,
        message: result.message || 'Invalid PIN code'
      });
    }

    res.status(200).json({
      success: true, valid: true,
      data: result
    });
  } catch (error) {
    logger.error('PincodeController.lookupPincode', 'Pincode lookup failed', error);
    next(error);
  }
};

// @desc    Verify whether PIN code matches entered City and State
// @route   POST /api/pincode/verify
// @access  Public
exports.verifyCityAndPincode = async (req, res, next) => {
  try {
    const { pincode, city, state } = req.body;

    if (!pincode) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a PIN code'
      });
    }

    if (!city && !state) {
      return res.status(400).json({
        success: false,
        message: 'Please provide at least a City or State to verify against the PIN code'
      });
    }

    const result = await pincodeService.verifyCityAndPincode(pincode, city, state);

    if (!result.isValid) {
      return res.status(400).json({
        success: false,
        isValid: false,
        isMatch: false,
        message: result.message
      });
    }

    res.status(200).json({
      success: true, valid: true,
      data: result
    });
  } catch (error) {
    logger.error('PincodeController.verifyCityAndPincode', 'Pincode verification failed', error);
    next(error);
  }
};

// @desc    Lookup PIN codes by city / post office name
// @route   GET /api/pincode/city/:cityName
// @access  Public
exports.lookupCity = async (req, res, next) => {
  try {
    const { cityName } = req.params;
    const result = await pincodeService.lookupCity(cityName);
    res.status(200).json(result);
  } catch (error) {
    logger.error('PincodeController.lookupCity', 'City lookup failed', error);
    next(error);
  }
};
