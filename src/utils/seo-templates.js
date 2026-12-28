const { GOOGLE_SITE_VERIFICATION, BING_SITE_VERIFICATION } = require('../config');
const { escapeHtml } = require('./helpers');

function buildSeoHead({
  title,
  description,
  keywords = 'Taste Hub, online food ordering, artisan restaurant, wood-fired pizza, burgers, biryani, table reservation',
  canonical,
  image = '/images/hero-spread.jpg',
  type = 'website',
  robots = 'index, follow',
  jsonLd = null,
  baseUrl = '',
  skipGoogleMeta = false
}) {
  const fullImage = image.startsWith('http') ? image : `${baseUrl}${image}`;
  const tags = [
    `<title>${escapeHtml(title)}</title>`,
    `<meta name="description" content="${escapeHtml(description)}">`,
    `<meta name="keywords" content="${escapeHtml(keywords)}">`,
    `<meta name="robots" content="${escapeHtml(robots)}">`,
    `<meta name="author" content="Taste Hub">`,
    `<meta name="theme-color" content="#E0531F">`,
    canonical ? `<link rel="canonical" href="${escapeHtml(canonical)}">` : '',
    (!skipGoogleMeta && GOOGLE_SITE_VERIFICATION) ? `<meta name="google-site-verification" content="${escapeHtml(GOOGLE_SITE_VERIFICATION)}">` : '',
    BING_SITE_VERIFICATION ? `<meta name="msvalidate.01" content="${escapeHtml(BING_SITE_VERIFICATION)}">` : '',
    `<meta property="og:site_name" content="Taste Hub">`,
    `<meta property="og:type" content="${escapeHtml(type)}">`,
    `<meta property="og:title" content="${escapeHtml(title)}">`,
    `<meta property="og:description" content="${escapeHtml(description)}">`,
    canonical ? `<meta property="og:url" content="${escapeHtml(canonical)}">` : '',
    `<meta property="og:image" content="${escapeHtml(fullImage)}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${escapeHtml(title)}">`,
    `<meta name="twitter:description" content="${escapeHtml(description)}">`,
    `<meta name="twitter:image" content="${escapeHtml(fullImage)}">`
  ].filter(Boolean);

  if (jsonLd) {
    const payload = Array.isArray(jsonLd) ? jsonLd : [jsonLd];
    for (const block of payload) {
      tags.push(`<script type="application/ld+json">${JSON.stringify(block).replace(/</g, '\\u003c')}</script>`);
    }
  }

  return tags.join('\n  ');
}

function injectSeo(html, seoOptions, fallbackBody = '') {
  const skipGoogleMeta = /<meta\s+name=["']google-site-verification["']/i.test(html);
  const head = buildSeoHead(skipGoogleMeta ? { ...seoOptions, skipGoogleMeta: true } : seoOptions);
  let output = html.replace('<!--SEO_HEAD-->', head);
  if (fallbackBody) {
    output = output.replace('<!--SEO_FALLBACK-->', fallbackBody);
  } else {
    output = output.replace('<!--SEO_FALLBACK-->', '');
  }
  return output;
}

module.exports = { buildSeoHead, injectSeo };
