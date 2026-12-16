document.addEventListener('DOMContentLoaded', async () => {
  UrbanCart.renderNavbar('cart');
  UrbanCart.renderFooter();

  const root = document.getElementById('checkout-root');
  if (!UrbanCart.getToken()) {
    window.location.href = '/auth.html?redirect=/checkout.html';
    return;
  }

  try {
    const [cart, meRes] = await Promise.all([
      UrbanCart.apiFetch('/api/cart'),
      UrbanCart.apiFetch('/api/auth/me')
    ]);
    const user = meRes.user;

    if (!cart.items || cart.items.length === 0) {
      root.innerHTML = `
        <div class="card empty-state">
          <h3>Your cart is empty</h3>
          <p style="margin-bottom:18px;">Add products before proceeding to checkout.</p>
          <a href="/index.html" class="btn btn-primary">Browse Products</a>
        </div>
      `;
      return;
    }

    root.innerHTML = `
      <div class="two-col">
        <form class="card" id="checkout-form">
          <h2 style="font-size:1.2rem;margin-bottom:18px;">Shipping &amp; Payment Details</h2>
          <div class="form-row">
            <div class="form-group">
              <label for="shipping_name">Full Name *</label>
              <input class="input" id="shipping_name" name="shipping_name" required value="${UrbanCart.escapeHtml(user.full_name || '')}" />
            </div>
            <div class="form-group">
              <label for="shipping_phone">Phone Number *</label>
              <input class="input" id="shipping_phone" name="shipping_phone" required value="${UrbanCart.escapeHtml(user.phone || '')}" placeholder="+1-555-0100" />
            </div>
          </div>

          <div class="form-group">
            <label for="shipping_address">Delivery Address *</label>
            <textarea class="textarea" id="shipping_address" name="shipping_address" rows="3" required placeholder="Street, apartment, city, postal code">${UrbanCart.escapeHtml(user.address || '')}</textarea>
          </div>

          <div class="form-group">
            <label for="payment_method">Payment Method *</label>
            <select class="select" id="payment_method" name="payment_method">
              <option value="Cash on Delivery">Cash on Delivery (Pay upon delivery — Recorded as Pending)</option>
              <option value="Card">Debit / Credit Card (Recorded as Paid)</option>
              <option value="Mobile Banking">Mobile Banking (Recorded as Paid)</option>
            </select>
            <small style="color:var(--ink-muted);display:block;margin-top:6px;">
              Note: Payment method and status are recorded in UrbanCart without external gateway processing.
            </small>
          </div>

          <div class="form-group">
            <label for="notes">Order Notes (Optional)</label>
            <input class="input" id="notes" name="notes" placeholder="Any delivery instructions..." />
          </div>

          <button type="submit" class="btn btn-primary btn-block" id="place-order-btn">
            Place Order &mdash; ${UrbanCart.formatPrice(cart.total_amount)}
          </button>
        </form>

        <div class="card">
          <h2 style="font-size:1.2rem;margin-bottom:14px;">Order Summary</h2>
          <div style="margin-bottom:14px;">
            ${cart.items.map((item) => `
              <div style="display:flex;justify-content:space-between;gap:10px;padding:8px 0;border-bottom:1px solid var(--border);font-size:0.9rem;">
                <div>
                  <strong>${UrbanCart.escapeHtml(item.name)}</strong>
                  <div style="color:var(--ink-muted);font-size:0.82rem;">Qty: ${item.quantity} &times; ${UrbanCart.formatPrice(item.price)}</div>
                </div>
                <div style="font-weight:700;">${UrbanCart.formatPrice(item.subtotal)}</div>
              </div>
            `).join('')}
          </div>
          <div class="summary-row">
            <span>Subtotal (${cart.total_items} items)</span>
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
        </div>
      </div>
    `;

    const form = document.getElementById('checkout-form');
    const submitBtn = document.getElementById('place-order-btn');

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      submitBtn.disabled = true;
      submitBtn.textContent = 'Placing Order...';

      try {
        const payload = {
          shipping_name: form.shipping_name.value.trim(),
          shipping_phone: form.shipping_phone.value.trim(),
          shipping_address: form.shipping_address.value.trim(),
          payment_method: form.payment_method.value,
          notes: form.notes.value.trim()
        };

        const res = await UrbanCart.apiFetch('/api/orders', {
          method: 'POST',
          body: JSON.stringify(payload)
        });

        UrbanCart.updateCartBadge();
        UrbanCart.showToast('Order placed successfully!', 'success');

        root.innerHTML = `
          <div class="card empty-state" style="max-width:560px;margin:0 auto;">
            <div style="font-size:2.4rem;color:var(--success);margin-bottom:8px;">&#10003;</div>
            <h2>Thank you for your order!</h2>
            <p style="margin:10px 0 18px;">
              Order <strong>${UrbanCart.escapeHtml(res.order.order_number)}</strong> has been confirmed.
            </p>
            <div style="background:var(--surface-alt);border-radius:var(--radius-sm);padding:14px;margin-bottom:20px;text-align:left;font-size:0.9rem;">
              <div><strong>Total:</strong> ${UrbanCart.formatPrice(res.order.total_amount)}</div>
              <div><strong>Order Status:</strong> ${UrbanCart.statusBadge(res.order.status)}</div>
              <div style="margin-top:4px;"><strong>Payment:</strong> ${UrbanCart.escapeHtml(res.order.payment_method)} (${UrbanCart.statusBadge(res.order.payment_status)})</div>
            </div>
            <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap;">
              <a href="/orders.html" class="btn btn-primary">View My Orders</a>
              <a href="/index.html" class="btn btn-secondary">Continue Shopping</a>
            </div>
          </div>
        `;
      } catch (err) {
        UrbanCart.showToast(err.message, 'error');
        submitBtn.disabled = false;
        submitBtn.textContent = `Place Order — ${UrbanCart.formatPrice(cart.total_amount)}`;
      }
    });
  } catch (err) {
    root.innerHTML = `<div class="card empty-state"><h3>Error</h3><p>${UrbanCart.escapeHtml(err.message)}</p></div>`;
  }
});
