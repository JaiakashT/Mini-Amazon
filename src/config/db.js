/**
 * src/config/db.js
 * Serverless-friendly MySQL connection pool using mysql2/promise.
 *
 * Why a cached pool?
 * On Vercel, warm serverless invocations reuse the same Node.js module scope.
 * Keeping a single pool (with a small connectionLimit) avoids exhausting
 * TiDB Cloud / MySQL max-connection limits while still supporting transactions
 * via pool.getConnection().
 */
const mysql = require('mysql2/promise');

const useSSL = String(process.env.DB_SSL).toLowerCase() === 'true';

const poolConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'mini_amazon',
  waitForConnections: true,
  connectionLimit: 5, // Keep small for serverless functions
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0,
  decimalNumbers: true, // Return DECIMAL columns (price, total_amount) as JS numbers
};

if (useSSL) {
  poolConfig.ssl = {
    minVersion: 'TLSv1.2',
    rejectUnauthorized: true,
  };
}

// Reuse pool across warm serverless invocations in the same process
if (!global._miniAmazonPool) {
  global._miniAmazonPool = mysql.createPool(poolConfig);
}

module.exports = global._miniAmazonPool;
