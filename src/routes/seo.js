const express = require('express');
const fs = require('fs');
const path = require('path');
const { getDb } = require('../db');
const { PAGES_DIR, INDEXNOW_KEY } = require('../config');
const { getBaseUrl, escapeHtml } = require('../utils/helpers');
const { injectSeo } = require('../utils/seo-templates');

const router = express.Router();

function renderPage(req, res, fileName, seoOptions, fallbackBody = '') {
  const filePath = path.join(PAGES_DIR, fileName);
  const template = fs.readFileSync(filePath, 'utf8');
  const baseUrl = getBaseUrl(req);
  const html = injectSeo(template, { ...seoOptions, baseUrl }, fallbackBody);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(html);
}

// Dynamic robots.txt
router.get('/robots.txt', (req, res) => {
  const baseUrl = getBaseUrl(req);
  const text = [
    'User-agent: *',
    'Allow: /',
    'Disallow: /api/',
    'Disallow: /admin',
    'Disallow: /profile',
    'Disallow: /cart',
    'Disallow: /orders',
    '',
    `Sitemap: ${baseUrl}/sitemap.xml`,
    `Host: ${baseUrl}`
  ].join('\n');
  res.type('text/plain').send(text);
});

// Dynamic IndexNow verification key for Bing/Yandex instant indexing
router.get('/indexnow-key.txt', (_req, res) => {
  res.type('text/plain').send(INDEXNOW_KEY);
});

// Dynamic sitemap.xml including all dishes & published blogs
router.get('/sitemap.xml', async (req, res) => {
  try {
    const db = await getDb();
    const baseUrl = getBaseUrl(req);
    const today = new Date().toISOString().split('T')[0];

    const staticUrls = [
      { loc: '/', changefreq: 'daily', priority: '1.0' },
      { loc: '/menu', changefreq: 'daily', priority: '0.95' },
      { loc: '/offers', changefreq: 'weekly', priority: '0.85' },
      { loc: '/reservations', changefreq: 'weekly', priority: '0.85' },
      { loc: '/blog', changefreq: 'weekly', priority: '0.90' },
      { loc: '/about', changefreq: 'monthly', priority: '0.70' }
    ];

    const foods = db.all('SELECT slug, updated_at FROM food_items WHERE is_available = 1 ORDER BY id DESC');
    const blogs = db.all('SELECT slug, published_at FROM blogs WHERE is_published = 1 ORDER BY published_at DESC');

    const entries = [
      ...staticUrls.map((u) => `
  <url>
    <loc>${escapeHtml(baseUrl + u.loc)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`),
      ...foods.map((f) => `
  <url>
    <loc>${escapeHtml(`${baseUrl}/food/${f.slug}`)}</loc>
    <lastmod>${String(f.updated_at || today).slice(0, 10)}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.80</priority>
  </url>`),
      ...blogs.map((b) => `
  <url>
    <loc>${escapeHtml(`${baseUrl}/blog/${b.slug}`)}</loc>
    <lastmod>${String(b.published_at || today).slice(0, 10)}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.85</priority>
  </url>`)
    ];

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries.join('')}
</urlset>`;
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.send(xml);
  } catch (err) {
    console.error('[SITEMAP]', err);
    res.status(500).send('Error generating sitemap');
  }
});

// ================= SEO-FRIENDLY PAGE ROUTES =================
router.get('/', async (req, res) => {
  const baseUrl = getBaseUrl(req);
  renderPage(req, res, 'index.html', {
    title: 'Taste Hub — Artisan Food Ordering, Live Tracking & Table Reservations',
    description: 'Order wood-fired pizzas, smoked truffle smash burgers, saffron biryani, pasta, and decadent desserts online with live order tracking, exclusive offers, and instant table booking at Taste Hub.',
    keywords: 'Taste Hub, food delivery app, order pizza online, gourmet burgers, saffron biryani, table reservation, restaurant e-commerce',
    canonical: `${baseUrl}/`,
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Restaurant',
        name: 'Taste Hub',
        url: baseUrl,
        image: `${baseUrl}/images/hero-spread.jpg`,
        servesCuisine: ['Italian', 'Indian', 'American', 'Desserts', 'Beverages'],
        priceRange: '₹₹',
        telephone: '+91-98765-00001',
        address: {
          '@type': 'PostalAddress',
          streetAddress: '42 Culinary Boulevard, Indiranagar',
          addressLocality: 'Bengaluru',
          addressRegion: 'KA',
          postalCode: '560038',
          addressCountry: 'IN'
        },
        acceptsReservations: 'True',
        hasMenu: `${baseUrl}/menu`,
        aggregateRating: {
          '@type': 'AggregateRating',
          ratingValue: '4.9',
          reviewCount: '184'
        }
      },
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: 'Taste Hub',
        url: baseUrl,
        potentialAction: {
          '@type': 'SearchAction',
          target: `${baseUrl}/menu?q={search_term_string}`,
          'query-input': 'required name=search_term_string'
        }
      }
    ]
  });
});

router.get('/menu', (req, res) => {
  const baseUrl = getBaseUrl(req);
  renderPage(req, res, 'menu.html', {
    title: 'Full Food Menu — Pizzas, Burgers, Biryani, Pasta & Desserts | Taste Hub',
    description: 'Explore Taste Hub’s chef-crafted menu. Filter by veg, non-veg, spice level, price, and ratings. Add to cart or wishlist for fast doorstep delivery.',
    keywords: 'Taste Hub menu, online food menu, vegetarian dishes, spicy biryani, artisan burgers, order food online',
    canonical: `${baseUrl}/menu`
  });
});

router.get('/food/:slug', async (req, res) => {
  try {
    const db = await getDb();
    const baseUrl = getBaseUrl(req);
    const item = db.get(
      'SELECT f.*, c.name AS category_name, c.slug AS category_slug FROM food_items f JOIN categories c ON c.id = f.category_id WHERE f.slug = ?',
      [req.params.slug]
    );
    if (!item) {
      return res.status(404).send(injectSeo(
        fs.readFileSync(path.join(PAGES_DIR, 'menu.html'), 'utf8'),
        { title: 'Dish Not Found | Taste Hub', description: 'Explore our full menu at Taste Hub.', robots: 'noindex, follow', baseUrl }
      ));
    }

    const fallback = `<noscript><article><h1>${escapeHtml(item.name)}</h1><p>${escapeHtml(item.description)}</p><p>Price: ₹${item.price}</p></article></noscript>`;
    renderPage(req, res, 'food-detail.html', {
      title: `${item.name} — ₹${item.price} | Taste Hub`,
      description: item.description.slice(0, 155),
      keywords: `${item.name}, ${item.category_name}, order online, Taste Hub`,
      canonical: `${baseUrl}/food/${item.slug}`,
      image: item.image_url,
      type: 'product',
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'MenuItem',
          name: item.name,
          description: item.description,
          image: item.image_url.startsWith('http') ? item.image_url : `${baseUrl}${item.image_url}`,
          suitableForDiet: item.is_veg ? 'https://schema.org/VegetarianDiet' : undefined,
          offers: {
            '@type': 'Offer',
            price: String(item.price),
            priceCurrency: 'INR',
            availability: item.is_available ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock'
          },
          aggregateRating: item.rating_count > 0 ? {
            '@type': 'AggregateRating',
            ratingValue: String(item.rating_avg),
            reviewCount: String(item.rating_count)
          } : undefined
        },
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: baseUrl },
            { '@type': 'ListItem', position: 2, name: 'Menu', item: `${baseUrl}/menu` },
            { '@type': 'ListItem', position: 3, name: item.name, item: `${baseUrl}/food/${item.slug}` }
          ]
        }
      ]
    }, fallback);
  } catch (err) {
    console.error('[SEO food]', err);
    res.status(500).send('Server error');
  }
});

router.get('/offers', (req, res) => {
  const baseUrl = getBaseUrl(req);
  renderPage(req, res, 'offers.html', {
    title: 'Exclusive Food Offers, Coupons & Discounts | Taste Hub',
    description: 'Save big on artisan pizzas, burgers, biryani, and desserts with active Taste Hub promo codes and weekend dining specials.',
    keywords: 'Taste Hub coupon code, food delivery discount, restaurant offers, TASTE20, FIRST100',
    canonical: `${baseUrl}/offers`
  });
});

router.get('/reservations', (req, res) => {
  const baseUrl = getBaseUrl(req);
  renderPage(req, res, 'reservations.html', {
    title: 'Reserve a Table — Indoor, Terrace & Private Dining | Taste Hub',
    description: 'Book your table at Taste Hub online in seconds. Choose party size, preferred seating, time slot, and special occasion requests.',
    keywords: 'book a table, restaurant reservation Bengaluru, Taste Hub dining, terrace dining booking',
    canonical: `${baseUrl}/reservations`
  });
});

router.get('/blog', (req, res) => {
  const baseUrl = getBaseUrl(req);
  renderPage(req, res, 'blog.html', {
    title: 'Engineering & Tech Blog — APIs, SQLite Serverless & SEO | Taste Hub',
    description: 'Deep technical articles from the Taste Hub engineering team on Node.js low-latency APIs, running SQLite on Vercel, and technical SEO & Core Web Vitals.',
    keywords: 'Taste Hub engineering blog, Node.js API tutorial, SQLite Vercel serverless, technical SEO guide',
    canonical: `${baseUrl}/blog`
  });
});

router.get('/blog/:slug', async (req, res) => {
  try {
    const db = await getDb();
    const baseUrl = getBaseUrl(req);
    const post = db.get('SELECT * FROM blogs WHERE slug = ? AND is_published = 1', [req.params.slug]);
    if (!post) {
      return res.status(404).send(injectSeo(
        fs.readFileSync(path.join(PAGES_DIR, 'blog.html'), 'utf8'),
        { title: 'Article Not Found | Taste Hub Blog', description: 'Browse Taste Hub engineering articles.', robots: 'noindex, follow', baseUrl }
      ));
    }
    const fallback = `<noscript><article><h1>${escapeHtml(post.title)}</h1><p>${escapeHtml(post.excerpt)}</p>${post.content_html}</article></noscript>`;
    renderPage(req, res, 'blog-detail.html', {
      title: post.meta_title || `${post.title} | Taste Hub Blog`,
      description: post.meta_description || post.excerpt,
      keywords: post.meta_keywords || post.tags,
      canonical: `${baseUrl}/blog/${post.slug}`,
      image: post.cover_image,
      type: 'article',
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'BlogPosting',
          headline: post.title,
          description: post.excerpt,
          image: post.cover_image.startsWith('http') ? post.cover_image : `${baseUrl}${post.cover_image}`,
          datePublished: post.published_at,
          author: { '@type': 'Person', name: post.author_name },
          publisher: {
            '@type': 'Organization',
            name: 'Taste Hub',
            logo: { '@type': 'ImageObject', url: `${baseUrl}/favicon.svg` }
          },
          mainEntityOfPage: `${baseUrl}/blog/${post.slug}`
        },
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: baseUrl },
            { '@type': 'ListItem', position: 2, name: 'Blog', item: `${baseUrl}/blog` },
            { '@type': 'ListItem', position: 3, name: post.title, item: `${baseUrl}/blog/${post.slug}` }
          ]
        }
      ]
    }, fallback);
  } catch (err) {
    console.error('[SEO blog]', err);
    res.status(500).send('Server error');
  }
});

router.get('/about', (req, res) => {
  const baseUrl = getBaseUrl(req);
  renderPage(req, res, 'about.html', {
    title: 'About Taste Hub — Our Kitchen, Craft & Engineering Story',
    description: 'Discover how Taste Hub combines seasonal ingredients, wood-fired craft, and modern full-stack web engineering for seamless dining.',
    keywords: 'about Taste Hub, artisan kitchen, food ordering platform, sustainability',
    canonical: `${baseUrl}/about`
  });
});

// Utility & authenticated pages (noindex to preserve crawl budget)
const privatePages = [
  { path: '/cart', file: 'cart.html', title: 'Your Cart & Checkout | Taste Hub' },
  { path: '/orders', file: 'orders.html', title: 'Order History & Live Tracking | Taste Hub' },
  { path: '/profile', file: 'profile.html', title: 'My Profile & Wishlist | Taste Hub' },
  { path: '/login', file: 'login.html', title: 'Sign In | Taste Hub' },
  { path: '/register', file: 'register.html', title: 'Create Account & OTP Verify | Taste Hub' },
  { path: '/forgot-password', file: 'forgot-password.html', title: 'Reset Password | Taste Hub' },
  { path: '/admin', file: 'admin.html', title: 'Admin Console | Taste Hub' }
];
for (const p of privatePages) {
  router.get(p.path, (req, res) => {
    renderPage(req, res, p.file, {
      title: p.title,
      description: 'Manage your Taste Hub account, orders, reservations, and dining preferences.',
      robots: 'noindex, nofollow',
      canonical: `${getBaseUrl(req)}${p.path}`
    });
  });
}

module.exports = router;
