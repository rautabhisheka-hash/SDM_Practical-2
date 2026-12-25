const express = require('express');
const { getDb } = require('../db');
const { optionalAuth, requireAuth } = require('../middleware/auth');
const { sanitizeText, recalculateFoodRating } = require('../utils/helpers');

const router = express.Router();

// GET /api/menu/categories
router.get('/categories', async (_req, res) => {
  try {
    const db = await getDb();
    const categories = db.all(`
      SELECT c.*, COUNT(f.id) AS item_count
      FROM categories c
      LEFT JOIN food_items f ON f.category_id = c.id AND f.is_available = 1
      WHERE c.is_active = 1
      GROUP BY c.id
      ORDER BY c.sort_order ASC, c.name ASC
    `);
    res.json({ categories });
  } catch (err) {
    console.error('[MENU categories]', err);
    res.status(500).json({ error: 'Failed to load categories.' });
  }
});

// GET /api/menu — search, filter & sort
router.get('/', optionalAuth, async (req, res) => {
  try {
    const db = await getDb();
    const {
      q = '',
      category = '',
      veg = '',
      spice = '',
      minPrice = '',
      maxPrice = '',
      minRating = '',
      featured = '',
      sort = 'popular'
    } = req.query;

    const where = ['f.is_available = 1'];
    const params = [];

    if (q.trim()) {
      where.push('(LOWER(f.name) LIKE ? OR LOWER(f.description) LIKE ? OR LOWER(f.ingredients) LIKE ? OR LOWER(c.name) LIKE ?)');
      const term = `%${q.trim().toLowerCase()}%`;
      params.push(term, term, term, term);
    }
    if (category && category !== 'all') {
      where.push('c.slug = ?');
      params.push(category.trim());
    }
    if (veg === 'veg' || veg === '1' || veg === 'true') {
      where.push('f.is_veg = 1');
    } else if (veg === 'nonveg' || veg === '0' || veg === 'false') {
      where.push('f.is_veg = 0');
    }
    if (spice && spice !== 'all') {
      where.push('f.spice_level = ?');
      params.push(spice);
    }
    if (minPrice !== '' && !Number.isNaN(Number(minPrice))) {
      where.push('f.price >= ?');
      params.push(Number(minPrice));
    }
    if (maxPrice !== '' && !Number.isNaN(Number(maxPrice))) {
      where.push('f.price <= ?');
      params.push(Number(maxPrice));
    }
    if (minRating !== '' && !Number.isNaN(Number(minRating))) {
      where.push('f.rating_avg >= ?');
      params.push(Number(minRating));
    }
    if (featured === 'true' || featured === '1') {
      where.push('f.is_featured = 1');
    }

    let orderBy = 'f.is_featured DESC, f.rating_avg DESC, f.rating_count DESC';
    if (sort === 'price_asc') orderBy = 'f.price ASC';
    else if (sort === 'price_desc') orderBy = 'f.price DESC';
    else if (sort === 'rating') orderBy = 'f.rating_avg DESC, f.rating_count DESC';
    else if (sort === 'newest') orderBy = 'f.id DESC';
    else if (sort === 'prep_time') orderBy = 'f.prep_time_mins ASC';

    const items = db.all(
      `SELECT f.*, c.name AS category_name, c.slug AS category_slug
       FROM food_items f
       JOIN categories c ON c.id = f.category_id
       WHERE ${where.join(' AND ')}
       ORDER BY ${orderBy}`,
      params
    );

    let wishedSet = new Set();
    if (req.user) {
      const wishes = db.all('SELECT food_id FROM wishlist WHERE user_id = ?', [req.user.id]);
      wishedSet = new Set(wishes.map((w) => w.food_id));
    }

    res.json({
      items: items.map((item) => ({
        ...item,
        is_veg: Boolean(item.is_veg),
        is_featured: Boolean(item.is_featured),
        is_available: Boolean(item.is_available),
        in_wishlist: wishedSet.has(item.id)
      })),
      total: items.length
    });
  } catch (err) {
    console.error('[MENU list]', err);
    res.status(500).json({ error: 'Failed to load menu items.' });
  }
});

// GET /api/menu/reviews/recent — for homepage testimonials
router.get('/reviews/recent', async (_req, res) => {
  try {
    const db = await getDb();
    const reviews = db.all(`
      SELECT r.id, r.rating, r.title, r.comment, r.is_verified, r.created_at,
             u.name AS user_name,
             f.name AS food_name, f.slug AS food_slug, f.image_url AS food_image
      FROM reviews r
      JOIN users u ON u.id = r.user_id
      JOIN food_items f ON f.id = r.food_id
      ORDER BY r.created_at DESC, r.id DESC
      LIMIT 6
    `);
    res.json({ reviews });
  } catch (err) {
    console.error('[MENU recent reviews]', err);
    res.status(500).json({ error: 'Failed to load reviews.' });
  }
});

// GET /api/menu/:slug — single dish details + reviews + related
router.get('/:slug', optionalAuth, async (req, res) => {
  try {
    const db = await getDb();
    const item = db.get(
      `SELECT f.*, c.name AS category_name, c.slug AS category_slug
       FROM food_items f
       JOIN categories c ON c.id = f.category_id
       WHERE f.slug = ?`,
      [req.params.slug]
    );
    if (!item) return res.status(404).json({ error: 'Dish not found.' });

    const reviews = db.all(
      `SELECT r.*, u.name AS user_name
       FROM reviews r
       JOIN users u ON u.id = r.user_id
       WHERE r.food_id = ?
       ORDER BY r.created_at DESC`,
      [item.id]
    );

    const related = db.all(
      `SELECT f.*, c.name AS category_name, c.slug AS category_slug
       FROM food_items f
       JOIN categories c ON c.id = f.category_id
       WHERE f.category_id = ? AND f.id != ? AND f.is_available = 1
       ORDER BY f.rating_avg DESC LIMIT 4`,
      [item.category_id, item.id]
    );

    let inWishlist = false;
    if (req.user) {
      const w = db.get('SELECT id FROM wishlist WHERE user_id = ? AND food_id = ?', [req.user.id, item.id]);
      inWishlist = Boolean(w);
    }

    res.json({
      item: {
        ...item,
        is_veg: Boolean(item.is_veg),
        is_featured: Boolean(item.is_featured),
        is_available: Boolean(item.is_available),
        in_wishlist: inWishlist
      },
      reviews,
      related
    });
  } catch (err) {
    console.error('[MENU detail]', err);
    res.status(500).json({ error: 'Failed to load dish.' });
  }
});

// POST /api/menu/:slug/reviews — add/update review & rating
router.post('/:slug/reviews', requireAuth, async (req, res) => {
  try {
    const db = await getDb();
    const item = db.get('SELECT id FROM food_items WHERE slug = ?', [req.params.slug]);
    if (!item) return res.status(404).json({ error: 'Dish not found.' });

    const rating = Number(req.body.rating);
    const title = sanitizeText(req.body.title, 100);
    const comment = sanitizeText(req.body.comment, 800);

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ error: 'Rating must be between 1 and 5 stars.' });
    }
    if (!comment || comment.length < 6) {
      return res.status(400).json({ error: 'Please write at least a short review (6+ characters).' });
    }

    // Check if user has purchased this dish to award Verified Diner badge
    const purchased = db.get(
      `SELECT oi.id FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       WHERE o.user_id = ? AND oi.food_id = ? AND o.status != 'Cancelled'
       LIMIT 1`,
      [req.user.id, item.id]
    );
    const isVerified = purchased ? 1 : 0;

    const existing = db.get('SELECT id FROM reviews WHERE food_id = ? AND user_id = ?', [item.id, req.user.id]);
    if (existing) {
      db.run(
        "UPDATE reviews SET rating = ?, title = ?, comment = ?, is_verified = ?, created_at = datetime('now') WHERE id = ?",
        [rating, title, comment, isVerified, existing.id]
      );
    } else {
      db.run(
        'INSERT INTO reviews (food_id, user_id, rating, title, comment, is_verified) VALUES (?, ?, ?, ?, ?, ?)',
        [item.id, req.user.id, rating, title, comment, isVerified]
      );
    }

    recalculateFoodRating(db, item.id);
    const updatedFood = db.get('SELECT rating_avg, rating_count FROM food_items WHERE id = ?', [item.id]);
    const reviews = db.all(
      `SELECT r.*, u.name AS user_name FROM reviews r JOIN users u ON u.id = r.user_id WHERE r.food_id = ? ORDER BY r.created_at DESC`,
      [item.id]
    );

    res.status(existing ? 200 : 201).json({
      message: existing ? 'Your review was updated!' : 'Thanks for sharing your review!',
      rating_avg: updatedFood.rating_avg,
      rating_count: updatedFood.rating_count,
      reviews
    });
  } catch (err) {
    console.error('[MENU review post]', err);
    res.status(500).json({ error: 'Could not submit review.' });
  }
});

module.exports = router;
