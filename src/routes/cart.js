const express = require('express');
const { getDb } = require('../db');
const { requireAuth } = require('../middleware/auth');
const { sanitizeText, calculatePricing } = require('../utils/helpers');

const router = express.Router();

function loadUserCart(db, userId, couponCode = null) {
  const items = db.all(
    `SELECT ci.id, ci.food_id, ci.quantity, ci.notes,
            f.name, f.slug, f.price, f.compare_price, f.image_url, f.is_veg, f.prep_time_mins, f.is_available,
            c.name AS category_name
     FROM cart_items ci
     JOIN food_items f ON f.id = ci.food_id
     JOIN categories c ON c.id = f.category_id
     WHERE ci.user_id = ?
     ORDER BY ci.id DESC`,
    [userId]
  );

  const subtotal = items.reduce((sum, it) => sum + Number(it.price) * Number(it.quantity), 0);
  let offer = null;
  if (couponCode) {
    offer = db.get('SELECT * FROM offers WHERE UPPER(code) = UPPER(?) AND is_active = 1', [couponCode.trim()]);
  }
  const pricing = calculatePricing(subtotal, offer);
  const count = items.reduce((sum, it) => sum + Number(it.quantity), 0);

  return {
    items: items.map((i) => ({ ...i, is_veg: Boolean(i.is_veg), is_available: Boolean(i.is_available) })),
    count,
    pricing
  };
}

// GET /api/cart
router.get('/', requireAuth, async (req, res) => {
  const db = await getDb();
  const coupon = sanitizeText(req.query.coupon, 40);
  res.json(loadUserCart(db, req.user.id, coupon || null));
});

// POST /api/cart/items
router.post('/items', requireAuth, async (req, res) => {
  try {
    const db = await getDb();
    const foodId = Number(req.body.food_id);
    const quantity = Math.max(1, Math.min(25, Number(req.body.quantity) || 1));
    const notes = sanitizeText(req.body.notes, 200);

    const food = db.get('SELECT id, name, is_available FROM food_items WHERE id = ?', [foodId]);
    if (!food || !food.is_available) {
      return res.status(404).json({ error: 'This dish is currently unavailable.' });
    }

    const existing = db.get('SELECT id, quantity FROM cart_items WHERE user_id = ? AND food_id = ?', [req.user.id, foodId]);
    if (existing) {
      const nextQty = Math.min(25, existing.quantity + quantity);
      db.run('UPDATE cart_items SET quantity = ?, notes = COALESCE(NULLIF(?, ""), notes) WHERE id = ?', [nextQty, notes, existing.id]);
    } else {
      db.run('INSERT INTO cart_items (user_id, food_id, quantity, notes) VALUES (?, ?, ?, ?)', [req.user.id, foodId, quantity, notes]);
    }

    const cart = loadUserCart(db, req.user.id);
    res.json({ message: `Added ${food.name} to cart.`, ...cart });
  } catch (err) {
    console.error('[CART add]', err);
    res.status(500).json({ error: 'Could not add item to cart.' });
  }
});

// PUT /api/cart/items/:foodId
router.put('/items/:foodId', requireAuth, async (req, res) => {
  try {
    const db = await getDb();
    const foodId = Number(req.params.foodId);
    const quantity = Number(req.body.quantity);

    if (quantity <= 0) {
      db.run('DELETE FROM cart_items WHERE user_id = ? AND food_id = ?', [req.user.id, foodId]);
    } else {
      const capped = Math.min(25, Math.floor(quantity));
      db.run('UPDATE cart_items SET quantity = ? WHERE user_id = ? AND food_id = ?', [capped, req.user.id, foodId]);
    }

    const cart = loadUserCart(db, req.user.id, sanitizeText(req.body.coupon, 40) || null);
    res.json(cart);
  } catch (err) {
    console.error('[CART update]', err);
    res.status(500).json({ error: 'Could not update cart.' });
  }
});

// DELETE /api/cart/items/:foodId
router.delete('/items/:foodId', requireAuth, async (req, res) => {
  const db = await getDb();
  db.run('DELETE FROM cart_items WHERE user_id = ? AND food_id = ?', [req.user.id, Number(req.params.foodId)]);
  res.json(loadUserCart(db, req.user.id));
});

// DELETE /api/cart — clear
router.delete('/', requireAuth, async (req, res) => {
  const db = await getDb();
  db.run('DELETE FROM cart_items WHERE user_id = ?', [req.user.id]);
  res.json(loadUserCart(db, req.user.id));
});

// POST /api/cart/apply-coupon
router.post('/apply-coupon', requireAuth, async (req, res) => {
  const db = await getDb();
  const code = sanitizeText(req.body.code, 40).toUpperCase();
  if (!code) return res.status(400).json({ error: 'Please enter a coupon code.' });

  const offer = db.get('SELECT * FROM offers WHERE UPPER(code) = ? AND is_active = 1', [code]);
  if (!offer) return res.status(404).json({ error: `Coupon "${code}" is invalid or inactive.` });

  if (offer.valid_until && new Date(offer.valid_until) < new Date()) {
    return res.status(400).json({ error: `Coupon "${code}" has expired.` });
  }
  if (offer.usage_limit > 0 && offer.used_count >= offer.usage_limit) {
    return res.status(400).json({ error: `Coupon "${code}" has reached its usage limit.` });
  }

  const cart = loadUserCart(db, req.user.id, code);
  if (cart.pricing.subtotal < Number(offer.min_order || 0)) {
    return res.status(400).json({
      error: `Add ₹${Math.ceil(offer.min_order - cart.pricing.subtotal)} more to unlock ${code}.`
    });
  }

  res.json({
    message: `Coupon ${code} applied! You saved ₹${cart.pricing.discount.toFixed(0)}.`,
    offer: { code: offer.code, title: offer.title, description: offer.description },
    ...cart
  });
});

// GET /api/cart/wishlist
router.get('/wishlist', requireAuth, async (req, res) => {
  const db = await getDb();
  const items = db.all(
    `SELECT w.id AS wishlist_id, f.*, c.name AS category_name, c.slug AS category_slug
     FROM wishlist w
     JOIN food_items f ON f.id = w.food_id
     JOIN categories c ON c.id = f.category_id
     WHERE w.user_id = ?
     ORDER BY w.created_at DESC`,
    [req.user.id]
  );
  res.json({
    items: items.map((i) => ({ ...i, is_veg: Boolean(i.is_veg), in_wishlist: true })),
    count: items.length
  });
});

// POST /api/cart/wishlist/toggle
router.post('/wishlist/toggle', requireAuth, async (req, res) => {
  const db = await getDb();
  const foodId = Number(req.body.food_id);
  const food = db.get('SELECT id, name FROM food_items WHERE id = ?', [foodId]);
  if (!food) return res.status(404).json({ error: 'Dish not found.' });

  const existing = db.get('SELECT id FROM wishlist WHERE user_id = ? AND food_id = ?', [req.user.id, foodId]);
  let inWishlist = false;
  if (existing) {
    db.run('DELETE FROM wishlist WHERE id = ?', [existing.id]);
    inWishlist = false;
  } else {
    db.run('INSERT INTO wishlist (user_id, food_id) VALUES (?, ?)', [req.user.id, foodId]);
    inWishlist = true;
  }

  const cnt = db.get('SELECT COUNT(*) AS cnt FROM wishlist WHERE user_id = ?', [req.user.id]);
  res.json({
    in_wishlist: inWishlist,
    wishlistCount: cnt ? Number(cnt.cnt) : 0,
    message: inWishlist ? `Saved ${food.name} to wishlist.` : `Removed ${food.name} from wishlist.`
  });
});

module.exports = router;
