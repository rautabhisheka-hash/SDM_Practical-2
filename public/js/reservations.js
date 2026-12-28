// Table Reservations page
document.addEventListener('DOMContentLoaded', async () => {
  const slots = ['12:00 PM', '1:00 PM', '2:00 PM', '6:30 PM', '7:30 PM', '8:00 PM', '8:30 PM', '9:30 PM'];
  const slotPicker = document.getElementById('slot-picker');
  const slotInput = document.getElementById('res-slot');
  const dateInput = document.getElementById('res-date');

  // Default to tomorrow
  const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];
  if (dateInput) {
    dateInput.min = new Date().toISOString().split('T')[0];
    dateInput.value = tomorrow;
  }

  function renderSlots() {
    slotPicker.innerHTML = slots.map((s) => {
      const active = slotInput.value === s;
      return `<button type="button" data-slot="${s}" class="rounded-full px-4 py-2 text-xs font-bold border transition-all ${
        active
          ? 'bg-brand-500 border-brand-500 text-white shadow-sm'
          : 'border-stone-300 dark:border-stone-700 bg-white dark:bg-surface-darkElevated text-stone-700 dark:text-stone-200 hover:border-brand-400'
      }">${s}</button>`;
    }).join('');
  }
  renderSlots();

  slotPicker.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-slot]');
    if (!btn) return;
    slotInput.value = btn.dataset.slot;
    renderSlots();
  });

  // Prefill from logged-in user
  try {
    const me = await THApi.get('/api/auth/me');
    document.getElementById('res-name').value = me.user.name || '';
    document.getElementById('res-email').value = me.user.email || '';
    document.getElementById('res-phone').value = me.user.phone || '';
    loadMyReservations();
  } catch {}

  async function loadMyReservations() {
    const card = document.getElementById('my-reservations-card');
    const list = document.getElementById('my-reservations-list');
    try {
      const data = await THApi.get('/api/reservations/mine');
      if (!data.reservations.length) return;
      card.classList.remove('hidden');
      list.innerHTML = data.reservations.map((r) => `
        <div class="rounded-2xl border border-stone-200 dark:border-stone-800 p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div class="flex items-center gap-2 mb-1">
              <span class="font-mono text-xs font-bold text-brand-600 dark:text-brand-400">${THApi.escapeHtml(r.booking_code)}</span>
              ${THUI.statusBadge(r.status)}
            </div>
            <p class="text-sm font-bold">${THApi.escapeHtml(r.date)} · ${THApi.escapeHtml(r.time_slot)} · ${r.guests} guests</p>
            <p class="text-xs text-stone-500">${THApi.escapeHtml(r.seating_preference)}${r.occasion ? ` · ${THApi.escapeHtml(r.occasion)}` : ''}</p>
          </div>
          ${!['Completed', 'Cancelled'].includes(r.status) ? `
            <button type="button" data-cancel-res="${r.id}" class="text-xs font-semibold text-red-600 hover:underline">Cancel</button>
          ` : ''}
        </div>
      `).join('');
    } catch {}
  }

  document.getElementById('my-reservations-list')?.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-cancel-res]');
    if (!btn) return;
    try {
      const res = await THApi.put(`/api/reservations/${btn.dataset.cancelRes}/cancel`);
      THUI.toast(res.message, 'info');
      loadMyReservations();
    } catch (err) {
      THUI.toast(err.message, 'error');
    }
  });

  document.getElementById('reservation-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target;
    const payload = {
      name: form.name.value.trim(),
      email: form.email.value.trim(),
      phone: form.phone.value.trim(),
      guests: Number(form.guests.value),
      date: form.date.value,
      time_slot: form.time_slot.value,
      seating_preference: form.seating_preference.value,
      occasion: form.occasion.value,
      special_requests: form.special_requests.value.trim()
    };
    try {
      const res = await THApi.post('/api/reservations', payload);
      THUI.toast(res.message);
      const box = document.getElementById('res-confirmation');
      box.classList.remove('hidden');
      box.innerHTML = `
        <h3 class="font-display text-xl font-bold text-emerald-800 dark:text-emerald-200">Booking Confirmed Request!</h3>
        <p class="text-sm text-emerald-900 dark:text-emerald-100 mt-1">
          Booking Code: <strong class="font-mono">${THApi.escapeHtml(res.reservation.booking_code)}</strong><br>
          ${THApi.escapeHtml(res.reservation.date)} at ${THApi.escapeHtml(res.reservation.time_slot)} for ${res.reservation.guests} guests (${THApi.escapeHtml(res.reservation.seating_preference)}).
        </p>
      `;
      form.special_requests.value = '';
      loadMyReservations();
    } catch (err) {
      THUI.toast(err.message, 'error');
    }
  });
});
