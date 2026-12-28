// Cart, Coupon Validation, Checkout & Online Payment Modal
document.addEventListener('DOMContentLoaded', async () => {
  const authPrompt = document.getElementById('cart-auth-prompt');
  const emptyEl = document.getElementById('cart-empty');
  const layoutEl = document.getElementById('cart-layout');
  const itemsHost = document.getElementById('cart-items');
  const breakdownEl = document.getElementById('price-breakdown');
  const couponInput = document.getElementById('coupon-input');
  const couponMsg = document.getElementById('coupon-msg');
  const payModal = document.getElementById('payment-modal');

  let appliedCoupon = '';
  let currentCart = null;

  function renderPricing(p) {
    breakdownEl.innerHTML = `
      <div class="flex justify-between"><span class="text-stone-500">Item Subtotal</span><span class="font-semibold">${THApi.formatINR(p.subtotal)}</span></div>
      ${p.discount > 0 ? `<div class="flex justify-between text-herb-600 dark:text-emerald-400"><span>Discount (${THApi.escapeHtml(p.couponCode)})</span><span class="font-bold">−${THApi.formatINR(p.discount)}</span></div>` : ''}
      <div class="flex justify-between"><span class="text-stone-500">Delivery Fee ${p.deliveryFee === 0 ? '<span class="pill bg-herb-50 text-herb-700 dark:bg-emerald-900/40 dark:text-emerald-300 text-[10px] ml-1">FREE</span>' : ''}</span><span class="font-semibold">${p.deliveryFee === 0 ? '₹0' : THApi.formatINR(p.deliveryFee)}</span></div>
      <div class="flex justify-between"><span class="text-stone-500">Taxes &amp; GST (5%)</span><span class="font-semibold">${THApi.formatINR(p.tax)}</span></div>
      ${p.subtotal > 0 && p.deliveryFee > 0 ? `<p class="text-[11px] text-brand-600 dark:text-brand-400 bg-brand-50 dark:bg-brand-900/20 rounded-xl px-3 py-2">Add ${THApi.formatINR(Math.ceil(p.freeDeliveryThreshold - (p.subtotal - p.discount)))} more to unlock FREE delivery!</p>` : ''}
      <div class="flex justify-between text-lg font-extrabold pt-3 border-t border-stone-200 dark:border-stone-800">
        <span>Total Payable</span>
        <span class="text-brand-600 dark:text-brand-400">${THApi.formatINR(p.total)}</span>
      </div>
    `;
  }

  function renderCart(data) {
    currentCart = data;
    THUI.updateCartBadge(data.count);
    if (!data.items.length) {
      layoutEl.classList.add('hidden');
      emptyEl.classList.remove('hidden');
      return;
    }
    emptyEl.classList.add('hidden');
    layoutEl.classList.remove('hidden');

    itemsHost.innerHTML = data.items.map((it) => `
      <div class="py-4 flex items-center gap-4">
        <a href="/food/${encodeURIComponent(it.slug)}" class="shrink-0">
          <img src="${THApi.escapeHtml(it.image_url)}" alt="${THApi.escapeHtml(it.name)}" class="h-20 w-20 rounded-2xl object-cover">
        </a>
        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-2">
            <span class="${it.is_veg ? 'badge-veg' : 'badge-nonveg'} scale-75"></span>
            <a href="/food/${encodeURIComponent(it.slug)}" class="font-display font-bold truncate hover:text-brand-500">${THApi.escapeHtml(it.name)}</a>
          </div>
          <p class="text-xs text-stone-500 mt-0.5">${THApi.formatINR(it.price)} each${it.notes ? ` · "${THApi.escapeHtml(it.notes)}"` : ''}</p>
          <div class="mt-2.5 flex items-center gap-3">
            <div class="inline-flex items-center rounded-full border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-surface-darkElevated">
              <button type="button" data-qty-id="${it.food_id}" data-qty-val="${it.quantity - 1}" class="h-8 w-8 rounded-full hover:bg-stone-200 dark:hover:bg-stone-700 font-bold">−</button>
              <span class="w-8 text-center text-sm font-bold">${it.quantity}</span>
              <button type="button" data-qty-id="${it.food_id}" data-qty-val="${it.quantity + 1}" class="h-8 w-8 rounded-full hover:bg-stone-200 dark:hover:bg-stone-700 font-bold">+</button>
            </div>
            <button type="button" data-del-id="${it.food_id}" class="text-xs font-semibold text-red-500 hover:underline">Remove</button>
          </div>
        </div>
        <div class="text-right shrink-0">
          <p class="font-extrabold text-stone-900 dark:text-stone-50">${THApi.formatINR(it.price * it.quantity)}</p>
        </div>
      </div>
    `).join('');

    renderPricing(data.pricing);
  }

  async function loadCart() {
    try {
      const me = await THApi.get('/api/auth/me');
      document.getElementById('co-name').value ||= me.user.name || '';
      document.getElementById('co-phone').value ||= me.user.phone || '';
      document.getElementById('co-address').value ||= me.user.address || '';
      document.getElementById('co-city').value ||= me.user.city || '';
      document.getElementById('co-pin').value ||= me.user.pincode || '';
    } catch {
      authPrompt.classList.remove('hidden');
      return;
    }

    try {
      const qs = appliedCoupon ? `?coupon=${encodeURIComponent(appliedCoupon)}` : '';
      const data = await THApi.get(`/api/cart${qs}`);
      renderCart(data);
    } catch (err) {
      THUI.toast(err.message, 'error');
    }
  }

  itemsHost?.addEventListener('click', async (e) => {
    const qtyBtn = e.target.closest('[data-qty-id]');
    if (qtyBtn) {
      const foodId = qtyBtn.dataset.qtyId;
      const val = Number(qtyBtn.dataset.qtyVal);
      const data = await THApi.put(`/api/cart/items/${foodId}`, { quantity: val, coupon: appliedCoupon });
      renderCart(data);
      return;
    }
    const delBtn = e.target.closest('[data-del-id]');
    if (delBtn) {
      const data = await THApi.del(`/api/cart/items/${delBtn.dataset.delId}`);
      renderCart(data);
      THUI.toast('Item removed.', 'info');
    }
  });

  document.getElementById('clear-cart-btn')?.addEventListener('click', async () => {
    const data = await THApi.del('/api/cart');
    appliedCoupon = '';
    renderCart(data);
    THUI.toast('Cart cleared.', 'info');
  });

  // Payment method card highlight
  document.querySelectorAll('input[name="payment_method"]').forEach((radio) => {
    radio.addEventListener('change', () => {
      document.querySelectorAll('[data-pay-card]').forEach((card) => {
        const active = card.dataset.payCard === radio.value;
        card.className = `flex items-start gap-3 rounded-2xl border-2 p-4 cursor-pointer transition-all ${
          active ? 'border-brand-500 bg-brand-50/60 dark:bg-brand-900/20' : 'border-stone-200 dark:border-stone-700'
        }`;
      });
    });
  });

  // Apply coupon
  document.getElementById('apply-coupon-btn')?.addEventListener('click', async () => {
    const code = couponInput.value.trim().toUpperCase();
    couponMsg.classList.remove('hidden', 'text-red-500', 'text-herb-600');
    try {
      const res = await THApi.post('/api/cart/apply-coupon', { code });
      appliedCoupon = code;
      couponMsg.textContent = res.message;
      couponMsg.classList.add('text-herb-600', 'dark:text-emerald-400');
      renderCart(res);
      THUI.toast(res.message);
    } catch (err) {
      appliedCoupon = '';
      couponMsg.textContent = err.message;
      couponMsg.classList.add('text-red-500');
      THUI.toast(err.message, 'error');
    }
  });

  // Submit Order helper
  async function submitOrder(paymentRef = null) {
    const method = document.querySelector('input[name="payment_method"]:checked')?.value || 'cod';
    const payload = {
      delivery_name: document.getElementById('co-name').value.trim(),
      delivery_phone: document.getElementById('co-phone').value.trim(),
      delivery_address: document.getElementById('co-address').value.trim(),
      delivery_city: document.getElementById('co-city').value.trim(),
      delivery_pincode: document.getElementById('co-pin').value.trim(),
      special_instructions: document.getElementById('co-notes').value.trim(),
      payment_method: method,
      payment_ref: paymentRef,
      coupon_code: appliedCoupon
    };
    const res = await THApi.post('/api/orders', payload);
    THUI.updateCartBadge(0);
    THUI.toast(res.message);
    setTimeout(() => { window.location.href = `/orders?track=${encodeURIComponent(res.order.order_number)}`; }, 550);
  }

  document.getElementById('place-order-btn')?.addEventListener('click', async () => {
    const form = document.getElementById('checkout-form');
    if (!form.reportValidity()) return;
    const method = document.querySelector('input[name="payment_method"]:checked')?.value || 'cod';
    if (method === 'online') {
      document.getElementById('pay-amount').textContent = THApi.formatINR(currentCart?.pricing?.total || 0);
      payModal.showModal();
    } else {
      try {
        await submitOrder();
      } catch (err) {
        THUI.toast(err.message, 'error');
      }
    }
  });

  // Online Payment Modal controls
  document.getElementById('pay-close')?.addEventListener('click', () => payModal.close());
  document.querySelectorAll('.pay-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      const target = tab.dataset.payTab;
      document.querySelectorAll('.pay-tab').forEach((t) => {
        t.className = t.dataset.payTab === target
          ? 'pay-tab rounded-xl border-2 border-brand-500 bg-brand-50 dark:bg-brand-900/30 py-2.5 text-xs font-bold'
          : 'pay-tab rounded-xl border border-stone-200 dark:border-stone-700 py-2.5 text-xs font-bold';
      });
      ['upi', 'card', 'net'].forEach((k) => {
        document.getElementById(`pay-pane-${k}`).classList.toggle('hidden', k !== target);
      });
    });
  });

  document.getElementById('pay-confirm-btn')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    btn.textContent = 'Processing Payment...';
    await new Promise((r) => setTimeout(r, 850));
    try {
      const ref = `PAY_${Date.now().toString(36).toUpperCase()}`;
      payModal.close();
      await submitOrder(ref);
    } catch (err) {
      btn.disabled = false;
      btn.textContent = 'Pay Securely & Confirm Order';
      THUI.toast(err.message, 'error');
    }
  });

  loadCart();
});
