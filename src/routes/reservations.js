const express = require('express');
const { getDb } = require('../db');
const { optionalAuth, requireAuth } = require('../middleware/auth');
const { sanitizeText, isValidEmail, generateCode } = require('../utils/helpers');

const router = express.Router();

// POST /api/reservations — guest or logged-in user
router.post('/', optionalAuth, async (req, res) => {
  try {
    const db = await getDb();
    const name = sanitizeText(req.body.name, 100);
    const email = sanitizeText(req.body.email, 160).toLowerCase();
    const phone = sanitizeText(req.body.phone, 24);
    const guests = Number(req.body.guests);
    const date = sanitizeText(req.body.date, 20);
    const timeSlot = sanitizeText(req.body.time_slot, 30);
    const seating = sanitizeText(req.body.seating_preference, 50) || 'Indoor Dining';
    const occasion = sanitizeText(req.body.occasion, 60);
    const specialRequests = sanitizeText(req.body.special_requests, 400);

    if (!name || !isValidEmail(email) || !phone) {
      return res.status(400).json({ error: 'Name, valid email, and phone number are required.' });
    }
    if (!Number.isInteger(guests) || guests < 1 || guests > 20) {
      return res.status(400).json({ error: 'Party size must be between 1 and 20 guests.' });
    }
    if (!date || !timeSlot) {
      return res.status(400).json({ error: 'Please choose a date and time slot.' });
    }

    const bookingCode = generateCode('RES', 5);
    const userId = req.user ? req.user.id : null;

    db.run(
      `INSERT INTO reservations (booking_code, user_id, name, email, phone, guests, date, time_slot, seating_preference, occasion, special_requests, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending')`,
      [bookingCode, userId, name, email, phone, guests, date, timeSlot, seating, occasion, specialRequests]
    );

    const reservation = db.get('SELECT * FROM reservations WHERE booking_code = ?', [bookingCode]);
    res.status(201).json({
      message: `Table request received! Booking code: ${bookingCode}.`,
      reservation
    });
  } catch (err) {
    console.error('[RESERVATIONS create]', err);
    res.status(500).json({ error: 'Could not book table. Please try again.' });
  }
});

// GET /api/reservations/mine
router.get('/mine', requireAuth, async (req, res) => {
  const db = await getDb();
  const reservations = db.all(
    `SELECT * FROM reservations
     WHERE user_id = ? OR lower(email) = lower(?)
     ORDER BY date DESC, created_at DESC`,
    [req.user.id, req.user.email]
  );
  res.json({ reservations });
});

// PUT /api/reservations/:id/cancel
router.put('/:id/cancel', requireAuth, async (req, res) => {
  const db = await getDb();
  const resv = db.get(
    'SELECT * FROM reservations WHERE id = ? AND (user_id = ? OR lower(email) = lower(?))',
    [Number(req.params.id), req.user.id, req.user.email]
  );
  if (!resv) return res.status(404).json({ error: 'Reservation not found.' });
  if (['Completed', 'Cancelled'].includes(resv.status)) {
    return res.status(400).json({ error: 'This reservation can no longer be cancelled.' });
  }
  db.run("UPDATE reservations SET status = 'Cancelled', updated_at = datetime('now') WHERE id = ?", [resv.id]);
  res.json({ message: `Reservation ${resv.booking_code} cancelled.` });
});

module.exports = router;
