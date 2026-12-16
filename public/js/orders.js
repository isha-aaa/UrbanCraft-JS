document.addEventListener('DOMContentLoaded', async () => {
  UrbanCart.renderNavbar('orders');
  UrbanCart.renderFooter();

  const root = document.getElementById('orders-root');
  if (!UrbanCart.getToken()) {
    window.location.href = '/auth.html?redirect=/orders.html';
    return;
  }

  try {
    const { orders } = await UrbanCart.apiFetch('/api/orders/my');

    if (!orders || orders.length === 0) {
      root.innerHTML = `
        <div class="card empty-state">
          <h3>No orders yet</h3>
          <p style="margin-bottom:18px;">When you place an order, you can track its status here.</p>
          <a href="/index.html" class="btn btn-primary">Start Shopping</a>
        </div>
      `;
      return;
    }

    root.innerHTML = orders.map((order) => `
      <div class="card" style="margin-bottom:20px;">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px;padding-bottom:14px;border-bottom:1px solid var(--border);margin-bottom:14px;">
          <div>
            <div style="font-weight:800;font-size:1.05rem;">Order ${UrbanCart.escapeHtml(order.order_number)}</div>
            <div style="font-size:0.84rem;color:var(--ink-muted);">Placed on ${UrbanCart.formatDate(order.created_at)}</div>
          </div>
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            ${UrbanCart.statusBadge(order.status)}
            <span style="font-size:0.86rem;color:var(--ink-muted);">
              ${UrbanCart.escapeHtml(order.payment_method || 'Cash on Delivery')}
            </span>
            ${UrbanCart.statusBadge(order.payment_status || 'Pending')}
            <strong style="font-size:1.1rem;">${UrbanCart.formatPrice(order.total_amount)}</strong>
          </div>
        </div>

        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th>Unit Price</th>
                <th>Qty</th>
                <th>Subtotal</th>
              </tr>
            </thead>
            <tbody>
              ${order.items.map((item) => `
                <tr>
                  <td>
                    <div style="display:flex;align-items:center;gap:10px;">
                      <img src="${UrbanCart.escapeHtml(item.image_url || '/images/placeholder.svg')}" alt=""
                           style="width:42px;height:36px;object-fit:cover;border-radius:6px;background:var(--surface-alt);"
                           onerror="this.src='/images/placeholder.svg'" />
                      <span>${UrbanCart.escapeHtml(item.product_name)}</span>
                    </div>
                  </td>
                  <td>${UrbanCart.formatPrice(item.unit_price)}</td>
                  <td>${item.quantity}</td>
                  <td><strong>${UrbanCart.formatPrice(item.subtotal)}</strong></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>

        <div style="margin-top:12px;font-size:0.86rem;color:var(--ink-muted);">
          <strong>Shipping to:</strong> ${UrbanCart.escapeHtml(order.shipping_name)} (${UrbanCart.escapeHtml(order.shipping_phone)}) &mdash; ${UrbanCart.escapeHtml(order.shipping_address)}
        </div>
      </div>
    `).join('');
  } catch (err) {
    root.innerHTML = `<div class="card empty-state"><h3>Failed to load orders</h3><p>${UrbanCart.escapeHtml(err.message)}</p></div>`;
  }
});
