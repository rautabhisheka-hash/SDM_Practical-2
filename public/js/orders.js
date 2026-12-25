// Order History & Live Tracking Stepper with Auto-Polling
document.addEventListener('DOMContentLoaded', () => {
  const container = document.getElementById('orders-container');
  const STEPS = ['Placed', 'Confirmed', 'Preparing', 'Out for Delivery', 'Delivered'];
  const STEP_ICONS = ['📝', '✅', '👨‍🍳', '🛵', '🎉'];

  function renderTracker(status) {
    if (status === 'Cancelled') {
      return `<div class="rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 p-4 text-sm font-semibold text-red-700 dark:text-red-300">This order was cancelled.</div>`;
    }
    const activeIdx = STEPS.indexOf(status);
    const pct = activeIdx >= 0 ? (activeIdx / (STEPS.length - 1)) * 100 : 0;

    return `
      <div class="relative pt-2 pb-1">
        <div class="hidden sm:block absolute top-7 left-[8%] right-[8%] h-1.5 rounded-full bg-stone-200 dark:bg-stone-800 overflow-hidden">
          <div class="h-full bg-gradient-to-r from-brand-500 to-herb-500 transition-all duration-700" style="width:${pct}%"></div>
        </div>
        <div class="relative grid grid-cols-5 gap-1">
          ${STEPS.map((step, i) => {
            const done = i <= activeIdx;
            const current = i === activeIdx && status !== 'Delivered';
            return `
              <div class="flex flex-col items-center text-center gap-1.5">
                <span class="flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-full text-sm sm:text-base transition-all ${
                  done ? 'bg-brand-500 text-white shadow-glow' : 'bg-stone-200 dark:bg-stone-800 text-stone-400'
                } ${current ? 'animate-beacon ring-4 ring-brand-200 dark:ring-brand-900/50' : ''}">${STEP_ICONS[i]}</span>
                <span class="text-[10px] sm:text-xs font-bold leading-tight ${done ? 'text-stone-900 dark:text-stone-100' : 'text-stone-400'}">${step}</span>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  async function loadOrders() {
    try {
      const data = await THApi.get('/api/orders');
      if (!data.orders.length) {
        container.innerHTML = `
          <div class="card p-14 text-center max-w-lg mx-auto">
            <p class="text-5xl mb-3">📦</p>
            <h2 class="font-display text-2xl font-bold mb-2">No orders yet</h2>
            <p class="text-sm text-stone-500 mb-6">When you place an order, watch its live kitchen &amp; delivery journey right here.</p>
            <a href="/menu" class="btn-primary">Order Your First Meal</a>
          </div>
        `;
        return;
      }

      container.innerHTML = data.orders.map((o) => `
        <article class="card p-5 sm:p-7 space-y-5">
          <div class="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-stone-100 dark:border-stone-800">
            <div>
              <div class="flex flex-wrap items-center gap-2">
                <span class="font-mono text-sm font-extrabold text-brand-600 dark:text-brand-400">${THApi.escapeHtml(o.order_number)}</span>
                ${THUI.statusBadge(o.status)}
                ${THUI.statusBadge(o.payment_status)}
              </div>
              <p class="text-xs text-stone-500 mt-1">
                ${new Date(o.created_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                · ${o.payment_method === 'online' ? 'Online Payment' : 'Cash on Delivery'}
                ${o.payment_ref ? ` (${THApi.escapeHtml(o.payment_ref)})` : ''}
              </p>
            </div>
            <div class="text-right">
              <p class="text-2xl font-extrabold text-stone-900 dark:text-stone-50">${THApi.formatINR(o.total)}</p>
              ${o.status !== 'Delivered' && o.status !== 'Cancelled' ? `<p class="text-xs font-semibold text-herb-600 dark:text-emerald-400">Est. ${o.estimated_mins} mins</p>` : ''}
            </div>
          </div>

          ${renderTracker(o.status)}

          <div class="grid gap-4 md:grid-cols-2 pt-2">
            <div class="space-y-2">
              <p class="text-xs font-bold uppercase tracking-wider text-stone-500">Items</p>
              ${o.items.map((it) => `
                <div class="flex items-center justify-between text-sm">
                  <span class="flex items-center gap-2">
                    <span class="font-bold text-brand-600 dark:text-brand-400">${it.quantity}×</span>
                    <span>${THApi.escapeHtml(it.name)}</span>
                  </span>
                  <span class="font-semibold">${THApi.formatINR(it.price * it.quantity)}</span>
                </div>
              `).join('')}
              ${o.discount > 0 ? `<div class="flex justify-between text-xs text-herb-600 dark:text-emerald-400 font-semibold pt-1"><span>Coupon ${THApi.escapeHtml(o.coupon_code || '')}</span><span>−${THApi.formatINR(o.discount)}</span></div>` : ''}
            </div>

            <div class="rounded-2xl bg-stone-50 dark:bg-surface-darkElevated p-4 text-xs space-y-1.5">
              <p class="font-bold uppercase tracking-wider text-stone-500">Delivery To</p>
              <p class="font-bold text-sm text-stone-900 dark:text-stone-100">${THApi.escapeHtml(o.delivery_name)} · ${THApi.escapeHtml(o.delivery_phone)}</p>
              <p class="text-stone-600 dark:text-stone-400">${THApi.escapeHtml(o.delivery_address)}${o.delivery_city ? `, ${THApi.escapeHtml(o.delivery_city)}` : ''} ${THApi.escapeHtml(o.delivery_pincode || '')}</p>
              ${['Placed', 'Confirmed'].includes(o.status) ? `
                <button type="button" data-cancel-order="${THApi.escapeHtml(o.order_number)}" class="mt-2 inline-block text-xs font-bold text-red-600 hover:underline">Cancel Order</button>
              ` : ''}
            </div>
          </div>
        </article>
      `).join('');
    } catch (err) {
      if (err.status === 401) {
        container.innerHTML = `
          <div class="card p-12 text-center max-w-md mx-auto">
            <h2 class="font-display text-2xl font-bold mb-2">Sign in to track your orders</h2>
            <a href="/login?next=/orders" class="btn-primary mt-3">Sign In</a>
          </div>
        `;
      } else {
        THUI.toast(err.message, 'error');
      }
    }
  }

  container.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-cancel-order]');
    if (!btn) return;
    if (!confirm(`Cancel order ${btn.dataset.cancelOrder}?`)) return;
    try {
      const res = await THApi.put(`/api/orders/${encodeURIComponent(btn.dataset.cancelOrder)}/cancel`);
      THUI.toast(res.message, 'info');
      loadOrders();
    } catch (err) {
      THUI.toast(err.message, 'error');
    }
  });

  loadOrders();
  // Live polling every 12 seconds so admin status updates reflect automatically
  setInterval(loadOrders, 12000);
});
