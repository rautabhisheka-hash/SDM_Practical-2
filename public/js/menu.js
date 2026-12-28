// Menu search, filter & sort page
document.addEventListener('DOMContentLoaded', async () => {
  const params = new URLSearchParams(location.search);
  const state = {
    q: params.get('q') || '',
    category: params.get('category') || 'all',
    veg: 'all',
    spice: 'all',
    maxPrice: 700,
    minRating: '',
    sort: 'popular'
  };

  const searchInput = document.getElementById('menu-search');
  const catHost = document.getElementById('menu-categories');
  const grid = document.getElementById('menu-grid');
  const emptyEl = document.getElementById('menu-empty');
  const countEl = document.getElementById('menu-count');
  const priceInput = document.getElementById('filter-price');
  const priceLabel = document.getElementById('price-label');
  const spiceSel = document.getElementById('filter-spice');
  const ratingSel = document.getElementById('filter-rating');
  const sortSel = document.getElementById('filter-sort');

  if (searchInput) searchInput.value = state.q;

  // Load categories
  try {
    const res = await THApi.get('/api/menu/categories');
    const pills = [
      { slug: 'all', name: 'All Dishes' },
      ...res.categories
    ];
    catHost.innerHTML = pills.map((c) => `
      <button type="button" data-cat="${THApi.escapeHtml(c.slug)}"
              class="cat-pill pill px-5 py-2.5 text-sm shrink-0 transition-all ${
                state.category === c.slug
                  ? 'bg-brand-500 text-white shadow-glow'
                  : 'bg-white dark:bg-surface-darkCard border border-stone-200 dark:border-stone-800 text-stone-700 dark:text-stone-300 hover:border-brand-400'
              }">${THApi.escapeHtml(c.name)}</button>
    `).join('');

    catHost.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cat]');
      if (!btn) return;
      state.category = btn.dataset.cat;
      catHost.querySelectorAll('.cat-pill').forEach((b) => {
        const active = b.dataset.cat === state.category;
        b.className = `cat-pill pill px-5 py-2.5 text-sm shrink-0 transition-all ${
          active
            ? 'bg-brand-500 text-white shadow-glow'
            : 'bg-white dark:bg-surface-darkCard border border-stone-200 dark:border-stone-800 text-stone-700 dark:text-stone-300 hover:border-brand-400'
        }`;
      });
      loadItems();
    });
  } catch (err) {
    THUI.toast('Failed to load categories.', 'error');
  }

  let debounce;
  async function loadItems() {
    const qs = new URLSearchParams();
    if (state.q) qs.set('q', state.q);
    if (state.category !== 'all') qs.set('category', state.category);
    if (state.veg !== 'all') qs.set('veg', state.veg);
    if (state.spice !== 'all') qs.set('spice', state.spice);
    if (state.maxPrice < 700) qs.set('maxPrice', String(state.maxPrice));
    if (state.minRating) qs.set('minRating', state.minRating);
    if (state.sort) qs.set('sort', state.sort);

    try {
      const data = await THApi.get(`/api/menu?${qs.toString()}`);
      countEl.textContent = `Showing ${data.total} handcrafted ${data.total === 1 ? 'dish' : 'dishes'}`;
      if (!data.items.length) {
        grid.innerHTML = '';
        emptyEl.classList.remove('hidden');
      } else {
        emptyEl.classList.add('hidden');
        grid.innerHTML = data.items.map(THUI.foodCard).join('');
        THUI.observeReveals();
      }
    } catch (err) {
      THUI.toast(err.message, 'error');
    }
  }

  searchInput?.addEventListener('input', (e) => {
    clearTimeout(debounce);
    debounce = setTimeout(() => {
      state.q = e.target.value.trim();
      loadItems();
    }, 220);
  });

  document.querySelectorAll('.diet-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.veg = btn.dataset.diet;
      document.querySelectorAll('.diet-btn').forEach((b) => {
        const active = b.dataset.diet === state.veg;
        b.className = `diet-btn rounded-full px-3.5 py-1.5 text-xs font-bold inline-flex items-center gap-1.5 transition-all ${
          active ? 'bg-white dark:bg-surface-darkElevated text-stone-900 dark:text-stone-100 shadow-sm' : 'text-stone-600 dark:text-stone-400'
        }`;
      });
      loadItems();
    });
  });

  spiceSel?.addEventListener('change', (e) => { state.spice = e.target.value; loadItems(); });
  ratingSel?.addEventListener('change', (e) => { state.minRating = e.target.value; loadItems(); });
  sortSel?.addEventListener('change', (e) => { state.sort = e.target.value; loadItems(); });
  priceInput?.addEventListener('input', (e) => {
    state.maxPrice = Number(e.target.value);
    priceLabel.textContent = state.maxPrice >= 700 ? '₹700+' : `₹${state.maxPrice}`;
  });
  priceInput?.addEventListener('change', loadItems);

  function resetAll() {
    state.q = ''; state.category = 'all'; state.veg = 'all'; state.spice = 'all';
    state.maxPrice = 700; state.minRating = ''; state.sort = 'popular';
    searchInput.value = ''; spiceSel.value = 'all'; ratingSel.value = '';
    sortSel.value = 'popular'; priceInput.value = '700'; priceLabel.textContent = '₹700';
    catHost.querySelector('[data-cat="all"]')?.click();
  }
  document.getElementById('filter-reset')?.addEventListener('click', resetAll);
  document.getElementById('empty-reset')?.addEventListener('click', resetAll);

  loadItems();
});
