require("dotenv").config();
const mysql = require("mysql2/promise");

(async () => {
  const email = String(process.argv[2] || "").trim().toLowerCase();
  if (!email || !email.includes("@")) {
    console.error('Usage: node promote-admin.js you@example.com');
    process.exit(1);
  }
  const pool = mysql.createPool({
    host: process.env.DB_HOST || "localhost",
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || "eshop_db"
  });
  try {
    const [result] = await pool.query("UPDATE users SET role='admin' WHERE email=?", [email]);
    if (!result.affectedRows) {
      console.error("No user found with that email. Register this account on ShopStack first.");
      process.exitCode = 1;
    } else {
      console.log(`Admin role assigned to ${email}. Sign out and sign in again to refresh the token.`);
    }
  } catch (err) {
    console.error("Could not promote admin:", err.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
})();
