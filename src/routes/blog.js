const express = require('express');
const { getDb } = require('../db');
const { isValidEmail, sanitizeText } = require('../utils/helpers');

const router = express.Router();

// GET /api/blogs
router.get('/', async (req, res) => {
  try {
    const db = await getDb();
    const category = sanitizeText(req.query.category, 60);
    const q = sanitizeText(req.query.q, 100).toLowerCase();

    const where = ['is_published = 1'];
    const params = [];
    if (category && category !== 'all') {
      where.push('category = ?');
      params.push(category);
    }
    if (q) {
      where.push('(LOWER(title) LIKE ? OR LOWER(excerpt) LIKE ? OR LOWER(tags) LIKE ?)');
      params.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }

    const posts = db.all(
      `SELECT id, slug, title, excerpt, cover_image, category, author_name, author_role, tags, read_time_mins, views, published_at
       FROM blogs
       WHERE ${where.join(' AND ')}
       ORDER BY published_at DESC`,
      params
    );
    res.json({ posts });
  } catch (err) {
    console.error('[BLOGS list]', err);
    res.status(500).json({ error: 'Failed to load blogs.' });
  }
});

// GET /api/blogs/:slug
router.get('/:slug', async (req, res) => {
  try {
    const db = await getDb();
    const post = db.get('SELECT * FROM blogs WHERE slug = ? AND is_published = 1', [req.params.slug]);
    if (!post) return res.status(404).json({ error: 'Blog post not found.' });

    db.run('UPDATE blogs SET views = views + 1 WHERE id = ?', [post.id]);
    const related = db.all(
      `SELECT slug, title, excerpt, cover_image, category, read_time_mins, published_at
       FROM blogs WHERE id != ? AND is_published = 1 ORDER BY published_at DESC LIMIT 2`,
      [post.id]
    );
    res.json({ post: { ...post, views: Number(post.views) + 1 }, related });
  } catch (err) {
    console.error('[BLOGS detail]', err);
    res.status(500).json({ error: 'Failed to load blog post.' });
  }
});

// POST /api/blogs/newsletter
router.post('/newsletter', async (req, res) => {
  try {
    const db = await getDb();
    const email = sanitizeText(req.body.email, 160).toLowerCase();
    if (!isValidEmail(email)) return res.status(400).json({ error: 'Please enter a valid email address.' });
    const exists = db.get('SELECT id FROM newsletter_subscribers WHERE email = ?', [email]);
    if (exists) return res.json({ message: 'You are already subscribed to Taste Hub updates!' });
    db.run('INSERT INTO newsletter_subscribers (email) VALUES (?)', [email]);
    res.status(201).json({ message: 'Subscribed! Fresh dishes, offers & tech notes headed your way.' });
  } catch (err) {
    console.error('[NEWSLETTER]', err);
    res.status(500).json({ error: 'Could not subscribe right now.' });
  }
});

module.exports = router;
