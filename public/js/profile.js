// Profile Management, Password Change & Wishlist Page
document.addEventListener('DOMContentLoaded', async () => {
  try {
    const me = await THApi.get('/api/auth/me');
    const u = me.user;
    document.getElementById('profile-name-head').textContent = u.name;
    document.getElementById('profile-email-head').textContent = `${u.email} · ${u.is_verified ? 'Verified ✓' : 'Unverified'}`;
    document.getElementById('profile-avatar').textContent = u.name.split(' ').map((s) => s[0]).slice(0, 2).join('').toUpperCase();
    document.getElementById('pf-name').value = u.name || '';
    document.getElementById('pf-phone').value = u.phone || '';
    document.getElementById('pf-address').value = u.address || '';
    document.getElementById('pf-city').value = u.city || '';
    document.getElementById('pf-pincode').value = u.pincode || '';
  } catch {
    location.href = '/login?next=/profile';
    return;
  }

  // Tabs
  document.querySelectorAll('.ptab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.ptab;
      document.querySelectorAll('.ptab-btn').forEach((b) => {
        b.className = b.dataset.ptab === target
          ? 'ptab-btn pill bg-brand-500 text-white px-5 py-2.5 text-sm'
          : 'ptab-btn pill bg-stone-200/60 dark:bg-stone-800 text-stone-700 dark:text-stone-300 px-5 py-2.5 text-sm';
      });
      ['profile', 'wishlist', 'security'].forEach((k) => {
        document.getElementById(`tab-${k}`).classList.toggle('hidden', k !== target);
      });
      if (target === 'wishlist') loadWishlist();
    });
  });

  async function loadWishlist() {
    const host = document.getElementById('wishlist-grid');
    try {
      const data = await THApi.get('/api/cart/wishlist');
      if (!data.items.length) {
        host.innerHTML = `<div class="col-span-full card p-12 text-center text-stone-500">Your wishlist is empty. Tap the heart icon on any dish to save it! <br><a href="/menu" class="btn-primary mt-4">Explore Menu</a></div>`;
        return;
      }
      host.innerHTML = data.items.map(THUI.foodCard).join('');
      THUI.observeReveals();
    } catch (err) {
      THUI.toast(err.message, 'error');
    }
  }

  document.getElementById('profile-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    try {
      const res = await THApi.put('/api/auth/profile', {
        name: f.name.value.trim(),
        phone: f.phone.value.trim(),
        address: f.address.value.trim(),
        city: f.city.value.trim(),
        pincode: f.pincode.value.trim()
      });
      document.getElementById('profile-name-head').textContent = res.user.name;
      THUI.toast(res.message);
      THUI.refreshSessionUi();
    } catch (err) {
      THUI.toast(err.message, 'error');
    }
  });

  document.getElementById('password-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    try {
      const res = await THApi.put('/api/auth/change-password', {
        currentPassword: f.currentPassword.value,
        newPassword: f.newPassword.value
      });
      THUI.toast(res.message);
      f.reset();
    } catch (err) {
      THUI.toast(err.message, 'error');
    }
  });
});
