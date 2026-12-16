const UrbanCart = (() => {
  const TOKEN_KEY = 'urbancart_token';
  const USER_KEY = 'urbancart_user';

  function getToken() {
    return localStorage.getItem(TOKEN_KEY);
  }

  function getUser() {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function setAuth(token, user) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  }

  function clearAuth() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }

  async function apiFetch(url, options = {}) {
    const headers = new Headers(options.headers || {});
    const token = getToken();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    const res = await fetch(url, { ...options, headers });
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      if (res.status === 401 && token) {
        clearAuth();
      }
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data;
  }

  function formatPrice(amount) {
    return '$' + Number(amount || 0).toFixed(2);
  }

  function formatDate(dateStr) {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function statusBadge(status) {
    const key = String(status || 'pending').toLowerCase();
    return `<span class="badge badge-${escapeHtml(key)}">${escapeHtml(status)}</span>`;
  }

  function showToast(message, type = 'info') {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'toast-container';
      document.body.appendChild(container);
    }
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 3400);
  }

  async function updateCartBadge() {
    const badge = document.getElementById('nav-cart-count');
    if (!badge) return;
    if (!getToken()) {
      badge.textContent = '0';
      return;
    }
    try {
      const cart = await apiFetch('/api/cart');
      badge.textContent = String(cart.total_items || 0);
    } catch {
      badge.textContent = '0';
    }
  }

  async function logout() {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore network errors on logout
    }
    clearAuth();
    showToast('Logged out successfully.', 'success');
    setTimeout(() => {
      window.location.href = '/index.html';
    }, 400);
  }

  function renderNavbar(activePage = '') {
    const host = document.getElementById('navbar-root');
    if (!host) return;
    const user = getUser();

    host.innerHTML = `
      <header class="navbar">
        <div class="container nav-inner">
          <a href="/index.html" class="brand">
            <span class="brand-mark">UC</span>
            <span>UrbanCart</span>
          </a>
          <button class="nav-toggle" id="nav-toggle-btn" aria-label="Toggle Menu">&#9776;</button>
          <nav class="nav-links" id="nav-links">
            <a href="/index.html" class="nav-link ${activePage === 'home' ? 'active' : ''}">Shop</a>
            <a href="/cart.html" class="nav-link ${activePage === 'cart' ? 'active' : ''}">
              Cart <span class="cart-badge" id="nav-cart-count">0</span>
            </a>
            ${user ? `<a href="/orders.html" class="nav-link ${activePage === 'orders' ? 'active' : ''}">My Orders</a>` : ''}
            ${user && user.role === 'admin'
              ? `<a href="/admin.html" class="nav-link ${activePage === 'admin' ? 'active' : ''}">Admin Dashboard</a>`
              : ''}
            ${user
              ? `<span class="nav-link" style="color:var(--ink);font-weight:600;">Hi, ${escapeHtml(user.full_name.split(' ')[0])}</span>
                 <button class="btn btn-secondary btn-sm" id="logout-btn">Logout</button>`
              : `<a href="/auth.html" class="btn btn-primary btn-sm">Sign In / Register</a>`
            }
          </nav>
        </div>
      </header>
    `;

    const toggle = document.getElementById('nav-toggle-btn');
    const links = document.getElementById('nav-links');
    if (toggle && links) {
      toggle.addEventListener('click', () => links.classList.toggle('open'));
    }

    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', logout);
    }

    updateCartBadge();
  }

  function renderFooter() {
    const host = document.getElementById('footer-root');
    if (!host) return;
    host.innerHTML = `
      <footer class="footer">
        <div class="container footer-inner">
          <div><strong>UrbanCart</strong> &copy; ${new Date().getFullYear()} &mdash; Modern Everyday Essentials</div>
          <div style="display:flex;gap:16px;">
            <a href="/index.html">Shop</a>
            <a href="/cart.html">Cart</a>
            <a href="/orders.html">Orders</a>
            <a href="/admin.html">Admin</a>
          </div>
        </div>
      </footer>
    `;
  }

  async function addToCart(productId, quantity = 1) {
    if (!getToken()) {
      showToast('Please sign in to add items to your cart.', 'error');
      setTimeout(() => {
        window.location.href = `/auth.html?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`;
      }, 650);
      return;
    }
    try {
      const data = await apiFetch('/api/cart/items', {
        method: 'POST',
        body: JSON.stringify({ product_id: productId, quantity })
      });
      const badge = document.getElementById('nav-cart-count');
      if (badge) badge.textContent = String(data.total_items || 0);
      showToast('Product added to cart!', 'success');
      return data;
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  return {
    getToken,
    getUser,
    setAuth,
    clearAuth,
    apiFetch,
    formatPrice,
    formatDate,
    escapeHtml,
    statusBadge,
    showToast,
    updateCartBadge,
    renderNavbar,
    renderFooter,
    addToCart
  };
})();
