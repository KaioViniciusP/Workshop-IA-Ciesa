import { api } from '../api-client.js';
import {
  esc, fmtDateRange, fmtDateShort, fmtMoney, fmtPrice, icons, initials, isPast,
} from '../format.js';
import { state, nextRenderToken, isCurrent } from '../state.js';
import { goLogin, openModal, showToast } from '../ui.js';

export async function viewEvent(id, token) {
  const app = document.getElementById('app');
  app.innerHTML = `<div class="container page-medium"><div class="skeleton" style="height:420px"></div></div>`;

  const { event } = await api(`/events/${id}`);
  if (!isCurrent(token)) return;

  const past = isPast(event.startsAt);
  const cancelled = event.status === 'cancelled';
  const soldOut = event.status === 'esgotado' || event.ticketTypes.every((t) => t.remaining <= 0);
  const defaultTier = event.ticketTypes.find((t) => t.remaining > 0) || event.ticketTypes[0];

  app.innerHTML = `
    <div class="container" style="padding:26px 0 64px">
      <a class="back-link" href="#/">${icons.arrowLeft} Voltar para eventos</a>

      <div class="event-cover">
        ${event.imageUrl ? `<img src="${esc(event.imageUrl)}" alt="${esc(event.title)}" onerror="this.remove()" />` : ''}
        <div class="cover-text">
          <span class="pill-light">${esc(event.category)}</span>
          <h1>${esc(event.title)}</h1>
        </div>
      </div>

      ${cancelled ? `<div class="form-error" style="margin-top:18px;font-size:0.92rem">Este evento foi cancelado pelo organizador.</div>` : ''}
      ${!cancelled && soldOut ? `<div class="form-error" style="margin-top:18px;font-size:0.92rem">Este evento está esgotado e não aceita inscrições.</div>` : ''}

      <div class="event-layout">
        <div class="event-main">
          <h2>Sobre o evento</h2>
          <p class="description">${esc(event.description || 'Sem descrição informada.')}</p>

          <h2>Informações</h2>
          <div class="info-list">
            <div class="info-item">
              <div class="info-icon">${icons.calendar}</div>
              <div>
                <strong>Data e hora</strong>
                <span>${esc(fmtDateRange(event.startsAt, event.endsAt))}</span>
              </div>
            </div>
            <div class="info-item">
              <div class="info-icon">${icons.pin}</div>
              <div>
                <strong>${esc(event.venue)}</strong>
                <span>${esc([event.address, event.city, event.state].filter(Boolean).join(' · '))}</span>
              </div>
            </div>
          </div>

          <h2>Organização</h2>
          <div class="organizer-box">
            <span class="avatar">${esc(initials(event.organizerName))}</span>
            <div>
              <strong style="display:block;font-size:0.92rem">${esc(event.organizerName)}</strong>
              <span class="muted small">Organizador do evento</span>
            </div>
          </div>
        </div>

        <aside class="ticket-box">
          <h3>Ingressos</h3>
          <p class="box-sub">Escolha o tipo de ingresso e a quantidade</p>

          <div id="tier-list">
            ${event.ticketTypes.map((tier) => `
              <label class="tier ${tier.id === defaultTier?.id ? 'selected' : ''} ${soldOut || tier.remaining <= 0 ? 'disabled' : ''}" data-tier="${tier.id}">
                <input type="radio" name="tier" value="${tier.id}" ${tier.id === defaultTier?.id ? 'checked' : ''} ${soldOut || tier.remaining <= 0 ? 'disabled' : ''} />
                <span class="tier-radio"></span>
                <span class="tier-info">
                  <span class="tier-name">${esc(tier.name)}</span>
                  <span class="tier-avail ${!soldOut && tier.remaining > 0 && tier.remaining <= 20 ? 'low' : ''}">
                    ${soldOut || tier.remaining <= 0 ? 'Esgotado' : `${tier.remaining} disponíveis`}
                  </span>
                </span>
                <span class="tier-price ${tier.priceCents === 0 ? 'free' : ''}">${fmtPrice(tier.priceCents)}</span>
              </label>`).join('')}
          </div>

          <div class="qty-row">
            <label for="qty">Quantidade</label>
            <select id="qty" class="select-input"></select>
          </div>

          <div class="total-row">
            <span>Total</span>
            <strong id="total-value">—</strong>
          </div>

          <div id="register-area"></div>

          <div class="ticket-note">
            ${icons.info}
            <span>Sua inscrição é confirmada na hora. Você recebe um código único para apresentar no evento.</span>
          </div>
        </aside>
      </div>
    </div>`;

  const tierList = document.getElementById('tier-list');
  const qtySelect = document.getElementById('qty');
  const totalValue = document.getElementById('total-value');
  const registerArea = document.getElementById('register-area');

  function selectedTier() {
    const checked = tierList.querySelector('input[name="tier"]:checked');
    return event.ticketTypes.find((t) => String(t.id) === checked?.value) || null;
  }

  function updateTotal() {
    const tier = selectedTier();
    if (!tier) {
      totalValue.textContent = '—';
      return;
    }
    const qty = Number(qtySelect.value) || 1;
    totalValue.textContent = tier.priceCents === 0 ? 'Gratuito' : fmtMoney(tier.priceCents * qty);
  }

  function refreshQty() {
    const tier = selectedTier();
    qtySelect.innerHTML = '';
    if (!tier) return;
    const max = Math.min(10, Math.max(tier.remaining, 1));
    for (let i = 1; i <= max; i += 1) {
      qtySelect.add(new Option(String(i), String(i)));
    }
    updateTotal();
  }

  tierList.addEventListener('change', (changeEvent) => {
    if (changeEvent.target.name !== 'tier') return;
    tierList.querySelectorAll('.tier').forEach((el) => {
      el.classList.toggle('selected', String(el.dataset.tier) === changeEvent.target.value);
    });
    refreshQty();
  });

  qtySelect.addEventListener('change', updateTotal);

  function renderRegisterButton() {
    if (event.isOrganizer) {
      registerArea.innerHTML = `
        <a class="btn btn-primary btn-block" href="#/manage/${event.id}">Gerenciar evento</a>
        <div class="organizer-actions">
          <a class="btn btn-ghost btn-block btn-sm" href="#/edit/${event.id}">Editar evento</a>
          <button class="btn btn-ghost btn-block btn-sm" data-action="copy-link" data-url="${esc(location.origin + '/#/event/' + event.id)}">Copiar link de divulgação</button>
        </div>`;
      return;
    }
    if (cancelled) {
      registerArea.innerHTML = `<button class="btn btn-ghost btn-block" disabled>Evento cancelado</button>`;
      return;
    }
    if (past) {
      registerArea.innerHTML = `<button class="btn btn-ghost btn-block" disabled>Evento encerrado</button>`;
      return;
    }
    if (soldOut) {
      registerArea.innerHTML = `<button class="btn btn-ghost btn-block" disabled>Inscrições encerradas — evento esgotado</button>`;
      return;
    }
    if (!state.user) {
      registerArea.innerHTML = `<button class="btn btn-primary btn-block btn-lg" id="btn-register">Entrar para se inscrever</button>`;
      document.getElementById('btn-register').addEventListener('click', () => goLogin(`#/event/${event.id}`));
      return;
    }
    registerArea.innerHTML = `<button class="btn btn-primary btn-block btn-lg" id="btn-register">Fazer inscrição</button>`;
    document.getElementById('btn-register').addEventListener('click', async () => {
      const tier = selectedTier();
      if (!tier) return;
      const button = document.getElementById('btn-register');
      button.disabled = true;
      button.textContent = 'Processando...';
      try {
        const { registration } = await api('/registrations', {
          method: 'POST',
          body: { eventId: event.id, ticketTypeId: tier.id, quantity: Number(qtySelect.value) },
        });
        openModal(`
          <div class="modal-icon">✓</div>
          <h2>Inscrição confirmada!</h2>
          <p>Você garantiu <strong>${registration.quantity} ${registration.quantity > 1 ? 'vagas' : 'vaga'}</strong> em <strong>${esc(event.title)}</strong>.</p>
          <div class="success-code">
            <span>Código da inscrição</span>
            <strong>${esc(registration.code)}</strong>
          </div>
          <p class="small">Guarde este código. Ele será solicitado na entrada do evento.</p>
          <div class="modal-actions">
            <a class="btn btn-primary" href="#/tickets" data-close>Ver meus ingressos</a>
            <button class="btn btn-ghost" data-close>Fechar</button>
          </div>
        `);
        viewEvent(event.id, nextRenderToken());
      } catch (error) {
        showToast(error.message, 'error');
        button.disabled = false;
        button.textContent = 'Fazer inscrição';
      }
    });
  }

  refreshQty();
  renderRegisterButton();
}
