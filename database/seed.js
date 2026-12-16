const bcrypt = require('bcrypt');
const pool = require('../config/db');

const categories = [
  { name: 'Electronics', slug: 'electronics', description: 'Modern audio, wearables, and everyday smart gadgets.' },
  { name: 'Fashion', slug: 'fashion', description: 'Contemporary streetwear, outerwear, and everyday apparel.' },
  { name: 'Footwear', slug: 'footwear', description: 'Comfort-first sneakers, boots, and athletic shoes.' },
  { name: 'Home & Living', slug: 'home-living', description: 'Minimalist decor, lighting, and workspace essentials.' },
  { name: 'Accessories', slug: 'accessories', description: 'Backpacks, watches, and daily carry essentials.' }
];

const products = [
  {
    category: 'electronics',
    name: 'AeroPulse Wireless Headphones',
    description: 'Over-ear active noise-cancelling wireless headphones with 40-hour battery life, plush memory foam earcups, and crystal-clear studio sound.',
    price: 149.99,
    stock: 28,
    image_url: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=800&q=80',
    featured: 1
  },
  {
    category: 'electronics',
    name: 'ChronoFit Smart Watch Pro',
    description: 'AMOLED fitness smartwatch with heart-rate tracking, GPS, sleep insights, and 7-day battery performance in a sleek aluminum case.',
    price: 189.00,
    stock: 19,
    image_url: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=800&q=80',
    featured: 1
  },
  {
    category: 'electronics',
    name: 'NovaSound Portable Speaker',
    description: 'Water-resistant Bluetooth 5.3 speaker delivering rich 360-degree bass and 18 hours of continuous playback.',
    price: 79.50,
    stock: 34,
    image_url: 'https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?auto=format&fit=crop&w=800&q=80',
    featured: 0
  },
  {
    category: 'fashion',
    name: 'Urban Utility Denim Jacket',
    description: 'Heavyweight washed cotton denim jacket with tailored shoulders, brushed metal buttons, and four functional utility pockets.',
    price: 94.00,
    stock: 22,
    image_url: 'https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=800&q=80',
    featured: 1
  },
  {
    category: 'fashion',
    name: 'Essential Organic Cotton Hoodie',
    description: 'Midweight 380gsm organic French terry hoodie with relaxed fit, double-lined hood, and ribbed cuffs.',
    price: 64.99,
    stock: 45,
    image_url: 'https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=800&q=80',
    featured: 0
  },
  {
    category: 'footwear',
    name: 'StrideX Runner Sneakers',
    description: 'Breathable knit running sneakers with responsive cloud-foam midsole and high-traction rubber outsole.',
    price: 118.00,
    stock: 31,
    image_url: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=800&q=80',
    featured: 1
  },
  {
    category: 'footwear',
    name: 'Metro Classic Leather Sneakers',
    description: 'Minimalist low-top sneakers crafted from full-grain leather with cushioned insole for all-day city walking.',
    price: 129.50,
    stock: 16,
    image_url: 'https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=800&q=80',
    featured: 0
  },
  {
    category: 'home-living',
    name: 'Nordic Ceramic Pour-Over Set',
    description: 'Hand-glazed matte stoneware coffee dripper and matching carafe designed for clean, aromatic morning brews.',
    price: 54.00,
    stock: 25,
    image_url: 'https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?auto=format&fit=crop&w=800&q=80',
    featured: 0
  },
  {
    category: 'home-living',
    name: 'Lumina Minimalist Desk Lamp',
    description: 'Adjustable anodized aluminum LED desk lamp with warm-to-cool touch dimmer and built-in USB-C charging port.',
    price: 68.00,
    stock: 20,
    image_url: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=800&q=80',
    featured: 1
  },
  {
    category: 'accessories',
    name: 'Nomad Weatherproof Commuter Pack',
    description: '22L water-repellent everyday backpack with padded 16-inch laptop sleeve, hidden passport pocket, and ergonomic straps.',
    price: 89.99,
    stock: 27,
    image_url: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=800&q=80',
    featured: 1
  },
  {
    category: 'accessories',
    name: 'Solstice Polarized Sunglasses',
    description: 'Lightweight acetate frame sunglasses with UV400 polarized lenses and protective hard travel case.',
    price: 48.00,
    stock: 40,
    image_url: 'https://images.unsplash.com/photo-1572635196237-14b3f281503f?auto=format&fit=crop&w=800&q=80',
    featured: 0
  },
  {
    category: 'accessories',
    name: 'Heritage Slim Leather Wallet',
    description: 'RFID-blocking vegetable-tanned leather bifold wallet with space for 8 cards and flat bills.',
    price: 39.50,
    stock: 50,
    image_url: 'https://images.unsplash.com/photo-1627123424574-724758594e93?auto=format&fit=crop&w=800&q=80',
    featured: 0
  }
];

async function seed() {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // Seed Admin and Demo Customer
    const adminHash = await bcrypt.hash('admin123', 10);
    const customerHash = await bcrypt.hash('customer123', 10);

    await conn.query(
      `INSERT INTO users (full_name, email, password_hash, phone, address, role)
       VALUES (?, ?, ?, ?, ?, 'admin')
       ON DUPLICATE KEY UPDATE full_name = VALUES(full_name)`,
      ['UrbanCart Admin', 'admin@urbancart.com', adminHash, '+1-555-0100', '100 Commerce Ave, Suite 400']
    );

    await conn.query(
      `INSERT INTO users (full_name, email, password_hash, phone, address, role)
       VALUES (?, ?, ?, ?, ?, 'customer')
       ON DUPLICATE KEY UPDATE full_name = VALUES(full_name)`,
      ['Alex Morgan', 'customer@urbancart.com', customerHash, '+1-555-0199', '42 Maple Street, Apt 3B, Springfield']
    );

    // Seed Categories
    const categoryMap = {};
    for (const cat of categories) {
      await conn.query(
        `INSERT INTO categories (name, slug, description)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE description = VALUES(description)`,
        [cat.name, cat.slug, cat.description]
      );
      const [rows] = await conn.query('SELECT id FROM categories WHERE slug = ?', [cat.slug]);
      categoryMap[cat.slug] = rows[0].id;
    }

    // Seed Products (only if table is empty to avoid duplicates)
    const [existingProducts] = await conn.query('SELECT COUNT(*) AS count FROM products');
    if (existingProducts[0].count === 0) {
      for (const p of products) {
        await conn.query(
          `INSERT INTO products (category_id, name, description, price, stock, image_url, featured)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [categoryMap[p.category], p.name, p.description, p.price, p.stock, p.image_url, p.featured]
        );
      }
      console.log(`Seeded ${products.length} sample products.`);
    } else {
      console.log(`Products table already has ${existingProducts[0].count} items; skipping product seed.`);
    }

    await conn.commit();
    console.log('Seed completed successfully.');
    console.log('Admin login:    admin@urbancart.com / admin123');
    console.log('Customer login: customer@urbancart.com / customer123');
  } catch (err) {
    await conn.rollback();
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  } finally {
    conn.release();
    await pool.end();
  }
}

seed();
