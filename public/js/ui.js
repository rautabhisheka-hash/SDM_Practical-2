// Taste Hub Shared UI: Logo, Theme Toggle, Header, Footer, Toasts, Modal, Food Card, Reveal Observer
(function () {
  const THEME_KEY = 'th_theme';

  // Ensure light theme is default
  function getTheme() {
    try { return localStorage.getItem(THEME_KEY) || 'light'; } catch { return 'light'; }
  }
  function applyTheme(theme) {
    const isDark = theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    try { localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light'); } catch {}
    document.querySelectorAll('[data-theme-icon]').forEach((el) => {
      el.innerHTML = isDark ? sunIcon() : moonIcon();
    });
    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      btn.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
      btn.setAttribute('title', isDark ? 'Light mode' : 'Dark mode');
    });
  }
  function toggleTheme() {
    applyTheme(document.documentElement.classList.contains('dark') ? 'light' : 'dark');
  }

  function logoSvg(size = 38) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" fill="none" class="shrink-0" aria-hidden="true">
      <defs>
        <linearGradient id="thNavGrad" x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#F9733C"/>
          <stop offset="100%" stop-color="#C84314"/>
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="18" fill="url(#thNavGrad)"/>
      <path d="M16 37c0 8.284 7.163 14 16 14s16-5.716 16-14H16Z" fill="#FFF8F3"/>
      <rect x="13" y="34" width="38" height="4" rx="2" fill="#FFF8F3"/>
      <path d="M27 29c-2-3 2-5 0-9" stroke="#FFF8F3" stroke-width="3" stroke-linecap="round"/>
      <path d="M35 29c-2-3 2-5 0-9" stroke="#FFE5D6" stroke-width="3" stroke-linecap="round"/>
      <path d="M31 20c3-4 7-5 10-4-1 4-4 7-9 7-1 0-1-2-1-3Z" fill="#86EFAC"/>
    </svg>`;
  }

  function brandMark(size = 38) {
    return `<a href="/" class="inline-flex items-center gap-2.5 group focus:outline-none">
      <span class="transition-transform duration-300 group-hover:rotate-6 group-hover:scale-105">${logoSvg(size)}</span>
      <span class="flex flex-col leading-none">
        <span class="font-display text-xl font-bold tracking-tight text-stone-900 dark:text-stone-50">Taste<span class="text-brand-500">Hub</span></span>
        <span class="text-[10px] font-semibold uppercase tracking-[0.18em] text-stone-500 dark:text-stone-400 mt-0.5">Artisan Kitchen</span>
      </span>
    </a>`;
  }

  const sunIcon = () => `<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path stroke-linecap="round" d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32l1.41-1.41"/></svg>`;
  const moonIcon = () => `<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M21 12.79A9 9 0 1111.21 3a7 7 0 009.79 9.79z"/></svg>`;

  function starIcons(rating, size = 'w-4 h-4') {
    const r = Math.round(Number(rating) || 0);
    let html = '<span class="inline-flex items-center gap-0.5" aria-label="Rating ' + rating + ' out of 5">';
    for (let i = 1; i <= 5; i++) {
      html += `<svg class="${size} ${i <= r ? 'text-amber-500' : 'text-stone-300 dark:text-stone-700'}" fill="currentColor" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.286 3.957a1 1 0 00.95.69h4.162c.969 0 1.371 1.24.588 1.81l-3.367 2.448a1 1 0 00-.364 1.118l1.287 3.957c.3.921-.755 1.688-1.54 1.118l-3.367-2.448a1 1 0 00-1.175 0l-3.367 2.448c-.784.57-1.838-.197-1.539-1.118l1.287-3.957a1 1 0 00-.364-1.118L2.05 9.384c-.783-.57-.38-1.81.588-1.81h4.162a1 1 0 00.95-.69l1.286-3.957z"/></svg>`;
    }
    return html + '</span>';
  }

  // Toast Notification Stack
  function ensureToastContainer() {
    let el = document.getElementById('th-toast-stack');
    if (!el) {
      el = document.createElement('div');
      el.id = 'th-toast-stack';
      el.className = 'fixed bottom-5 right-5 z-[100] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2.5rem)] pointer-events-none';
      document.body.appendChild(el);
    }
    return el;
  }

  function toast(message, type = 'success') {
    const stack = ensureToastContainer();
    const styles = {
      success: 'bg-stone-900 text-white border-herb-500/60 dark:bg-white dark:text-stone-900',
      error: 'bg-red-600 text-white border-red-400',
      info: 'bg-brand-600 text-white border-brand-400'
    };
    const icons = {
      success: `<span class="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-herb-500 text-white text-xs">✓</span>`,
      error: `<span class="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/20 text-white text-xs">!</span>`,
      info: `<span class="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/20 text-white text-xs">i</span>`
    };
    const node = document.createElement('div');
    node.className = `pointer-events-auto flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm font-medium shadow-lift animate-pop ${styles[type] || styles.success}`;
    node.innerHTML = `${icons[type] || icons.success}<span class="flex-1">${THApi.escapeHtml(message)}</span>`;
    stack.appendChild(node);
    setTimeout(() => {
      node.style.opacity = '0';
      node.style.transform = 'translateY(8px)';
      node.style.transition = 'all 0.25s ease';
      setTimeout(() => node.remove(), 260);
    }, 3400);
  }

  // Status badge styling helper
  function statusBadge(status) {
    const map = {
      Placed: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200',
      Confirmed: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-200',
      Preparing: 'bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-200',
      'Out for Delivery': 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-200',
      Delivered: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200',
      Completed: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200',
      Seated: 'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-200',
      Pending: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200',
      Cancelled: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200',
      Paid: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200',
      Refunded: 'bg-stone-200 text-stone-700 dark:bg-stone-800 dark:text-stone-300'
    };
    return `<span class="pill ${map[status] || 'bg-stone-100 text-stone-700'}">${THApi.escapeHtml(status)}</span>`;
  }

  // Build shared navbar
  function renderNavbar(activePath = location.pathname) {
    const host = document.getElementById('th-header');
    if (!host) return;

    const links = [
      { href: '/', label: 'Home' },
      { href: '/menu', label: 'Menu' },
      { href: '/offers', label: 'Offers' },
      { href: '/reservations', label: 'Reserve Table' },
      { href: '/blog', label: 'Tech Blog' },
      { href: '/about', label: 'About' }
    ];

    const linkHtml = links.map((l) => {
      const isActive = l.href === '/' ? activePath === '/' : activePath.startsWith(l.href);
      return `<a href="${l.href}" class="px-3.5 py-2 rounded-full text-sm font-semibold transition-colors ${
        isActive
          ? 'text-brand-600 dark:text-brand-400 bg-brand-50 dark:bg-brand-900/30'
          : 'text-stone-700 dark:text-stone-300 hover:text-brand-600 dark:hover:text-brand-400 hover:bg-stone-200/50 dark:hover:bg-stone-800/70'
      }">${l.label}</a>`;
    }).join('');

    const mobileLinkHtml = links.map((l) => {
      const isActive = l.href === '/' ? activePath === '/' : activePath.startsWith(l.href);
      return `<a href="${l.href}" class="block rounded-2xl px-4 py-3 text-base font-semibold transition-colors ${
        isActive
          ? 'bg-brand-50 text-brand-600 dark:bg-brand-900/30 dark:text-brand-300'
          : 'text-stone-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800'
      }">${l.label}</a>`;
    }).join('');

    const isDark = document.documentElement.classList.contains('dark');

    host.className = 'sticky top-0 z-50 nav-glass';
    host.innerHTML = `
      <div class="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8 h-18 py-3">
        ${brandMark(38)}

        <nav class="hidden lg:flex items-center gap-1" aria-label="Main navigation">
          ${linkHtml}
        </nav>

        <div class="flex items-center gap-2">
          <button type="button" data-theme-toggle class="inline-flex h-10 w-10 items-center justify-center rounded-full border border-stone-200 dark:border-stone-800 bg-white dark:bg-surface-darkCard text-stone-700 dark:text-stone-200 hover:border-brand-400 transition-colors" aria-label="Toggle theme" title="Toggle Light/Dark">
            <span data-theme-icon>${isDark ? sunIcon() : moonIcon()}</span>
          </button>

          <a href="/cart" class="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-stone-200 dark:border-stone-800 bg-white dark:bg-surface-darkCard text-stone-700 dark:text-stone-200 hover:border-brand-400 transition-colors" aria-label="Shopping cart">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2 9m12-9l2 9M9 22a1 1 0 100-2 1 1 0 000 2zm8 0a1 1 0 100-2 1 1 0 000 2z"/></svg>
            <span id="th-cart-badge" class="hidden absolute -top-1 -right-1 min-w-[20px] h-5 px-1 items-center justify-center rounded-full bg-brand-500 text-[11px] font-bold text-white shadow">0</span>
          </a>

          <div id="th-auth-slot" class="hidden sm:flex items-center gap-2">
            <a href="/login" class="btn-ghost text-sm">Sign in</a>
            <a href="/register" class="btn-primary py-2.5 px-5 text-xs">Join Free</a>
          </div>

          <button type="button" id="th-mobile-menu-btn" class="lg:hidden inline-flex h-10 w-10 items-center justify-center rounded-full border border-stone-200 dark:border-stone-800 bg-white dark:bg-surface-darkCard text-stone-700 dark:text-stone-200" aria-label="Open menu">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 12h16M4 18h16"/></svg>
          </button>
        </div>
      </div>

      <!-- Mobile Drawer -->
      <div id="th-mobile-drawer" class="hidden lg:hidden border-t border-stone-200/80 dark:border-stone-800 bg-white dark:bg-surface-darkCard px-4 py-4 shadow-lift">
        <div class="space-y-1">${mobileLinkHtml}</div>
        <div id="th-mobile-auth" class="mt-4 pt-4 border-t border-stone-200 dark:border-stone-800 flex flex-col gap-2">
          <a href="/login" class="btn-secondary w-full justify-center">Sign in</a>
          <a href="/register" class="btn-primary w-full justify-center">Create Account</a>
        </div>
      </div>
    `;

    host.querySelectorAll('[data-theme-toggle]').forEach((btn) => btn.addEventListener('click', toggleTheme));
    const mobBtn = document.getElementById('th-mobile-menu-btn');
    const drawer = document.getElementById('th-mobile-drawer');
    if (mobBtn && drawer) {
      mobBtn.addEventListener('click', () => drawer.classList.toggle('hidden'));
    }
  }

  function updateCartBadge(count) {
    const badge = document.getElementById('th-cart-badge');
    if (!badge) return;
    const n = Number(count) || 0;
    if (n > 0) {
      badge.textContent = n > 99 ? '99+' : String(n);
      badge.classList.remove('hidden');
      badge.classList.add('flex');
      badge.classList.remove('animate-badge-bounce');
      void badge.offsetWidth;
      badge.classList.add('animate-badge-bounce');
    } else {
      badge.classList.add('hidden');
      badge.classList.remove('flex');
    }
  }

  async function refreshSessionUi() {
    const authSlot = document.getElementById('th-auth-slot');
    const mobileAuth = document.getElementById('th-mobile-auth');
    try {
      const data = await THApi.get('/api/auth/me');
      THApi.setSession(null, data.user);
      window.TH_USER = data.user;
      updateCartBadge(data.cartCount);

      const initials = (data.user.name || 'U').split(' ').map((s) => s[0]).slice(0, 2).join('').toUpperCase();
      const adminLink = data.user.role === 'admin'
        ? `<a href="/admin" class="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-brand-600 dark:text-brand-400 hover:bg-brand-50 dark:hover:bg-brand-900/20">Admin Console</a>`
        : '';

      if (authSlot) {
        authSlot.innerHTML = `
          <div class="relative group">
            <button type="button" class="inline-flex items-center gap-2 rounded-full border border-stone-200 dark:border-stone-700 bg-white dark:bg-surface-darkCard pl-1.5 pr-3 py-1 text-sm font-semibold hover:border-brand-400 transition-colors">
              <span class="flex h-7 w-7 items-center justify-center rounded-full bg-brand-500 text-xs font-bold text-white">${THApi.escapeHtml(initials)}</span>
              <span class="max-w-[90px] truncate">${THApi.escapeHtml(data.user.name.split(' ')[0])}</span>
            </button>
            <div class="invisible opacity-0 group-hover:visible group-hover:opacity-100 focus-within:visible focus-within:opacity-100 transition-all duration-200 absolute right-0 mt-2 w-52 rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-surface-darkCard p-2 shadow-lift z-50">
              <div class="px-3 py-2 border-b border-stone-100 dark:border-stone-800 mb-1">
                <p class="text-xs font-bold text-stone-900 dark:text-stone-100 truncate">${THApi.escapeHtml(data.user.name)}</p>
                <p class="text-[11px] text-stone-500 truncate">${THApi.escapeHtml(data.user.email)}</p>
              </div>
              ${adminLink}
              <a href="/orders" class="block rounded-xl px-3 py-2 text-sm text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800">Orders &amp; Live Track</a>
              <a href="/profile" class="block rounded-xl px-3 py-2 text-sm text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800">Profile &amp; Wishlist</a>
              <a href="/reservations" class="block rounded-xl px-3 py-2 text-sm text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800">My Reservations</a>
              <button type="button" data-logout-btn class="mt-1 w-full text-left rounded-xl px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40">Sign out</button>
            </div>
          </div>
        `;
      }

      if (mobileAuth) {
        mobileAuth.innerHTML = `
          ${data.user.role === 'admin' ? '<a href="/admin" class="btn-primary w-full justify-center">Admin Console</a>' : ''}
          <a href="/orders" class="btn-secondary w-full justify-center">Orders &amp; Live Tracking</a>
          <a href="/profile" class="btn-secondary w-full justify-center">My Profile &amp; Wishlist</a>
          <button type="button" data-logout-btn class="rounded-full py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40">Sign out (${THApi.escapeHtml(data.user.name)})</button>
        `;
      }

      document.querySelectorAll('[data-logout-btn]').forEach((btn) => {
        btn.addEventListener('click', logout);
      });
    } catch {
      window.TH_USER = null;
      THApi.clearSession();
      updateCartBadge(0);
    }
  }

  async function logout() {
    try { await THApi.post('/api/auth/logout'); } catch {}
    THApi.clearSession();
    window.TH_USER = null;
    toast('Signed out successfully.', 'info');
    setTimeout(() => { window.location.href = '/'; }, 400);
  }

  // Reusable footer with SEO navigation & newsletter signup
  function renderFooter() {
    const host = document.getElementById('th-footer');
    if (!host) return;
    host.className = 'mt-20 border-t border-stone-200/80 dark:border-stone-800 bg-white dark:bg-surface-darkCard';
    host.innerHTML = `
      <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14">
        <div class="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div class="space-y-4">
            ${brandMark(36)}
            <p class="text-sm text-stone-600 dark:text-stone-400 leading-relaxed max-w-xs">
              Artisan wood-fired pizzas, smash burgers, saffron biryani &amp; craft desserts delivered hot — with live tracking and effortless table reservations.
            </p>
            <div class="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
              <span class="h-2 w-2 rounded-full bg-herb-500 animate-beacon"></span>
              Open daily · 11:00 AM – 11:30 PM
            </div>
          </div>

          <div>
            <h3 class="font-sans text-sm font-bold uppercase tracking-wider text-stone-900 dark:text-stone-100 mb-4">Explore</h3>
            <ul class="space-y-2.5 text-sm text-stone-600 dark:text-stone-400">
              <li><a href="/menu" class="hover:text-brand-500 transition-colors">Full Food Menu</a></li>
              <li><a href="/offers" class="hover:text-brand-500 transition-colors">Offers &amp; Coupons</a></li>
              <li><a href="/reservations" class="hover:text-brand-500 transition-colors">Reserve a Table</a></li>
              <li><a href="/orders" class="hover:text-brand-500 transition-colors">Live Order Tracking</a></li>
              <li><a href="/blog" class="hover:text-brand-500 transition-colors">Engineering Blog</a></li>
            </ul>
          </div>

          <div>
            <h3 class="font-sans text-sm font-bold uppercase tracking-wider text-stone-900 dark:text-stone-100 mb-4">Company &amp; SEO</h3>
            <ul class="space-y-2.5 text-sm text-stone-600 dark:text-stone-400">
              <li><a href="/about" class="hover:text-brand-500 transition-colors">About Taste Hub</a></li>
              <li><a href="/admin" class="hover:text-brand-500 transition-colors">Admin Console</a></li>
              <li><a href="/sitemap.xml" class="hover:text-brand-500 transition-colors">XML Sitemap</a></li>
              <li><a href="/robots.txt" class="hover:text-brand-500 transition-colors">Robots.txt</a></li>
              <li><span class="text-stone-500">42 Culinary Blvd, Bengaluru</span></li>
            </ul>
          </div>

          <div>
            <h3 class="font-sans text-sm font-bold uppercase tracking-wider text-stone-900 dark:text-stone-100 mb-4">Fresh Drops</h3>
            <p class="text-sm text-stone-600 dark:text-stone-400 mb-3">Get secret menu alerts, weekend coupons &amp; new tech blog posts.</p>
            <form id="th-newsletter-form" class="flex gap-2">
              <input type="email" name="email" required placeholder="you@email.com" class="input-field py-2.5 text-xs flex-1" aria-label="Email for newsletter">
              <button type="submit" class="btn-primary py-2.5 px-4 text-xs shrink-0">Join</button>
            </form>
          </div>
        </div>

        <div class="mt-12 pt-6 border-t border-stone-200/80 dark:border-stone-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-stone-500 dark:text-stone-400">
          <p>© ${new Date().getFullYear()} Taste Hub. Crafted with care for food lovers &amp; modern web performance.</p>
          <div class="flex items-center gap-4">
            <a href="/sitemap.xml" class="hover:text-brand-500">Sitemap</a>
            <a href="/blog" class="hover:text-brand-500">Tech Blog</a>
            <a href="/offers" class="hover:text-brand-500">Promo Codes</a>
          </div>
        </div>
      </div>
    `;

    const form = document.getElementById('th-newsletter-form');
    if (form) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = form.email.value.trim();
        try {
          const res = await THApi.post('/api/blogs/newsletter', { email });
          toast(res.message);
          form.reset();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    }
  }

  // Reusable Food Card component
  function foodCard(item) {
    const discountPct = item.compare_price && item.compare_price > item.price
      ? Math.round(((item.compare_price - item.price) / item.compare_price) * 100)
      : 0;
    const wishActive = item.in_wishlist;
    return `
      <article class="card card-hover group flex flex-col overflow-hidden reveal">
        <div class="relative aspect-[4/3] overflow-hidden bg-stone-100 dark:bg-stone-900">
          <a href="/food/${encodeURIComponent(item.slug)}" class="block h-full w-full">
            <img src="${THApi.escapeHtml(item.image_url)}" alt="${THApi.escapeHtml(item.name)}" loading="lazy"
                 class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105">
          </a>
          <div class="absolute top-3 left-3 flex items-center gap-1.5">
            <span class="${item.is_veg ? 'badge-veg' : 'badge-nonveg'}" title="${item.is_veg ? 'Vegetarian' : 'Non-Vegetarian'}"></span>
            ${discountPct > 0 ? `<span class="pill bg-brand-500 text-white shadow">${discountPct}% OFF</span>` : ''}
          </div>
          <button type="button" data-wish-id="${item.id}" aria-label="Toggle wishlist"
                  class="absolute top-3 right-3 inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/90 dark:bg-stone-900/85 backdrop-blur text-stone-600 dark:text-stone-300 shadow hover:scale-110 transition-transform ${wishActive ? 'text-red-500' : ''}">
            <svg class="w-4.5 h-4.5 w-[18px] h-[18px]" fill="${wishActive ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4.318 6.318a4.5 4.5 0 016.364 0L12 7.636l1.318-1.318a4.5 4.5 0 116.364 6.364L12 20.364l-7.682-7.682a4.5 4.5 0 010-6.364z"/></svg>
          </button>
          <div class="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full bg-stone-900/75 backdrop-blur px-2.5 py-1 text-[11px] font-semibold text-white">
            <svg class="w-3.5 h-3.5 text-amber-400" fill="currentColor" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.286 3.957a1 1 0 00.95.69h4.162c.969 0 1.371 1.24.588 1.81l-3.367 2.448a1 1 0 00-.364 1.118l1.287 3.957c.3.921-.755 1.688-1.54 1.118l-3.367-2.448a1 1 0 00-1.175 0l-3.367 2.448c-.784.57-1.838-.197-1.539-1.118l1.287-3.957a1 1 0 00-.364-1.118L2.05 9.384c-.783-.57-.38-1.81.588-1.81h4.162a1 1 0 00.95-.69l1.286-3.957z"/></svg>
            ${Number(item.rating_avg || 4.5).toFixed(1)} · ${item.prep_time_mins || 20} min
          </div>
        </div>

        <div class="flex flex-1 flex-col p-5">
          <div class="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider text-brand-600 dark:text-brand-400 mb-1.5">
            <span>${THApi.escapeHtml(item.category_name || '')}</span>
            ${item.spice_level && item.spice_level !== 'None' ? `<span class="text-stone-500 dark:text-stone-400">${THApi.escapeHtml(item.spice_level)}</span>` : ''}
          </div>
          <a href="/food/${encodeURIComponent(item.slug)}" class="font-display text-lg font-bold text-stone-900 dark:text-stone-50 group-hover:text-brand-600 dark:group-hover:text-brand-400 transition-colors line-clamp-1">
            ${THApi.escapeHtml(item.name)}
          </a>
          <p class="mt-1.5 text-sm text-stone-600 dark:text-stone-400 line-clamp-2 flex-1">
            ${THApi.escapeHtml(item.description)}
          </p>

          <div class="mt-4 pt-4 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between gap-3">
            <div class="flex items-baseline gap-2">
              <span class="text-lg font-extrabold text-stone-900 dark:text-stone-50">${THApi.formatINR(item.price)}</span>
              ${item.compare_price && item.compare_price > item.price ? `<span class="text-xs text-stone-400 line-through">${THApi.formatINR(item.compare_price)}</span>` : ''}
            </div>
            <button type="button" data-add-cart="${item.id}" class="inline-flex items-center gap-1.5 rounded-full bg-brand-500 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-brand-600 active:scale-95 transition-all">
              <span>+ Add</span>
            </button>
          </div>
        </div>
      </article>
    `;
  }

  // Global delegated click handlers for Add to Cart & Wishlist
  function bindGlobalCardActions() {
    document.addEventListener('click', async (e) => {
      const addBtn = e.target.closest('[data-add-cart]');
      if (addBtn) {
        const foodId = Number(addBtn.dataset.addCart);
        const orig = addBtn.innerHTML;
        addBtn.disabled = true;
        addBtn.innerHTML = 'Adding...';
        try {
          const res = await THApi.post('/api/cart/items', { food_id: foodId, quantity: 1 });
          updateCartBadge(res.count);
          toast(res.message);
          addBtn.innerHTML = '✓ Added';
          setTimeout(() => { addBtn.innerHTML = orig; addBtn.disabled = false; }, 1100);
        } catch (err) {
          addBtn.innerHTML = orig;
          addBtn.disabled = false;
          if (err.status === 401) {
            toast('Please sign in to add items to your cart.', 'info');
            setTimeout(() => { window.location.href = `/login?next=${encodeURIComponent(location.pathname)}`; }, 700);
          } else {
            toast(err.message, 'error');
          }
        }
        return;
      }

      const wishBtn = e.target.closest('[data-wish-id]');
      if (wishBtn) {
        const foodId = Number(wishBtn.dataset.wishId);
        try {
          const res = await THApi.post('/api/cart/wishlist/toggle', { food_id: foodId });
          toast(res.message, 'info');
          const svg = wishBtn.querySelector('svg');
          if (res.in_wishlist) {
            wishBtn.classList.add('text-red-500');
            if (svg) svg.setAttribute('fill', 'currentColor');
          } else {
            wishBtn.classList.remove('text-red-500');
            if (svg) svg.setAttribute('fill', 'none');
          }
        } catch (err) {
          if (err.status === 401) {
            toast('Sign in to save your favorite dishes.', 'info');
            setTimeout(() => { window.location.href = `/login?next=${encodeURIComponent(location.pathname)}`; }, 700);
          } else {
            toast(err.message, 'error');
          }
        }
      }
    });
  }

  // IntersectionObserver for scroll reveal
  let revealObserver = null;
  function observeReveals() {
    const els = document.querySelectorAll('.reveal:not(.is-visible)');
    if (!('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('is-visible'));
      return;
    }
    if (!revealObserver) {
      revealObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            revealObserver.unobserve(entry.target);
          }
        });
      }, { threshold: 0.08, rootMargin: '0px 0px -24px 0px' });
    }
    els.forEach((el) => revealObserver.observe(el));
  }

  // Auto-init shared chrome
  document.addEventListener('DOMContentLoaded', () => {
    applyTheme(getTheme());
    renderNavbar();
    renderFooter();
    bindGlobalCardActions();
    refreshSessionUi();
    observeReveals();
  });

  window.THUI = {
    applyTheme,
    toggleTheme,
    logoSvg,
    starIcons,
    toast,
    statusBadge,
    updateCartBadge,
    refreshSessionUi,
    foodCard,
    observeReveals,
    logout
  };
})();
