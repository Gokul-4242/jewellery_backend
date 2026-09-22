/**
 * Service for Indian PIN code validation, city/district auto-complete,
 * and delivery serviceability verification.
 */
const logger = require('../utils/logger');

// In-memory cache for fast lookups (24-hour TTL)
const cache = new Map();
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

// Offline fallback dictionary for major regions to ensure 100% uptime
const OFFLINE_PINCODE_MAP = {
  // Tamil Nadu
  '641001': { city: 'Coimbatore', district: 'Coimbatore', state: 'Tamil Nadu', postOffices: ['Coimbatore H.O', 'R.S.Puram'] },
  '641002': { city: 'Coimbatore', district: 'Coimbatore', state: 'Tamil Nadu', postOffices: ['R.S.Puram West'] },
  '641018': { city: 'Coimbatore', district: 'Coimbatore', state: 'Tamil Nadu', postOffices: ['Ramanathapuram', 'Singanallur'] },
  '600001': { city: 'Chennai', district: 'Chennai', state: 'Tamil Nadu', postOffices: ['Chennai G.P.O.'] },
  '600017': { city: 'Chennai', district: 'Chennai', state: 'Tamil Nadu', postOffices: ['T. Nagar'] },
  '625001': { city: 'Madurai', district: 'Madurai', state: 'Tamil Nadu', postOffices: ['Madurai H.O'] },
  '620001': { city: 'Tiruchirappalli', district: 'Tiruchirappalli', state: 'Tamil Nadu', postOffices: ['Tiruchirappalli H.O'] },
  '636001': { city: 'Salem', district: 'Salem', state: 'Tamil Nadu', postOffices: ['Salem H.O'] },
  '638001': { city: 'Erode', district: 'Erode', state: 'Tamil Nadu', postOffices: ['Erode H.O'] },
  '641601': { city: 'Tiruppur', district: 'Tiruppur', state: 'Tamil Nadu', postOffices: ['Tiruppur H.O'] },

  // Karnataka
  '560001': { city: 'Bengaluru', district: 'Bengaluru', state: 'Karnataka', postOffices: ['Bangalore G.P.O.'] },
  '560034': { city: 'Bengaluru', district: 'Bengaluru', state: 'Karnataka', postOffices: ['Koramangala'] },
  '570001': { city: 'Mysuru', district: 'Mysuru', state: 'Karnataka', postOffices: ['Mysore H.O'] },

  // Maharashtra
  '400001': { city: 'Mumbai', district: 'Mumbai', state: 'Maharashtra', postOffices: ['Mumbai G.P.O.'] },
  '400050': { city: 'Mumbai', district: 'Mumbai', state: 'Maharashtra', postOffices: ['Bandra West'] },
  '411001': { city: 'Pune', district: 'Pune', state: 'Maharashtra', postOffices: ['Pune H.O'] },

  // Delhi / NCR
  '110001': { city: 'New Delhi', district: 'Central Delhi', state: 'Delhi', postOffices: ['New Delhi G.P.O.'] },
  '122001': { city: 'Gurugram', district: 'Gurgaon', state: 'Haryana', postOffices: ['Gurgaon H.O'] },
  '201301': { city: 'Noida', district: 'Gautam Buddha Nagar', state: 'Uttar Pradesh', postOffices: ['Noida H.O'] },

  // Telangana & AP
  '500001': { city: 'Hyderabad', district: 'Hyderabad', state: 'Telangana', postOffices: ['Hyderabad G.P.O.'] },
  '530001': { city: 'Visakhapatnam', district: 'Visakhapatnam', state: 'Andhra Pradesh', postOffices: ['Visakhapatnam H.O'] },

  // West Bengal
  '700001': { city: 'Kolkata', district: 'Kolkata', state: 'West Bengal', postOffices: ['Kolkata G.P.O.'] },

  // Gujarat
  '380001': { city: 'Ahmedabad', district: 'Ahmedabad', state: 'Gujarat', postOffices: ['Ahmedabad G.P.O.'] },
  '395001': { city: 'Surat', district: 'Surat', state: 'Gujarat', postOffices: ['Surat H.O'] },

  // Kerala
  '682001': { city: 'Kochi', district: 'Ernakulam', state: 'Kerala', postOffices: ['Ernakulam H.O'] },
  '695001': { city: 'Thiruvananthapuram', district: 'Thiruvananthapuram', state: 'Kerala', postOffices: ['Trivandrum H.O'] }
};

/**
 * Validates PIN code format (6 digits, doesn't start with 0).
 */
const isValidPincodeFormat = (pincode) => {
  if (!pincode) return false;
  return /^[1-9][0-9]{5}$/.test(String(pincode).trim());
};

/**
 * Calculates delivery estimates and serviceability rules for jewellery.
 */
const calculateDeliveryInfo = (state, pincode) => {
  const s = (state || '').toLowerCase();
  const isSouthIndia = ['tamil nadu', 'kerala', 'karnataka', 'andhra pradesh', 'telangana', 'puducherry'].includes(s);
  const isHomeState = s === 'tamil nadu';

  return {
    serviceable: true,
    codAvailable: true,
    estimatedDays: isHomeState ? 2 : (isSouthIndia ? 3 : 5),
    shippingCharge: 0, // Free insured jewellery delivery
    courierPartner: 'BlueDart / BVC Secured Logistics',
    insuranceIncluded: true
  };
};

/**
 * Look up a PIN code using cache -> India Post Public API -> offline fallback.
 */
const lookupPincode = async (pincode) => {
  const pin = String(pincode).trim();

  if (!isValidPincodeFormat(pin)) {
    return {
      valid: false,
      message: 'Invalid PIN code format. Please provide a 6-digit Indian PIN code.'
    };
  }

  // 1. Check in-memory cache
  const cached = cache.get(pin);
  if (cached && (Date.now() - cached.timestamp < CACHE_TTL_MS)) {
    return { valid: true, fromCache: true, ...cached.data };
  }

  // 2. Query India Post Public API
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4000); // 4s timeout

    const response = await fetch(`https://api.postalpincode.in/pincode/${pin}`, {
      signal: controller.signal
    });
    clearTimeout(timeoutId);

    if (response.ok) {
      const data = await response.json();
      if (Array.isArray(data) && data[0]?.Status === 'Success' && Array.isArray(data[0].PostOffice) && data[0].PostOffice.length > 0) {
        const offices = data[0].PostOffice;
        const primary = offices[0];

        const resultData = {
          pincode: pin,
          city: primary.District || primary.Block || primary.Name,
          district: primary.District,
          state: primary.State,
          country: primary.Country || 'India',
          postOffices: offices.map(o => o.Name),
          delivery: calculateDeliveryInfo(primary.State, pin)
        };

        // Cache result
        cache.set(pin, { timestamp: Date.now(), data: resultData });

        return {
          valid: true,
          ...resultData
        };
      }
    }
  } catch (err) {
    logger.warn('PincodeService.lookupPincode', 'External API failed, falling back to offline', { message: err.message });
    // If external API times out or fails, gracefully continue to offline fallback
  }

  // 3. Check offline fallback dictionary
  if (OFFLINE_PINCODE_MAP[pin]) {
    const fallback = OFFLINE_PINCODE_MAP[pin];
    const resultData = {
      pincode: pin,
      city: fallback.city,
      district: fallback.district,
      state: fallback.state,
      country: 'India',
      postOffices: fallback.postOffices,
      delivery: calculateDeliveryInfo(fallback.state, pin)
    };
    return { valid: true, ...resultData };
  }

  // 4. If valid 6-digit format but unknown, return regional approximation based on first 2 digits (Postal Circles)
  const circleMap = {
    '11': { state: 'Delhi', city: 'Delhi' },
    '12': { state: 'Haryana', city: 'Haryana' },
    '13': { state: 'Haryana', city: 'Haryana' },
    '14': { state: 'Punjab', city: 'Punjab' },
    '15': { state: 'Punjab', city: 'Punjab' },
    '16': { state: 'Chandigarh', city: 'Chandigarh' },
    '17': { state: 'Himachal Pradesh', city: 'Himachal' },
    '18': { state: 'Jammu & Kashmir', city: 'J&K' },
    '19': { state: 'Jammu & Kashmir', city: 'J&K' },
    '20': { state: 'Uttar Pradesh', city: 'Uttar Pradesh' },
    '28': { state: 'Uttar Pradesh', city: 'Uttar Pradesh' },
    '30': { state: 'Rajasthan', city: 'Rajasthan' },
    '34': { state: 'Rajasthan', city: 'Rajasthan' },
    '36': { state: 'Gujarat', city: 'Gujarat' },
    '39': { state: 'Gujarat', city: 'Gujarat' },
    '40': { state: 'Maharashtra', city: 'Mumbai / Maharashtra' },
    '44': { state: 'Maharashtra', city: 'Maharashtra' },
    '45': { state: 'Madhya Pradesh', city: 'Madhya Pradesh' },
    '49': { state: 'Chhattisgarh', city: 'Chhattisgarh' },
    '50': { state: 'Telangana', city: 'Hyderabad / Telangana' },
    '53': { state: 'Andhra Pradesh', city: 'Andhra Pradesh' },
    '56': { state: 'Karnataka', city: 'Bengaluru / Karnataka' },
    '59': { state: 'Karnataka', city: 'Karnataka' },
    '60': { state: 'Tamil Nadu', city: 'Chennai / Tamil Nadu' },
    '64': { state: 'Tamil Nadu', city: 'Coimbatore / Tamil Nadu' },
    '62': { state: 'Tamil Nadu', city: 'Madurai / Tamil Nadu' },
    '67': { state: 'Kerala', city: 'Kerala' },
    '69': { state: 'Kerala', city: 'Kerala' },
    '70': { state: 'West Bengal', city: 'Kolkata / West Bengal' },
    '74': { state: 'West Bengal', city: 'West Bengal' },
    '75': { state: 'Odisha', city: 'Odisha' },
    '80': { state: 'Bihar', city: 'Bihar' },
    '83': { state: 'Jharkhand', city: 'Jharkhand' },
  };

  const prefix = pin.substring(0, 2);
  const approx = circleMap[prefix];

  if (approx) {
    return {
      valid: true,
      pincode: pin,
      city: approx.city,
      district: approx.city,
      state: approx.state,
      country: 'India',
      postOffices: [],
      delivery: calculateDeliveryInfo(approx.state, pin),
      isEstimated: true
    };
  }

  return {
    valid: false,
    message: `PIN code ${pin} could not be verified.`
  };
};

/**
 * Verify whether an entered city/state matches the official PIN code data.
 */
const verifyCityAndPincode = async (pincode, inputCity, inputState) => {
  const result = await lookupPincode(pincode);

  if (!result.valid) {
    return {
      isValid: false,
      isMatch: false,
      message: result.message || 'Invalid PIN code'
    };
  }

  const clean = (s) => (s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

  const normInputCity = clean(inputCity);
  const normInputState = clean(inputState);
  const normDistrict = clean(result.district);
  const normCity = clean(result.city);
  const normState = clean(result.state);

  let cityMatch = true;
  if (normInputCity) {
    cityMatch = normDistrict.includes(normInputCity) ||
                normInputCity.includes(normDistrict) ||
                normCity.includes(normInputCity) ||
                normInputCity.includes(normCity) ||
                (result.postOffices || []).some(po => clean(po).includes(normInputCity) || normInputCity.includes(clean(po)));
  }

  let stateMatch = true;
  if (normInputState) {
    stateMatch = normState.includes(normInputState) || normInputState.includes(normState);
  }

  return {
    isValid: true,
    isMatch: cityMatch && stateMatch,
    cityMatch,
    stateMatch,
    officialData: {
      pincode: result.pincode,
      city: result.city,
      district: result.district,
      state: result.state,
      country: result.country
    },
    delivery: result.delivery,
    message: (cityMatch && stateMatch) 
      ? 'PIN code, City, and State match successfully' 
      : 'PIN code is valid, but City or State does not match postal records'
  };
};

/**
 * Search PIN codes by city/post office name.
 */
const lookupCity = async (cityName) => {
  if (!cityName || cityName.trim().length < 3) {
    return { success: false, message: 'Please provide at least 3 characters for city search' };
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4000);

    const response = await fetch(`https://api.postalpincode.in/postoffice/${encodeURIComponent(cityName.trim())}`, {
      signal: controller.signal
    });
    clearTimeout(timeoutId);
    if (response.ok) {
      const data = await response.json();
      if (Array.isArray(data) && data[0]?.Status === 'Success') {
        const results = (data[0].PostOffice || []).slice(0, 15).map(po => ({
          pincode: po.Pincode,
          postOffice: po.Name,
          district: po.District,
          state: po.State
        }));
        return { success: true, count: results.length, data: results };
      }
    }
  } catch (err) {
    logger.warn('PincodeService.lookupCity', 'External API failed, falling back to offline', { message: err.message });
    // fallback
  }

  // Check offline dictionary
  const matches = [];
  const search = cityName.toLowerCase().trim();
  for (const [pin, info] of Object.entries(OFFLINE_PINCODE_MAP)) {
    if (info.city.toLowerCase().includes(search) || info.district.toLowerCase().includes(search)) {
      matches.push({
        pincode: pin,
        postOffice: info.postOffices[0] || info.city,
        district: info.district,
        state: info.state
      });
    }
  }

  return {
    success: true,
    count: matches.length,
    data: matches
  };
};

module.exports = {
  isValidPincodeFormat,
  lookupPincode,
  verifyCityAndPincode,
  lookupCity
};
