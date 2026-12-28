const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const IS_VERCEL = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const ROOT_DIR = path.resolve(__dirname, '..');

// On Vercel serverless functions, the repo filesystem is read-only; /tmp is writable per warm instance.
const DATA_DIR = IS_VERCEL ? '/tmp' : path.join(ROOT_DIR, 'data');
const DB_PATH = IS_VERCEL
  ? path.join('/tmp', 'tastehub.db')
  : path.join(DATA_DIR, 'tastehub.db');

if (!IS_VERCEL && !fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Generate a stable per-process secret if none provided (recommend setting JWT_SECRET in production)
const JWT_SECRET = process.env.JWT_SECRET || crypto.createHash('sha256')
  .update(`tastehub-secret-${process.env.ADMIN_EMAIL || 'admin@gmail.com'}-v1`)
  .digest('hex');

module.exports = {
  IS_VERCEL,
  ROOT_DIR,
  PUBLIC_DIR: path.join(ROOT_DIR, 'public'),
  PAGES_DIR: path.join(ROOT_DIR, 'src', 'pages'),
  DATA_DIR,
  DB_PATH,
  PORT: Number(process.env.PORT) || 3000,
  NODE_ENV: process.env.NODE_ENV || 'development',
  SITE_URL: (process.env.SITE_URL || '').replace(/\/+$/, ''),
  JWT_SECRET,
  JWT_EXPIRES_IN: '7d',
  ADMIN_EMAIL: (process.env.ADMIN_EMAIL || 'admin@gmail.com').toLowerCase(),
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD || 'Admin@123',
  GOOGLE_SITE_VERIFICATION: process.env.GOOGLE_SITE_VERIFICATION || 'fnduToRAG-DqHX8qRtqRKBVP3BKmZUeowREAHwuLoIQ',
  BING_SITE_VERIFICATION: process.env.BING_SITE_VERIFICATION || '',
  INDEXNOW_KEY: process.env.INDEXNOW_KEY || 'tastehub-indexnow-2026-key',
  ORDER_STATUSES: ['Placed', 'Confirmed', 'Preparing', 'Out for Delivery', 'Delivered', 'Cancelled'],
  RESERVATION_STATUSES: ['Pending', 'Confirmed', 'Seated', 'Completed', 'Cancelled'],
  CURRENCY_SYMBOL: '₹',
  TAX_RATE: 0.05,
  DELIVERY_FEE: 49,
  FREE_DELIVERY_THRESHOLD: 499
};
