import { api } from '../api-client.js';
import { esc, fmtDateShort, fmtPrice, icons } from '../format.js';
import { state, isCurrent } from '../state.js';
import { goLogin } from '../ui.js';

export async function viewTickets(token) {
  if (!state.user) return goLogin('#/tickets');
  const app = document.getElementById('app');
  app.innerHTML = `<div class="container page-medium"><div class="skeleton" style="height:200px"></div></div>`;

  const { registrations } = await api('/registrations');
  if (!isCurrent(token)) return;

  const active = registrations.filter((r) => r.status === 'confirmed');
  const cancelled = registrations.filter((r) => r.status !== 'confirmed');

  const card = (reg) => {
    const cancelledReg = reg.status !== 'confirmed';
    return `
      <div class="ticket-card ${cancelledReg ? 'cancelled' : ''}">
        <div class="tc-img">${reg.imageUrl ? `<img src="${esc(reg.imageUrl)}" alt="" onerror="this.remove()" />` : ''}</div>
        <div class="tc-body">
          <h3>${esc(reg.eventTitle)}</h3>
          <div class="tc-meta">${icons.calendar} ${esc(fmtDateShort(reg.startsAt))}</div>
          <div class="tc-meta">${icons.pin} ${esc(reg.venue)} · ${esc(reg.city)}</div>
          <div class="tc-meta" style="margin-top:6px">
            ${esc(reg.ticketName)} · ${reg.quantity} ${reg.quantity > 1 ? 'pessoas' : 'pessoa'}
          </div>
          <span class="tc-code">${esc(reg.code)}</span>
        </div>
        <div class="tc-side">
          <div style="text-align:right">
            <span class="badge ${cancelledReg ? 'badge-red' : 'badge-green'}">${cancelledReg ? 'Cancelada' : 'Confirmada'}</span>
            <div class="price-value" style="margin-top:8px">${fmtPrice(reg.totalPrice)}</div>
          </div>
          <div style="display:flex;gap:8px">
            <a class="btn btn-ghost btn-sm" href="#/event/${reg.eventId}">Ver evento</a>
            ${cancelledReg ? '' : `<button class="btn btn-danger-soft btn-sm" data-action="cancel-registration" data-id="${reg.id}">Cancelar</button>`}
          </div>
        </div>
      </div>`;
  };

  app.innerHTML = `
    <div class="container page-medium" style="padding-top:36px">
      <div class="section-head">
        <div>
          <h1 style="font-size:1.7rem;font-weight:800">Meus ingressos</h1>
          <p class="muted">${active.length} inscrição${active.length === 1 ? '' : 'ões'} ativa${active.length === 1 ? '' : 's'}</p>
        </div>
        <a class="btn btn-soft btn-sm" href="#/">Explorar eventos</a>
      </div>
      ${registrations.length === 0
        ? `<div class="empty-state">
             <div class="empty-icon">🎟️</div>
             <h3>Você ainda não tem inscrições</h3>
             <p>Descubra eventos e garanta sua vaga em poucos cliques.</p>
             <a class="btn btn-primary" href="#/">Explorar eventos</a>
           </div>`
        : [...active, ...cancelled].map(card).join('')}
    </div>`;
}
