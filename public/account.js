
const tokenKey = "ShopStack_token";
const userKey = "ShopStack_user";

const $ = (selector) => document.querySelector(selector);

const token = () => localStorage.getItem(tokenKey) || "";

const money = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2
  }).format(Number(amount) || 0);

const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);

async function api(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token() ? { Authorization: `Bearer ${token()}` } : {}),
      ...(options.headers || {})
    }
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || `Request failed (${response.status}).`);
  }

  return data;
}

function showMessage(selector, message) {
  $(selector).textContent = message;
}

function signOut() {
  localStorage.removeItem(tokenKey);
  localStorage.removeItem(userKey);
  location.reload();
}

function showSignIn() {
  $("#signinPanel").hidden = false;
  $("#accountContent").hidden = true;
  $("#logoutBtn").hidden = true;
  $("#adminLink").hidden = true;
}

let authMode = "login";

function switchAuthMode() {
  authMode = authMode === "login" ? "register" : "login";

  $("#loginForm").hidden = authMode === "register";
  $("#registerForm").hidden = authMode === "login";

  $("#authTitle").textContent =
    authMode === "login"
      ? "Sign in to your account"
      : "Create your account";

  $("#authDescription").textContent =
    authMode === "login"
      ? "Sign in to manage your profile and orders."
      : "Create an account to manage your profile and orders.";

  $("#authSwitchText").textContent =
    authMode === "login"
      ? "Don't have an account?"
      : "Already have an account?";

  $("#authSwitchBtn").textContent =
    authMode === "login" ? "Create account" : "Sign in";

  showMessage("#signinMessage", "");
}

async function init() {
  if (!token()) {
    showSignIn();
    return;
  }

  try {
    const user = await api("/api/account");

    $("#accountContent").hidden = false;
    $("#signinPanel").hidden = true;
    $("#logoutBtn").hidden = false;

    $("#nameInput").value = user.name || "";
    $("#emailInput").value = user.email || "";
    $("#roleInput").value = user.role || "user";

    $("#adminLink").hidden = user.role !== "admin";

    localStorage.setItem(userKey, JSON.stringify(user));

    await loadOrders();
  } catch (error) {
    localStorage.removeItem(tokenKey);
    localStorage.removeItem(userKey);

    showSignIn();
    showMessage(
      "#signinMessage",
      `${error.message} Please sign in again.`
    );
  }
}

async function loadOrders() {
  const list = $("#ordersList");

  try {
    const orders = await api("/api/account/orders");

    if (!Array.isArray(orders) || orders.length === 0) {
      list.innerHTML =
        '<div class="empty">No orders yet. Your signed-in purchases will appear here.</div>';
      return;
    }

    list.innerHTML = orders.map((order) => `
      <article class="order">
        <div>
          <strong>Order #${escapeHtml(order.id)}</strong>
          <br>
          <small>
            ${escapeHtml(
              order.created_at
                ? new Date(order.created_at).toLocaleString()
                : "Date unavailable"
            )}
          </small>
          <br>
          <strong>${money(order.total)}</strong>
        </div>

        <div>
          <span class="pill">${escapeHtml(order.status || "Pending")}</span>
          <br>
          <a href="#" data-order="${escapeHtml(order.id)}">
            View details
          </a>
        </div>
      </article>
    `).join("");
  } catch (error) {
    list.innerHTML =
      `<p class="message">${escapeHtml(error.message)}</p>`;
  }
}

// Switch between sign in and registration.
$("#authSwitchBtn").addEventListener("click", switchAuthMode);

// Sign in.
$("#loginForm").addEventListener("submit", async (event) => {
  event.preventDefault();

  const form = new FormData(event.currentTarget);
  const email = String(form.get("email") || "").trim().toLowerCase();
  const password = String(form.get("password") || "");

  const button = event.currentTarget.querySelector('button[type="submit"]');
  button.disabled = true;
  showMessage("#signinMessage", "Signing in...");

  try {
    const result = await api("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password })
    });

    if (!result.token) {
      throw new Error("The server did not return an authentication token.");
    }

    localStorage.setItem(tokenKey, result.token);

    if (result.user) {
      localStorage.setItem(userKey, JSON.stringify(result.user));
    }

    location.reload();
  } catch (error) {
    showMessage("#signinMessage", error.message);
  } finally {
    button.disabled = false;
  }
});

// Register a new account.
$("#registerForm").addEventListener("submit", async (event) => {
  event.preventDefault();

  const form = new FormData(event.currentTarget);
  const name = String(form.get("name") || "").trim();
  const email = String(form.get("email") || "").trim().toLowerCase();
  const password = String(form.get("password") || "");

  if (name.length < 2) {
    showMessage("#signinMessage", "Please enter your full name.");
    return;
  }

  if (password.length < 8) {
    showMessage(
      "#signinMessage",
      "Password must contain at least 8 characters."
    );
    return;
  }

  const button = event.currentTarget.querySelector('button[type="submit"]');
  button.disabled = true;
  showMessage("#signinMessage", "Creating your account...");

  try {
    const result = await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ name, email, password })
    });

    if (!result.token) {
      throw new Error(
        "Account may have been created, but the server did not return a token. Try signing in."
      );
    }

    localStorage.setItem(tokenKey, result.token);

    if (result.user) {
      localStorage.setItem(userKey, JSON.stringify(result.user));
    }

    location.reload();
  } catch (error) {
    showMessage("#signinMessage", error.message);
  } finally {
    button.disabled = false;
  }
});

// Update profile name.
$("#profileForm").addEventListener("submit", async (event) => {
  event.preventDefault();

  const name = $("#nameInput").value.trim();

  try {
    const result = await api("/api/account", {
      method: "PATCH",
      body: JSON.stringify({ name })
    });

    showMessage("#profileMessage", result.message || "Profile updated.");

    if (result.token) {
      localStorage.setItem(tokenKey, result.token);
    }

    if (result.user) {
      localStorage.setItem(userKey, JSON.stringify(result.user));
      $("#roleInput").value = result.user.role || "user";
      $("#adminLink").hidden = result.user.role !== "admin";
    }
  } catch (error) {
    showMessage("#profileMessage", error.message);
  }
});

// View order details.
$("#ordersList").addEventListener("click", async (event) => {
  const link = event.target.closest("[data-order]");

  if (!link) return;

  event.preventDefault();

  try {
    const order = await api(
      `/api/account/orders/${encodeURIComponent(link.dataset.order)}`
    );

    const items = Array.isArray(order.items) ? order.items : [];

    const details = items.map((item) =>
      `${item.product_name} × ${item.quantity} — ${money(item.price)}`
    ).join("\n");

    alert(
      `Order #${order.id}\n` +
      `Status: ${order.status}\n` +
      `Total: ${money(order.total)}\n\n` +
      (details || "No item details available.")
    );
  } catch (error) {
    alert(error.message);
  }
});

// Sign out.
$("#logoutBtn").addEventListener("click", signOut);

// Load account when the page opens.
init();
