const app = require('./src/app');
const { getDb } = require('./src/db');
const { PORT, ADMIN_EMAIL } = require('./src/config');

async function start() {
  try {
    await getDb();
    app.listen(PORT, () => {
      console.log(`=============================================`);
      console.log(`  Taste Hub Server Running`);
      console.log(`  Local URL   : http://localhost:${PORT}`);
      console.log(`  Admin Panel : http://localhost:${PORT}/admin`);
      console.log(`  Admin Email : ${ADMIN_EMAIL}`);
      console.log(`  Sitemap XML : http://localhost:${PORT}/sitemap.xml`);
      console.log(`=============================================`);
    });
  } catch (err) {
    console.error('Failed to start Taste Hub server:', err);
    process.exit(1);
  }
}

start();
