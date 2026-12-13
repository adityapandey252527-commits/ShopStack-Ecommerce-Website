# ShopStack — Full-stack E-Shopping Website

A student project with a responsive frontend, Express backend, MySQL database, product search/filter, cart, user registration/login, and order placement.

## Technology
- Frontend: HTML5, CSS3, Vanilla JavaScript
- Backend: Node.js + Express.js
- Database: MySQL
- Authentication: bcryptjs + JSON Web Token
- Cart: browser localStorage

## Requirements
Install Node.js and MySQL. VS Code is recommended.

## Run it on Windows

### 1. Create the database
1. Open MySQL Workbench or MySQL command line.
2. Open `db.sql` and execute the complete script.
3. It creates `eshop_db`, tables and sample products.

### 2. Configure the backend
1. Open this project folder in VS Code.
2. In the project root, copy `.env.example` and rename the copy to `.env`.
3. Update `DB_USER`, `DB_PASSWORD`, and `JWT_SECRET` in `.env`. If your MySQL root account has no password, leave `DB_PASSWORD=` blank.

Example:
```env
PORT=3000
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=eshop_db
JWT_SECRET=replace_with_a_long_random_secret
```

### 3. Install dependencies and start
Open the VS Code terminal in this folder:
```bash
npm install
npm start
```
When you see `E-Shop running at http://localhost:3000`, open that address in your browser. Keep the terminal open while using the site.

### 4. Test the features
- Search products by name or category.
- Filter using the category dropdown.
- Add products to the bag; change quantity or remove items.
- Register an account and sign in.
- Enter checkout details and place an order.
- In MySQL, inspect the `users`, `products`, `orders`, and `order_items` tables.

## Important
- Checkout creates an order in your local MySQL database. No real payment gateway is connected; do not enter real payment information.
- Product photos load from Unsplash and need an internet connection. The rest of the app runs locally.
- If the site cannot load products, verify MySQL is running and `.env` values match your local MySQL setup.
- This is an educational demo. Before production use, add rate limiting, stronger validation, CSRF/security hardening, and proper deployment configuration.

## Project structure
```text
e-shopping-website/
├── public/
│   ├── index.html
│   ├── style.css
│   └── app.js
├── .env.example
├── db.sql
├── package.json
├── server.js
└── README.md
```
