require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const compression = require('compression');
const cors = require('cors');
const { PUBLIC_DIR } = require('./config');
const { getDb } = require('./db');

const authRoutes = require('./routes/auth');
const menuRoutes = require('./routes/menu');
const cartRoutes = require('./routes/cart');
const orderRoutes = require('./routes/orders');
const reservationRoutes = require('./routes/reservations');
const offerRoutes = require('./routes/offers');
const blogRoutes = require('./routes/blog');
const adminRoutes = require('./routes/admin');
const seoRoutes = require('./routes/seo');

const app = express();

app.set('trust proxy', 1);

app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false
}));
app.use(compression());
app.use(cors());
app.use(express.json({ limit: '4mb' }));
app.use(express.urlencoded({ extended: true, limit: '4mb' }));

// Static assets with long cache headers for strong Core Web Vitals
app.use(express.static(PUBLIC_DIR, {
  maxAge: process.env.NODE_ENV === 'production' ? '7d' : 0,
  etag: true
}));

// Health endpoint
app.get('/api/health', async (_req, res) => {
  try {
    await getDb();
    res.json({ status: 'ok', brand: 'Taste Hub', timestamp: new Date().toISOString() });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// Mount API routes
app.use('/api/auth', authRoutes);
app.use('/api/menu', menuRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/reservations', reservationRoutes);
app.use('/api/offers', offerRoutes);
app.use('/api/blogs', blogRoutes);
app.use('/api/admin', adminRoutes);

// Mount SEO routes (sitemap.xml, robots.txt, clean HTML page routes)
app.use('/', seoRoutes);

// JSON 404 for unmatched API paths
app.use('/api/*', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// Fallback redirect to home for unknown routes
app.use((_req, res) => {
  res.redirect('/');
});

// Global error handler
app.use((err, _req, res, _next) => {
  console.error('[EXPRESS ERROR]', err);
  res.status(500).json({ error: 'Something went wrong on the server.' });
});

module.exports = app;
