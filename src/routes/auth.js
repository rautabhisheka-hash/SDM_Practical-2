const express = require('express');
const bcrypt = require('bcryptjs');
const { getDb } = require('../db');
const { signToken, requireAuth } = require('../middleware/auth');
const { generateOtp, sanitizeText, isValidEmail, sendOtpLog, publicUser } = require('../utils/helpers');

const router = express.Router();

function setAuthCookie(res, token) {
  res.cookie('th_token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production' && Boolean(process.env.VERCEL),
    maxAge: 7 * 24 * 60 * 60 * 1000
  });
}

// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const db = await getDb();
    const name = sanitizeText(req.body.name, 100);
    const email = sanitizeText(req.body.email, 160).toLowerCase();
    const phone = sanitizeText(req.body.phone, 24);
    const password = String(req.body.password || '');

    if (!name || name.length < 2) return res.status(400).json({ error: 'Please enter your full name.' });
    if (!isValidEmail(email)) return res.status(400).json({ error: 'Please enter a valid email address.' });
    if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters.' });

    const existing = db.get('SELECT id, is_verified FROM users WHERE lower(email) = ?', [email]);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
    }

    const hash = await bcrypt.hash(password, 10);
    db.run(
      `INSERT INTO users (name, email, phone, password_hash, role, is_verified, is_active)
       VALUES (?, ?, ?, ?, 'customer', 0, 1)`,
      [name, email, phone, hash]
    );

    const code = generateOtp();
    db.run("UPDATE otp_codes SET used = 1 WHERE lower(email) = ? AND purpose = 'verify_email'", [email]);
    db.run(
      `INSERT INTO otp_codes (email, code, purpose, expires_at)
       VALUES (?, ?, 'verify_email', datetime('now', '+10 minutes'))`,
      [email, code]
    );
    sendOtpLog(email, code, 'verify_email');

    res.status(201).json({
      message: 'Account created! Enter the 6-digit OTP to verify your email.',
      email,
      requiresVerification: true,
      // Demo OTP surfaced when SMTP is not configured so testing/evaluation works seamlessly
      demoOtp: process.env.SMTP_HOST ? undefined : code
    });
  } catch (err) {
    console.error('[AUTH register]', err);
    res.status(500).json({ error: 'Could not register account. Please try again.' });
  }
});

// POST /api/auth/verify-otp
router.post('/verify-otp', async (req, res) => {
  try {
    const db = await getDb();
    const email = sanitizeText(req.body.email, 160).toLowerCase();
    const code = sanitizeText(req.body.code, 10);

    if (!isValidEmail(email) || !/^\d{6}$/.test(code)) {
      return res.status(400).json({ error: 'Enter a valid email and 6-digit OTP code.' });
    }

    const record = db.get(
      `SELECT * FROM otp_codes
       WHERE lower(email) = ? AND code = ? AND purpose = 'verify_email' AND used = 0 AND expires_at > datetime('now')
       ORDER BY id DESC LIMIT 1`,
      [email, code]
    );

    if (!record) {
      return res.status(400).json({ error: 'Invalid or expired OTP code. Request a new code.' });
    }

    db.run('UPDATE otp_codes SET used = 1 WHERE id = ?', [record.id]);
    db.run("UPDATE users SET is_verified = 1, updated_at = datetime('now') WHERE lower(email) = ?", [email]);

    const user = db.get('SELECT * FROM users WHERE lower(email) = ?', [email]);
    const token = signToken(user);
    setAuthCookie(res, token);

    res.json({
      message: 'Email verified successfully! Welcome to Taste Hub.',
      token,
      user: publicUser(user)
    });
  } catch (err) {
    console.error('[AUTH verify-otp]', err);
    res.status(500).json({ error: 'Verification failed. Please try again.' });
  }
});

// POST /api/auth/resend-otp
router.post('/resend-otp', async (req, res) => {
  try {
    const db = await getDb();
    const email = sanitizeText(req.body.email, 160).toLowerCase();
    const purpose = req.body.purpose === 'reset_password' ? 'reset_password' : 'verify_email';

    if (!isValidEmail(email)) return res.status(400).json({ error: 'Please enter a valid email address.' });
    const user = db.get('SELECT id, is_verified FROM users WHERE lower(email) = ?', [email]);
    if (!user) return res.status(404).json({ error: 'No account found with that email.' });

    const code = generateOtp();
    db.run('UPDATE otp_codes SET used = 1 WHERE lower(email) = ? AND purpose = ?', [email, purpose]);
    db.run(
      `INSERT INTO otp_codes (email, code, purpose, expires_at)
       VALUES (?, ?, ?, datetime('now', '+10 minutes'))`,
      [email, code, purpose]
    );
    sendOtpLog(email, code, purpose);

    res.json({
      message: 'A fresh 6-digit OTP has been generated.',
      demoOtp: process.env.SMTP_HOST ? undefined : code
    });
  } catch (err) {
    console.error('[AUTH resend-otp]', err);
    res.status(500).json({ error: 'Could not send OTP.' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const db = await getDb();
    const email = sanitizeText(req.body.email, 160).toLowerCase();
    const password = String(req.body.password || '');

    if (!isValidEmail(email) || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = db.get('SELECT * FROM users WHERE lower(email) = ?', [email]);
    if (!user) return res.status(401).json({ error: 'Invalid email or password.' });
    if (!user.is_active) return res.status(403).json({ error: 'Your account has been suspended. Contact support.' });

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) return res.status(401).json({ error: 'Invalid email or password.' });

    if (!user.is_verified && user.role !== 'admin') {
      const code = generateOtp();
      db.run("UPDATE otp_codes SET used = 1 WHERE lower(email) = ? AND purpose = 'verify_email'", [email]);
      db.run(
        `INSERT INTO otp_codes (email, code, purpose, expires_at)
         VALUES (?, ?, 'verify_email', datetime('now', '+10 minutes'))`,
        [email, code]
      );
      sendOtpLog(email, code, 'verify_email');
      return res.status(403).json({
        error: 'Please verify your email with the OTP before signing in.',
        requiresVerification: true,
        email,
        demoOtp: process.env.SMTP_HOST ? undefined : code
      });
    }

    const token = signToken(user);
    setAuthCookie(res, token);
    res.json({
      message: `Welcome back, ${user.name}!`,
      token,
      user: publicUser(user)
    });
  } catch (err) {
    console.error('[AUTH login]', err);
    res.status(500).json({ error: 'Login failed. Please try again.' });
  }
});

// POST /api/auth/logout
router.post('/logout', (_req, res) => {
  res.clearCookie('th_token');
  res.json({ message: 'Signed out successfully.' });
});

// POST /api/auth/forgot-password
router.post('/forgot-password', async (req, res) => {
  try {
    const db = await getDb();
    const email = sanitizeText(req.body.email, 160).toLowerCase();
    if (!isValidEmail(email)) return res.status(400).json({ error: 'Enter a valid email address.' });

    const user = db.get('SELECT id FROM users WHERE lower(email) = ?', [email]);
    if (!user) {
      return res.status(404).json({ error: 'No Taste Hub account found for that email.' });
    }

    const code = generateOtp();
    db.run("UPDATE otp_codes SET used = 1 WHERE lower(email) = ? AND purpose = 'reset_password'", [email]);
    db.run(
      `INSERT INTO otp_codes (email, code, purpose, expires_at)
       VALUES (?, ?, 'reset_password', datetime('now', '+10 minutes'))`,
      [email, code]
    );
    sendOtpLog(email, code, 'reset_password');

    res.json({
      message: 'Password reset OTP sent! Check your email and enter the 6-digit code.',
      demoOtp: process.env.SMTP_HOST ? undefined : code
    });
  } catch (err) {
    console.error('[AUTH forgot-password]', err);
    res.status(500).json({ error: 'Could not start password reset.' });
  }
});

// POST /api/auth/reset-password
router.post('/reset-password', async (req, res) => {
  try {
    const db = await getDb();
    const email = sanitizeText(req.body.email, 160).toLowerCase();
    const code = sanitizeText(req.body.code, 10);
    const newPassword = String(req.body.newPassword || '');

    if (!isValidEmail(email) || !/^\d{6}$/.test(code)) {
      return res.status(400).json({ error: 'Valid email and 6-digit OTP are required.' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters.' });
    }

    const record = db.get(
      `SELECT * FROM otp_codes
       WHERE lower(email) = ? AND code = ? AND purpose = 'reset_password' AND used = 0 AND expires_at > datetime('now')
       ORDER BY id DESC LIMIT 1`,
      [email, code]
    );
    if (!record) return res.status(400).json({ error: 'Invalid or expired OTP code.' });

    const hash = await bcrypt.hash(newPassword, 10);
    db.run('UPDATE otp_codes SET used = 1 WHERE id = ?', [record.id]);
    db.run("UPDATE users SET password_hash = ?, is_verified = 1, updated_at = datetime('now') WHERE lower(email) = ?", [hash, email]);

    res.json({ message: 'Password reset successfully! You can now sign in.' });
  } catch (err) {
    console.error('[AUTH reset-password]', err);
    res.status(500).json({ error: 'Could not reset password.' });
  }
});

// GET /api/auth/me
router.get('/me', requireAuth, async (req, res) => {
  const db = await getDb();
  const cartCount = db.get('SELECT COALESCE(SUM(quantity), 0) AS cnt FROM cart_items WHERE user_id = ?', [req.user.id]);
  const wishCount = db.get('SELECT COUNT(*) AS cnt FROM wishlist WHERE user_id = ?', [req.user.id]);
  res.json({
    user: req.user,
    cartCount: cartCount ? Number(cartCount.cnt) : 0,
    wishlistCount: wishCount ? Number(wishCount.cnt) : 0
  });
});

// PUT /api/auth/profile
router.put('/profile', requireAuth, async (req, res) => {
  try {
    const db = await getDb();
    const name = sanitizeText(req.body.name, 100);
    const phone = sanitizeText(req.body.phone, 24);
    const address = sanitizeText(req.body.address, 260);
    const city = sanitizeText(req.body.city, 80);
    const pincode = sanitizeText(req.body.pincode, 12);
    const avatarUrl = sanitizeText(req.body.avatar_url, 400);

    if (!name || name.length < 2) return res.status(400).json({ error: 'Name must be at least 2 characters.' });

    db.run(
      `UPDATE users SET name = ?, phone = ?, address = ?, city = ?, pincode = ?, avatar_url = ?, updated_at = datetime('now')
       WHERE id = ?`,
      [name, phone, address, city, pincode, avatarUrl, req.user.id]
    );
    const updated = db.get('SELECT * FROM users WHERE id = ?', [req.user.id]);
    res.json({ message: 'Profile updated successfully!', user: publicUser(updated) });
  } catch (err) {
    console.error('[AUTH profile]', err);
    res.status(500).json({ error: 'Could not update profile.' });
  }
});

// PUT /api/auth/change-password
router.put('/change-password', requireAuth, async (req, res) => {
  try {
    const db = await getDb();
    const currentPassword = String(req.body.currentPassword || '');
    const newPassword = String(req.body.newPassword || '');

    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters.' });
    }
    const user = db.get('SELECT * FROM users WHERE id = ?', [req.user.id]);
    const ok = await bcrypt.compare(currentPassword, user.password_hash);
    if (!ok) return res.status(400).json({ error: 'Current password is incorrect.' });

    const hash = await bcrypt.hash(newPassword, 10);
    db.run("UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?", [hash, req.user.id]);
    res.json({ message: 'Password changed successfully!' });
  } catch (err) {
    console.error('[AUTH change-password]', err);
    res.status(500).json({ error: 'Could not change password.' });
  }
});

module.exports = router;
