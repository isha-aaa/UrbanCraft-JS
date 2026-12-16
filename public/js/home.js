document.addEventListener('DOMContentLoaded', () => {
  UrbanCart.renderNavbar('home');
  UrbanCart.renderFooter();

  const user = UrbanCart.getUser();
  const heroAuthBtn = document.getElementById('hero-auth-btn');
  if (user && heroAuthBtn) {
    heroAuthBtn.textContent = 'View My Orders';
    heroAuthBtn.href = '/orders.html';
  }

  let selectedCategory = 'all';
  let searchQuery = '';
  let sortBy = 'newest';

  const pillsEl = document.getElementById('category-pills');
  const gridEl = document.getElementById('product-grid');
  const countEl = document.getElementById('product-count');
  const headingEl = document.getElementById('catalog-heading');
  const searchForm = document.getElementById('search-form');
  const searchInput = document.getElementById('search-input');
  const sortSelect = document.getElementById('sort-select');

  async function loadCategories() {
    try {
      const { categories } = await UrbanCart.apiFetch('/api/categories');
      document.getElementById('stat-categories').textContent = String(categories.length);

      pillsEl.innerHTML = `<button class="pill active" data-category="all">All Products</button>` +
        categories.map((c) => `
          <button class="pill" data-category="${UrbanCart.escapeHtml(c.slug)}" data-name="${UrbanCart.escapeHtml(c.name)}">
            ${UrbanCart.escapeHtml(c.name)} (${c.product_count})
          </button>
        `).join('');

      pillsEl.querySelectorAll('.pill').forEach((btn) => {
        btn.addEventListener('click', () => {
          pillsEl.querySelectorAll('.pill').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          selectedCategory = btn.dataset.category;
          headingEl.textContent = selectedCategory === 'all' ? 'All Products' : btn.dataset.name;
          loadProducts();
        });
      });
    } catch (err) {
      UrbanCart.showToast(err.message, 'error');
    }
  }

  function stockLabel(stock) {
    if (stock <= 0) return '<span class="stock-text stock-out">Out of Stock</span>';
    if (stock <= 5) return `<span class="stock-text stock-low">Only ${stock} left</span>`;
    return `<span class="stock-text stock-in">In Stock (${stock})</span>`;
  }

  async function loadProducts() {
    gridEl.innerHTML = '<div class="empty-state" style="grid-column:1/-1;">Loading products...</div>';
    try {
      const params = new URLSearchParams();
      if (selectedCategory && selectedCategory !== 'all') params.set('category', selectedCategory);
      if (searchQuery) params.set('search', searchQuery);
      if (sortBy) params.set('sort', sortBy);

      const { products } = await UrbanCart.apiFetch(`/api/products?${params.toString()}`);

      if (selectedCategory === 'all' && !searchQuery) {
        document.getElementById('stat-products').textContent = String(products.length);
      }

      countEl.textContent = `${products.length} item${products.length === 1 ? '' : 's'} found`;

      if (products.length === 0) {
        gridEl.innerHTML = `
          <div class="empty-state" style="grid-column:1/-1;">
            <h3>No products found</h3>
            <p>Try adjusting your search keyword or selecting a different category.</p>
          </div>
        `;
        return;
      }

      gridEl.innerHTML = products.map((p) => `
        <article class="product-card">
          <a href="/product.html?id=${p.id}" class="product-img-wrap">
            <img src="${UrbanCart.escapeHtml(p.image_url)}" alt="${UrbanCart.escapeHtml(p.name)}"
                 onerror="this.src='/images/placeholder.svg'" />
            ${p.featured ? '<span class="product-tag">Featured</span>' : ''}
          </a>
          <div class="product-body">
            <div class="product-category">${UrbanCart.escapeHtml(p.category_name || 'General')}</div>
            <a href="/product.html?id=${p.id}" class="product-title">${UrbanCart.escapeHtml(p.name)}</a>
            <p class="product-desc">${UrbanCart.escapeHtml(p.description)}</p>
            <div>${stockLabel(p.stock)}</div>
            <div class="product-footer">
              <span class="price">${UrbanCart.formatPrice(p.price)}</span>
              <button class="btn btn-primary btn-sm add-cart-btn" data-id="${p.id}" ${p.stock <= 0 ? 'disabled' : ''}>
                ${p.stock <= 0 ? 'Sold Out' : '+ Add to Cart'}
              </button>
            </div>
          </div>
        </article>
      `).join('');

      gridEl.querySelectorAll('.add-cart-btn').forEach((btn) => {
        btn.addEventListener('click', () => UrbanCart.addToCart(Number(btn.dataset.id), 1));
      });
    } catch (err) {
      gridEl.innerHTML = `<div class="empty-state" style="grid-column:1/-1;"><h3>Failed to load products</h3><p>${UrbanCart.escapeHtml(err.message)}</p></div>`;
    }
  }

  searchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    searchQuery = searchInput.value.trim();
    loadProducts();
  });

  let searchTimer;
  searchInput.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      searchQuery = searchInput.value.trim();
      loadProducts();
    }, 300);
  });

  sortSelect.addEventListener('change', () => {
    sortBy = sortSelect.value;
    loadProducts();
  });

  loadCategories();
  loadProducts();
});
