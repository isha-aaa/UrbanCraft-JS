document.addEventListener('DOMContentLoaded', async () => {
  UrbanCart.renderNavbar('home');
  UrbanCart.renderFooter();

  const root = document.getElementById('product-detail-root');
  const params = new URLSearchParams(window.location.search);
  const id = Number(params.get('id'));

  if (!id) {
    root.innerHTML = '<div class="empty-state"><h3>Invalid Product</h3><p>No product ID provided.</p></div>';
    return;
  }

  try {
    const { product } = await UrbanCart.apiFetch(`/api/products/${id}`);
    document.title = `${product.name} — UrbanCart`;

    const stockHtml = product.stock <= 0
      ? '<span class="badge badge-cancelled">Out of Stock</span>'
      : product.stock <= 5
        ? `<span class="badge badge-pending">Low Stock: ${product.stock} left</span>`
        : `<span class="badge badge-delivered">In Stock (${product.stock} available)</span>`;

    root.innerHTML = `
      <div class="product-detail-grid">
        <div>
          <img class="detail-img" src="${UrbanCart.escapeHtml(product.image_url)}" alt="${UrbanCart.escapeHtml(product.name)}"
               onerror="this.src='/images/placeholder.svg'" />
        </div>
        <div style="display:flex;flex-direction:column;gap:14px;">
          <div class="product-category">${UrbanCart.escapeHtml(product.category_name || 'General')}</div>
          <h1 style="font-size:1.9rem;line-height:1.2;">${UrbanCart.escapeHtml(product.name)}</h1>
          <div style="display:flex;align-items:center;gap:14px;">
            <span class="price" style="font-size:1.75rem;">${UrbanCart.formatPrice(product.price)}</span>
            ${stockHtml}
          </div>
          <p style="color:var(--ink-muted);line-height:1.7;">${UrbanCart.escapeHtml(product.description)}</p>

          <div style="display:flex;align-items:center;gap:14px;margin-top:8px;flex-wrap:wrap;">
            <div class="qty-control">
              <button type="button" id="qty-minus">-</button>
              <input type="number" id="qty-input" value="1" min="1" max="${Math.max(1, product.stock)}" />
              <button type="button" id="qty-plus">+</button>
            </div>
            <button class="btn btn-primary" id="add-to-cart-btn" ${product.stock <= 0 ? 'disabled' : ''}>
              ${product.stock <= 0 ? 'Currently Out of Stock' : 'Add to Cart'}
            </button>
          </div>
        </div>
      </div>
    `;

    const qtyInput = document.getElementById('qty-input');
    document.getElementById('qty-minus').addEventListener('click', () => {
      qtyInput.value = Math.max(1, Number(qtyInput.value) - 1);
    });
    document.getElementById('qty-plus').addEventListener('click', () => {
      qtyInput.value = Math.min(Math.max(1, product.stock), Number(qtyInput.value) + 1);
    });
    document.getElementById('add-to-cart-btn').addEventListener('click', () => {
      const qty = Math.max(1, parseInt(qtyInput.value, 10) || 1);
      UrbanCart.addToCart(product.id, qty);
    });
  } catch (err) {
    root.innerHTML = `<div class="empty-state"><h3>Product Not Found</h3><p>${UrbanCart.escapeHtml(err.message)}</p></div>`;
  }
});
