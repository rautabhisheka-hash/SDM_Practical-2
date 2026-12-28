const express = require('express');
const { getDb } = require('../db');
const { requireAdmin } = require('../middleware/auth');
const { slugify, sanitizeText } = require('../utils/helpers');
const { ORDER_STATUSES, RESERVATION_STATUSES } = require('../config');

const router = express.Router();

// All routes below require Admin role (admin@gmail.com)
router.use(requireAdmin);

// GET /api/admin/dashboard — KPIs & chart datasets
router.get('/dashboard', async (_req, res) => {
  try {
    const db = await getDb();
    const kpi = db.get(`
      SELECT
        COUNT(*) AS total_orders,
        COALESCE(SUM(CASE WHEN status != 'Cancelled' THEN total ELSE 0 END), 0) AS total_revenue,
        COALESCE(AVG(CASE WHEN status != 'Cancelled' THEN total END), 0) AS avg_order_value,
        SUM(CASE WHEN status IN ('Placed', 'Confirmed', 'Preparing', 'Out for Delivery') THEN 1 ELSE 0 END) AS active_orders,
        SUM(CASE WHEN status = 'Delivered' THEN 1 ELSE 0 END) AS delivered_orders
      FROM orders
    `);
    const customers = db.get("SELECT COUNT(*) AS cnt FROM users WHERE role = 'customer'");
    const menuItems = db.get('SELECT COUNT(*) AS cnt FROM food_items');
    const pendingRes = db.get("SELECT COUNT(*) AS cnt FROM reservations WHERE status = 'Pending'");
    const activeOffers = db.get('SELECT COUNT(*) AS cnt FROM offers WHERE is_active = 1');

    // Revenue by day (last 7 days)
    const revenueByDay = db.all(`
      SELECT date(created_at) AS day,
             COUNT(*) AS orders,
             ROUND(COALESCE(SUM(CASE WHEN status != 'Cancelled' THEN total ELSE 0 END), 0), 2) AS revenue
      FROM orders
      WHERE created_at >= datetime('now', '-14 days')
      GROUP BY date(created_at)
      ORDER BY day ASC
    `);

    // Orders by status
    const ordersByStatus = db.all(`
      SELECT status, COUNT(*) AS count
      FROM orders
      GROUP BY status
    `);

    // Revenue by category
    const categoryRevenue = db.all(`
      SELECT c.name, ROUND(COALESCE(SUM(oi.price * oi.quantity), 0), 2) AS revenue, COALESCE(SUM(oi.quantity), 0) AS qty
      FROM categories c
      LEFT JOIN food_items f ON f.category_id = c.id
      LEFT JOIN order_items oi ON oi.food_id = f.id
      LEFT JOIN orders o ON o.id = oi.order_id AND o.status != 'Cancelled'
      GROUP BY c.id
      ORDER BY revenue DESC
    `);

    // Top-selling dishes
    const topDishes = db.all(`
      SELECT f.name, f.image_url, f.price, f.rating_avg,
             COALESCE(SUM(oi.quantity), 0) AS units_sold,
             ROUND(COALESCE(SUM(oi.price * oi.quantity), 0), 2) AS revenue
      FROM food_items f
      LEFT JOIN order_items oi ON oi.food_id = f.id
      LEFT JOIN orders o ON o.id = oi.order_id AND o.status != 'Cancelled'
      GROUP BY f.id
      ORDER BY units_sold DESC, revenue DESC
      LIMIT 5
    `);

    // Recent orders
    const recentOrders = db.all(`
      SELECT order_number, delivery_name, total, status, payment_method, payment_status, created_at
      FROM orders
      ORDER BY created_at DESC, id DESC
      LIMIT 6
    `);

    res.json({
      kpis: {
        totalRevenue: Math.round(Number(kpi.total_revenue || 0) * 100) / 100,
        totalOrders: Number(kpi.total_orders || 0),
        avgOrderValue: Math.round(Number(kpi.avg_order_value || 0) * 100) / 100,
        activeOrders: Number(kpi.active_orders || 0),
        deliveredOrders: Number(kpi.delivered_orders || 0),
        totalCustomers: Number(customers.cnt || 0),
        totalMenuItems: Number(menuItems.cnt || 0),
        pendingReservations: Number(pendingRes.cnt || 0),
        activeOffers: Number(activeOffers.cnt || 0)
      },
      revenueByDay,
      ordersByStatus,
      categoryRevenue,
      topDishes,
      recentOrders
    });
  } catch (err) {
    console.error('[ADMIN dashboard]', err);
    res.status(500).json({ error: 'Failed to load dashboard metrics.' });
  }
});

// ================= CATEGORIES CRUD =================
router.get('/categories', async (_req, res) => {
  const db = await getDb();
  const categories = db.all(`
    SELECT c.*, COUNT(f.id) AS item_count
    FROM categories c
    LEFT JOIN food_items f ON f.category_id = c.id
    GROUP BY c.id
    ORDER BY c.sort_order ASC, c.name ASC
  `);
  res.json({ categories });
});

router.post('/categories', async (req, res) => {
  const db = await getDb();
  const name = sanitizeText(req.body.name, 80);
  const description = sanitizeText(req.body.description, 300);
  const imageUrl = sanitizeText(req.body.image_url, 400) || '/images/hero-spread.jpg';
  const sortOrder = Number(req.body.sort_order) || 10;

  if (!name) return res.status(400).json({ error: 'Category name is required.' });
  const slug = slugify(name);
  const exists = db.get('SELECT id FROM categories WHERE slug = ? OR lower(name) = lower(?)', [slug, name]);
  if (exists) return res.status(409).json({ error: 'Category already exists.' });

  const r = db.run(
    'INSERT INTO categories (name, slug, description, image_url, sort_order) VALUES (?, ?, ?, ?, ?)',
    [name, slug, description, imageUrl, sortOrder]
  );
  res.status(201).json({ category: db.get('SELECT * FROM categories WHERE id = ?', [r.lastInsertRowid]), message: 'Category created!' });
});

router.delete('/categories/:id', async (req, res) => {
  const db = await getDb();
  const id = Number(req.params.id);
  const used = db.get('SELECT COUNT(*) AS cnt FROM food_items WHERE category_id = ?', [id]);
  if (used && used.cnt > 0) {
    return res.status(400).json({ error: `Cannot delete category with ${used.cnt} assigned food items.` });
  }
  db.run('DELETE FROM categories WHERE id = ?', [id]);
  res.json({ message: 'Category deleted.' });
});

// ================= FOOD ITEMS CRUD =================
router.get('/foods', async (_req, res) => {
  const db = await getDb();
  const items = db.all(`
    SELECT f.*, c.name AS category_name, c.slug AS category_slug
    FROM food_items f
    JOIN categories c ON c.id = f.category_id
    ORDER BY f.id DESC
  `);
  res.json({ items });
});

router.post('/foods', async (req, res) => {
  try {
    const db = await getDb();
    const name = sanitizeText(req.body.name, 120);
    const categoryId = Number(req.body.category_id);
    const description = sanitizeText(req.body.description, 1000);
    const ingredients = sanitizeText(req.body.ingredients, 500);
    const price = Number(req.body.price);
    const comparePrice = req.body.compare_price ? Number(req.body.compare_price) : null;
    const imageUrl = sanitizeText(req.body.image_url, 600) || '/images/food-pizza.jpg';
    const isVeg = req.body.is_veg ? 1 : 0;
    const spiceLevel = ['None', 'Mild', 'Medium', 'Hot'].includes(req.body.spice_level) ? req.body.spice_level : 'Mild';
    const prepTime = Math.max(5, Math.min(120, Number(req.body.prep_time_mins) || 20));
    const calories = Math.max(0, Number(req.body.calories) || 0);
    const isFeatured = req.body.is_featured ? 1 : 0;
    const isAvailable = req.body.is_available === false ? 0 : 1;

    if (!name || !categoryId || !description || Number.isNaN(price) || price <= 0) {
      return res.status(400).json({ error: 'Name, category, description, and valid price are required.' });
    }

    let slug = slugify(name);
    const clash = db.get('SELECT id FROM food_items WHERE slug = ?', [slug]);
    if (clash) slug = `${slug}-${Date.now().toString().slice(-4)}`;

    const r = db.run(
      `INSERT INTO food_items (category_id, name, slug, description, ingredients, price, compare_price, image_url, is_veg, spice_level, prep_time_mins, calories, is_featured, is_available)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [categoryId, name, slug, description, ingredients, price, comparePrice, imageUrl, isVeg, spiceLevel, prepTime, calories, isFeatured, isAvailable]
    );

    const item = db.get(
      'SELECT f.*, c.name AS category_name FROM food_items f JOIN categories c ON c.id = f.category_id WHERE f.id = ?',
      [r.lastInsertRowid]
    );
    res.status(201).json({ item, message: `"${name}" added to the menu!` });
  } catch (err) {
    console.error('[ADMIN create food]', err);
    res.status(500).json({ error: 'Failed to create food item.' });
  }
});

router.put('/foods/:id', async (req, res) => {
  try {
    const db = await getDb();
    const id = Number(req.params.id);
    const existing = db.get('SELECT * FROM food_items WHERE id = ?', [id]);
    if (!existing) return res.status(404).json({ error: 'Food item not found.' });

    const name = sanitizeText(req.body.name ?? existing.name, 120);
    const categoryId = Number(req.body.category_id ?? existing.category_id);
    const description = sanitizeText(req.body.description ?? existing.description, 1000);
    const ingredients = sanitizeText(req.body.ingredients ?? existing.ingredients, 500);
    const price = Number(req.body.price ?? existing.price);
    const comparePrice = req.body.compare_price === '' ? null : (req.body.compare_price !== undefined ? Number(req.body.compare_price) : existing.compare_price);
    const imageUrl = sanitizeText(req.body.image_url ?? existing.image_url, 600) || existing.image_url;
    const isVeg = req.body.is_veg !== undefined ? (req.body.is_veg ? 1 : 0) : existing.is_veg;
    const spiceLevel = ['None', 'Mild', 'Medium', 'Hot'].includes(req.body.spice_level) ? req.body.spice_level : existing.spice_level;
    const prepTime = Math.max(5, Number(req.body.prep_time_mins ?? existing.prep_time_mins));
    const calories = Math.max(0, Number(req.body.calories ?? existing.calories));
    const isFeatured = req.body.is_featured !== undefined ? (req.body.is_featured ? 1 : 0) : existing.is_featured;
    const isAvailable = req.body.is_available !== undefined ? (req.body.is_available ? 1 : 0) : existing.is_available;

    db.run(
      `UPDATE food_items
       SET category_id = ?, name = ?, description = ?, ingredients = ?, price = ?, compare_price = ?,
           image_url = ?, is_veg = ?, spice_level = ?, prep_time_mins = ?, calories = ?,
           is_featured = ?, is_available = ?, updated_at = datetime('now')
       WHERE id = ?`,
      [categoryId, name, description, ingredients, price, comparePrice, imageUrl, isVeg, spiceLevel, prepTime, calories, isFeatured, isAvailable, id]
    );

    const item = db.get(
      'SELECT f.*, c.name AS category_name FROM food_items f JOIN categories c ON c.id = f.category_id WHERE f.id = ?',
      [id]
    );
    res.json({ item, message: `"${name}" updated successfully!` });
  } catch (err) {
    console.error('[ADMIN update food]', err);
    res.status(500).json({ error: 'Failed to update food item.' });
  }
});

router.delete('/foods/:id', async (req, res) => {
  const db = await getDb();
  const id = Number(req.params.id);
  const item = db.get('SELECT name FROM food_items WHERE id = ?', [id]);
  if (!item) return res.status(404).json({ error: 'Food item not found.' });
  db.run('DELETE FROM food_items WHERE id = ?', [id]);
  res.json({ message: `"${item.name}" removed from the menu.` });
});

// ================= OFFERS & DISCOUNTS CRUD =================
router.get('/offers', async (_req, res) => {
  const db = await getDb();
  const offers = db.all('SELECT * FROM offers ORDER BY id DESC');
  res.json({ offers });
});

router.post('/offers', async (req, res) => {
  const db = await getDb();
  const code = sanitizeText(req.body.code, 40).toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  const title = sanitizeText(req.body.title, 100);
  const description = sanitizeText(req.body.description, 300);
  const discountType = req.body.discount_type === 'flat' ? 'flat' : 'percent';
  const discountValue = Number(req.body.discount_value);
  const minOrder = Math.max(0, Number(req.body.min_order) || 0);
  const maxDiscount = req.body.max_discount ? Number(req.body.max_discount) : null;
  const validUntil = sanitizeText(req.body.valid_until, 20) || null;
  const usageLimit = Math.max(0, Number(req.body.usage_limit) || 0);

  if (!code || !title || Number.isNaN(discountValue) || discountValue <= 0) {
    return res.status(400).json({ error: 'Coupon code, title, and valid discount value are required.' });
  }
  const exists = db.get('SELECT id FROM offers WHERE UPPER(code) = ?', [code]);
  if (exists) return res.status(409).json({ error: 'Offer code already exists.' });

  const r = db.run(
    `INSERT INTO offers (code, title, description, discount_type, discount_value, min_order, max_discount, valid_until, usage_limit, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
    [code, title, description, discountType, discountValue, minOrder, maxDiscount, validUntil, usageLimit]
  );
  res.status(201).json({ offer: db.get('SELECT * FROM offers WHERE id = ?', [r.lastInsertRowid]), message: `Offer ${code} created!` });
});

router.put('/offers/:id', async (req, res) => {
  const db = await getDb();
  const id = Number(req.params.id);
  const existing = db.get('SELECT * FROM offers WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Offer not found.' });

  const isActive = req.body.is_active !== undefined ? (req.body.is_active ? 1 : 0) : existing.is_active;
  const title = sanitizeText(req.body.title ?? existing.title, 100);
  const description = sanitizeText(req.body.description ?? existing.description, 300);
  const discountValue = Number(req.body.discount_value ?? existing.discount_value);
  const minOrder = Number(req.body.min_order ?? existing.min_order);
  const validUntil = req.body.valid_until !== undefined ? (sanitizeText(req.body.valid_until, 20) || null) : existing.valid_until;

  db.run(
    'UPDATE offers SET title = ?, description = ?, discount_value = ?, min_order = ?, valid_until = ?, is_active = ? WHERE id = ?',
    [title, description, discountValue, minOrder, validUntil, isActive, id]
  );
  res.json({ offer: db.get('SELECT * FROM offers WHERE id = ?', [id]), message: 'Offer updated!' });
});

router.delete('/offers/:id', async (req, res) => {
  const db = await getDb();
  db.run('DELETE FROM offers WHERE id = ?', [Number(req.params.id)]);
  res.json({ message: 'Offer deleted.' });
});

// ================= ORDERS MANAGEMENT =================
router.get('/orders', async (req, res) => {
  const db = await getDb();
  const status = sanitizeText(req.query.status, 30);
  const orders = status && status !== 'all'
    ? db.all('SELECT * FROM orders WHERE status = ? ORDER BY created_at DESC, id DESC', [status])
    : db.all('SELECT * FROM orders ORDER BY created_at DESC, id DESC');

  const enriched = orders.map((o) => ({
    ...o,
    items: db.all('SELECT name, price, quantity FROM order_items WHERE order_id = ?', [o.id])
  }));
  res.json({ orders: enriched });
});

router.put('/orders/:id/status', async (req, res) => {
  const db = await getDb();
  const id = Number(req.params.id);
  const status = sanitizeText(req.body.status, 30);
  const note = sanitizeText(req.body.note, 200) || `Order status updated to ${status}.`;

  if (!ORDER_STATUSES.includes(status)) {
    return res.status(400).json({ error: 'Invalid order status.' });
  }
  const order = db.get('SELECT * FROM orders WHERE id = ?', [id]);
  if (!order) return res.status(404).json({ error: 'Order not found.' });

  let paymentStatus = order.payment_status;
  if (status === 'Delivered' && order.payment_method === 'cod') {
    paymentStatus = 'Paid';
  } else if (status === 'Cancelled' && order.payment_status === 'Paid') {
    paymentStatus = 'Refunded';
  }

  db.run(
    "UPDATE orders SET status = ?, payment_status = ?, updated_at = datetime('now') WHERE id = ?",
    [status, paymentStatus, id]
  );
  db.run(
    'INSERT INTO order_status_history (order_id, status, note) VALUES (?, ?, ?)',
    [id, status, note]
  );

  res.json({
    message: `Order ${order.order_number} marked as ${status}.`,
    order: db.get('SELECT * FROM orders WHERE id = ?', [id])
  });
});

// ================= CUSTOMERS MANAGEMENT =================
router.get('/customers', async (_req, res) => {
  const db = await getDb();
  const customers = db.all(`
    SELECT u.id, u.name, u.email, u.phone, u.city, u.is_verified, u.is_active, u.created_at,
           COUNT(o.id) AS order_count,
           ROUND(COALESCE(SUM(CASE WHEN o.status != 'Cancelled' THEN o.total ELSE 0 END), 0), 2) AS total_spent
    FROM users u
    LEFT JOIN orders o ON o.user_id = u.id
    WHERE u.role = 'customer'
    GROUP BY u.id
    ORDER BY u.created_at DESC
  `);
  res.json({ customers });
});

router.put('/customers/:id/toggle', async (req, res) => {
  const db = await getDb();
  const id = Number(req.params.id);
  const user = db.get("SELECT id, name, is_active FROM users WHERE id = ? AND role = 'customer'", [id]);
  if (!user) return res.status(404).json({ error: 'Customer not found.' });
  const next = user.is_active ? 0 : 1;
  db.run('UPDATE users SET is_active = ? WHERE id = ?', [next, id]);
  res.json({ message: `${user.name} is now ${next ? 'active' : 'suspended'}.`, is_active: Boolean(next) });
});

// ================= RESERVATIONS MANAGEMENT =================
router.get('/reservations', async (_req, res) => {
  const db = await getDb();
  const reservations = db.all('SELECT * FROM reservations ORDER BY date DESC, created_at DESC');
  res.json({ reservations });
});

router.put('/reservations/:id/status', async (req, res) => {
  const db = await getDb();
  const id = Number(req.params.id);
  const status = sanitizeText(req.body.status, 30);
  if (!RESERVATION_STATUSES.includes(status)) {
    return res.status(400).json({ error: 'Invalid reservation status.' });
  }
  const r = db.get('SELECT booking_code FROM reservations WHERE id = ?', [id]);
  if (!r) return res.status(404).json({ error: 'Reservation not found.' });
  db.run("UPDATE reservations SET status = ?, updated_at = datetime('now') WHERE id = ?", [status, id]);
  res.json({ message: `Reservation ${r.booking_code} updated to ${status}.` });
});

module.exports = router;
