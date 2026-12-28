// Offers & Coupons page
document.addEventListener('DOMContentLoaded', async () => {
  const host = document.getElementById('offers-grid');
  try {
    const res = await THApi.get('/api/offers');
    if (!res.offers.length) {
      host.innerHTML = `<div class="col-span-2 card p-12 text-center text-stone-500">No active promotions right now — check back soon!</div>`;
      return;
    }
    host.innerHTML = res.offers.map((o) => {
      const badge = o.discount_type === 'percent' ? `${o.discount_value}% OFF` : `₹${o.discount_value} OFF`;
      return `
        <article class="card card-hover p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5 border-dashed border-2 border-brand-200 dark:border-brand-800/70 reveal">
          <div class="space-y-2 flex-1">
            <div class="flex flex-wrap items-center gap-2">
              <span class="pill bg-brand-500 text-white shadow">${badge}</span>
              <span class="text-xs font-semibold text-stone-500">Min. order ${THApi.formatINR(o.min_order)}</span>
            </div>
            <h2 class="font-display text-2xl font-bold text-stone-900 dark:text-stone-50">${THApi.escapeHtml(o.title)}</h2>
            <p class="text-sm text-stone-600 dark:text-stone-400">${THApi.escapeHtml(o.description)}</p>
            ${o.valid_until ? `<p class="text-xs text-stone-400">Valid until ${THApi.escapeHtml(o.valid_until)}</p>` : ''}
          </div>
          <div class="flex sm:flex-col items-center gap-2 shrink-0">
            <button type="button" data-copy="${THApi.escapeHtml(o.code)}" class="rounded-2xl border-2 border-brand-500 bg-brand-50 dark:bg-brand-900/30 px-5 py-2.5 font-mono text-sm font-extrabold tracking-widest text-brand-700 dark:text-brand-300 hover:bg-brand-500 hover:text-white transition-all">
              ${THApi.escapeHtml(o.code)}
            </button>
            <span class="text-[11px] text-stone-400 font-medium">Tap to copy</span>
          </div>
        </article>
      `;
    }).join('');

    host.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-copy]');
      if (!btn) return;
      const code = btn.dataset.copy;
      navigator.clipboard?.writeText(code);
      THUI.toast(`Copied ${code}! Paste it during checkout.`);
      btn.textContent = '✓ COPIED';
      setTimeout(() => { btn.textContent = code; }, 1400);
    });
    THUI.observeReveals();
  } catch (err) {
    THUI.toast(err.message, 'error');
  }
});
