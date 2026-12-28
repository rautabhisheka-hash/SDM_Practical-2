const express = require('express');
const { getDb } = require('../db');
const { requireAuth } = require('../middleware/auth');
const { sanitizeText, generateCode, calculatePricing } = require('../utils/helpers');

const router = express.Router();

// POST /api/orders — create order from server-side cart
router.post('/', requireAuth, async (req, res) => {
  try {
    const db = await getDb();
    const deliveryName = sanitizeText(req.body.delivery_name, 100);
    const deliveryPhone = sanitizeText(req.body.delivery_phone, 24);
    const deliveryAddress = sanitizeText(req.body.delivery_address, 300);
    const deliveryCity = sanitizeText(req.body.delivery_city, 80);
    const deliveryPincode = sanitizeText(req.body.delivery_pincode, 12);
    const specialInstructions = sanitizeText(req.body.special_instructions, 300);
    const paymentMethod = req.body.payment_method === 'online' ? 'online' : 'cod';
    const paymentRefInput = sanitizeText(req.body.payment_ref, 80);
    const couponCode = sanitizeText(req.body.coupon_code, 40).toUpperCase();

    if (!deliveryName || !deliveryPhone || !deliveryAddress) {
      return res.status(400).json({ error: 'Delivery name, phone, and address are required.' });
    }

    const cartRows = db.all(
      `SELECT ci.food_id, ci.quantity, ci.notes, f.name, f.price, f.image_url, f.prep_time_mins, f.is_available
       FROM cart_items ci
       JOIN food_items f ON f.id = ci.food_id
       WHERE ci.user_id = ?`,
      [req.user.id]
    );

    if (!cartRows.length) {
      return res.status(400).json({ error: 'Your cart is empty. Add dishes before checking out.' });
    }

    const subtotal = cartRows.reduce((s, r) => s + Number(r.price) * Number(r.quantity), 0);
    let offer = null;
    if (couponCode) {
      offer = db.get('SELECT * FROM offers WHERE UPPER(code) = ? AND is_active = 1', [couponCode]);
    }
    const pricing = calculatePricing(subtotal, offer);
    const orderNumber = generateCode('TH', 6);
    const maxPrep = Math.max(...cartRows.map((r) => Number(r.prep_time_mins) || 20));
    const estimatedMins = maxPrep + 15;

    const paymentStatus = paymentMethod === 'online' ? 'Paid' : 'Pending';
    const paymentRef = paymentMethod === 'online'
      ? (paymentRefInput || `PAY_${generateCode('TXN', 8)}`)
      : null;

    const oRes = db.run(
      `INSERT INTO orders (
        order_number, user_id, subtotal, discount, coupon_code, delivery_fee, tax, total,
        payment_method, payment_status, payment_ref, status,
        delivery_name, delivery_phone, delivery_address, delivery_city, delivery_pincode,
        special_instructions, estimated_mins
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Placed', ?, ?, ?, ?, ?, ?, ?)`,
      [
        orderNumber, req.user.id, pricing.subtotal, pricing.discount, pricing.couponCode,
        pricing.deliveryFee, pricing.tax, pricing.total,
        paymentMethod, paymentStatus, paymentRef,
        deliveryName, deliveryPhone, deliveryAddress, deliveryCity, deliveryPincode,
        specialInstructions, estimatedMins
      ]
    );
    const orderId = oRes.lastInsertRowid;

    for (const row of cartRows) {
      db.run(
        `INSERT INTO order_items (order_id, food_id, name, price, quantity, image_url, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [orderId, row.food_id, row.name, row.price, row.quantity, row.image_url, row.notes || '']
      );
    }

    db.run(
      'INSERT INTO order_status_history (order_id, status, note) VALUES (?, ?, ?)',
      [orderId, 'Placed', paymentMethod === 'online' ? 'Order received & online payment confirmed.' : 'Order received with Cash on Delivery.']
    );

    if (pricing.couponCode && offer) {
      db.run('UPDATE offers SET used_count = used_count + 1 WHERE id = ?', [offer.id]);
    }

    // Save address to profile if user had none yet
    const userRow = db.get('SELECT address, phone FROM users WHERE id = ?', [req.user.id]);
    if (userRow && !userRow.address) {
      db.run(
        'UPDATE users SET phone = COALESCE(NULLIF(phone, ""), ?), address = ?, city = ?, pincode = ? WHERE id = ?',
        [deliveryPhone, deliveryAddress, deliveryCity, deliveryPincode, req.user.id]
      );
    }

    // Clear cart
    db.run('DELETE FROM cart_items WHERE user_id = ?', [req.user.id]);

    const order = db.get('SELECT * FROM orders WHERE id = ?', [orderId]);
    res.status(201).json({
      message: `Order ${orderNumber} placed successfully!`,
      order
    });
  } catch (err) {
    console.error('[ORDERS create]', err);
    res.status(500).json({ error: 'Could not place order. Please try again.' });
  }
});

// GET /api/orders — user order history
router.get('/', requireAuth, async (req, res) => {
  const db = await getDb();
  const orders = db.all(
    'SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC, id DESC',
    [req.user.id]
  );
  const enriched = orders.map((o) => {
    const items = db.all('SELECT * FROM order_items WHERE order_id = ?', [o.id]);
    const history = db.all('SELECT status, note, created_at FROM order_status_history WHERE order_id = ? ORDER BY id ASC', [o.id]);
    return { ...o, items, history };
  });
  res.json({ orders: enriched });
});

// GET /api/orders/:orderNumber — live tracking
router.get('/:orderNumber', requireAuth, async (req, res) => {
  const db = await getDb();
  const order = db.get('SELECT * FROM orders WHERE order_number = ?', [req.params.orderNumber]);
  if (!order) return res.status(404).json({ error: 'Order not found.' });
  if (order.user_id !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Access denied.' });
  }
  const items = db.all('SELECT * FROM order_items WHERE order_id = ?', [order.id]);
  const history = db.all('SELECT status, note, created_at FROM order_status_history WHERE order_id = ? ORDER BY id ASC', [order.id]);
  res.json({ order: { ...order, items, history } });
});

// PUT /api/orders/:orderNumber/cancel — cancel only while Placed/Confirmed
router.put('/:orderNumber/cancel', requireAuth, async (req, res) => {
  const db = await getDb();
  const order = db.get('SELECT * FROM orders WHERE order_number = ? AND user_id = ?', [req.params.orderNumber, req.user.id]);
  if (!order) return res.status(404).json({ error: 'Order not found.' });
  if (!['Placed', 'Confirmed'].includes(order.status)) {
    return res.status(400).json({ error: 'Orders already being prepared cannot be cancelled.' });
  }
  const nextPayStatus = order.payment_status === 'Paid' ? 'Refunded' : order.payment_status;
  db.run(
    "UPDATE orders SET status = 'Cancelled', payment_status = ?, updated_at = datetime('now') WHERE id = ?",
    [nextPayStatus, order.id]
  );
  db.run(
    'INSERT INTO order_status_history (order_id, status, note) VALUES (?, ?, ?)',
    [order.id, 'Cancelled', 'Cancelled by customer before kitchen preparation.']
  );
  res.json({ message: `Order ${order.order_number} cancelled.` });
});

module.exports = router;
