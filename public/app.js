/* Ingressa — SPA (bootstrap, roteador e ações globais) */

import { api } from './js/api-client.js';
import { esc, icons, initials } from './js/format.js';
import { state, nextRenderToken, isCurrent } from './js/state.js';
import { closeModal, confirmDialog, errorView, goLogin, showToast } from './js/ui.js';
import { eventFormHtml, bindEventForm } from './js/event-form.js';
import { viewHome } from './js/views/home.js';
import { viewEvent } from './js/views/event.js';
import { authView } from './js/views/auth.js';
import { viewTickets } from './js/views/tickets.js';
import { viewMyEvents } from './js/views/my-events.js';
import { viewManage } from './js/views/manage.js';

const app = document.getElementById('app');
const header = document.getElementById('site-header');

/* -------------------------------- header -------------------------------- */

function renderHeader() {
  const user = state.user;
  header.innerHTML = `
    <div class="container header-inner">
      <a class="brand" href="#/">
        <span class="logo-mark">in</span>
        <span>Ingressa</span>
      </a>
      <nav class="main-nav">
        <a href="#/">Explorar</a>
        <a href="#/tickets">Meus ingressos</a>
        <a href="#/my-events">Meus eventos</a>
      </nav>
      <div class="header-actions">
        ${user ? `
          <a class="btn btn-soft btn-sm mobile-create" href="#/create" title="Criar evento">+</a>
          <a class="btn btn-soft btn-sm desktop-only" href="#/create">+ Criar evento</a>
          <a class="user-chip" href="#/my-events" title="Meus eventos">
            <span class="avatar">${esc(initials(user.name))}</span>
            <span class="uname">${esc(user.name.split(' ')[0])}</span>
          </a>
          <button class="btn btn-ghost btn-sm" data-action="logout">Sair</button>
        ` : `
          <a class="btn btn-ghost btn-sm" href="#/login">Entrar</a>
          <a class="btn btn-primary btn-sm" href="#/signup">Criar conta</a>
        `}
      </div>
    </div>`;
}

/* -------------------------------- create/edit ---------------------------- */

function viewCreate() {
  if (!state.user) return goLogin('#/create');
  app.innerHTML = `
    <div class="container page-medium" style="padding-top:36px">
      <div class="section-head">
        <div>
          <h1 style="font-size:1.7rem;font-weight:800">Criar evento</h1>
          <p class="muted">Publique seu evento e comece a receber inscrições.</p>
        </div>
        <a class="btn btn-ghost btn-sm" href="#/my-events">Meus eventos</a>
      </div>
      ${eventFormHtml()}
    </div>`;
  bindEventForm(document.getElementById('event-form'));
}

async function viewEdit(id, token) {
  if (!state.user) return goLogin(`#/edit/${id}`);
  app.innerHTML = `<div class="container page-medium"><div class="skeleton" style="height:240px"></div></div>`;

  let event;
  try {
    ({ event } = await api(`/events/${id}`));
  } catch (error) {
    if (error.status === 403) return errorView('Você não tem permissão para editar este evento.');
    throw error;
  }
  if (!isCurrent(token)) return;
  if (!event.isOrganizer) return errorView('Você não tem permissão para editar este evento.');

  app.innerHTML = `
    <div class="container page-medium" style="padding-top:36px">
      <a class="back-link" href="#/manage/${event.id}">${icons.arrowLeft} Voltar para o gerenciamento</a>
      <div class="section-head">
        <div>
          <h1 style="font-size:1.7rem;font-weight:800">Editar evento</h1>
          <p class="muted">Atualize as informações, o endereço e os lotes de ingressos.</p>
        </div>
        <a class="btn btn-ghost btn-sm" href="#/my-events">Meus eventos</a>
      </div>
      ${eventFormHtml(event)}
    </div>`;
  bindEventForm(document.getElementById('event-form'), {
    event,
    onDone: (saved) => { location.hash = `#/manage/${saved.id}`; },
  });
}

/* -------------------------------- router --------------------------------- */

async function router() {
  const token = nextRenderToken();
  const raw = location.hash || '#/';
  const [pathPart, queryPart] = raw.slice(1).split('?');
  const params = new URLSearchParams(queryPart || '');
  const parts = pathPart.split('/').filter(Boolean);
  window.scrollTo(0, 0);

  try {
    if (parts.length === 0) {
      await viewHome(params, token);
    } else if (parts[0] === 'event' && parts[1]) {
      await viewEvent(Number(parts[1]), token);
    } else if (parts[0] === 'login') {
      if (state.user) return (location.hash = '#/');
      authView('login', {
        onAuthenticated: (user) => { state.user = user; renderHeader(); },
      });
    } else if (parts[0] === 'signup') {
      if (state.user) return (location.hash = '#/');
      authView('signup', {
        onAuthenticated: (user) => { state.user = user; renderHeader(); },
      });
    } else if (parts[0] === 'tickets') {
      await viewTickets(token);
    } else if (parts[0] === 'my-events') {
      await viewMyEvents(token);
    } else if (parts[0] === 'manage' && parts[1]) {
      await viewManage(Number(parts[1]), token);
    } else if (parts[0] === 'create') {
      viewCreate();
    } else if (parts[0] === 'edit' && parts[1]) {
      await viewEdit(Number(parts[1]), token);
    } else {
      errorView('Página não encontrada.');
    }
  } catch (error) {
    if (!isCurrent(token)) return;
    if (error.status === 404) {
      return errorView('Evento não encontrado.');
    }
    errorView(error.message || 'Erro inesperado.');
  }
}

/* ---------------------------- global handlers ---------------------------- */

document.addEventListener('click', async (event) => {
  const trigger = event.target.closest('[data-action]');
  if (!trigger) return;
  const action = trigger.dataset.action;

  if (action === 'logout') {
    event.preventDefault();
    try {
      await api('/auth/logout', { method: 'POST' });
      state.user = null;
      renderHeader();
      showToast('Você saiu da sua conta.');
      location.hash = '#/';
    } catch (error) {
      showToast(error.message, 'error');
    }
    return;
  }

  if (action === 'copy-link') {
    event.preventDefault();
    const url = trigger.dataset.url || location.href;
    try {
      await navigator.clipboard.writeText(url);
      showToast('Link copiado para a área de transferência!');
    } catch {
      showToast(url);
    }
    return;
  }

  if (action === 'cancel-registration') {
    event.preventDefault();
    const id = trigger.dataset.id;
    const ok = await confirmDialog({
      title: 'Cancelar inscrição?',
      message: 'Esta ação cancela a inscrição e libera a vaga do participante. Não pode ser desfeita.',
      confirmLabel: 'Cancelar inscrição',
      danger: true,
    });
    if (!ok) return;
    try {
      await api(`/registrations/${id}/cancel`, { method: 'POST' });
      showToast('Inscrição cancelada.');
      router();
    } catch (error) {
      showToast(error.message, 'error');
    }
    return;
  }

  if (action === 'checkin') {
    event.preventDefault();
    const id = trigger.dataset.id;
    const checkedIn = trigger.dataset.checked !== '1';
    trigger.disabled = true;
    try {
      await api(`/registrations/${id}/checkin`, { method: 'POST', body: { checkedIn } });
      showToast(checkedIn ? 'Check-in confirmado!' : 'Check-in desfeito.');
      router();
    } catch (error) {
      showToast(error.message, 'error');
      trigger.disabled = false;
    }
    return;
  }

  if (action === 'toggle-event-status') {
    event.preventDefault();
    const id = trigger.dataset.id;
    const status = trigger.dataset.status;
    const cancelling = status === 'cancelled';
    const ok = await confirmDialog({
      title: cancelling ? 'Cancelar este evento?' : 'Reativar este evento?',
      message: cancelling
        ? 'O evento deixará de aceitar novas inscrições e ficará marcado como cancelado. Você poderá reativá-lo depois.'
        : 'O evento voltará a aparecer na listagem pública e aceitará novas inscrições.',
      confirmLabel: cancelling ? 'Cancelar evento' : 'Reativar evento',
      danger: cancelling,
    });
    if (!ok) return;
    try {
      await api(`/events/${id}/status`, { method: 'PATCH', body: { status } });
      showToast(cancelling ? 'Evento cancelado.' : 'Evento reativado.');
      router();
    } catch (error) {
      showToast(error.message, 'error');
    }
  }
});

window.addEventListener('hashchange', () => {
  closeModal();
  router();
});

(async function init() {
  try {
    const { user } = await api('/auth/me');
    state.user = user;
  } catch {
    state.user = null;
  }
  renderHeader();
  if (!location.hash) location.hash = '#/';
  await router();
})();
