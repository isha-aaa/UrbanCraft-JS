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
            <thead>
              <tr><th>Name</th><th>Slug</th><th>Description</th><th>Products</th><th>Actions</th></tr>
            </thead>
            <tbody>
              ${categories.map((c) => `
                <tr>
                  <td><strong>${UrbanCart.escapeHtml(c.name)}</strong></td>
                  <td><code>${UrbanCart.escapeHtml(c.slug)}</code></td>
                  <td>${UrbanCart.escapeHtml(c.description || '')}</td>
                  <td>${c.product_count}</td>
                  <td>
                    <div style="display:flex;gap:6px;">
                      <button class="btn btn-secondary btn-sm edit-cat-btn" data-id="${c.id}">Edit</button>
                      <button class="btn btn-danger btn-sm del-cat-btn" data-id="${c.id}">Delete</button>
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('add-cat-btn').addEventListener('click', () => openCategoryModal());
    contentEl.querySelectorAll('.edit-cat-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cat = categoriesCache.find((c) => c.id === Number(btn.dataset.id));
        if (cat) openCategoryModal(cat);
      });
    });
    contentEl.querySelectorAll('.del-cat-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Delete this category? Products in it will become uncategorized.')) return;
        try {
          await UrbanCart.apiFetch(`/api/categories/${btn.dataset.id}`, { method: 'DELETE' });
          UrbanCart.showToast('Category deleted.', 'success');
          renderCategories();
        } catch (err) {
          UrbanCart.showToast(err.message, 'error');
        }
      });
    });
  }

  // 4. ORDERS
  async function renderOrders() {
    const query = orderStatusFilter ? `?status=${encodeURIComponent(orderStatusFilter)}` : '';
    const { orders } = await UrbanCart.apiFetch(`/api/admin/orders${query}`);

    const statuses = ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];
    const payStatuses = ['Pending', 'Paid', 'Failed', 'Refunded'];

    contentEl.innerHTML = `
      <div class="card">
        <div class="section-header" style="margin-bottom:16px;flex-wrap:wrap;">
          <h3>Customer Orders (${orders.length})</h3>
          <select id="admin-order-filter" class="select" style="width:auto;">
            <option value="">All Statuses</option>
            ${statuses.map((s) => `<option value="${s}" ${orderStatusFilter === s ? 'selected' : ''}>${s}</option>`).join('')}
          </select>
        </div>

        ${orders.length === 0
          ? '<div class="empty-state">No orders matching this filter.</div>'
          : orders.map((o) => `
            <div style="border:1px solid var(--border);border-radius:var(--radius-sm);padding:16px;margin-bottom:14px;">
              <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px;margin-bottom:10px;">
                <div>
                  <strong>${UrbanCart.escapeHtml(o.order_number)}</strong>
                  &bull; ${UrbanCart.escapeHtml(o.customer_name)} (${UrbanCart.escapeHtml(o.customer_email)})
                  <div style="font-size:0.82rem;color:var(--ink-muted);">
                    ${UrbanCart.formatDate(o.created_at)} &bull; Ship to: ${UrbanCart.escapeHtml(o.shipping_address)} (${UrbanCart.escapeHtml(o.shipping_phone)})
                  </div>
                </div>
                <div style="font-weight:800;font-size:1.1rem;">${UrbanCart.formatPrice(o.total_amount)}</div>
              </div>

              <div style="font-size:0.86rem;color:var(--ink-muted);margin-bottom:12px;">
                <strong>Items:</strong>
                ${o.items.map((it) => `${UrbanCart.escapeHtml(it.product_name)} &times;${it.quantity}`).join(', ')}
              </div>

              <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;">
                <label style="font-size:0.82rem;font-weight:600;">Order Status:</label>
                <select class="select order-status-sel" data-id="${o.id}" style="width:auto;padding:6px 10px;">
                  ${statuses.map((s) => `<option value="${s}" ${o.status === s ? 'selected' : ''}>${s}</option>`).join('')}
                </select>

                <label style="font-size:0.82rem;font-weight:600;margin-left:8px;">Payment (${UrbanCart.escapeHtml(o.payment_method || 'COD')}):</label>
                <select class="select payment-status-sel" data-id="${o.id}" style="width:auto;padding:6px 10px;">
                  ${payStatuses.map((ps) => `<option value="${ps}" ${o.payment_status === ps ? 'selected' : ''}>${ps}</option>`).join('')}
                </select>

                <button class="btn btn-primary btn-sm save-order-btn" data-id="${o.id}">Update</button>
              </div>
            </div>
          `).join('')
        }
      </div>
    `;

    document.getElementById('admin-order-filter').addEventListener('change', (e) => {
      orderStatusFilter = e.target.value;
      renderOrders();
    });

    contentEl.querySelectorAll('.save-order-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = Number(btn.dataset.id);
        const status = contentEl.querySelector(`.order-status-sel[data-id="${id}"]`).value;
        const payment_status = contentEl.querySelector(`.payment-status-sel[data-id="${id}"]`).value;
        try {
          await UrbanCart.apiFetch(`/api/admin/orders/${id}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ status, payment_status })
          });
          UrbanCart.showToast('Order status updated!', 'success');
          renderOrders();
        } catch (err) {
          UrbanCart.showToast(err.message, 'error');
        }
      });
    });
  }

  // 5. CUSTOMERS
  async function renderCustomers() {
    const { customers } = await UrbanCart.apiFetch('/api/admin/customers');
    contentEl.innerHTML = `
      <div class="card">
        <h3 style="margin-bottom:16px;">Registered Customers (${customers.length})</h3>
        ${customers.length === 0
          ? '<div class="empty-state">No registered customers yet.</div>'
          : `<div class="table-wrap"><table>
              <thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Address</th><th>Orders</th><th>Total Spent</th><th>Joined</th></tr></thead>
              <tbody>
                ${customers.map((c) => `
                  <tr>
                    <td><strong>${UrbanCart.escapeHtml(c.full_name)}</strong></td>
                    <td>${UrbanCart.escapeHtml(c.email)}</td>
                    <td>${UrbanCart.escapeHtml(c.phone || '—')}</td>
                    <td>${UrbanCart.escapeHtml(c.address || '—')}</td>
                    <td>${c.order_count}</td>
                    <td><strong>${UrbanCart.formatPrice(c.total_spent)}</strong></td>
                    <td>${UrbanCart.formatDate(c.created_at)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table></div>`
        }
      </div>
    `;
  }

  // PRODUCT MODAL
  const prodModal = document.getElementById('product-modal');
  const prodForm = document.getElementById('product-form');

  async function openProductModal(product = null) {
    if (categoriesCache.length === 0) {
      const res = await UrbanCart.apiFetch('/api/categories');
      categoriesCache = res.categories;
    }

    const catSelect = document.getElementById('prod-category');
    catSelect.innerHTML = '<option value="">-- Select Category --</option>' +
      categoriesCache.map((c) => `<option value="${c.id}">${UrbanCart.escapeHtml(c.name)}</option>`).join('');

    document.getElementById('product-modal-title').textContent = product ? 'Edit Product' : 'Add Product';
    document.getElementById('prod-id').value = product ? product.id : '';
    document.getElementById('prod-name').value = product ? product.name : '';
    catSelect.value = product && product.category_id ? String(product.category_id) : '';
    document.getElementById('prod-price').value = product ? product.price : '';
    document.getElementById('prod-stock').value = product ? product.stock : 10;
    document.getElementById('prod-featured').checked = product ? Boolean(product.featured) : false;
    document.getElementById('prod-image-url').value = product ? product.image_url : '';
    document.getElementById('prod-image-file').value = '';
    document.getElementById('prod-desc').value = product ? product.description : '';

    prodModal.classList.add('open');
  }

  function closeProductModal() {
    prodModal.classList.remove('open');
  }

  document.getElementById('open-add-product-btn').addEventListener('click', () => openProductModal());
  document.getElementById('close-product-modal').addEventListener('click', closeProductModal);
  document.getElementById('cancel-product-modal').addEventListener('click', closeProductModal);

  prodForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('prod-id').value;
    const fileInput = document.getElementById('prod-image-file');

    const formData = new FormData();
    formData.append('name', document.getElementById('prod-name').value.trim());
    formData.append('category_id', document.getElementById('prod-category').value);
    formData.append('price', document.getElementById('prod-price').value);
    formData.append('stock', document.getElementById('prod-stock').value);
    formData.append('featured', document.getElementById('prod-featured').checked ? '1' : '0');
    formData.append('image_url', document.getElementById('prod-image-url').value.trim());
    formData.append('description', document.getElementById('prod-desc').value.trim());
    if (fileInput.files[0]) {
      formData.append('image', fileInput.files[0]);
    }

    try {
      await UrbanCart.apiFetch(id ? `/api/products/${id}` : '/api/products', {
        method: id ? 'PUT' : 'POST',
        body: formData
      });
      UrbanCart.showToast(id ? 'Product updated!' : 'Product created!', 'success');
      closeProductModal();
      loadTab(activeTab);
    } catch (err) {
      UrbanCart.showToast(err.message, 'error');
    }
  });

  // CATEGORY MODAL
  const catModal = document.getElementById('category-modal');
  const catForm = document.getElementById('category-form');

  function openCategoryModal(category = null) {
    document.getElementById('category-modal-title').textContent = category ? 'Edit Category' : 'Add Category';
    document.getElementById('cat-id').value = category ? category.id : '';
    document.getElementById('cat-name').value = category ? category.name : '';
    document.getElementById('cat-desc').value = category ? (category.description || '') : '';
    catModal.classList.add('open');
  }

  function closeCategoryModal() {
    catModal.classList.remove('open');
  }

  document.getElementById('close-category-modal').addEventListener('click', closeCategoryModal);
  document.getElementById('cancel-category-modal').addEventListener('click', closeCategoryModal);

  catForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('cat-id').value;
    const payload = {
      name: document.getElementById('cat-name').value.trim(),
      description: document.getElementById('cat-desc').value.trim()
    };
    try {
      await UrbanCart.apiFetch(id ? `/api/categories/${id}` : '/api/categories', {
        method: id ? 'PUT' : 'POST',
        body: JSON.stringify(payload)
      });
      UrbanCart.showToast(id ? 'Category updated!' : 'Category created!', 'success');
      closeCategoryModal();
      renderCategories();
    } catch (err) {
      UrbanCart.showToast(err.message, 'error');
    }
  });

  initView();
});
