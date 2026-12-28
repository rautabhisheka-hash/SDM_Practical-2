// Taste Hub Admin Control Center
document.addEventListener('DOMContentLoaded', async () => {
  const gate = document.getElementById('admin-login-gate');
  const workspace = document.getElementById('admin-workspace');
  let categories = [];
  let foods = [];

  async function ensureAdmin() {
    try {
      const me = await THApi.get('/api/auth/me');
      if (me.user.role === 'admin') {
        gate.classList.add('hidden');
        workspace.classList.remove('hidden');
        loadAll();
        return;
      }
    } catch {}
    workspace.classList.add('hidden');
    gate.classList.remove('hidden');
  }

  document.getElementById('admin-login-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await THApi.post('/api/auth/login', {
        email: document.getElementById('adm-email').value.trim(),
        password: document.getElementById('adm-pass').value
      });
      if (res.user.role !== 'admin') {
        THUI.toast('This account does not have admin access.', 'error');
        return;
      }
      THApi.setSession(res.token, res.user);
      THUI.toast('Welcome to Admin Console!');
      THUI.refreshSessionUi();
      ensureAdmin();
    } catch (err) {
      THUI.toast(err.message, 'error');
    }
  });

  // Tabs
  let activeTab = 'dashboard';
  document.querySelectorAll('.atab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = btn.dataset.atab;
      document.querySelectorAll('.atab-btn').forEach((b) => {
        b.className = b.dataset.atab === activeTab
          ? 'atab-btn pill bg-brand-500 text-white px-5 py-2.5 text-xs shrink-0'
          : 'atab-btn pill bg-stone-200/70 dark:bg-stone-800 text-stone-700 dark:text-stone-300 px-5 py-2.5 text-xs shrink-0';
      });
      ['dashboard', 'foods', 'offers', 'orders', 'customers', 'reservations'].forEach((k) => {
        document.getElementById(`pane-${k}`).classList.toggle('hidden', k !== activeTab);
      });
      if (activeTab === 'dashboard') loadDashboard();
      if (activeTab === 'foods') loadFoods();
      if (activeTab === 'offers') loadOffers();
      if (activeTab === 'orders') loadOrders();
      if (activeTab === 'customers') loadCustomers();
      if (activeTab === 'reservations') loadReservations();
    });
  });

  document.getElementById('admin-refresh')?.addEventListener('click', loadAll);
  function loadAll() {
    loadDashboard();
    loadFoods();
    loadOffers();
    loadOrders();
    loadCustomers();
    loadReservations();
  }

  // Modal helpers
  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => document.getElementById(btn.dataset.closeModal)?.close());
  });

  // ================= 1. DASHBOARD =================
  async function loadDashboard() {
    try {
      const d = await THApi.get('/api/admin/dashboard');
      const k = d.kpis;
      document.getElementById('kpi-grid').innerHTML = [
        { label: 'Total Revenue', val: THApi.formatINR(k.totalRevenue), sub: `Avg order ${THApi.formatINR(k.avgOrderValue)}`, accent: 'text-brand-600 dark:text-brand-400', icon: '💰' },
        { label: 'Total Orders', val: k.totalOrders, sub: `${k.activeOrders} live · ${k.deliveredOrders} delivered`, accent: 'text-herb-600 dark:text-emerald-400', icon: '🛵' },
        { label: 'Customers', val: k.totalCustomers, sub: `${k.totalMenuItems} dishes live`, accent: 'text-blue-600 dark:text-blue-400', icon: '👥' },
        { label: 'Reservations', val: k.pendingReservations, sub: `pending · ${k.activeOffers} active offers`, accent: 'text-amber-600 dark:text-amber-400', icon: '🪑' }
      ].map((c) => `
        <div class="card p-5">
          <div class="flex items-center justify-between">
            <span class="text-xs font-bold uppercase tracking-wider text-stone-500">${c.label}</span>
            <span class="text-xl">${c.icon}</span>
          </div>
          <p class="font-display text-3xl font-bold mt-2 ${c.accent}">${c.val}</p>
          <p class="text-xs text-stone-500 mt-1">${c.sub}</p>
        </div>
      `).join('');

      // SVG Revenue Bar Chart
      const days = d.revenueByDay.length ? d.revenueByDay : [{ day: 'Today', revenue: 0, orders: 0 }];
      const maxRev = Math.max(100, ...days.map((x) => Number(x.revenue) || 0));
      document.getElementById('revenue-chart').innerHTML = `
        <div class="h-full flex items-end justify-around gap-3 pt-6 pb-2 border-b border-stone-200 dark:border-stone-800">
          ${days.map((row) => {
            const h = Math.max(10, Math.round((Number(row.revenue) / maxRev) * 180));
            return `
              <div class="flex flex-col items-center gap-2 flex-1 max-w-[76px] group">
                <span class="text-[11px] font-bold text-stone-700 dark:text-stone-300">${THApi.formatINR(row.revenue)}</span>
                <div class="w-full rounded-t-2xl bg-gradient-to-t from-brand-600 to-amber-400 transition-all duration-500 group-hover:opacity-85" style="height:${h}px" title="${row.orders} orders"></div>
                <span class="text-[11px] text-stone-500 font-medium">${String(row.day).slice(5)}</span>
              </div>
            `;
          }).join('')}
        </div>
      `;

      // Category Revenue bars
      const maxCat = Math.max(1, ...d.categoryRevenue.map((c) => Number(c.revenue) || 0));
      document.getElementById('category-bars').innerHTML = d.categoryRevenue.map((c) => {
        const w = Math.max(4, Math.round((Number(c.revenue) / maxCat) * 100));
        return `
          <div>
            <div class="flex justify-between text-xs font-semibold mb-1">
              <span>${THApi.escapeHtml(c.name)}</span>
              <span>${THApi.formatINR(c.revenue)} (${c.qty})</span>
            </div>
            <div class="h-2.5 rounded-full bg-stone-100 dark:bg-stone-800 overflow-hidden">
              <div class="h-full rounded-full bg-gradient-to-r from-brand-500 to-herb-500" style="width:${w}%"></div>
            </div>
          </div>
        `;
      }).join('');

      // Top Dishes
      document.getElementById('top-dishes').innerHTML = d.topDishes.map((dish, i) => `
        <div class="flex items-center gap-3 p-2.5 rounded-2xl hover:bg-stone-50 dark:hover:bg-surface-darkElevated">
          <span class="w-6 text-center font-bold text-xs text-stone-400">#${i + 1}</span>
          <img src="${THApi.escapeHtml(dish.image_url)}" alt="" class="h-11 w-11 rounded-xl object-cover">
          <div class="flex-1 min-w-0">
            <p class="font-bold text-sm truncate">${THApi.escapeHtml(dish.name)}</p>
            <p class="text-xs text-stone-500">${dish.units_sold} sold · ${Number(dish.rating_avg).toFixed(1)}★</p>
          </div>
          <span class="font-extrabold text-sm text-brand-600 dark:text-brand-400">${THApi.formatINR(dish.revenue)}</span>
        </div>
      `).join('');

      // Recent orders
      document.getElementById('dash-recent-orders').innerHTML = d.recentOrders.map((o) => `
        <div class="flex items-center justify-between gap-2 p-3 rounded-2xl bg-stone-50 dark:bg-surface-darkElevated text-xs">
          <div>
            <span class="font-mono font-bold text-brand-600 dark:text-brand-400">${o.order_number}</span>
            <p class="font-semibold text-stone-800 dark:text-stone-200">${THApi.escapeHtml(o.delivery_name)}</p>
          </div>
          <div class="text-right">
            ${THUI.statusBadge(o.status)}
            <p class="font-bold mt-1">${THApi.formatINR(o.total)}</p>
          </div>
        </div>
      `).join('');
    } catch (err) {
      THUI.toast(err.message, 'error');
    }
  }

  // ================= 2. FOODS & CATEGORIES =================
  async function loadFoods() {
    try {
      const [cRes, fRes] = await Promise.all([THApi.get('/api/admin/categories'), THApi.get('/api/admin/foods')]);
      categories = cRes.categories;
      foods = fRes.items;

      document.getElementById('admin-cat-pills').innerHTML = categories.map((c) => `
        <span class="pill bg-white dark:bg-surface-darkCard border border-stone-200 dark:border-stone-800 text-stone-700 dark:text-stone-200 py-1.5 px-3">
          ${THApi.escapeHtml(c.name)} <span class="text-stone-400">(${c.item_count})</span>
        </span>
      `).join('');

      const catSel = document.getElementById('ff-cat');
      catSel.innerHTML = categories.map((c) => `<option value="${c.id}">${THApi.escapeHtml(c.name)}</option>`).join('');

      document.getElementById('admin-foods-tbody').innerHTML = foods.map((f) => `
        <tr class="hover:bg-stone-50/70 dark:hover:bg-surface-darkElevated/50">
          <td class="px-5 py-3.5">
            <div class="flex items-center gap-3">
              <img src="${THApi.escapeHtml(f.image_url)}" alt="" class="h-12 w-12 rounded-xl object-cover shrink-0">
              <div>
                <p class="font-bold text-stone-900 dark:text-stone-100">${THApi.escapeHtml(f.name)}</p>
                <p class="text-xs text-stone-500">${f.rating_avg.toFixed(1)}★ · ${f.prep_time_mins}m ${f.is_featured ? '· ⭐ Featured' : ''}</p>
              </div>
            </div>
          </td>
          <td class="px-4 py-3.5 text-xs font-semibold">${THApi.escapeHtml(f.category_name)}</td>
          <td class="px-4 py-3.5 font-bold">${THApi.formatINR(f.price)}${f.compare_price ? `<span class="block text-[11px] text-stone-400 line-through font-normal">${THApi.formatINR(f.compare_price)}</span>` : ''}</td>
          <td class="px-4 py-3.5 text-xs">${f.is_veg ? '🟢 Veg' : '🔴 Non-Veg'} · ${THApi.escapeHtml(f.spice_level)}</td>
          <td class="px-4 py-3.5">${f.is_available ? '<span class="pill bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">Active</span>' : '<span class="pill bg-stone-200 text-stone-600">Hidden</span>'}</td>
          <td class="px-5 py-3.5 text-right whitespace-nowrap space-x-2">
            <button type="button" data-edit-food="${f.id}" class="text-xs font-bold text-brand-600 hover:underline">Edit</button>
            <button type="button" data-del-food="${f.id}" class="text-xs font-bold text-red-600 hover:underline">Delete</button>
          </td>
        </tr>
      `).join('');
    } catch (err) {
      THUI.toast(err.message, 'error');
    }
  }

  const foodModal = document.getElementById('food-modal');
  document.getElementById('open-food-modal')?.addEventListener('click', () => {
    document.getElementById('food-modal-title').textContent = 'Add Food Item';
    document.getElementById('food-form').reset();
    document.getElementById('ff-id').value = '';
    document.getElementById('ff-available').checked = true;
    foodModal.showModal();
  });

  document.getElementById('ff-img-preset')?.addEventListener('change', (e) => {
    if (e.target.value) document.getElementById('ff-img').value = e.target.value;
  });

  document.getElementById('admin-foods-tbody')?.addEventListener('click', async (e) => {
    const editBtn = e.target.closest('[data-edit-food]');
    if (editBtn) {
      const f = foods.find((x) => x.id === Number(editBtn.dataset.editFood));
      if (!f) return;
      document.getElementById('food-modal-title').textContent = 'Edit Food Item';
      document.getElementById('ff-id').value = f.id;
      document.getElementById('ff-name').value = f.name;
      document.getElementById('ff-cat').value = f.category_id;
      document.getElementById('ff-price').value = f.price;
      document.getElementById('ff-compare').value = f.compare_price || '';
      document.getElementById('ff-prep').value = f.prep_time_mins;
      document.getElementById('ff-img').value = f.image_url;
      document.getElementById('ff-desc').value = f.description;
      document.getElementById('ff-veg').value = f.is_veg ? '1' : '0';
      document.getElementById('ff-spice').value = f.spice_level || 'Mild';
      document.getElementById('ff-cal').value = f.calories || 0;
      document.getElementById('ff-featured').checked = Boolean(f.is_featured);
      document.getElementById('ff-available').checked = Boolean(f.is_available);
      foodModal.showModal();
      return;
    }
    const delBtn = e.target.closest('[data-del-food]');
    if (delBtn && confirm('Delete this dish permanently?')) {
      try {
        const res = await THApi.del(`/api/admin/foods/${delBtn.dataset.delFood}`);
        THUI.toast(res.message, 'info');
        loadFoods();
      } catch (err) { THUI.toast(err.message, 'error'); }
    }
  });

  document.getElementById('food-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('ff-id').value;
    const payload = {
      name: document.getElementById('ff-name').value.trim(),
      category_id: Number(document.getElementById('ff-cat').value),
      price: Number(document.getElementById('ff-price').value),
      compare_price: document.getElementById('ff-compare').value ? Number(document.getElementById('ff-compare').value) : '',
      prep_time_mins: Number(document.getElementById('ff-prep').value),
      image_url: document.getElementById('ff-img').value.trim(),
      description: document.getElementById('ff-desc').value.trim(),
      is_veg: document.getElementById('ff-veg').value === '1',
      spice_level: document.getElementById('ff-spice').value,
      calories: Number(document.getElementById('ff-cal').value),
      is_featured: document.getElementById('ff-featured').checked,
      is_available: document.getElementById('ff-available').checked
    };
    try {
      const res = id ? await THApi.put(`/api/admin/foods/${id}`, payload) : await THApi.post('/api/admin/foods', payload);
      THUI.toast(res.message);
      foodModal.close();
      loadFoods();
      loadDashboard();
    } catch (err) { THUI.toast(err.message, 'error'); }
  });

  // Categories Modal
  const catModal = document.getElementById('cat-modal');
  document.getElementById('open-cat-modal')?.addEventListener('click', () => catModal.showModal());
  document.getElementById('cat-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await THApi.post('/api/admin/categories', {
        name: document.getElementById('cf-name').value.trim(),
        description: document.getElementById('cf-desc').value.trim(),
        image_url: document.getElementById('cf-img').value.trim()
      });
      THUI.toast(res.message);
      e.target.reset();
      catModal.close();
      loadFoods();
    } catch (err) { THUI.toast(err.message, 'error'); }
  });

  // ================= 3. OFFERS =================
  async function loadOffers() {
    const res = await THApi.get('/api/admin/offers');
    document.getElementById('admin-offers-grid').innerHTML = res.offers.map((o) => `
      <div class="card p-5 space-y-2.5">
        <div class="flex items-center justify-between">
          <span class="font-mono text-sm font-extrabold text-brand-600 dark:text-brand-400">${THApi.escapeHtml(o.code)}</span>
          <span class="pill ${o.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-200 text-stone-600'}">${o.is_active ? 'Active' : 'Paused'}</span>
        </div>
        <h3 class="font-display font-bold text-lg">${THApi.escapeHtml(o.title)}</h3>
        <p class="text-xs text-stone-500">${o.discount_type === 'percent' ? `${o.discount_value}% off` : `₹${o.discount_value} flat off`} · Min ${THApi.formatINR(o.min_order)} · Used ${o.used_count}×</p>
        <div class="flex gap-3 pt-2 border-t border-stone-100 dark:border-stone-800">
          <button type="button" data-toggle-offer="${o.id}" data-active="${o.is_active ? 0 : 1}" class="text-xs font-bold text-brand-600 hover:underline">${o.is_active ? 'Pause' : 'Activate'}</button>
          <button type="button" data-del-offer="${o.id}" class="text-xs font-bold text-red-600 hover:underline">Delete</button>
        </div>
      </div>
    `).join('');
  }

  const offerModal = document.getElementById('offer-modal');
  document.getElementById('open-offer-modal')?.addEventListener('click', () => offerModal.showModal());
  document.getElementById('offer-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await THApi.post('/api/admin/offers', {
        code: document.getElementById('of-code').value.trim(),
        title: document.getElementById('of-title').value.trim(),
        description: document.getElementById('of-desc').value.trim(),
        discount_type: document.getElementById('of-type').value,
        discount_value: Number(document.getElementById('of-value').value),
        min_order: Number(document.getElementById('of-min').value),
        max_discount: document.getElementById('of-max').value ? Number(document.getElementById('of-max').value) : null,
        valid_until: document.getElementById('of-valid').value || null
      });
      THUI.toast(res.message);
      e.target.reset();
      offerModal.close();
      loadOffers();
    } catch (err) { THUI.toast(err.message, 'error'); }
  });

  document.getElementById('admin-offers-grid')?.addEventListener('click', async (e) => {
    const tBtn = e.target.closest('[data-toggle-offer]');
    if (tBtn) {
      await THApi.put(`/api/admin/offers/${tBtn.dataset.toggleOffer}`, { is_active: tBtn.dataset.active === '1' });
      loadOffers();
      return;
    }
    const dBtn = e.target.closest('[data-del-offer]');
    if (dBtn && confirm('Delete this offer?')) {
      await THApi.del(`/api/admin/offers/${dBtn.dataset.delOffer}`);
      loadOffers();
    }
  });

  // ================= 4. ORDERS =================
  async function loadOrders() {
    const filter = document.getElementById('admin-order-filter').value;
    const res = await THApi.get(`/api/admin/orders?status=${encodeURIComponent(filter)}`);
    const statuses = ['Placed', 'Confirmed', 'Preparing', 'Out for Delivery', 'Delivered', 'Cancelled'];
    document.getElementById('admin-orders-tbody').innerHTML = res.orders.map((o) => `
      <tr>
        <td class="px-5 py-3.5">
          <span class="font-mono font-bold text-xs text-brand-600 dark:text-brand-400">${o.order_number}</span>
          <p class="text-[11px] text-stone-500">${new Date(o.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</p>
        </td>
        <td class="px-4 py-3.5 text-xs"><p class="font-bold">${THApi.escapeHtml(o.delivery_name)}</p><p class="text-stone-500">${THApi.escapeHtml(o.delivery_phone)}</p></td>
        <td class="px-4 py-3.5 text-xs max-w-[200px]">${o.items.map((it) => `${it.quantity}× ${THApi.escapeHtml(it.name)}`).join(', ')}</td>
        <td class="px-4 py-3.5 text-xs"><p class="font-extrabold">${THApi.formatINR(o.total)}</p><p class="text-stone-500">${o.payment_method.toUpperCase()} · ${o.payment_status}</p></td>
        <td class="px-4 py-3.5">${THUI.statusBadge(o.status)}</td>
        <td class="px-5 py-3.5 text-right">
          <select data-order-status="${o.id}" class="input-field py-1.5 px-3 text-xs w-auto rounded-full">
            ${statuses.map((s) => `<option value="${s}" ${s === o.status ? 'selected' : ''}>${s}</option>`).join('')}
          </select>
        </td>
      </tr>
    `).join('') || '<tr><td colspan="6" class="p-8 text-center text-stone-500">No orders found.</td></tr>';
  }
  document.getElementById('admin-order-filter')?.addEventListener('change', loadOrders);
  document.getElementById('admin-orders-tbody')?.addEventListener('change', async (e) => {
    const sel = e.target.closest('[data-order-status]');
    if (!sel) return;
    try {
      const res = await THApi.put(`/api/admin/orders/${sel.dataset.orderStatus}/status`, { status: sel.value });
      THUI.toast(res.message);
      loadOrders();
      loadDashboard();
    } catch (err) { THUI.toast(err.message, 'error'); }
  });

  // ================= 5. CUSTOMERS =================
  async function loadCustomers() {
    const res = await THApi.get('/api/admin/customers');
    document.getElementById('admin-customers-tbody').innerHTML = res.customers.map((c) => `
      <tr>
        <td class="px-5 py-3.5"><p class="font-bold">${THApi.escapeHtml(c.name)}</p><p class="text-xs text-stone-500">${THApi.escapeHtml(c.email)}</p></td>
        <td class="px-4 py-3.5 text-xs">${THApi.escapeHtml(c.phone || '—')}<br><span class="text-stone-500">${THApi.escapeHtml(c.city || '')}</span></td>
        <td class="px-4 py-3.5 font-bold">${c.order_count}</td>
        <td class="px-4 py-3.5 font-bold text-brand-600 dark:text-brand-400">${THApi.formatINR(c.total_spent)}</td>
        <td class="px-4 py-3.5">${c.is_verified ? '<span class="pill bg-emerald-100 text-emerald-800">Verified</span>' : '<span class="pill bg-amber-100 text-amber-800">Pending</span>'}</td>
        <td class="px-5 py-3.5 text-right">
          <button type="button" data-toggle-cust="${c.id}" class="text-xs font-bold ${c.is_active ? 'text-red-600' : 'text-herb-600'} hover:underline">${c.is_active ? 'Suspend' : 'Activate'}</button>
        </td>
      </tr>
    `).join('');
  }
  document.getElementById('admin-customers-tbody')?.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-toggle-cust]');
    if (!btn) return;
    const res = await THApi.put(`/api/admin/customers/${btn.dataset.toggleCust}/toggle`);
    THUI.toast(res.message, 'info');
    loadCustomers();
  });

  // ================= 6. RESERVATIONS =================
  async function loadReservations() {
    const res = await THApi.get('/api/admin/reservations');
    const statuses = ['Pending', 'Confirmed', 'Seated', 'Completed', 'Cancelled'];
    document.getElementById('admin-res-tbody').innerHTML = res.reservations.map((r) => `
      <tr>
        <td class="px-5 py-3.5 font-mono text-xs font-bold text-brand-600 dark:text-brand-400">${THApi.escapeHtml(r.booking_code)}</td>
        <td class="px-4 py-3.5 text-xs"><p class="font-bold">${THApi.escapeHtml(r.name)}</p><p class="text-stone-500">${THApi.escapeHtml(r.phone)}</p></td>
        <td class="px-4 py-3.5 text-xs font-semibold">${THApi.escapeHtml(r.date)}<br>${THApi.escapeHtml(r.time_slot)}</td>
        <td class="px-4 py-3.5 text-xs">${r.guests} guests · ${THApi.escapeHtml(r.seating_preference)}</td>
        <td class="px-4 py-3.5">${THUI.statusBadge(r.status)}</td>
        <td class="px-5 py-3.5 text-right">
          <select data-res-status="${r.id}" class="input-field py-1.5 px-3 text-xs w-auto rounded-full">
            ${statuses.map((s) => `<option value="${s}" ${s === r.status ? 'selected' : ''}>${s}</option>`).join('')}
          </select>
        </td>
      </tr>
    `).join('') || '<tr><td colspan="6" class="p-8 text-center text-stone-500">No reservations yet.</td></tr>';
  }
  document.getElementById('admin-res-tbody')?.addEventListener('change', async (e) => {
    const sel = e.target.closest('[data-res-status]');
    if (!sel) return;
    const res = await THApi.put(`/api/admin/reservations/${sel.dataset.resStatus}/status`, { status: sel.value });
    THUI.toast(res.message);
    loadReservations();
    loadDashboard();
  });

  ensureAdmin();
});
