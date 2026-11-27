import { api } from '../api-client.js';
import { showToast } from '../ui.js';

export function authView(mode, { onAuthenticated } = {}) {
  const app = document.getElementById('app');
  const isLogin = mode === 'login';
  app.innerHTML = `
    <div class="container page-narrow">
      <div class="auth-card">
        <div class="auth-head">
          <h1>${isLogin ? 'Bem-vindo de volta' : 'Crie sua conta'}</h1>
          <p>${isLogin ? 'Entre para gerenciar suas inscrições e eventos.' : 'Leva menos de um minuto para começar.'}</p>
        </div>
        <div class="form-error hidden" id="auth-error"></div>
        <form id="auth-form" novalidate>
          ${isLogin ? '' : `
            <div class="form-group">
              <label for="name">Nome completo</label>
              <input class="input" id="name" name="name" type="text" placeholder="Seu nome" autocomplete="name" required />
            </div>`}
          <div class="form-group">
            <label for="email">E-mail</label>
            <input class="input" id="email" name="email" type="email" placeholder="voce@exemplo.com" autocomplete="email" required />
          </div>
          <div class="form-group">
            <label for="password">Senha</label>
            <input class="input" id="password" name="password" type="password" placeholder="Mínimo de 6 caracteres" autocomplete="${isLogin ? 'current-password' : 'new-password'}" required />
          </div>
          <button class="btn btn-primary btn-block btn-lg" type="submit">${isLogin ? 'Entrar' : 'Criar conta'}</button>
        </form>
        <div class="auth-switch">
          ${isLogin
            ? 'Ainda não tem conta? <a href="#/signup">Cadastre-se</a>'
            : 'Já tem uma conta? <a href="#/login">Entrar</a>'}
        </div>
      </div>
    </div>`;

  const form = document.getElementById('auth-form');
  const errorBox = document.getElementById('auth-error');

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    errorBox.classList.add('hidden');
    const button = form.querySelector('button[type="submit"]');
    const data = Object.fromEntries(new FormData(form).entries());
    button.disabled = true;
    button.textContent = 'Aguarde...';
    try {
      const { user } = await api(isLogin ? '/auth/login' : '/auth/register', {
        method: 'POST',
        body: data,
      });
      if (onAuthenticated) onAuthenticated(user);
      showToast(isLogin ? `Bem-vindo, ${user.name.split(' ')[0]}!` : 'Conta criada com sucesso!');
      const redirect = sessionStorage.getItem('postLoginRedirect');
      sessionStorage.removeItem('postLoginRedirect');
      location.hash = redirect || '#/';
    } catch (error) {
      errorBox.textContent = error.message;
      errorBox.classList.remove('hidden');
      button.disabled = false;
      button.textContent = isLogin ? 'Entrar' : 'Criar conta';
    }
  });
}
