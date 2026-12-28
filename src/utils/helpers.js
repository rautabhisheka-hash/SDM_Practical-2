const crypto = require('crypto');
const { TAX_RATE, DELIVERY_FEE, FREE_DELIVERY_THRESHOLD } = require('../config');

function slugify(str = '') {
  return String(str)
    .toLowerCase()
    .trim()
    .replace(/['"]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function generateOtp() {
  return String(crypto.randomInt(100000, 999999));
}

function generateCode(prefix = 'TH', length = 6) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < length; i++) {
    out += chars[crypto.randomInt(0, chars.length)];
  }
  return `${prefix}-${out}`;
}

function sanitizeText(val, maxLen = 500) {
  if (val === undefined || val === null) return '';
  return String(val).trim().slice(0, maxLen);
}

function isValidEmail(email = '') {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim());
}

function calculatePricing(subtotal, offer = null) {
  const safeSub = Math.max(0, Number(subtotal) || 0);
  let discount = 0;
  let couponApplied = null;

  if (offer && offer.is_active) {
    const expired = offer.valid_until && new Date(offer.valid_until) < new Date();
    const limitReached = offer.usage_limit > 0 && offer.used_count >= offer.usage_limit;
    if (!expired && !limitReached && safeSub >= Number(offer.min_order || 0)) {
      if (offer.discount_type === 'percent') {
        discount = (safeSub * Number(offer.discount_value)) / 100;
        if (offer.max_discount && Number(offer.max_discount) > 0) {
          discount = Math.min(discount, Number(offer.max_discount));
        }
      } else {
        discount = Math.min(safeSub, Number(offer.discount_value));
      }
      discount = Math.round(discount * 100) / 100;
      couponApplied = offer.code;
    }
  }

  const taxableAmount = Math.max(0, safeSub - discount);
  const deliveryFee = safeSub === 0 ? 0 : (taxableAmount >= FREE_DELIVERY_THRESHOLD ? 0 : DELIVERY_FEE);
  const tax = Math.round(taxableAmount * TAX_RATE * 100) / 100;
  const total = Math.round((taxableAmount + deliveryFee + tax) * 100) / 100;

  return {
    subtotal: Math.round(safeSub * 100) / 100,
    discount,
    couponCode: couponApplied,
    deliveryFee,
    tax,
    total,
    freeDeliveryThreshold: FREE_DELIVERY_THRESHOLD
  };
}

function recalculateFoodRating(db, foodId) {
  const stats = db.get(
    'SELECT COUNT(*) AS cnt, COALESCE(AVG(rating), 0) AS avg FROM reviews WHERE food_id = ?',
    [foodId]
  );
  const avg = stats && stats.cnt > 0 ? Math.round(Number(stats.avg) * 10) / 10 : 4.5;
  const cnt = stats ? Number(stats.cnt) : 0;
  db.run(
    "UPDATE food_items SET rating_avg = ?, rating_count = ?, updated_at = datetime('now') WHERE id = ?",
    [avg, cnt, foodId]
  );
}

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getBaseUrl(req) {
  const { SITE_URL } = require('../config');
  if (SITE_URL) return SITE_URL;
  const proto = (req.headers['x-forwarded-proto'] || req.protocol || 'http').split(',')[0].trim();
  const host = (req.headers['x-forwarded-host'] || req.get('host') || 'localhost:3000').split(',')[0].trim();
  return `${proto}://${host}`;
}

function sendOtpLog(email, code, purpose) {
  console.log(`[Taste Hub OTP] ${purpose} for ${email} => ${code} (valid 10 mins)`);
}

function publicUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone || '',
    role: row.role,
    address: row.address || '',
    city: row.city || '',
    pincode: row.pincode || '',
    avatar_url: row.avatar_url || '',
    is_verified: Boolean(row.is_verified),
    is_active: Boolean(row.is_active),
    created_at: row.created_at
  };
}

module.exports = {
  slugify,
  generateOtp,
  generateCode,
  sanitizeText,
  isValidEmail,
  calculatePricing,
  recalculateFoodRating,
  escapeHtml,
  getBaseUrl,
  sendOtpLog,
  publicUser
};
