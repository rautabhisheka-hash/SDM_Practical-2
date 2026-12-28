const jwt = require('jsonwebtoken');
const { JWT_SECRET, JWT_EXPIRES_IN } = require('../config');
const { getDb } = require('../db');
const { publicUser } = require('../utils/helpers');

function signToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
}

function extractToken(req) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  if (req.headers.cookie) {
    const match = req.headers.cookie.match(/(?:^|;\s*)th_token=([^;]+)/);
    if (match) return decodeURIComponent(match[1]);
  }
  return null;
}

async function resolveUser(req) {
  const token = extractToken(req);
  if (!token) return null;
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const db = await getDb();
    const user = db.get('SELECT * FROM users WHERE id = ?', [payload.id]);
    if (!user || !user.is_active) return null;
    return publicUser(user);
  } catch {
    return null;
  }
}

async function optionalAuth(req, _res, next) {
  req.user = await resolveUser(req);
  next();
}

async function requireAuth(req, res, next) {
  const user = await resolveUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Please sign in to continue.' });
  }
  req.user = user;
  next();
}

async function requireAdmin(req, res, next) {
  const user = await resolveUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Admin authentication required.' });
  }
  if (user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required.' });
  }
  req.user = user;
  next();
}

module.exports = { signToken, optionalAuth, requireAuth, requireAdmin, extractToken };
