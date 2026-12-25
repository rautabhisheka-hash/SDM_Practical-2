const express = require('express');
const { getDb } = require('../db');

const router = express.Router();

// GET /api/offers — active public offers
router.get('/', async (_req, res) => {
  try {
    const db = await getDb();
    const offers = db.all(
      `SELECT id, code, title, description, discount_type, discount_value, min_order, max_discount, valid_until
       FROM offers
       WHERE is_active = 1 AND (valid_until IS NULL OR valid_until = '' OR date(valid_until) >= date('now'))
       ORDER BY min_order ASC`
    );
    res.json({ offers });
  } catch (err) {
    console.error('[OFFERS list]', err);
    res.status(500).json({ error: 'Failed to load offers.' });
  }
});

module.exports = router;
