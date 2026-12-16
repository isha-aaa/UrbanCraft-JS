document.addEventListener('DOMContentLoaded', () => {
  UrbanCart.renderNavbar('cart');
  UrbanCart.renderFooter();

  const root = document.getElementById('cart-root');
  const clearBtn = document.getElementById('clear-cart-btn');

  if (!UrbanCart.getToken()) {
    root.innerHTML = `
      <div class="card empty-state">
        <h3>Sign in to view your cart</h3>
        <p style="margin-bottom:18px;">Please log in or create an account to manage your shopping cart.</p>
        <a href="/auth.html?redirect=/cart.html" class="btn btn-primary">Sign In / Register</a>
      </div>
    `;
    return;
  }

  async function loadCart() {
    try {
      const cart = await UrbanCart.apiFetch('/api/cart');
      const badge = document.getElementById('nav-cart-count');
      if (badge) badge.textContent = String(cart.total_items || 0);

      if (!cart.items || cart.items.length === 0) {
        clearBtn.style.display = 'none';
        root.innerHTML = `
          <div class="card empty-state">
            <h3>Your cart is empty</h3>
            <p style="margin-bottom:18px;">Looks like you haven't added any items yet.</p>
            <a href="/index.html" class="btn btn-primary">Continue Shopping</a>
          </div>
        `;
        return;
      }

      clearBtn.style.display = 'inline-flex';

      root.innerHTML = `
        <div class="two-col">
          <div class="card">
            ${cart.items.map((item) => `
              <div class="cart-item">
                <a href="/product.html?id=${item.product_id}">
                  <img src="${UrbanCart.escapeHtml(item.image_url)}" alt="${UrbanCart.escapeHtml(item.name)}"
                       onerror="this.src='/images/placeholder.svg'" />
                </a>
                <div>
                  <a href="/product.html?id=${item.product_id}" style="font-weight:700;display:block;margin-bottom:4px;">
                    ${UrbanCart.escapeHtml(item.name)}
                  </a>
                  <div style="font-size:0.86rem;color:var(--ink-muted);margin-bottom:10px;">
                    ${UrbanCart.formatPrice(item.price)} each &bull; ${item.stock} in stock
                  </div>
                  <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
                    <div class="qty-control">
                      <button type="button" class="qty-dec" data-id="${item.id}" data-qty="${item.quantity}">-</button>
                      <span>${item.quantity}</span>
                      <button type="button" class="qty-inc" data-id="${item.id}" data-qty="${item.quantity}" data-stock="${item.stock}">+</button>
                    </div>
                    <button class="btn btn-secondary btn-sm remove-btn" data-id="${item.id}">Remove</button>
                  </div>
                </div>
                <div style="font-weight:800;font-size:1.05rem;">
                  ${UrbanCart.formatPrice(item.subtotal)}
                </div>
              </div>
            `).join('')}
          </div>

          <div class="card">
            <h2 style="font-size:1.2rem;margin-bottom:14px;">Order Summary</h2>
            <div class="summary-row">
              <span>Items (${cart.total_items})</span>
              <span>${UrbanCart.formatPrice(cart.total_amount)}</span>
            </div>
            <div class="summary-row">
              <span>Shipping</span>
              <span style="color:var(--success);font-weight:600;">Free</span>
            </div>
            <div class="summary-row summary-total">
              <span>Total</span>
              <span>${UrbanCart.formatPrice(cart.total_amount)}</span>
            </div>
            <a href="/checkout.html" class="btn btn-primary btn-block" style="margin-top:18px;">
              Proceed to Checkout
            </a>
            <a href="/index.html" class="btn btn-secondary btn-block" style="margin-top:10px;">
              Continue Shopping
            </a>
          </div>
        </div>
      `;

      root.querySelectorAll('.qty-dec').forEach((btn) => {
        btn.addEventListener('click', () => updateQty(Number(btn.dataset.id), Number(btn.dataset.qty) - 1));
      });
      root.querySelectorAll('.qty-inc').forEach((btn) => {
        btn.addEventListener('click', () => {
          const next = Number(btn.dataset.qty) + 1;
          const stock = Number(btn.dataset.stock);
          if (next > stock) {
            UrbanCart.showToast(`Only ${stock} unit(s) available in stock.`, 'error');
            return;
          }
          updateQty(Number(btn.dataset.id), next);
        });
      });
      root.querySelectorAll('.remove-btn').forEach((btn) => {
        btn.addEventListener('click', () => removeItem(Number(btn.dataset.id)));
      });
    } catch (err) {
      root.innerHTML = `<div class="card empty-state"><h3>Error</h3><p>${UrbanCart.escapeHtml(err.message)}</p></div>`;
    }
  }

  async function updateQty(itemId, quantity) {
    try {
      await UrbanCart.apiFetch(`/api/cart/items/${itemId}`, {
        method: 'PUT',
        body: JSON.stringify({ quantity })
      });
      loadCart();
    } catch (err) {
      UrbanCart.showToast(err.message, 'error');
    }
  }

  async function removeItem(itemId) {
    try {
      await UrbanCart.apiFetch(`/api/cart/items/${itemId}`, { method: 'DELETE' });
      UrbanCart.showToast('Item removed from cart.', 'success');
      loadCart();
    } catch (err) {
      UrbanCart.showToast(err.message, 'error');
    }
  }

  clearBtn.addEventListener('click', async () => {
    if (!confirm('Clear all items from your cart?')) return;
    try {
      await UrbanCart.apiFetch('/api/cart', { method: 'DELETE' });
      UrbanCart.showToast('Cart cleared.', 'success');
      loadCart();
    } catch (err) {
      UrbanCart.showToast(err.message, 'error');
    }
  });

  loadCart();
});
