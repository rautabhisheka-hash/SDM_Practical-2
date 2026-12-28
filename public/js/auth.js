// Login, Register, OTP Verification & Forgot/Reset Password
document.addEventListener('DOMContentLoaded', () => {
  const params = new URLSearchParams(location.search);
  const nextUrl = params.get('next') || '/';

  // ===== LOGIN =====
  const loginForm = document.getElementById('login-form');
  const loginOtpForm = document.getElementById('login-otp-form');
  let pendingEmail = '';

  loginForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('li-email').value.trim();
    const password = document.getElementById('li-pass').value;
    try {
      const res = await THApi.post('/api/auth/login', { email, password });
      THApi.setSession(res.token, res.user);
      THUI.toast(res.message);
      setTimeout(() => {
        if (res.user.role === 'admin' && nextUrl === '/') location.href = '/admin';
        else location.href = nextUrl;
      }, 450);
    } catch (err) {
      if (err.data?.requiresVerification) {
        pendingEmail = err.data.email || email;
        loginOtpForm.classList.remove('hidden');
        document.getElementById('login-otp-hint').innerHTML = err.data.demoOtp
          ? `Account needs verification. Demo OTP: <strong class="font-mono text-base">${err.data.demoOtp}</strong>`
          : 'Check your email for your 6-digit verification OTP.';
      }
      THUI.toast(err.message, 'error');
    }
  });

  loginOtpForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const code = document.getElementById('login-otp-code').value.trim();
      const res = await THApi.post('/api/auth/verify-otp', { email: pendingEmail, code });
      THApi.setSession(res.token, res.user);
      THUI.toast(res.message);
      setTimeout(() => { location.href = nextUrl; }, 450);
    } catch (err) {
      THUI.toast(err.message, 'error');
    }
  });

  // ===== REGISTER + OTP =====
  const regForm = document.getElementById('register-form');
  const otpForm = document.getElementById('otp-form');

  regForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      name: document.getElementById('reg-name').value.trim(),
      email: document.getElementById('reg-email').value.trim(),
      phone: document.getElementById('reg-phone').value.trim(),
      password: document.getElementById('reg-pass').value
    };
    try {
      const res = await THApi.post('/api/auth/register', payload);
      pendingEmail = res.email;
      regForm.classList.add('hidden');
      otpForm.classList.remove('hidden');
      document.getElementById('otp-demo-box').innerHTML = res.demoOtp
        ? `OTP sent to <strong>${THApi.escapeHtml(pendingEmail)}</strong>.<br>Demo Mode OTP: <strong class="font-mono text-lg tracking-widest">${res.demoOtp}</strong>`
        : `We sent a 6-digit verification code to <strong>${THApi.escapeHtml(pendingEmail)}</strong>.`;
      THUI.toast(res.message, 'info');
    } catch (err) {
      THUI.toast(err.message, 'error');
    }
  });

  otpForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const code = document.getElementById('otp-code').value.trim();
      const res = await THApi.post('/api/auth/verify-otp', { email: pendingEmail, code });
      THApi.setSession(res.token, res.user);
      THUI.toast(res.message);
      setTimeout(() => { location.href = '/'; }, 500);
    } catch (err) {
      THUI.toast(err.message, 'error');
    }
  });

  document.getElementById('resend-otp-btn')?.addEventListener('click', async () => {
    try {
      const res = await THApi.post('/api/auth/resend-otp', { email: pendingEmail, purpose: 'verify_email' });
      if (res.demoOtp) {
        document.getElementById('otp-demo-box').innerHTML = `New OTP generated for <strong>${THApi.escapeHtml(pendingEmail)}</strong>.<br>Demo Mode OTP: <strong class="font-mono text-lg tracking-widest">${res.demoOtp}</strong>`;
      }
      THUI.toast(res.message, 'info');
    } catch (err) {
      THUI.toast(err.message, 'error');
    }
  });

  // ===== FORGOT / RESET PASSWORD =====
  const forgotForm = document.getElementById('forgot-form');
  const resetForm = document.getElementById('reset-form');

  forgotForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('fp-email').value.trim();
    try {
      const res = await THApi.post('/api/auth/forgot-password', { email });
      pendingEmail = email;
      forgotForm.classList.add('hidden');
      resetForm.classList.remove('hidden');
      document.getElementById('fp-demo-box').innerHTML = res.demoOtp
        ? `Reset OTP for <strong>${THApi.escapeHtml(email)}</strong>: <strong class="font-mono text-lg tracking-widest">${res.demoOtp}</strong>`
        : `Enter the 6-digit OTP sent to <strong>${THApi.escapeHtml(email)}</strong>.`;
      THUI.toast(res.message, 'info');
    } catch (err) {
      THUI.toast(err.message, 'error');
    }
  });

  resetForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await THApi.post('/api/auth/reset-password', {
        email: pendingEmail,
        code: document.getElementById('fp-otp').value.trim(),
        newPassword: document.getElementById('fp-pass').value
      });
      THUI.toast(res.message);
      setTimeout(() => { location.href = '/login'; }, 600);
    } catch (err) {
      THUI.toast(err.message, 'error');
    }
  });
});
