
const API = "/api";

const $ = (selector) => document.querySelector(selector);

let products = [];
let cart = JSON.parse(localStorage.getItem("ShopStack_cart") || "[]");
let authToken = localStorage.getItem("ShopStack_token") || "";
let currentUser = JSON.parse(localStorage.getItem("ShopStack_user") || "null");
let authMode = "login";
let toastTimer;

// Format price
const money = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(Number(value) || 0);

// Show toast message
function showToast(message) {
  const toast = $("#toast");

  if (!toast) {
    alert(message);
    return;
  }

  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2800);
}

// API request helper
async function request(url, options = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {})
  };

  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const response = await fetch(url, {
    ...options,
    headers
  });

  const text = await response.text();

  let data = {};

  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    throw new Error("Server returned an invalid response.");
  }

  if (!response.ok) {
    console.error("API error:", response.status, data);

    throw new Error(
      data.message ||
      data.error ||
      `Request failed with status ${response.status}`
    );
  }

  return data;
}

// Escape HTML
function safe(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

// Load products
async function loadProducts() {
  try {
    const query = new URLSearchParams();

    const search = $("#searchInput")?.value.trim() || "";
    const category = $("#categorySelect")?.value || "";

    if (search) query.set("search", search);

    if (category && category !== "All") {
      query.set("category", category);
    }

    products = await request(
      `${API}/products?${query.toString()}`
    );

    renderProducts();

    if ($("#statusMessage")) {
      $("#statusMessage").textContent = products.length
        ? ""
        : "No products found. Try another search.";
    }
  } catch (error) {
    console.error("Products error:", error);

    if ($("#statusMessage")) {
      $("#statusMessage").textContent =
        "Could not load products. Check your server and database.";
    }
  }
}

// Load categories
async function loadCategories() {
  try {
    const categories = await request(`${API}/categories`);

    if ($("#categorySelect")) {
      $("#categorySelect").innerHTML = categories
        .map(category =>
          `<option value="${safe(category)}">${safe(category)}</option>`
        )
        .join("");
    }
  } catch (error) {
    console.error("Categories error:", error);
  }
}

// Render products
function renderProducts() {
  const grid = $("#productGrid");

  if (!grid) return;

  grid.innerHTML = products.map(product => `
    <article class="product-card">
      <div class="product-image">
        <img
          src="${safe(product.image_url)}"
          alt="${safe(product.name)}"
          loading="lazy"
          onerror="this.src='https://placehold.co/600x500/f4f4ef/244b3d?text=ShopStack'"
        >
        <span class="category-pill">
          ${safe(product.category)}
        </span>
      </div>

      <div class="product-info">
        <h3>${safe(product.name)}</h3>

        <p class="product-description">
          ${safe(product.description)}
        </p>

        <div class="product-bottom">
          <span class="price">${money(product.price)}</span>

          <button
            class="add-btn"
            data-add="${Number(product.id)}"
            ${Number(product.stock) <= 0 ? "disabled" : ""}
          >
            ${Number(product.stock) <= 0
              ? "Sold out"
              : "＋ Add to bag"}
          </button>
        </div>
      </div>
    </article>
  `).join("");
}

// Save cart
function saveCart() {
  localStorage.setItem(
    "ShopStack_cart",
    JSON.stringify(cart)
  );

  renderCart();
}

// Add product to cart
function addToCart(id) {
  const product = products.find(
    item => Number(item.id) === Number(id)
  );

  if (!product) return;

  const existingItem = cart.find(
    item => Number(item.id) === Number(id)
  );

  if (existingItem) {
    if (existingItem.quantity >= Number(product.stock)) {
      showToast("Available stock limit reached.");
      return;
    }

    existingItem.quantity = Math.min(
      Number(product.stock),
      99,
      existingItem.quantity + 1
    );
  } else {
    if (Number(product.stock) <= 0) {
      showToast("This product is out of stock.");
      return;
    }

    cart.push({
      id: product.id,
      name: product.name,
      price: Number(product.price),
      image_url: product.image_url,
      quantity: 1
    });
  }

  saveCart();
  showToast(`${product.name} added to your bag.`);
}

// Render cart
function renderCart() {
  const countElement = $("#cartCount");
  const subtotalElement = $("#cartSubtotal");
  const totalElement = $("#checkoutTotal");
  const cartItemsElement = $("#cartItems");

  const count = cart.reduce(
    (sum, item) => sum + Number(item.quantity || 0),
    0
  );

  const subtotal = cart.reduce(
    (sum, item) =>
      sum + Number(item.price || 0) * Number(item.quantity || 0),
    0
  );

  if (countElement) countElement.textContent = count;

  if (subtotalElement) {
    subtotalElement.textContent = money(subtotal);
  }

  if (totalElement) {
    totalElement.textContent = money(subtotal);
  }

  if (!cartItemsElement) return;

  cartItemsElement.innerHTML = cart.length
    ? cart.map(item => `
      <div class="cart-row">
        <img
          src="${safe(item.image_url)}"
          alt="${safe(item.name)}"
          onerror="this.src='https://placehold.co/150x150/f4f4ef/244b3d?text=Item'"
        >

        <div>
          <h3>${safe(item.name)}</h3>

          <span class="cart-price">
            ${money(item.price)}
          </span>

          <div class="qty-controls">
            <button
              data-qty="${Number(item.id)}"
              data-delta="-1"
              aria-label="Decrease quantity"
            >−</button>

            <span>${Number(item.quantity)}</span>

            <button
              data-qty="${Number(item.id)}"
              data-delta="1"
              aria-label="Increase quantity"
            >＋</button>
          </div>
        </div>

        <button
          class="remove-btn"
          data-remove="${Number(item.id)}"
        >Remove</button>
      </div>
    `).join("")
    : '<div class="empty-cart">Your bag is empty.<br><br>Add a few good finds to get started.</div>';
}

// Cart drawer and modals
function openDrawer() {
  $("#overlay")?.classList.add("active");
  $("#cartDrawer")?.classList.add("open");
}

function openModal(id) {
  $("#overlay")?.classList.add("active");
  $(id)?.classList.add("open");
}

function closeAll() {
  $("#overlay")?.classList.remove("active");
  $("#cartDrawer")?.classList.remove("open");

  document.querySelectorAll(".modal").forEach(modal => {
    modal.classList.remove("open");
  });
}

// Account button
function updateAccountButton() {
  const accountButton = $("#accountBtn");
  const adminLink = $("#adminNav");

  if (accountButton) {
    accountButton.textContent = currentUser
      ? `Hi, ${(currentUser.name || "there").split(" ")[0]}`
      : "Sign in";
  }

  if (adminLink) {
    adminLink.hidden = !(currentUser && currentUser.role === "admin");
  }
}

// Login/register modal
function showAuth(mode) {
  authMode = mode;

  $("#authTitle").textContent =
    mode === "login" ? "Sign in" : "Create account";

  $("#authSubmit").textContent =
    mode === "login" ? "Sign in" : "Create account";

  $("#nameField").classList.toggle(
    "hidden",
    mode === "login"
  );

  $("#nameField").querySelector("input").required =
    mode === "register";

  $("#switchAuth").textContent =
    mode === "login"
      ? "New here? Create an account"
      : "Already have an account? Sign in";

  openModal("#authModal");
}

// Product click events
$("#productGrid").addEventListener("click", event => {
  const button = event.target.closest("[data-add]");

  if (button) {
    addToCart(button.dataset.add);
  }
});

// Cart quantity and remove events
$("#cartItems").addEventListener("click", event => {
  const quantityButton = event.target.closest("[data-qty]");
  const removeButton = event.target.closest("[data-remove]");

  if (quantityButton) {
    const item = cart.find(
      product =>
        Number(product.id) === Number(quantityButton.dataset.qty)
    );

    if (item) {
      const delta = Number(quantityButton.dataset.delta);

      if (delta > 0) {
        const product = products.find(
          p => Number(p.id) === Number(item.id)
        );

        if (
          product &&
          item.quantity >= Number(product.stock)
        ) {
          showToast("Available stock limit reached.");
          return;
        }
      }

      item.quantity += delta;

      if (item.quantity <= 0) {
        cart = cart.filter(product => product !== item);
      }

      saveCart();
    }
  }

  if (removeButton) {
    cart = cart.filter(
      item => Number(item.id) !== Number(removeButton.dataset.remove)
    );

    saveCart();
  }
});

// Search and category
$("#searchInput").addEventListener(
  "input",
  debounce(loadProducts, 250)
);

$("#categorySelect").addEventListener(
  "change",
  loadProducts
);

// Open cart
$("#cartBtn").addEventListener("click", openDrawer);

// Account button
$("#accountBtn").addEventListener("click", () => {
  if (currentUser && authToken) {
    window.location.href = "/account";
  } else {
    showAuth("login");
  }
});

// Close modals
$("#overlay").addEventListener("click", closeAll);

document.querySelectorAll("[data-close]").forEach(button => {
  button.addEventListener("click", closeAll);
});

// Checkout button
$("#checkoutBtn").addEventListener("click", () => {
  if (!cart.length) {
    showToast("Your bag is empty.");
    return;
  }

  if (!authToken || !currentUser) {
    closeAll();
    showAuth("login");
    showToast("Please sign in or create an account before checkout.");
    return;
  }

  closeAll();
  openModal("#checkoutModal");
});

// Place order
$("#checkoutForm").addEventListener("submit", async event => {
  event.preventDefault();

  if (!cart.length) {
    showToast("Your bag is empty.");
    return;
  }

  const formElement = event.currentTarget;
  const button = event.submitter ||
    formElement.querySelector('[type="submit"]');

  if (!button) {
    showToast("Place Order button not found.");
    return;
  }

  button.disabled = true;
  button.textContent = "Placing order...";

  const form = new FormData(formElement);

  const payload = {
    customerName: String(form.get("customerName") || "").trim(),
    email: String(form.get("email") || "").trim(),
    address: String(form.get("address") || "").trim(),
    items: cart.map(item => ({
      id: Number(item.id),
      quantity: Number(item.quantity)
    }))
  };

  console.log("Order payload:", payload);

  try {
    // Validate form data
    if (
      !payload.customerName ||
      !payload.email ||
      !payload.address ||
      !payload.items.length
    ) {
      throw new Error(
        "Please enter your name, email, address and add products."
      );
    }

    // Send order to backend
    const result = await request(`${API}/orders`, {
      method: "POST",
      body: JSON.stringify(payload)
    });

    console.log("Order response:", result);

    if (!result.orderId) {
      throw new Error(
        "Server did not return an order ID. Check the server response."
      );
    }

    // Clear cart only after successful order
    cart = [];
    saveCart();

    formElement.reset();
    closeAll();

    showToast(
      `Order #${result.orderId} placed! Total: ${money(result.total)}`
    );

    await loadProducts();

  } catch (error) {
    console.error("Place order error:", error);

    showToast(error.message || "Could not place order.");

  } finally {
    button.disabled = false;
    button.textContent = "Place order";
  }
});

// Switch login/register mode
$("#switchAuth").addEventListener("click", () => {
  showAuth(authMode === "login" ? "register" : "login");
});

// Login and register
$("#authForm").addEventListener("submit", async event => {
  event.preventDefault();

  const button = $("#authSubmit");
  button.disabled = true;

  const form = new FormData(event.currentTarget);

  const payload = {
    email: String(form.get("email") || "").trim(),
    password: String(form.get("password") || "")
  };

  if (authMode === "register") {
    payload.name = String(form.get("name") || "").trim();
  }

  try {
    const result = await request(
      `${API}/auth/${authMode}`,
      {
        method: "POST",
        body: JSON.stringify(payload)
      }
    );

    authToken = result.token;
    currentUser = result.user;

    localStorage.setItem("ShopStack_token", authToken);

    localStorage.setItem(
      "ShopStack_user",
      JSON.stringify(currentUser)
    );

    updateAccountButton();
    closeAll();
    event.currentTarget.reset();

    showToast(result.message);

  } catch (error) {
    console.error("Authentication error:", error);
    showToast(error.message);

  } finally {
    button.disabled = false;
  }
});

// Newsletter demo
$("#newsletterForm").addEventListener("submit", event => {
  event.preventDefault();
  event.currentTarget.reset();

  showToast(
    "Thanks for your interest! Newsletter signup is a demo."
  );
});

// Debounce search
function debounce(fn, delay) {
  let timer;

  return (...args) => {
    clearTimeout(timer);

    timer = setTimeout(() => {
      fn(...args);
    }, delay);
  };
}

// Initial setup
loadCategories().then(loadProducts);

renderCart();
updateAccountButton();
