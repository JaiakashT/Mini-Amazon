/**
 * server.js
 * Local development server entry point (NOT used on Vercel).
 * Run with: npm run dev  (or npm start)
 */
require('dotenv').config();
const app = require('./src/app');

const PORT = Number(process.env.PORT) || 3000;

app.listen(PORT, () => {
  console.log(`Mini Amazon running at http://localhost:${PORT}`);
});
