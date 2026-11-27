import { api } from '../api-client.js';
import { esc, fmtDateShort, fmtMoney, fmtPrice, icons } from '../format.js';
import { state, isCurrent } from '../state.js';
import { errorView, goLogin } from '../ui.js';

export async function viewManage(id, token) {
  if (!state.user) return goLogin(`#/manage/${id}`);
  const app = document.getElementById('app');
  app.innerHTML = `<div class="container page-medium"><div class="skeleton" style="height:240px"></div></div>`;

  let data;
  try {
    const [eventRes, regsRes] = await Promise.all([
      api(`/events/${id}`),
      api(`/events/${id}/registrations`),
    ]);
    data = { event: eventRes.event, registrations: regsRes.registrations };
  } catch (error) {
    if (error.status === 403) {
      return errorView('Você não tem permissão para gerenciar este evento.');
    }
    throw error;
  }
  if (!isCurrent(token)) return;

  const { event, registrations } = data;
  if (!event.isOrganizer) return errorView('Você não tem permissão para gerenciar este evento.');

  const confirmed = registrations.filter((r) => r.status === 'confirmed');
  const totalPeople = confirmed.reduce((sum, r) => sum + r.quantity, 0);
  const checkedIn = confirmed.reduce((sum, r) => sum + (r.checkedIn ? r.quantity : 0), 0);
  const revenue = confirmed.reduce((sum, r) => sum + r.totalPrice, 0);
  const capacity = event.ticketTypes.reduce((sum, t) => sum + t.quantity, 0);
  const sold = event.ticketTypes.reduce((sum, t) => sum + t.sold, 0);

  const rows = registrations.map((reg) => `
    <tr>
      <td>
        <strong style="display:block">${esc(reg.userName)}</strong>
        <span class="muted" style="font-size:0.78rem">${esc(reg.userEmail)}</span>
      </td>
      <td>${esc(reg.ticketName)}</td>
      <td>${reg.quantity}</td>
      <td><code style="font-size:0.78rem">${esc(reg.code)}</code></td>
      <td>${fmtPrice(reg.totalPrice)}</td>
      <td>
        ${reg.status === 'cancelled'
          ? '<span class="badge badge-red">Cancelada</span>'
          : reg.checkedIn
            ? '<span class="badge badge-green">Presente</span>'
            : '<span class="badge badge-gray">Aguardando</span>'}
      </td>
      <td style="text-align:right">
        <div class="row-actions">
          ${reg.status === 'confirmed'
            ? `<button class="btn btn-sm ${reg.checkedIn ? 'btn-ghost' : 'btn-soft'}" data-action="checkin" data-id="${reg.id}" data-checked="${reg.checkedIn ? '1' : '0'}">
                 ${reg.checkedIn ? 'Desfazer' : 'Check-in'}
               </button>
               <button class="btn btn-danger-soft btn-sm" data-action="cancel-registration" data-id="${reg.id}">Cancelar inscrição</button>`
            : ''}
        </div>
      </td>
    </tr>`).join('');

  app.innerHTML = `
    <div class="container page-medium" style="padding-top:32px">
      <a class="back-link" href="#/my-events">${icons.arrowLeft} Meus eventos</a>
      <div class="section-head" style="margin-bottom:8px">
        <div>
          <h1 style="font-size:1.6rem;font-weight:800">${esc(event.title)}</h1>
          <p class="muted">${esc(fmtDateShort(event.startsAt))} · ${esc(event.venue)} · ${esc(event.city)}</p>
          <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap">
            ${event.status === 'cancelled' ? '<span class="badge badge-red">Evento cancelado</span>' : event.status === 'esgotado' ? '<span class="badge badge-amber">Esgotado</span>' : '<span class="badge badge-green">Publicado</span>'}
            <span class="badge badge-purple">${esc(event.category)}</span>
          </div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <a class="btn btn-soft btn-sm" href="#/edit/${event.id}">Editar evento</a>
          <a class="btn btn-ghost btn-sm" href="/api/events/${event.id}/registrations.csv">Exportar CSV</a>
          <a class="btn btn-ghost btn-sm" href="#/event/${event.id}">Ver página</a>
          <button class="btn ${event.status === 'cancelled' ? 'btn-soft' : 'btn-danger-soft'} btn-sm"
                  data-action="toggle-event-status" data-id="${event.id}" data-status="${event.status === 'cancelled' ? 'published' : 'cancelled'}">
            ${event.status === 'cancelled' ? 'Reativar evento' : 'Cancelar evento'}
          </button>
        </div>
      </div>

      <div class="stats-grid">
        <div class="stat-card"><span>Inscritos</span><strong>${totalPeople}</strong></div>
        <div class="stat-card"><span>Check-ins</span><strong>${checkedIn}</strong></div>
        <div class="stat-card"><span>Ingressos vendidos</span><strong>${sold}<span class="muted" style="font-size:0.85rem;font-weight:500"> / ${capacity}</span></strong></div>
        <div class="stat-card"><span>Receita</span><strong style="font-size:1.25rem">${fmtMoney(revenue)}</strong></div>
      </div>

      <div class="panel">
        <div class="panel-head">
          <h2>Participantes (${confirmed.length})</h2>
          <span class="muted small">Atualizado agora</span>
        </div>
        ${registrations.length === 0
          ? `<div class="empty-state" style="border:none;border-radius:0">
               <div class="empty-icon">👥</div>
               <h3>Nenhuma inscrição ainda</h3>
               <p>Compartilhe o link do evento para começar a receber inscrições.</p>
               <button class="btn btn-primary" data-action="copy-link" data-url="${esc(location.origin + '/#/event/' + event.id)}">Copiar link do evento</button>
             </div>`
          : `<div class="table-wrap">
               <table class="data">
                 <thead>
                   <tr>
                     <th>Participante</th><th>Ingresso</th><th>Qtd</th><th>Código</th>
                     <th>Total</th><th>Status</th><th style="text-align:right">Ação</th>
                   </tr>
                 </thead>
                 <tbody>${rows}</tbody>
               </table>
             </div>`}
      </div>
    </div>`;
}
