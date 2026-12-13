require("dotenv").config();

const express = require("express");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const mysql = require("mysql2/promise");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET || JWT_SECRET.length < 32) {
  console.error("Set a strong JWT_SECRET (at least 32 characters) in .env");
  process.exit(1);
}

app.use(cors());
app.use(express.json({ limit: "100kb" }));
app.use(express.static(path.join(__dirname, "public")));

const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || "eshop_db",
  waitForConnections: true,
  connectionLimit: 10
});

function makeToken(user) {
  return jwt.sign(
    { id: user.id, name: user.name, email: user.email, role: user.role },
    JWT_SECRET,
    { expiresIn: "7d", issuer: "shopstack" }
  );
}

function authRequired(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) return res.status(401).json({ message: "Please sign in first." });
  try {
    req.user = jwt.verify(token, JWT_SECRET, { issuer: "shopstack" });
    next();
  } catch {
    return res.status(401).json({ message: "Session expired. Please sign in again." });
  }
}

// Always verify the current role in the database; don't trust a role in a stale token.
async function adminRequired(req, res, next) {
  try {
    const [rows] = await pool.query("SELECT id, role FROM users WHERE id = ?", [req.user.id]);
    if (!rows.length || rows[0].role !== "admin") {
      return res.status(403).json({ message: "Admin access required." });
    }
    req.user.role = rows[0].role;
    next();
  } catch (err) {
    console.error("Admin authorization error:", err.message);
    res.status(500).json({ message: "Could not verify admin access." });
  }
}

app.get("/api/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", database: "connected" });
  } catch (err) {
    console.error("Health check:", err.code, err.message);
    res.status(500).json({ status: "error", code: err.code, message: "Database connection failed." });
  }
});

app.get("/api/products", async (req, res) => {
  try {
    const search = String(req.query.search || "").trim();
    const category = String(req.query.category || "");
    let sql = "SELECT id, name, description, price, category, image_url, stock FROM products WHERE 1=1";
    const params = [];
    if (search) {
      sql += " AND (name LIKE ? OR description LIKE ? OR category LIKE ?)";
      const term = `%${search}%`;
      params.push(term, term, term);
    }
    if (category && category !== "All") {
      sql += " AND category = ?";
      params.push(category);
    }
    sql += " ORDER BY id DESC";
    const [rows] = await pool.query(sql, params);
    res.json(rows);
  } catch (err) {
    console.error("Products:", err.message);
    res.status(500).json({ message: "Could not load products." });
  }
});

app.get("/api/categories", async (_req, res) => {
  try {
    const [rows] = await pool.query("SELECT DISTINCT category FROM products ORDER BY category");
    res.json(["All", ...rows.map(row => row.category)]);
  } catch (err) {
    res.status(500).json({ message: "Could not load categories." });
  }
});

app.post("/api/auth/register", async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    if (name.length < 2 || name.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8) {
      return res.status(400).json({ message: "Enter a valid name/email and a password of at least 8 characters." });
    }
    const hash = await bcrypt.hash(password, 12);
    const [result] = await pool.query(
      "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'user')",
      [name, email, hash]
    );
    const user = { id: result.insertId, name, email, role: "user" };
    res.status(201).json({ message: "Account created.", token: makeToken(user), user });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") return res.status(409).json({ message: "This email is already registered." });
    console.error("Registration:", err.message);
    res.status(500).json({ message: "Registration failed." });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    const [rows] = await pool.query(
      "SELECT id, name, email, password_hash, role FROM users WHERE email = ? LIMIT 1", [email]
    );
    if (!rows.length || !(await bcrypt.compare(password, rows[0].password_hash))) {
      return res.status(401).json({ message: "Incorrect email or password." });
    }
    const user = { id: rows[0].id, name: rows[0].name, email: rows[0].email, role: rows[0].role };
    res.json({ message: "Login successful.", token: makeToken(user), user });
  } catch (err) {
    console.error("Login:", err.message);
    res.status(500).json({ message: "Login failed." });
  }
});

app.get("/api/account", authRequired, async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT id, name, email, role, created_at FROM users WHERE id = ?", [req.user.id]);
    if (!rows.length) return res.status(404).json({ message: "Account not found." });
    res.json(rows[0]);
  } catch (err) {
    console.error("Account:", err.message);
    res.status(500).json({ message: "Could not load account." });
  }
});

app.patch("/api/account", authRequired, async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    if (name.length < 2 || name.length > 100) return res.status(400).json({ message: "Name must be 2–100 characters." });
    await pool.query("UPDATE users SET name = ? WHERE id = ?", [name, req.user.id]);
    const [rows] = await pool.query("SELECT id, name, email, role FROM users WHERE id = ?", [req.user.id]);
    const user = rows[0];
    res.json({ message: "Profile updated.", user, token: makeToken(user) });
  } catch (err) {
    console.error("Profile update:", err.message);
    res.status(500).json({ message: "Could not update profile." });
  }
});

app.get("/api/account/orders", authRequired, async (req, res) => {
  try {
    const [orders] = await pool.query(
      "SELECT id, total, status, created_at FROM orders WHERE user_id = ? ORDER BY id DESC",
      [req.user.id]
    );
    res.json(orders);
  } catch (err) {
    console.error("User orders:", err.message);
    res.status(500).json({ message: "Could not load your orders." });
  }
});

app.get("/api/account/orders/:id", authRequired, async (req, res) => {
  try {
    const [orders] = await pool.query(
      "SELECT id, customer_name, email, address, total, status, created_at FROM orders WHERE id = ? AND user_id = ?",
      [req.params.id, req.user.id]
    );
    if (!orders.length) return res.status(404).json({ message: "Order not found." });
    const [items] = await pool.query(
      "SELECT product_name, price, quantity FROM order_items WHERE order_id = ?", [req.params.id]
    );
    res.json({ ...orders[0], items });
  } catch (err) {
    console.error("User order detail:", err.message);
    res.status(500).json({ message: "Could not load order details." });
  }
});

app.post("/api/orders", authRequired, async (req, res) => {
  const customerName = String(req.body.customerName || "").trim();
  const email = String(req.body.email || "").trim();
  const address = String(req.body.address || "").trim();
  const items = req.body.items;
  if (!customerName || !email || !address || !Array.isArray(items) || !items.length) {
    return res.status(400).json({ message: "Enter your details and add products to the cart." });
  }
  if (customerName.length > 100 || email.length > 254 || address.length > 1000 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ message: "Please check your name, email and address." });
  }
  let connection;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();
    let total = 0;
    const verifiedItems = [];
    for (const item of items) {
      const id = Number.parseInt(item.id, 10);
      const quantity = Number.parseInt(item.quantity, 10);
      if (!Number.isInteger(id) || id < 1 || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
        throw new Error("Invalid product or quantity in cart.");
      }
      const [rows] = await connection.query(
        "SELECT id, name, price, stock FROM products WHERE id = ? FOR UPDATE", [id]
      );
      if (!rows.length) throw new Error("A product in your cart no longer exists.");
      if (Number(rows[0].stock) < quantity) throw new Error(`Not enough stock for ${rows[0].name}.`);
      total += Number(rows[0].price) * quantity;
      verifiedItems.push({ ...rows[0], quantity });
    }
    const [orderResult] = await connection.query(
      "INSERT INTO orders (user_id, customer_name, email, address, total, status) VALUES (?, ?, ?, ?, ?, 'Pending')",
      [req.user.id, customerName, email, address, total.toFixed(2)]
    );
    for (const item of verifiedItems) {
      await connection.query(
        "INSERT INTO order_items (order_id, product_id, product_name, price, quantity) VALUES (?, ?, ?, ?, ?)",
        [orderResult.insertId, item.id, item.name, item.price, item.quantity]
      );
      await connection.query("UPDATE products SET stock = stock - ? WHERE id = ?", [item.quantity, item.id]);
    }
    await connection.commit();
    res.status(201).json({ message: "Order placed successfully!", orderId: orderResult.insertId, total: total.toFixed(2) });
  } catch (err) {
    if (connection) await connection.rollback();
    console.error("Order:", err.message);
    res.status(400).json({ message: err.message || "Could not place order." });
  } finally {
    if (connection) connection.release();
  }
});

// Admin dashboard summary
app.get("/api/admin/summary", authRequired, adminRequired, async (_req, res) => {
  try {
    const [[users]] = await pool.query("SELECT COUNT(*) AS count FROM users");
    const [[products]] = await pool.query("SELECT COUNT(*) AS count FROM products");
    const [[orders]] = await pool.query("SELECT COUNT(*) AS count FROM orders");
    const [[sales]] = await pool.query("SELECT COALESCE(SUM(total), 0) AS total FROM orders WHERE status <> 'Cancelled'");
    res.json({ users: users.count, products: products.count, orders: orders.count, sales: sales.total });
  } catch (err) {
    console.error("Admin summary:", err.message);
    res.status(500).json({ message: "Could not load dashboard." });
  }
});

app.get("/api/admin/products", authRequired, adminRequired, async (_req, res) => {
  const [rows] = await pool.query("SELECT id, name, description, price, category, image_url, stock FROM products ORDER BY id DESC");
  res.json(rows);
});

app.post("/api/admin/products", authRequired, adminRequired, async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    const description = String(req.body.description || "").trim();
    const category = String(req.body.category || "").trim();
    const image_url = String(req.body.image_url || "").trim();
    const price = Number(req.body.price);
    const stock = Number.parseInt(req.body.stock, 10);
    if (!name || !category || !Number.isFinite(price) || price < 0 || !Number.isInteger(stock) || stock < 0) {
      return res.status(400).json({ message: "Name, category, valid price and stock are required." });
    }
    const [result] = await pool.query(
      "INSERT INTO products (name, description, price, category, image_url, stock) VALUES (?, ?, ?, ?, ?, ?)",
      [name, description, price, category, image_url, stock]
    );
    res.status(201).json({ message: "Product added.", id: result.insertId });
  } catch (err) {
    console.error("Add product:", err.message);
    res.status(500).json({ message: "Could not add product." });
  }
});

app.patch("/api/admin/products/:id", authRequired, adminRequired, async (req, res) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    const name = String(req.body.name || "").trim();
    const description = String(req.body.description || "").trim();
    const category = String(req.body.category || "").trim();
    const image_url = String(req.body.image_url || "").trim();
    const price = Number(req.body.price);
    const stock = Number.parseInt(req.body.stock, 10);
    if (!Number.isInteger(id) || id < 1 || !name || !category || !Number.isFinite(price) || price < 0 || !Number.isInteger(stock) || stock < 0) {
      return res.status(400).json({ message: "Invalid product fields." });
    }
    const [result] = await pool.query(
      "UPDATE products SET name=?, description=?, price=?, category=?, image_url=?, stock=? WHERE id=?",
      [name, description, price, category, image_url, stock, id]
    );
    if (!result.affectedRows) return res.status(404).json({ message: "Product not found." });
    res.json({ message: "Product updated." });
  } catch (err) {
    console.error("Update product:", err.message);
    res.status(500).json({ message: "Could not update product." });
  }
});

app.delete("/api/admin/products/:id", authRequired, adminRequired, async (req, res) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    const [result] = await pool.query("DELETE FROM products WHERE id = ?", [id]);
    if (!result.affectedRows) return res.status(404).json({ message: "Product not found." });
    res.json({ message: "Product deleted." });
  } catch (err) {
    if (err.code === "ER_ROW_IS_REFERENCED_2") return res.status(409).json({ message: "This product is part of an order and cannot be deleted. Set stock to 0 instead." });
    console.error("Delete product:", err.message);
    res.status(500).json({ message: "Could not delete product." });
  }
});

app.get("/api/admin/orders", authRequired, adminRequired, async (_req, res) => {
  try {
    const [rows] = await pool.query(
      "SELECT id, user_id, customer_name, email, address, total, status, created_at FROM orders ORDER BY id DESC"
    );
    res.json(rows);
  } catch (err) {
    console.error("Admin orders:", err.message);
    res.status(500).json({ message: "Could not load orders." });
  }
});

app.patch("/api/admin/orders/:id/status", authRequired, adminRequired, async (req, res) => {
  const allowed = ["Pending", "Processing", "Shipped", "Delivered", "Cancelled"];
  const status = String(req.body.status || "");
  if (!allowed.includes(status)) return res.status(400).json({ message: "Invalid order status." });
  try {
    const [result] = await pool.query("UPDATE orders SET status = ? WHERE id = ?", [status, req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ message: "Order not found." });
    res.json({ message: "Order status updated." });
  } catch (err) {
    console.error("Order status:", err.message);
    res.status(500).json({ message: "Could not update order status." });
  }
});

app.get("/api/orders/:id", authRequired, async (req, res) => {
  try {
    const [orders] = await pool.query(
      "SELECT id, customer_name, email, address, total, status, created_at FROM orders WHERE id = ? AND user_id = ?",
      [req.params.id, req.user.id]
    );
    if (!orders.length) return res.status(404).json({ message: "Order not found." });
    const [items] = await pool.query("SELECT product_name, price, quantity FROM order_items WHERE order_id = ?", [req.params.id]);
    res.json({ ...orders[0], items });
  } catch (err) {
    res.status(500).json({ message: "Could not retrieve order." });
  }
});

app.get(["/account", "/account/"], (_req, res) =>
  res.sendFile(path.join(__dirname, "public", "account.html"))
);
app.get(["/admin", "/admin/"], (_req, res) =>
  res.sendFile(path.join(__dirname, "public", "admin.html"))
);
app.get("*", (req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));

app.listen(PORT, () => console.log(`ShopStack running at http://localhost:${PORT}`));
