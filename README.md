# Mini Amazon — Full-Stack E-Commerce App

A full-stack e-commerce web application built with **Node.js, Express, MySQL (TiDB Cloud compatible), and Vanilla HTML/CSS/JavaScript**, structured for zero-config deployment on **Vercel** (serverless functions + static hosting).

## Link:
jaiakasht-mini-amazon-mh0lz4xye-jaiakashts-projects.vercel.app

## Features

- **Product Catalog**: Search (`?q=`), category filter (`?category=`), and product detail modal backed by MySQL.
- **Authentication**: Register and login with `bcrypt` password hashing and `JWT` sessions.
- **Hybrid Shopping Cart**: Guests use `localStorage`; logged-in users sync with MySQL. On login or signup, guest cart items automatically merge into the database cart.
- **Transactional Checkout**: `POST /api/orders` runs inside a MySQL transaction (`BEGIN` → `SELECT ... FOR UPDATE` → verify stock → insert `orders` & `order_items` → decrement stock → clear `cart_items` → `COMMIT` / `ROLLBACK`).
- **Order History**: View past orders with item snapshots (`price_at_order`).
- **Security & Quality**: Parameterised SQL queries everywhere, input validation, proper HTTP status codes, centralized error handling, and JWT auth middleware.

## Folder Structure

```text
Mini Amazon/
├── api/
│   └── index.js                # Vercel serverless entry point (exports Express app)
├── db/
│   ├── schema.sql              # Full MySQL schema (5 tables + foreign keys)
│   └── seed.js                 # Idempotent script to seed 20 sample products
├── public/                     # Static frontend served by Vercel & Express
│   ├── index.html
│   ├── styles.css
│   └── app.js
├── src/
│   ├── config/
│   │   └── db.js               # Serverless-safe mysql2/promise pool (SSL + transactions)
│   ├── middleware/
│   │   ├── auth.js             # JWT verification middleware
│   │   └── errorHandler.js     # AppError + centralized Express error handler
│   ├── routes/
│   │   ├── products.js         # GET /api/products, /categories, /:id
│   │   ├── auth.js             # POST /api/auth/register, /login, GET /me
│   │   ├── cart.js             # GET/POST/PUT/DELETE /api/cart, POST /merge
│   │   └── orders.js           # POST /api/orders (transaction), GET /api/orders
│   └── app.js                  # Express app config (no app.listen here)
├── .env.example                # Placeholder environment variables
├── .gitignore                  # Excludes .env, node_modules, .vercel
├── package.json
├── server.js                   # Optional local Node server (calls app.listen)
├── vercel.json                 # Rewrites /api/* -> /api/index.js
└── README.md
```

## Environment Variables

| Variable | Local Value | Production (Vercel + TiDB Cloud) |
| --- | --- | --- |
| `DB_HOST` | `localhost` | Your TiDB Cloud cluster host |
| `DB_PORT` | `3306` | `4000` (default TiDB Cloud port) |
| `DB_USER` | `root` | Your TiDB Cloud username |
| `DB_PASSWORD` | Your local MySQL password | Your TiDB Cloud password |
| `DB_NAME` | `mini_amazon` | Your TiDB database name (e.g. `mini_amazon`) |
| `DB_SSL` | `false` | `true` |
| `JWT_SECRET` | Random string | Strong random 64-byte hex string |
| `JWT_EXPIRES_IN` | `7d` | `7d` |

Generate a strong `JWT_SECRET` locally:

```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

## Local Setup (MySQL)

1. **Install dependencies** (requires Node.js 18+):
   ```bash
   npm install
   ```
   > **Note (Windows):** If `bcrypt` fails to compile native bindings, switch to `bcryptjs` (`npm uninstall bcrypt && npm install bcryptjs`) and update the single `require('bcrypt')` line in `src/routes/auth.js`.

2. **Create `.env`** from the template:
   ```bash
   cp .env.example .env
   ```
   Fill in your local MySQL password and a `JWT_SECRET`.

3. **Create the database and tables**:
   ```sql
   CREATE DATABASE IF NOT EXISTS mini_amazon;
   ```
   Then run `db/schema.sql`:
   ```bash
   mysql -u root -p mini_amazon < db/schema.sql
   ```

4. **Seed 20 sample products**:
   ```bash
   npm run seed
   ```

5. **Run locally** (choose either):
   - **Standard Node dev server:**
     ```bash
     npm run dev
     ```
     Open `http://localhost:3000`.
   - **Vercel CLI (mirrors production serverless routing):**
     ```bash
     npm install -g vercel
     vercel dev
     ```
     Open `http://localhost:3000`.

## API Endpoints

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | No | Health check |
| `GET` | `/api/products?q=&category=` | No | List/filter products |
| `GET` | `/api/products/categories` | No | Distinct categories |
| `GET` | `/api/products/:id` | No | Product details |
| `POST` | `/api/auth/register` | No | Register & receive JWT |
| `POST` | `/api/auth/login` | No | Login & receive JWT |
| `GET` | `/api/auth/me` | Yes | Current user profile |
| `GET` | `/api/cart` | Yes | Get user cart |
| `POST` | `/api/cart` | Yes | Add item `{ productId, quantity }` |
| `POST` | `/api/cart/merge` | Yes | Merge guest cart `{ items: [...] }` |
| `PUT` | `/api/cart/:productId` | Yes | Update quantity `{ quantity }` |
| `DELETE` | `/api/cart/:productId` | Yes | Remove item |
| `POST` | `/api/orders` | Yes | Place order (DB transaction) |
| `GET` | `/api/orders` | Yes | User order history |

## Deploy to Vercel + TiDB Cloud

1. **Create a TiDB Cloud Serverless database**:
   - Sign up at [tidbcloud.com](https://tidbcloud.com/) and create a free **Serverless** cluster.
   - Click **Connect** → copy your Host, Port (`4000`), Username, and generate a Password.
   - Open the **SQL Editor** in TiDB Cloud (or connect with `mysql` CLI using `--ssl-mode=VERIFY_IDENTITY`), create a database `mini_amazon`, and execute `db/schema.sql`.
   - Run the seed script once from your terminal with your TiDB credentials in `.env` (`DB_SSL=true`):
     ```bash
     npm run seed
     ```

2. **Push to GitHub**:
   - Make sure `.env` is **not** committed (verify with `git status`).
   - Push the repository to a new GitHub repo.

3. **Deploy on Vercel**:
   - Go to [vercel.com](https://vercel.com/) → **Add New Project** → import your GitHub repo.
   - Leave Framework Preset as **Other** (Vercel automatically reads `vercel.json`, serves `public/`, and deploys `api/index.js`).
   - Add all 8 environment variables (`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_SSL=true`, `JWT_SECRET`, `JWT_EXPIRES_IN`).
   - Click **Deploy**.
   - Test `https://your-app.vercel.app/api/health` and `https://your-app.vercel.app/api/products`.
"# Mini-Amazon" 
