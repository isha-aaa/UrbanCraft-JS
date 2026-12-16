document.addEventListener('DOMContentLoaded', () => {
  UrbanCart.renderNavbar('auth');
  UrbanCart.renderFooter();

  const tabLogin = document.getElementById('tab-login');
  const tabRegister = document.getElementById('tab-register');
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');

  const params = new URLSearchParams(window.location.search);
  const redirect = params.get('redirect');

  function showTab(mode) {
    const isLogin = mode === 'login';
    tabLogin.classList.toggle('active', isLogin);
    tabRegister.classList.toggle('active', !isLogin);
    loginForm.style.display = isLogin ? 'block' : 'none';
    registerForm.style.display = isLogin ? 'none' : 'block';
  }

  tabLogin.addEventListener('click', () => showTab('login'));
  tabRegister.addEventListener('click', () => showTab('register'));

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = loginForm.querySelector('button[type="submit"]');
    btn.disabled = true;
    btn.textContent = 'Signing in...';

    try {
      const data = await UrbanCart.apiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: document.getElementById('login-email').value.trim(),
          password: document.getElementById('login-password').value
        })
      });

      UrbanCart.setAuth(data.token, data.user);
      UrbanCart.showToast(`Welcome back, ${data.user.full_name}!`, 'success');

      setTimeout(() => {
        if (redirect) {
          window.location.href = redirect;
        } else if (data.user.role === 'admin') {
          window.location.href = '/admin.html';
        } else {
          window.location.href = '/index.html';
        }
      }, 350);
    } catch (err) {
      UrbanCart.showToast(err.message, 'error');
      btn.disabled = false;
      btn.textContent = 'Sign In';
    }
  });

  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = registerForm.querySelector('button[type="submit"]');
    btn.disabled = true;
    btn.textContent = 'Creating account...';

    try {
      const data = await UrbanCart.apiFetch('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          full_name: document.getElementById('reg-name').value.trim(),
          email: document.getElementById('reg-email').value.trim(),
          password: document.getElementById('reg-password').value,
          phone: document.getElementById('reg-phone').value.trim(),
          address: document.getElementById('reg-address').value.trim()
        })
      });

      UrbanCart.setAuth(data.token, data.user);
      UrbanCart.showToast('Account created successfully!', 'success');
      setTimeout(() => {
        window.location.href = redirect || '/index.html';
      }, 350);
    } catch (err) {
      UrbanCart.showToast(err.message, 'error');
      btn.disabled = false;
      btn.textContent = 'Create Account';
    }
  });
});
