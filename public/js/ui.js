import { esc } from './format.js';

export function showToast(message, type = 'success') {
  const root = document.getElementById('toast-root');
  const el = document.createElement('div');
  el.className = `toast ${type === 'error' ? 'error' : ''}`;
  el.textContent = message;
  root.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

export function openModal(html, { onMount } = {}) {
  closeModal();
  const root = document.getElementById('modal-root');
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}</div>`;
  overlay.addEventListener('click', (event) => {
    if (event.target === overlay || event.target.closest('[data-close]')) closeModal();
  });
  root.appendChild(overlay);
  document.body.style.overflow = 'hidden';
  if (onMount) onMount(overlay);
  return overlay;
}

export function closeModal() {
  const root = document.getElementById('modal-root');
  root.innerHTML = '';
  document.body.style.overflow = '';
}

export function confirmDialog({ title, message, confirmLabel = 'Confirmar', danger = false }) {
  return new Promise((resolve) => {
    const overlay = openModal(`
      <h2>${esc(title)}</h2>
      <p>${esc(message)}</p>
      <div class="modal-actions">
        <button class="btn btn-ghost" data-close>Cancelar</button>
        <button class="btn ${danger ? 'btn-danger-soft' : 'btn-primary'}" data-confirm>${esc(confirmLabel)}</button>
      </div>
    `);
    overlay.querySelector('[data-confirm]').addEventListener('click', () => {
      closeModal();
      resolve(true);
    });
    overlay.addEventListener('click', (event) => {
      if (event.target === overlay || event.target.closest('[data-close]')) resolve(false);
    });
  });
}

export function goLogin(nextHash) {
  sessionStorage.setItem('postLoginRedirect', nextHash || location.hash || '#/');
  location.hash = '#/login';
}

export function errorView(message) {
  const app = document.getElementById('app');
  app.innerHTML = `
    <div class="container page-medium">
      <div class="empty-state">
        <div class="empty-icon">😕</div>
        <h3>Não foi possível carregar</h3>
        <p>${esc(message)}</p>
        <a class="btn btn-primary" href="#/">Voltar para o início</a>
      </div>
    </div>`;
}
