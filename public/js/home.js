// Home page loader
document.addEventListener('DOMContentLoaded', async () => {
  const copyHero = document.getElementById('copy-hero-code');
  if (copyHero) {
    copyHero.addEventListener('click', () => {
      navigator.clipboard?.writeText('TASTE20');
      THUI.toast('Coupon TASTE20 copied! Apply it at checkout.');
    });
  }

  try {
    const [catRes, featRes, revRes, blogRes] = await Promise.all([
      THApi.get('/api/menu/categories'),
      THApi.get('/api/menu?featured=true'),
      THApi.get('/api/menu/reviews/recent'),
      THApi.get('/api/blogs')
    ]);

    // Categories
    const catHost = document.getElementById('home-categories');
    if (catHost) {
      catHost.innerHTML = catRes.categories.map((c) => `
        <a href="/menu?category=${encodeURIComponent(c.slug)}" class="card card-hover group p-3 flex flex-col items-center text-center reveal">
          <div class="w-full aspect-[4/3] rounded-2xl overflow-hidden mb-3 bg-stone-100 dark:bg-stone-900">
            <img src="${THApi.escapeHtml(c.image_url)}" alt="${THApi.escapeHtml(c.name)}" loading="lazy"
                 class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110">
          </div>
          <h3 class="font-sans text-sm font-bold text-stone-900 dark:text-stone-50 group-hover:text-brand-600 dark:group-hover:text-brand-400 transition-colors leading-snug">${THApi.escapeHtml(c.name)}</h3>
          <p class="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">${c.item_count} dishes</p>
        </a>
      `).join('');
    }

    // Featured Dishes (show 8)
    const featHost = document.getElementById('home-featured');
    if (featHost) {
      featHost.innerHTML = featRes.items.slice(0, 8).map(THUI.foodCard).join('');
    }

    // Reviews
    const revHost = document.getElementById('home-reviews');
    if (revHost) {
      revHost.innerHTML = revRes.reviews.slice(0, 3).map((r) => `
        <article class="card p-6 flex flex-col justify-between reveal">
          <div>
            <div class="flex items-center justify-between gap-2 mb-3">
              ${THUI.starIcons(r.rating)}
              <span class="pill bg-herb-50 text-herb-700 dark:bg-emerald-900/40 dark:text-emerald-300 text-[10px]">Verified Diner</span>
            </div>
            ${r.title ? `<h3 class="font-display text-lg font-bold text-stone-900 dark:text-stone-50 mb-1.5">${THApi.escapeHtml(r.title)}</h3>` : ''}
            <p class="text-sm text-stone-600 dark:text-stone-300 leading-relaxed">"${THApi.escapeHtml(r.comment)}"</p>
          </div>
          <div class="mt-5 pt-4 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between">
            <span class="text-sm font-bold text-stone-900 dark:text-stone-100">${THApi.escapeHtml(r.user_name)}</span>
            <a href="/food/${encodeURIComponent(r.food_slug)}" class="text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline truncate max-w-[140px]">${THApi.escapeHtml(r.food_name)}</a>
          </div>
        </article>
      `).join('');
    }

    // 3 Technical Blogs
    const blogHost = document.getElementById('home-blogs');
    if (blogHost) {
      blogHost.innerHTML = blogRes.posts.slice(0, 3).map((p) => `
        <article class="card card-hover group overflow-hidden flex flex-col reveal">
          <a href="/blog/${encodeURIComponent(p.slug)}" class="block aspect-[16/10] overflow-hidden bg-stone-100 dark:bg-stone-900">
            <img src="${THApi.escapeHtml(p.cover_image)}" alt="${THApi.escapeHtml(p.title)}" loading="lazy"
                 class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105">
          </a>
          <div class="p-5 flex flex-1 flex-col">
            <div class="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-brand-600 dark:text-brand-400 mb-2">
              <span>${THApi.escapeHtml(p.category)}</span>
              <span class="text-stone-500 dark:text-stone-400 font-medium normal-case">${p.read_time_mins} min read</span>
            </div>
            <a href="/blog/${encodeURIComponent(p.slug)}" class="font-display text-lg font-bold text-stone-900 dark:text-stone-50 group-hover:text-brand-600 dark:group-hover:text-brand-400 transition-colors leading-snug line-clamp-2">
              ${THApi.escapeHtml(p.title)}
            </a>
            <p class="mt-2 text-sm text-stone-600 dark:text-stone-400 line-clamp-2 flex-1">${THApi.escapeHtml(p.excerpt)}</p>
            <a href="/blog/${encodeURIComponent(p.slug)}" class="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-brand-600 dark:text-brand-400 group-hover:gap-2.5 transition-all">
              Read article →
            </a>
          </div>
        </article>
      `).join('');
    }

    THUI.observeReveals();
  } catch (err) {
    console.error(err);
    THUI.toast('Could not load homepage data.', 'error');
  }
});
