/**
 * db/setup.js
 * Creates the target database (if permitted) and executes db/schema.sql
 * using the mysql2 connection configured via .env.
 *
 * Usage:
 *   node db/setup.js
 */
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

async function setup() {
  const useSSL = String(process.env.DB_SSL).toLowerCase() === 'true';
  const dbName = process.env.DB_NAME || 'mini_amazon';

  const baseConfig = {
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    multipleStatements: true,
    ...(useSSL ? { ssl: { minVersion: 'TLSv1.2', rejectUnauthorized: true } } : {}),
  };

  let conn;
  try {
    // 1. Connect without specifying database so we can create it if missing
    conn = await mysql.createConnection(baseConfig);
    await conn.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\``);
    await conn.query(`USE \`${dbName}\``);
    console.log(`Database "${dbName}" ready.`);

    // 2. Execute schema.sql statements
    const schemaPath = path.join(__dirname, 'schema.sql');
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');
    await conn.query(schemaSql);

    const [tables] = await conn.query('SHOW TABLES');
    console.log('Tables verified:', tables.map((r) => Object.values(r)[0]).join(', '));
  } catch (err) {
    console.error('Database setup failed:', err.code || '', err.message);
    process.exitCode = 1;
  } finally {
    if (conn) await conn.end();
  }
}

setup();
