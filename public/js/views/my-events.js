import { api } from '../api-client.js';
import { esc, fmtDateShort } from '../format.js';
import { state, isCurrent } from '../state.js';
import { goLogin } from '../ui.js';

export async function viewMyEvents(token) {
  if (!state.user) return goLogin('#/my-events');
  const app = document.getElementById('app');
  app.innerHTML = `<div class="container page-medium"><div class="skeleton" style="height:200px"></div></div>`;

  const { events } = await api('/events?mine=1');
  if (!isCurrent(token)) return;

  app.innerHTML = `
    <div class="container page-medium" style="padding-top:36px">
      <div class="section-head">
        <div>
          <h1 style="font-size:1.7rem;font-weight:800">Meus eventos</h1>
          <p class="muted">Gerencie seus eventos, participantes e check-ins.</p>
        </div>
        <a class="btn btn-primary" href="#/create">+ Criar evento</a>
      </div>
      ${events.length === 0
        ? `<div class="empty-state">
             <div class="empty-icon">📅</div>
             <h3>Você ainda não criou eventos</h3>
             <p>Publique seu primeiro evento e comece a receber inscrições.</p>
             <a class="btn btn-primary" href="#/create">Criar meu primeiro evento</a>
           </div>`
        : `<div class="panel">
             ${events.map((ev) => `
               <div class="my-event-row">
                 <div class="my-event-thumb">
                   ${ev.imageUrl ? `<img src="${esc(ev.imageUrl)}" alt="" onerror="this.remove()" />` : ''}
                 </div>
                 <div class="my-event-info">
                   <strong>${esc(ev.title)}</strong>
                   <span>${esc(fmtDateShort(ev.startsAt))} · ${esc(ev.city)}</span>
                   <div style="display:flex;gap:8px;margin-top:6px;flex-wrap:wrap">
                     ${ev.status === 'cancelled' ? '<span class="badge badge-red">Cancelado</span>' : ev.status === 'esgotado' ? '<span class="badge badge-amber">Esgotado</span>' : '<span class="badge badge-green">Publicado</span>'}
                     <span class="badge badge-purple">${ev.sold} / ${ev.capacity} vendidos</span>
                   </div>
                 </div>
                 <div style="display:flex;gap:8px;flex-wrap:wrap">
                   <a class="btn btn-ghost btn-sm" href="#/event/${ev.id}">Ver página</a>
                   <a class="btn btn-soft btn-sm" href="#/edit/${ev.id}">Editar</a>
                   <a class="btn btn-primary btn-sm" href="#/manage/${ev.id}">Gerenciar</a>
                 </div>
               </div>`).join('')}
           </div>`}
    </div>`;
}
