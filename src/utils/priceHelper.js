/**
 * Utility functions for calculating jewellery prices based on live market rates.
 */

const DEFAULT_RATES = {
  gold24k: 6850,
  gold22k: 6650,
  silver: 92
};

/**
 * Resolves the metal rate safely from a product material string and a Rate document,
 * falling back to safe defaults if Rate fields are missing or empty.
 */
const resolveMetalRate = (material = '', rateDoc = {}) => {
  const mat = (material || '').toString().toLowerCase().trim();
  const gold24k = Number(rateDoc?.gold24k) || DEFAULT_RATES.gold24k;
  const gold22k = Number(rateDoc?.gold22k) || DEFAULT_RATES.gold22k;
  const silver = Number(rateDoc?.silver) || DEFAULT_RATES.silver;

  if (mat.includes('24k')) return gold24k;
  if (mat.includes('gold') || mat.includes('22k') || mat.includes('18k')) return gold22k;
  if (mat.includes('silver') || mat.includes('925')) return silver;
  return gold22k;
};

const getMaterialRate = (material, rates) => {
  if (!material || !rates) return 0;
  const m = material.toString().toLowerCase().trim();

  if (m.includes('24k') || m === 'gold24k') {
    return rates.gold24k || Math.round((rates.gold22k || 0) * (24 / 22));
  }
  if (m.includes('22k') || m === 'gold22k') {
    return rates.gold22k || 0;
  }
  if (m.includes('18k')) {
    // 18k is 75% pure gold
    const base24k = rates.gold24k || Math.round((rates.gold22k || 0) * (24 / 22));
    return Math.round(base24k * (18 / 24));
  }
  if (m.includes('silver') || m.includes('925')) {
    return rates.silver || 0;
  }
  // Default to 22k gold rate if unspecified
  return rates.gold22k || 0;
};

/**
 * Calculates unit price for a jewellery product given current market rates.
 * Formula:
 *   Wasted Weight = Weight + (Weight * (WastagePercent / 100))
 *   Metal Value = Wasted Weight * Rate
 *   Unit Price = Metal Value + Making Charge + Stone Cost
 */
const calculateProductPrice = (product, rates, customWeight = null) => {
  const rate = getMaterialRate(product.material, rates);
  const weight = Number(customWeight !== null ? customWeight : product.weight) || 0;
  const wastagePercent = Number(product.wastagePercent) || 0;
  const makingCharge = Number(product.makingCharge) || 0;
  const stoneCost = Number(product.stoneCost) || 0;

  const wastedWeight = weight + (weight * (wastagePercent / 100));
  const metalValue = Math.round(wastedWeight * rate);
  const unitPrice = Math.round(metalValue + makingCharge + stoneCost);

  return {
    rateAtTime: rate,
    metalValue,
    wastedWeight: Number(wastedWeight.toFixed(3)),
    unitPrice
  };
};

module.exports = {
  resolveMetalRate,
  getMaterialRate,
  calculateProductPrice
};
