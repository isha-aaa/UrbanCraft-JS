document.addEventListener('DOMContentLoaded', () => {
  UrbanCart.renderNavbar('admin');
  UrbanCart.renderFooter();

  const gateEl = document.getElementById('admin-gate');
  const appEl = document.getElementById('admin-app');
  const contentEl = document.getElementById('admin-content');

  let activeTab = 'overview';
  let categoriesCache = [];
  let productsCache = [];
  let orderStatusFilter = '';

  function initView() {
    const user = UrbanCart.getUser();
    if (!UrbanCart.getToken() || !user || user.role !== 'admin') {
      gateEl.style.display = 'block';
      appEl.style.display = 'none';
      return;
    }
    gateEl.style.display = 'none';
    appEl.style.display = 'block';
    loadTab(activeTab);
  }

  // Inline Admin Login
  document.getElementById('admin-login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const data = await UrbanCart.apiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: document.getElementById('admin-email').value.trim(),
          password: document.getElementById('admin-password').value
        })
      });
      if (data.user.role !== 'admin') {
        UrbanCart.showToast('This account does not have admin privileges.', 'error');
        return;
      }
      UrbanCart.setAuth(data.token, data.user);
      UrbanCart.renderNavbar('admin');
      UrbanCart.showToast('Signed in as Admin.', 'success');
      initView();
    } catch (err) {
      UrbanCart.showToast(err.message, 'error');
    }
  });

  // Sidebar navigation
  document.querySelectorAll('.admin-nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.admin-nav-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      activeTab = btn.dataset.tab;
      loadTab(activeTab);
    });
  });

  async function loadTab(tab) {
    contentEl.innerHTML = '<div class="card empty-state">Loading...</div>';
    try {
      if (tab === 'overview') await renderOverview();
      else if (tab === 'products') await renderProducts();
      else if (tab === 'categories') await renderCategories();
      else if (tab === 'orders') await renderOrders();
      else if (tab === 'customers') await renderCustomers();
    } catch (err) {
      contentEl.innerHTML = `<div class="card empty-state"><h3>Error</h3><p>${UrbanCart.escapeHtml(err.message)}</p></div>`;
    }
  }

  // 1. OVERVIEW
  async function renderOverview() {
    const { stats, low_stock, recent_orders } = await UrbanCart.apiFetch('/api/admin/stats');

    contentEl.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="label">Total Revenue</div>
          <div class="value">${UrbanCart.formatPrice(stats.total_revenue)}</div>
        </div>
        <div class="kpi-card">
          <div class="label">Total Orders</div>
          <div class="value">${stats.total_orders}</div>
        </div>
        <div class="kpi-card">
          <div class="label">Pending Orders</div>
          <div class="value" style="color:var(--warning);">${stats.pending_orders}</div>
        </div>
        <div class="kpi-card">
          <div class="label">Customers</div>
          <div class="value">${stats.total_customers}</div>
        </div>
        <div class="kpi-card">
          <div class="label">Products</div>
          <div class="value">${stats.total_products}</div>
        </div>
        <div class="kpi-card">
          <div class="label">Units in Stock</div>
          <div class="value">${stats.total_stock}</div>
        </div>
      </div>

      <div class="card" style="margin-bottom:20px;">
        <h3 style="margin-bottom:14px;">Recent Orders</h3>
        ${recent_orders.length === 0
          ? '<p style="color:var(--ink-muted);">No orders placed yet.</p>'
          : `<div class="table-wrap"><table>
              <thead><tr><th>Order #</th><th>Customer</th><th>Total</th><th>Status</th><th>Payment</th><th>Date</th></tr></thead>
              <tbody>
                ${recent_orders.map((o) => `
                  <tr>
                    <td><strong>${UrbanCart.escapeHtml(o.order_number)}</strong></td>
                    <td>${UrbanCart.escapeHtml(o.customer_name)}<br><small style="color:var(--ink-muted);">${UrbanCart.escapeHtml(o.customer_email)}</small></td>
                    <td><strong>${UrbanCart.formatPrice(o.total_amount)}</strong></td>
                    <td>${UrbanCart.statusBadge(o.status)}</td>
                    <td>${UrbanCart.escapeHtml(o.payment_method || '')} ${UrbanCart.statusBadge(o.payment_status || 'Pending')}</td>
                    <td>${UrbanCart.formatDate(o.created_at)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table></div>`
        }
      </div>

      <div class="card">
        <h3 style="margin-bottom:14px;">Low Stock Alerts (&le; 10 units)</h3>
        ${low_stock.length === 0
          ? '<p style="color:var(--success);font-weight:600;">All products have healthy stock levels.</p>'
          : `<div class="table-wrap"><table>
              <thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Stock</th></tr></thead>
              <tbody>
                ${low_stock.map((p) => `
                  <tr>
                    <td><strong>${UrbanCart.escapeHtml(p.name)}</strong></td>
                    <td>${UrbanCart.escapeHtml(p.category_name || 'Uncategorized')}</td>
                    <td>${UrbanCart.formatPrice(p.price)}</td>
                    <td><span class="badge ${p.stock === 0 ? 'badge-cancelled' : 'badge-pending'}">${p.stock} left</span></td>
                  </tr>
                `).join('')}
              </tbody>
            </table></div>`
        }
      </div>
    `;
  }

  // 2. PRODUCTS & STOCK
  async function renderProducts() {
    const [prodRes, catRes] = await Promise.all([
      UrbanCart.apiFetch('/api/products'),
      UrbanCart.apiFetch('/api/categories')
    ]);
    productsCache = prodRes.products;
    categoriesCache = catRes.categories;

    contentEl.innerHTML = `
      <div class="card">
        <div class="section-header" style="margin-bottom:16px;">
          <h3>Products &amp; Stock (${productsCache.length})</h3>
          <button class="btn btn-primary btn-sm" id="tab-add-prod-btn">+ New Product</button>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th>Category</th>
                <th>Price</th>
                <th>Stock</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${productsCache.map((p) => `
                <tr>
                  <td>
                    <div style="display:flex;align-items:center;gap:10px;">
                      <img src="${UrbanCart.escapeHtml(p.image_url)}" alt=""
                           style="width:48px;height:40px;object-fit:cover;border-radius:6px;background:var(--surface-alt);"
                           onerror="this.src='/images/placeholder.svg'" />
                      <div>
                        <strong>${UrbanCart.escapeHtml(p.name)}</strong>
                        ${p.featured ? '<span class="badge badge-processing" style="margin-left:6px;">Featured</span>' : ''}
                      </div>
                    </div>
                  </td>
                  <td>${UrbanCart.escapeHtml(p.category_name || 'None')}</td>
                  <td><strong>${UrbanCart.formatPrice(p.price)}</strong></td>
                  <td>
                    <div style="display:flex;align-items:center;gap:6px;">
                      <input type="number" min="0" class="input stock-input" data-id="${p.id}" value="${p.stock}" style="width:76px;padding:5px 8px;" />
                      <button class="btn btn-secondary btn-sm save-stock-btn" data-id="${p.id}">Set</button>
                    </div>
                  </td>
                  <td>
                    <div style="display:flex;gap:6px;">
                      <button class="btn btn-secondary btn-sm edit-prod-btn" data-id="${p.id}">Edit</button>
                      <button class="btn btn-danger btn-sm del-prod-btn" data-id="${p.id}">Delete</button>
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('tab-add-prod-btn').addEventListener('click', () => openProductModal());

    contentEl.querySelectorAll('.save-stock-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = Number(btn.dataset.id);
        const input = contentEl.querySelector(`.stock-input[data-id="${id}"]`);
        const stock = parseInt(input.value, 10);
        try {
          await UrbanCart.apiFetch(`/api/products/${id}/stock`, {
            method: 'PATCH',
            body: JSON.stringify({ stock })
          });
          UrbanCart.showToast('Stock updated!', 'success');
        } catch (err) {
          UrbanCart.showToast(err.message, 'error');
        }
      });
    });

    contentEl.querySelectorAll('.edit-prod-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const prod = productsCache.find((p) => p.id === Number(btn.dataset.id));
        if (prod) openProductModal(prod);
      });
    });

    contentEl.querySelectorAll('.del-prod-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Delete this product permanently?')) return;
        try {
          await UrbanCart.apiFetch(`/api/products/${btn.dataset.id}`, { method: 'DELETE' });
          UrbanCart.showToast('Product deleted.', 'success');
          renderProducts();
        } catch (err) {
          UrbanCart.showToast(err.message, 'error');
        }
      });
    });
  }

  // 3. CATEGORIES
  async function renderCategories() {
    const { categories } = await UrbanCart.apiFetch('/api/categories');
    categoriesCache = categories;

    contentEl.innerHTML = `
      <div class="card">
        <div class="section-header" style="margin-bottom:16px;">
          <h3>Product Categories (${categories.length})</h3>
          <button class="btn btn-primary btn-sm" id="add-cat-btn">+ New Category</button>
        </div>
        <div class="table-wrap">
          <table>