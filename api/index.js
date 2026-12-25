// Vercel Serverless Function Entry Point
const app = require('../src/app');
const { getDb } = require('../src/db');

module.exports = async (req, res) => {
  try {
    await getDb();
    return app(req, res);
  } catch (err) {
    console.error('[VERCEL HANDLER]', err);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Database initialization error', detail: err.message }));
  }
};
