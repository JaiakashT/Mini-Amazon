/**
 * api/index.js
 * Vercel Serverless Function entry point.
 * vercel.json rewrites /api/* requests here.
 */
require('dotenv').config();
const app = require('../src/app');

module.exports = app;
