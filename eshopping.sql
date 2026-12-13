
CREATE DATABASE IF NOT EXISTS eshop_db;
USE eshop_db;

-- Users table
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'user',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Products table
CREATE TABLE IF NOT EXISTS products (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    description TEXT,
    price DECIMAL(10,2) NOT NULL,
    category VARCHAR(80) NOT NULL,
    image_url TEXT,
    stock INT NOT NULL DEFAULT 100,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Orders table
CREATE TABLE IF NOT EXISTS orders (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NULL,
    customer_name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL,
    address TEXT NOT NULL,
    total DECIMAL(10,2) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'Placed',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_orders_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE SET NULL
);

-- Order items table
CREATE TABLE IF NOT EXISTS order_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    product_id INT NOT NULL,
    product_name VARCHAR(150) NOT NULL,
    price DECIMAL(10,2) NOT NULL,
    quantity INT NOT NULL,
    CONSTRAINT fk_items_order
        FOREIGN KEY (order_id)
        REFERENCES orders(id)
        ON DELETE CASCADE,
    CONSTRAINT fk_items_product
        FOREIGN KEY (product_id)
        REFERENCES products(id)
);

-- Insert sample products only when their names are absent
INSERT INTO products
    (name, description, price, category, image_url, stock)
SELECT
    'Wireless Headphones',
    'Comfortable headphones with rich sound.',
    1499.00,
    'Electronics',
    'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=700&q=80',
    50
WHERE NOT EXISTS (
    SELECT 1 FROM products WHERE name = 'Wireless Headphones'
);

INSERT INTO products
    (name, description, price, category, image_url, stock)
SELECT
    'Running Sneakers',
    'Lightweight shoes for everyday use.',
    2199.00,
    'Fashion',
    'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=700&q=80',
    40
WHERE NOT EXISTS (
    SELECT 1 FROM products WHERE name = 'Running Sneakers'
);

INSERT INTO products
    (name, description, price, category, image_url, stock)
SELECT
    'Smart Watch',
    'Track your activity and daily routine.',
    2999.00,
    'Electronics',
    'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=700&q=80',
    35
WHERE NOT EXISTS (
    SELECT 1 FROM products WHERE name = 'Smart Watch'
);

INSERT INTO products
    (name, description, price, category, image_url, stock)
SELECT
    'Backpack',
    'A practical backpack for college and travel.',
    999.00,
    'Accessories',
    'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=700&q=80',
    60
WHERE NOT EXISTS (
    SELECT 1 FROM products WHERE name = 'Backpack'
);

INSERT INTO products
    (name, description, price, category, image_url, stock)
SELECT
    'Sunglasses',
    'Classic frame for a clean everyday look.',
    799.00,
    'Fashion',
    'https://images.unsplash.com/photo-1511499767150-a48a237f0083?auto=format&fit=crop&w=700&q=80',
    45
WHERE NOT EXISTS (
    SELECT 1 FROM products WHERE name = 'Sunglasses'
);

INSERT INTO products
    (name, description, price, category, image_url, stock)
SELECT
    'Desk Lamp',
    'Minimal lamp for study and work desks.',
    649.00,
    'Home',
    'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=700&q=80',
    30
WHERE NOT EXISTS (
    SELECT 1 FROM products WHERE name = 'Desk Lamp'
);

-- Verify database structure
SHOW TABLES;
DESCRIBE users;
DESCRIBE products;
DESCRIBE orders;
DESCRIBE order_items;
