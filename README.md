# UrbanCart — Full-Stack E-Commerce Website

UrbanCart is a complete, responsive e-commerce web application built with **HTML, CSS, JavaScript**, **Node.js + Express.js**, and **MySQL (XAMPP)** using `mysql2` and `bcrypt`.

## Features

### Customer Features
- User registration, login, and logout (`bcrypt` password hashing + JWT authentication)
- Browse all products with responsive product cards
- Live search products by name or keyword
- Filter products by category and sort by newest, price, or name
- View detailed product pages with images, descriptions, prices, and stock availability
- Add products to cart, update item quantities, remove items, or clear cart
- Checkout with shipping details and payment method recording (`Cash on Delivery`, `Card`, `Mobile Banking`)
- View personal order history, itemized receipts, and live order/payment statuses

### Admin Features
- Dedicated admin authentication and role-based authorization
- Admin Dashboard overview with KPI metrics (revenue, orders, pending orders, customers, products, stock) and low-stock alerts
- Add, edit, and delete products (supports both image URLs and local image uploads)
- Manage product stock directly from the Products table
- Add, edit, and delete product categories
- View registered customers with order counts and total spend
- View all customer orders, filter by status, and update order & payment statuses (cancelling an order automatically restores product stock)

---

## Project Structure

```text
UrbanCart/
├── config/
│   └── db.js               # MySQL connection pool (mysql2/promise)
├── database/
│   ├── schema.sql          # MySQL database & table definitions
│   ├── init.js             # Script to create database and tables
│   └── seed.js             # Script to seed admin, demo customer, categories, and sample products
├── middleware/
│   └── auth.js             # JWT authentication & admin authorization middleware
├── routes/
│   ├── auth.js             # Register, login, logout, profile
│   ├── categories.js       # Category listing & admin CRUD
│   ├── products.js         # Product search/filter/detail & admin CRUD + stock
│   ├── cart.js             # Shopping cart & cart item operations
│   ├── orders.js           # Transactional checkout & customer order history
│   └── admin.js            # Dashboard stats, customer list, order management
├── utils/
│   └── validators.js       # Input validation helpers
├── public/
│   ├── css/styles.css      # Responsive UI stylesheet
│   ├── images/placeholder.svg
│   ├── uploads/            # Uploaded product images
│   ├── js/                 # Frontend JavaScript modules
│   ├── index.html          # Storefront homepage
│   ├── product.html        # Product detail page
│   ├── cart.html           # Shopping cart page
│   ├── checkout.html       # Checkout page
│   ├── orders.html         # Customer order history
│   ├── auth.html           # Login & registration page
│   └── admin.html          # Admin dashboard
├── .env                    # Environment configuration (local)
├── .env.example            # Example environment configuration
├── package.json
└── server.js               # Express server entry point
```

---

## Installation & Setup Instructions

### Prerequisites