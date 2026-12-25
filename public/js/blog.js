// Blog Listing & Article Detail Page
document.addEventListener('DOMContentLoaded', async () => {
  const grid = document.getElementById('blog-grid');
  const articleHost = document.getElementById('blog-article');

  if (grid) {
    let activeCat = 'all';
    let query = '';
    async function loadPosts() {
      const qs = new URLSearchParams();
      if (activeCat !== 'all') qs.set('category', activeCat);
      if (query) qs.set('q', query);
      try {
        const data = await THApi.get(`/api/blogs?${qs.toString()}`);
        if (!data.posts.length) {
          grid.innerHTML = `<div class="col-span-3 card p-12 text-center text-stone-500">No articles match your search.</div>`;
          return;
        }
        grid.innerHTML = data.posts.map((p) => `
          <article class="card card-hover group overflow-hidden flex flex-col reveal">
            <a href="/blog/${encodeURIComponent(p.slug)}" class="block aspect-[16/10] overflow-hidden bg-stone-100 dark:bg-stone-900">
              <img src="${THApi.escapeHtml(p.cover_image)}" alt="${THApi.escapeHtml(p.title)}" class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105">
            </a>
            <div class="p-6 flex flex-1 flex-col">
              <div class="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-brand-600 dark:text-brand-400 mb-2">
                <span>${THApi.escapeHtml(p.category)}</span>
                <span class="text-stone-500 font-medium normal-case">${p.read_time_mins} min read · ${p.views} views</span>
              </div>
              <a href="/blog/${encodeURIComponent(p.slug)}" class="font-display text-xl font-bold leading-snug text-stone-900 dark:text-stone-50 group-hover:text-brand-600 dark:group-hover:text-brand-400 transition-colors">
                ${THApi.escapeHtml(p.title)}
              </a>
              <p class="mt-2.5 text-sm text-stone-600 dark:text-stone-400 line-clamp-3 flex-1">${THApi.escapeHtml(p.excerpt)}</p>
              <div class="mt-5 pt-4 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between text-xs">
                <span class="font-semibold text-stone-700 dark:text-stone-300">${THApi.escapeHtml(p.author_name)}</span>
                <a href="/blog/${encodeURIComponent(p.slug)}" class="font-bold text-brand-600 dark:text-brand-400 hover:underline">Read →</a>
              </div>
            </div>
          </article>
        `).join('');
        THUI.observeReveals();
      } catch (err) {
        THUI.toast(err.message, 'error');
      }
    }

    document.getElementById('blog-categories')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cat]');
      if (!btn) return;
      activeCat = btn.dataset.cat;
      document.querySelectorAll('#blog-categories button').forEach((b) => {
        b.className = b.dataset.cat === activeCat
          ? 'pill bg-brand-500 text-white px-4 py-2 text-xs'
          : 'pill bg-stone-200/70 dark:bg-stone-800 text-stone-700 dark:text-stone-300 px-4 py-2 text-xs';
      });
      loadPosts();
    });

    let t;
    document.getElementById('blog-search')?.addEventListener('input', (e) => {
      clearTimeout(t);
      t = setTimeout(() => { query = e.target.value.trim(); loadPosts(); }, 200);
    });

    loadPosts();
  }

  if (articleHost) {
    const slug = decodeURIComponent(location.pathname.split('/').filter(Boolean).pop() || '');
    try {
      const data = await THApi.get(`/api/blogs/${encodeURIComponent(slug)}`);
      const p = data.post;
      const crumb = document.getElementById('blog-crumb');
      if (crumb) crumb.textContent = p.title;
      document.title = p.meta_title || `${p.title} | Taste Hub Blog`;

      const tagsHtml = (p.tags || '').split(',').filter(Boolean).map((tag) =>
        `<span class="pill bg-stone-200/70 dark:bg-stone-800 text-stone-700 dark:text-stone-300">#${THApi.escapeHtml(tag.trim())}</span>`
      ).join('');

      articleHost.innerHTML = `
        <header class="mb-8 space-y-4">
          <div class="flex flex-wrap items-center gap-3 text-xs font-bold uppercase tracking-wider text-brand-600 dark:text-brand-400">
            <span class="pill bg-brand-50 dark:bg-brand-900/30">${THApi.escapeHtml(p.category)}</span>
            <span class="text-stone-500 font-medium normal-case">${p.read_time_mins} min read · ${p.views} views</span>
          </div>
          <h1 class="text-3xl sm:text-5xl font-bold leading-tight text-stone-900 dark:text-stone-50">${THApi.escapeHtml(p.title)}</h1>
          <div class="flex items-center gap-3 pt-2">
            <span class="flex h-10 w-10 items-center justify-center rounded-full bg-brand-500 text-white font-bold text-sm">${THApi.escapeHtml(p.author_name[0])}</span>
            <div>
              <p class="text-sm font-bold">${THApi.escapeHtml(p.author_name)}</p>
              <p class="text-xs text-stone-500">${THApi.escapeHtml(p.author_role)} · ${new Date(p.published_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
            </div>
          </div>
        </header>

        <div class="overflow-hidden rounded-[2rem] shadow-lift border border-stone-200/70 dark:border-stone-800 mb-10 aspect-[16/9] bg-stone-100 dark:bg-stone-900">
          <img src="${THApi.escapeHtml(p.cover_image)}" alt="${THApi.escapeHtml(p.title)}" class="h-full w-full object-cover">
        </div>

        <div class="prose-article">${p.content_html}</div>

        <div class="mt-10 flex flex-wrap gap-2">${tagsHtml}</div>
      `;

      const relHost = document.getElementById('blog-related');
      if (relHost) {
        relHost.innerHTML = data.related.map((r) => `
          <a href="/blog/${encodeURIComponent(r.slug)}" class="card card-hover p-5 flex gap-4 items-center">
            <img src="${THApi.escapeHtml(r.cover_image)}" alt="${THApi.escapeHtml(r.title)}" class="h-20 w-24 rounded-2xl object-cover shrink-0">
            <div>
              <span class="text-[10px] font-bold uppercase text-brand-600 dark:text-brand-400">${THApi.escapeHtml(r.category)}</span>
              <h3 class="font-display text-base font-bold leading-snug line-clamp-2 mt-0.5">${THApi.escapeHtml(r.title)}</h3>
              <p class="text-xs text-stone-500 mt-1">${r.read_time_mins} min read</p>
            </div>
          </a>
        `).join('');
      }
    } catch {
      articleHost.innerHTML = `<div class="card p-12 text-center"><h2 class="font-display text-2xl font-bold mb-3">Article not found</h2><a href="/blog" class="btn-primary">All Articles</a></div>`;
    }
  }
});
