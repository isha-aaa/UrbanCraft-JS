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