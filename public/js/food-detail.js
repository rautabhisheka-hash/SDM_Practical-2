// Single Dish Detail Page + Reviews & Ratings
document.addEventListener('DOMContentLoaded', async () => {
  const slug = decodeURIComponent(location.pathname.split('/').filter(Boolean).pop() || '');
  const root = document.getElementById('food-detail-root');
  const reviewsList = document.getElementById('reviews-list');
  const summaryEl = document.getElementById('review-summary');
  const relatedGrid = document.getElementById('related-grid');
  const crumbName = document.getElementById('crumb-name');

  // Interactive star picker
  const starPicker = document.getElementById('star-picker');
  const ratingInput = document.getElementById('review-rating');
  let pickedRating = 5;
  function renderPicker() {
    if (!starPicker) return;
    starPicker.innerHTML = [1, 2, 3, 4, 5].map((n) => `
      <button type="button" data-star="${n}" aria-label="${n} star" class="transition-transform hover:scale-125">
        <svg class="w-8 h-8 ${n <= pickedRating ? 'text-amber-500' : 'text-stone-300 dark:text-stone-700'}" fill="currentColor" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.286 3.957a1 1 0 00.95.69h4.162c.969 0 1.371 1.24.588 1.81l-3.367 2.448a1 1 0 00-.364 1.118l1.287 3.957c.3.921-.755 1.688-1.54 1.118l-3.367-2.448a1 1 0 00-1.175 0l-3.367 2.448c-.784.57-1.838-.197-1.539-1.118l1.287-3.957a1 1 0 00-.364-1.118L2.05 9.384c-.783-.57-.38-1.81.588-1.81h4.162a1 1 0 00.95-.69l1.286-3.957z"/></svg>
      </button>
    `).join('');
  }
  renderPicker();
  starPicker?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-star]');
    if (!btn) return;
    pickedRating = Number(btn.dataset.star);
    ratingInput.value = String(pickedRating);
    renderPicker();
  });

  function renderReviews(reviews, avg, cnt) {
    if (summaryEl) summaryEl.textContent = `${Number(avg).toFixed(1)} ★ (${cnt} ${cnt === 1 ? 'review' : 'reviews'})`;
    if (!reviews.length) {
      reviewsList.innerHTML = `<div class="card p-8 text-center text-stone-500">No reviews yet — be the first to share your thoughts!</div>`;
      return;
    }
    reviewsList.innerHTML = reviews.map((r) => `
      <article class="card p-5 space-y-2">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            ${THUI.starIcons(r.rating)}
            ${r.is_verified ? '<span class="pill bg-herb-50 text-herb-700 dark:bg-emerald-900/40 dark:text-emerald-300 text-[10px]">Verified Order</span>' : ''}
          </div>
          <span class="text-xs text-stone-400">${new Date(r.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
        </div>
        ${r.title ? `<h3 class="font-display text-lg font-bold">${THApi.escapeHtml(r.title)}</h3>` : ''}
        <p class="text-sm text-stone-600 dark:text-stone-300 leading-relaxed">${THApi.escapeHtml(r.comment)}</p>
        <p class="text-xs font-semibold text-stone-500">— ${THApi.escapeHtml(r.user_name)}</p>
      </article>
    `).join('');
  }

  try {
    const data = await THApi.get(`/api/menu/${encodeURIComponent(slug)}`);
    const item = data.item;
    if (crumbName) crumbName.textContent = item.name;
    document.title = `${item.name} | Taste Hub`;

    let qty = 1;
    const discountPct = item.compare_price && item.compare_price > item.price
      ? Math.round(((item.compare_price - item.price) / item.compare_price) * 100) : 0;

    root.innerHTML = `
      <div class="lg:col-span-6">
        <div class="relative overflow-hidden rounded-[2rem] shadow-lift border border-stone-200/70 dark:border-stone-800 aspect-[4/3] bg-stone-100 dark:bg-stone-900">
          <img src="${THApi.escapeHtml(item.image_url)}" alt="${THApi.escapeHtml(item.name)}" class="h-full w-full object-cover">
          <div class="absolute top-4 left-4 flex items-center gap-2">
            <span class="${item.is_veg ? 'badge-veg' : 'badge-nonveg'}"></span>
            ${discountPct ? `<span class="pill bg-brand-500 text-white shadow">${discountPct}% OFF</span>` : ''}
          </div>
        </div>
      </div>

      <div class="lg:col-span-6 flex flex-col justify-center space-y-5">
        <div class="flex flex-wrap items-center gap-2">
          <a href="/menu?category=${encodeURIComponent(item.category_slug)}" class="pill bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300">${THApi.escapeHtml(item.category_name)}</a>
          <span class="pill bg-stone-200/70 dark:bg-stone-800 text-stone-700 dark:text-stone-300">Spice: ${THApi.escapeHtml(item.spice_level || 'Mild')}</span>
          <span class="pill bg-stone-200/70 dark:bg-stone-800 text-stone-700 dark:text-stone-300">⏱ ${item.prep_time_mins} mins</span>
          ${item.calories ? `<span class="pill bg-stone-200/70 dark:bg-stone-800 text-stone-700 dark:text-stone-300">${item.calories} kcal</span>` : ''}
        </div>

        <h1 class="text-3xl sm:text-5xl font-bold text-stone-900 dark:text-stone-50 leading-tight">${THApi.escapeHtml(item.name)}</h1>

        <div class="flex items-center gap-3">
          ${THUI.starIcons(item.rating_avg, 'w-5 h-5')}
          <span class="text-sm font-bold">${Number(item.rating_avg).toFixed(1)}</span>
          <span class="text-sm text-stone-500">(${item.rating_count} reviews)</span>
        </div>

        <p class="text-base text-stone-600 dark:text-stone-300 leading-relaxed">${THApi.escapeHtml(item.description)}</p>

        ${item.ingredients ? `
          <div class="rounded-2xl bg-stone-100/90 dark:bg-surface-darkElevated p-4">
            <p class="text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">Key Ingredients</p>
            <p class="text-sm text-stone-700 dark:text-stone-300">${THApi.escapeHtml(item.ingredients)}</p>
          </div>
        ` : ''}

        <div class="flex items-baseline gap-3 pt-2">
          <span class="text-3xl sm:text-4xl font-extrabold text-stone-900 dark:text-stone-50">${THApi.formatINR(item.price)}</span>
          ${item.compare_price && item.compare_price > item.price ? `<span class="text-lg text-stone-400 line-through">${THApi.formatINR(item.compare_price)}</span>` : ''}
        </div>

        <div>
          <label for="dish-notes" class="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1.5">Cooking Preferences (Optional)</label>
          <input id="dish-notes" type="text" placeholder="Extra spicy, no onions, extra dipping sauce..." class="input-field">
        </div>

        <div class="flex flex-wrap items-center gap-3 pt-2">
          <div class="inline-flex items-center rounded-full border border-stone-300 dark:border-stone-700 bg-white dark:bg-surface-darkCard p-1">
            <button type="button" id="qty-minus" class="h-10 w-10 rounded-full hover:bg-stone-100 dark:hover:bg-stone-800 text-lg font-bold">−</button>
            <span id="qty-val" class="w-10 text-center font-bold">1</span>
            <button type="button" id="qty-plus" class="h-10 w-10 rounded-full hover:bg-stone-100 dark:hover:bg-stone-800 text-lg font-bold">+</button>
          </div>
          <button type="button" id="detail-add-cart" class="btn-primary flex-1 py-3.5 text-base">Add to Cart · ${THApi.formatINR(item.price)}</button>
          <button type="button" data-wish-id="${item.id}" class="inline-flex h-12 w-12 items-center justify-center rounded-full border border-stone-300 dark:border-stone-700 bg-white dark:bg-surface-darkCard hover:border-red-400 ${item.in_wishlist ? 'text-red-500' : 'text-stone-500'}" aria-label="Save to wishlist">
            <svg class="w-5 h-5" fill="${item.in_wishlist ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4.318 6.318a4.5 4.5 0 016.364 0L12 7.636l1.318-1.318a4.5 4.5 0 116.364 6.364L12 20.364l-7.682-7.682a4.5 4.5 0 010-6.364z"/></svg>
          </button>
        </div>
      </div>
    `;

    const qtyVal = document.getElementById('qty-val');
    const addBtn = document.getElementById('detail-add-cart');
    const updateBtn = () => {
      qtyVal.textContent = String(qty);
      addBtn.textContent = `Add to Cart · ${THApi.formatINR(item.price * qty)}`;
    };
    document.getElementById('qty-minus').addEventListener('click', () => { if (qty > 1) { qty--; updateBtn(); } });
    document.getElementById('qty-plus').addEventListener('click', () => { if (qty < 15) { qty++; updateBtn(); } });
    addBtn.addEventListener('click', async () => {
      try {
        const notes = document.getElementById('dish-notes').value.trim();
        const res = await THApi.post('/api/cart/items', { food_id: item.id, quantity: qty, notes });
        THUI.updateCartBadge(res.count);
        THUI.toast(res.message);
      } catch (err) {
        if (err.status === 401) {
          THUI.toast('Please sign in to add items to your cart.', 'info');
          setTimeout(() => { location.href = `/login?next=${encodeURIComponent(location.pathname)}`; }, 700);
        } else {
          THUI.toast(err.message, 'error');
        }
      }
    });

    renderReviews(data.reviews, item.rating_avg, item.rating_count);
    relatedGrid.innerHTML = data.related.map(THUI.foodCard).join('');
    THUI.observeReveals();

    // Submit review
    document.getElementById('review-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const res = await THApi.post(`/api/menu/${encodeURIComponent(slug)}/reviews`, {
          rating: Number(ratingInput.value),
          title: document.getElementById('review-title').value.trim(),
          comment: document.getElementById('review-comment').value.trim()
        });
        THUI.toast(res.message);
        renderReviews(res.reviews, res.rating_avg, res.rating_count);
        e.target.reset();
        pickedRating = 5;
        ratingInput.value = '5';
        renderPicker();
      } catch (err) {
        if (err.status === 401) {
          THUI.toast('Sign in to post a review.', 'info');
          setTimeout(() => { location.href = `/login?next=${encodeURIComponent(location.pathname)}`; }, 700);
        } else {
          THUI.toast(err.message, 'error');
        }
      }
    });
  } catch (err) {
    root.innerHTML = `<div class="col-span-12 card p-14 text-center"><h2 class="font-display text-2xl font-bold mb-2">Dish not found</h2><a href="/menu" class="btn-primary mt-3">Back to Menu</a></div>`;
  }
});
