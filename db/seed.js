/**
 * db/seed.js
 * Inserts 20 sample products into the `products` table.
 * Safe to re-run: skips products that already exist by name.
 *
 * Usage:
 *   npm run seed
 *   (Reads DB_* credentials from your .env file)
 */
require('dotenv').config();
const pool = require('../src/config/db');

const sampleProducts = [
  // Electronics
  {
    name: 'Wireless Noise-Cancelling Headphones',
    description: 'Over-ear Bluetooth 5.3 headphones with active noise cancellation, 35-hour battery life, and fast USB-C charging.',
    price: 79.99,
    category: 'Electronics',
    image_url: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=600&q=80',
    stock: 25,
  },
  {
    name: 'Mechanical Gaming Keyboard',
    description: 'Compact 75% tactile mechanical keyboard with customizable RGB backlighting and hot-swappable switches.',
    price: 64.50,
    category: 'Electronics',
    image_url: 'https://images.unsplash.com/photo-1511467687858-23d96c32e4ae?auto=format&fit=crop&w=600&q=80',
    stock: 30,
  },
  {
    name: '4K Action Camera',
    description: 'Waterproof ultra-HD action camera with electronic image stabilization, wide-angle lens, and dual batteries.',
    price: 119.00,
    category: 'Electronics',
    image_url: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=600&q=80',
    stock: 15,
  },
  {
    name: 'Portable Bluetooth Speaker',
    description: 'Rugged IPX7 waterproof speaker delivering 360-degree crisp audio with 16 hours of playtime.',
    price: 39.99,
    category: 'Electronics',
    image_url: 'https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?auto=format&fit=crop&w=600&q=80',
    stock: 40,
  },
  {
    name: 'Smart Fitness Watch',
    description: 'AMOLED fitness tracker with heart-rate monitoring, sleep insights, GPS workouts, and 10-day battery life.',
    price: 94.99,
    category: 'Electronics',
    image_url: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=600&q=80',
    stock: 20,
  },

  // Books
  {
    name: 'Designing Data-Intensive Applications',
    description: 'Classic engineering guide covering distributed systems, replication, partitioning, and scalable data pipelines.',
    price: 34.99,
    category: 'Books',
    image_url: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=600&q=80',
    stock: 50,
  },
  {
    name: 'Clean Code Handbook',
    description: 'Practical principles and patterns for writing readable, maintainable, and testable software across languages.',
    price: 29.50,
    category: 'Books',
    image_url: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=600&q=80',
    stock: 45,
  },
  {
    name: 'Atomic Habits Paperback',
    description: 'Actionable framework for building good habits and breaking bad ones through small, consistent daily improvements.',
    price: 16.99,
    category: 'Books',
    image_url: 'https://images.unsplash.com/photo-1495446815901-a7297e633e8d?auto=format&fit=crop&w=600&q=80',
    stock: 60,
  },
  {
    name: 'Minimalist Notebook Set',
    description: 'Pack of 3 dotted hardcover notebooks with 120gsm bleed-resistant paper for journaling and study notes.',
    price: 18.00,
    category: 'Books',
    image_url: 'https://images.unsplash.com/photo-1531346878377-a5be20888e57?auto=format&fit=crop&w=600&q=80',
    stock: 75,
  },

  // Clothing
  {
    name: 'Classic Cotton Hoodie',
    description: 'Heavyweight brushed fleece pullover hoodie with kangaroo pocket, ribbed cuffs, and relaxed everyday fit.',
    price: 42.00,
    category: 'Clothing',
    image_url: 'https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=600&q=80',
    stock: 35,
  },
  {
    name: 'Lightweight Running Sneakers',
    description: 'Breathable knit upper running shoes with cushioned foam midsole for daily jogs and all-day walking.',
    price: 68.00,
    category: 'Clothing',
    image_url: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=600&q=80',
    stock: 28,
  },
  {
    name: 'Canvas Everyday Backpack',
    description: 'Water-resistant 24L backpack with padded 16-inch laptop sleeve, organizer pockets, and ergonomic straps.',
    price: 49.99,
    category: 'Clothing',
    image_url: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=600&q=80',
    stock: 22,
  },
  {
    name: 'Polarized Classic Sunglasses',
    description: 'Lightweight acetate sunglasses with UV400 polarized lenses to cut glare during drives and outdoor trips.',
    price: 24.99,
    category: 'Clothing',
    image_url: 'https://images.unsplash.com/photo-1572635196237-14b3f281503f?auto=format&fit=crop&w=600&q=80',
    stock: 50,
  },

  // Home & Kitchen
  {
    name: 'Ceramic Pour-Over Coffee Set',
    description: 'Handcrafted ceramic dripper paired with a 600ml glass carafe for smooth, barista-style morning coffee.',
    price: 32.50,
    category: 'Home & Kitchen',
    image_url: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=600&q=80',
    stock: 18,
  },
  {
    name: 'Insulated Stainless Water Bottle',
    description: 'Double-wall vacuum insulated 750ml bottle that keeps drinks ice-cold for 24 hours or hot for 12 hours.',
    price: 21.99,
    category: 'Home & Kitchen',
    image_url: 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?auto=format&fit=crop&w=600&q=80',
    stock: 65,
  },
  {
    name: 'LED Architect Desk Lamp',
    description: 'Adjustable aluminum desk lamp with 5 color temperatures, stepless dimming, and eye-care flicker-free lighting.',
    price: 36.00,
    category: 'Home & Kitchen',
    image_url: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=600&q=80',
    stock: 30,
  },
  {
    name: 'Minimalist Ceramic Table Mug',
    description: 'Matte-finish 350ml stoneware mug with comfortable handle. Dishwasher and microwave safe.',
    price: 12.99,
    category: 'Home & Kitchen',
    image_url: 'https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?auto=format&fit=crop&w=600&q=80',
    stock: 90,
  },

  // Sports & Outdoors
  {
    name: 'Non-Slip Cork Yoga Mat',
    description: 'Eco-friendly 6mm thick yoga mat offering natural grip, joint cushioning, and an included carrying strap.',
    price: 44.00,
    category: 'Sports',
    image_url: 'https://images.unsplash.com/photo-1601925260368-ae2f83cf8b7f?auto=format&fit=crop&w=600&q=80',
    stock: 25,
  },
  {
    name: 'Adjustable Resistance Bands Kit',
    description: 'Set of 5 color-coded latex resistance bands with handles, door anchor, and travel pouch for home workouts.',
    price: 19.99,
    category: 'Sports',
    image_url: 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=600&q=80',
    stock: 55,
  },
  {
    name: 'Compact Camping Lantern',
    description: 'Collapsible rechargeable LED lantern with 3 brightness modes and SOS strobe for camping and emergencies.',
    price: 27.50,
    category: 'Sports',
    image_url: 'https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?auto=format&fit=crop&w=600&q=80',
    stock: 32,
  },
];

async function seed() {
  try {
    let inserted = 0;
    let skipped = 0;

    for (const product of sampleProducts) {
      const [existing] = await pool.execute(
        'SELECT id FROM products WHERE name = ? LIMIT 1',
        [product.name]
      );

      if (existing.length > 0) {
        skipped++;
        continue;
      }

      await pool.execute(
        `INSERT INTO products (name, description, price, category, image_url, stock)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          product.name,
          product.description,
          product.price,
          product.category,
          product.image_url,
          product.stock,
        ]
      );
      inserted++;
    }

    console.log(`Seed complete: ${inserted} inserted, ${skipped} skipped (already existed).`);
  } catch (err) {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

seed();
