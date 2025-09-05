-- Simple MySQL Database Schema for Game Top-up Platform
-- Created: September 2025

CREATE DATABASE IF NOT EXISTS gamestore;
USE gamestore;

-- Users table
CREATE TABLE users (
    id INT PRIMARY KEY AUTO_INCREMENT,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    role ENUM('admin', 'user') DEFAULT 'user',
    profile_image VARCHAR(255),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Products table 
CREATE TABLE products (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    category VARCHAR(50) NOT NULL,
    image VARCHAR(255),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Items table (game currency/items for each product)
CREATE TABLE items (
    id INT PRIMARY KEY AUTO_INCREMENT,
    product_id INT NOT NULL,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    price DECIMAL(10,2) NOT NULL,
    currency VARCHAR(10) DEFAULT 'IDR',
    amount VARCHAR(50) NOT NULL, -- e.g., "100 Diamonds", "1000 UC"
    image VARCHAR(255),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

-- Orders table
CREATE TABLE orders (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    item_id INT NOT NULL,
    quantity INT DEFAULT 1,
    total_price DECIMAL(10,2) NOT NULL,
    player_id VARCHAR(100) NOT NULL, -- Game player ID from user
    status ENUM('pending', 'paid', 'processing', 'completed', 'failed', 'cancelled') DEFAULT 'pending',
    payment_method VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE
);

-- Transactions/Payments table
CREATE TABLE transactions (
    id INT PRIMARY KEY AUTO_INCREMENT,
    order_id INT NOT NULL,
    midtrans_transaction_id VARCHAR(255) UNIQUE,
    payment_type VARCHAR(50),
    gross_amount DECIMAL(10,2) NOT NULL,
    transaction_status VARCHAR(50) DEFAULT 'pending',
    fraud_status VARCHAR(50),
    payment_data JSON, -- Store complete Midtrans response
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
);

-- Insert default admin user
INSERT INTO users (username, email, password, role) VALUES 
('admin', 'admin@gamestore.com', '$2a$12$pxRKbofMZxsZGwmSqolU0u42RKAc009gno83zGLftCSkzSbMcv9Qi', 'admin');

-- Insert sample products
INSERT INTO products (name, description, category, image) VALUES 
('Mobile Legends', 'Battle Arena game - Diamond top up', 'MOBA', '/uploads/products/ml.jpg'),
('PUBG Mobile', 'Battle Royale game - UC top up', 'Battle Royale', '/uploads/products/pubg.jpg'),
('Free Fire', 'Survival Battle Royale - Diamond top up', 'Battle Royale', '/uploads/products/ff.jpg'),
('Genshin Impact', 'Open World RPG - Genesis Crystal top up', 'RPG', '/uploads/products/genshin.jpg');

-- Insert sample items
INSERT INTO items (product_id, name, description, price, amount, image) VALUES 
-- Mobile Legends
(1, '86 Diamonds', 'Mobile Legends Diamond top up', 20000, '86 Diamonds', '/uploads/items/ml_86.jpg'),
(1, '172 Diamonds', 'Mobile Legends Diamond top up', 39000, '172 Diamonds', '/uploads/items/ml_172.jpg'),
(1, '514 Diamonds', 'Mobile Legends Diamond top up', 115000, '514 Diamonds', '/uploads/items/ml_514.jpg'),

-- PUBG Mobile  
(2, '60 UC', 'PUBG Mobile UC top up', 15000, '60 UC', '/uploads/items/pubg_60.jpg'),
(2, '325 UC', 'PUBG Mobile UC top up', 75000, '325 UC', '/uploads/items/pubg_325.jpg'),
(2, '660 UC', 'PUBG Mobile UC top up', 150000, '660 UC', '/uploads/items/pubg_660.jpg'),

-- Free Fire
(3, '70 Diamonds', 'Free Fire Diamond top up', 10000, '70 Diamonds', '/uploads/items/ff_70.jpg'),
(3, '355 Diamonds', 'Free Fire Diamond top up', 50000, '355 Diamonds', '/uploads/items/ff_355.jpg'),
(3, '720 Diamonds', 'Free Fire Diamond top up', 100000, '720 Diamonds', '/uploads/items/ff_720.jpg'),

-- Genshin Impact
(4, '60 Genesis Crystals', 'Genshin Impact Crystal top up', 15000, '60 Genesis Crystals', '/uploads/items/genshin_60.jpg'),
(4, '330 Genesis Crystals', 'Genshin Impact Crystal top up', 79000, '330 Genesis Crystals', '/uploads/items/genshin_330.jpg'),
(4, '1090 Genesis Crystals', 'Genshin Impact Crystal top up', 249000, '1090 Genesis Crystals', '/uploads/items/genshin_1090.jpg');