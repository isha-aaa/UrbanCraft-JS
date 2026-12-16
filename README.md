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
- [Node.js](https://nodejs.org/) (v18+ recommended)
- [XAMPP](https://www.apachefriends.org/) (for MySQL & phpMyAdmin)
- VS Code (or any code editor)

### Step 1: Start MySQL in XAMPP
1. Open the **XAMPP Control Panel**.
2. Click **Start** next to **MySQL** (and optionally **Apache** if you want to inspect the database in phpMyAdmin at `http://localhost/phpmyadmin`).

### Step 2: Configure Environment Variables
Ensure `.env` exists in the project root (copy `.env.example` if needed) and verify your XAMPP MySQL credentials:

```env
PORT=3000
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=urbancart_db
JWT_SECRET=urbancart_super_secret_jwt_key_change_in_production
JWT_EXPIRES_IN=7d
```

*(Default XAMPP MySQL uses `root` with an empty password.)*

### Step 3: Install Dependencies
Open a terminal in the project folder and run:

```bash
npm install
```

### Step 4: Initialize the Database & Seed Sample Data
Run the following commands to create `urbancart_db`, all 8 tables, demo accounts, 5 categories, and 12 sample products:

```bash
npm run db:init
npm run db:seed
```

*(Alternatively, you can import `database/schema.sql` directly via phpMyAdmin and then run `npm run db:seed`.)*

### Step 5: Start the Server
```bash
npm start
```

Open your browser and visit:
- **Storefront:** [http://localhost:3000](http://localhost:3000)
- **Admin Dashboard:** [http://localhost:3000/admin.html](http://localhost:3000/admin.html)

---

## Demo Credentials

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@urbancart.com` | `admin123` |
| **Customer** | `customer@urbancart.com` | `customer123` |

---

## Database Tables
1. `users` — Customers and admins with hashed passwords and role
2. `categories` — Product categories with unique slugs
3. `products` — Product catalog with category FK, price, stock, and image URL
4. `carts` — One active shopping cart per user
5. `cart_items` — Products and quantities inside a cart
6. `orders` — Customer orders with shipping details and order status
7. `order_items` — Line items per order with snapshotted price and subtotal
8. `payments` — Payment method and payment status per order
