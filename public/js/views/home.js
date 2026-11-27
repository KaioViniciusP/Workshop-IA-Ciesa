import { api } from '../api-client.js';
import { CATEGORIES, MONTHS_SHORT, esc, fmtDateShort, fmtPrice, icons, isPast } from '../format.js';
import { isCurrent } from '../state.js';

function skeletonCards(count = 6) {
  return `<div class="event-grid">${Array.from({ length: count }, () => `
    <div class="skeleton">
      <div class="sk-media"></div>
      <div class="sk-line"></div>
      <div class="sk-line short"></div>
      <div class="sk-line short" style="margin-bottom:20px"></div>
    </div>`).join('')}</div>`;
}

function eventCard(ev) {
  const d = new Date(ev.startsAt);
  const free = ev.minPrice === 0;
  const past = isPast(ev.startsAt);
  const soldOut = ev.capacity > 0 && ev.sold >= ev.capacity;
  return `
    <a class="event-card" href="#/event/${ev.id}">
      <div class="card-media">
        ${ev.imageUrl ? `<img src="${esc(ev.imageUrl)}" alt="${esc(ev.title)}" loading="lazy" onerror="this.remove()" />` : ''}
        <div class="date-badge">
          <strong>${d.getDate()}</strong>
          <span>${MONTHS_SHORT[d.getMonth()]}</span>
        </div>
        <span class="card-tag">${esc(ev.category)}</span>
      </div>
      <div class="card-body">
        <h3 class="card-title">${esc(ev.title)}</h3>
        <div class="card-meta">${icons.clock} ${fmtDateShort(ev.startsAt)}</div>
        <div class="card-meta">${icons.pin} ${esc(ev.venue)} · ${esc(ev.city)}${ev.state ? '/' + esc(ev.state) : ''}</div>
        <div class="card-foot">
          <div>
            <span class="price-label">${free ? 'Entrada' : 'A partir de'}</span>
            <span class="price-value ${free ? 'free' : ''}">${fmtPrice(ev.minPrice)}</span>
          </div>
          ${past ? '<span class="sold-out-badge">Encerrado</span>' : soldOut ? '<span class="sold-out-badge">Esgotado</span>' : ''}
        </div>
      </div>
    </a>`;
}

export async function viewHome(params, token) {
  const q = params.get('q') || '';
  const cat = params.get('cat') || 'Todas';

  const app = document.getElementById('app');
  app.innerHTML = `
    <section class="hero">
      <div class="container">
        <span class="hero-eyebrow">✦ Sua próxima experiência começa aqui</span>
        <h1>Descubra eventos incríveis e garanta sua vaga</h1>
        <p class="lead">Encontre festivais, workshops, feiras e muito mais. Crie seu próprio evento em minutos e acompanhe todas as inscrições.</p>
        <form class="search-panel" id="home-search">
          <div class="search-field">
            ${icons.search}
            <input type="text" name="q" value="${esc(q)}" placeholder="Busque por evento, local ou cidade..." aria-label="Buscar eventos" />
          </div>
          <button class="btn btn-primary btn-lg" type="submit">Buscar eventos</button>
        </form>
        <div class="hero-stats" id="hero-stats"></div>
      </div>
    </section>
    <section class="section">
      <div class="container">
        <div class="section-head">
          <div>
            <h2>${q || cat !== 'Todas' ? 'Resultados da busca' : 'Eventos em destaque'}</h2>
            <p>${q ? `Mostrando resultados para “${esc(q)}”` : 'Escolha uma categoria e encontre seu próximo evento'}</p>
          </div>
        </div>
        <div class="chips" id="category-chips">
          <a class="chip ${cat === 'Todas' ? 'active' : ''}" href="#/?cat=Todas${q ? '&q=' + encodeURIComponent(q) : ''}">Todas</a>
          ${CATEGORIES.map((c) => `
            <a class="chip ${cat === c ? 'active' : ''}" href="#/?cat=${encodeURIComponent(c)}${q ? '&q=' + encodeURIComponent(q) : ''}">${esc(c)}</a>
          `).join('')}
        </div>
        <div id="events-area">${skeletonCards()}</div>
      </div>
    </section>`;

  document.getElementById('home-search').addEventListener('submit', (event) => {
    event.preventDefault();
    const term = event.target.querySelector('input[name="q"]').value.trim();
    const search = new URLSearchParams();
    if (term) search.set('q', term);
    if (cat && cat !== 'Todas') search.set('cat', cat);
    location.hash = `#/${search.toString() ? '?' + search.toString() : ''}`;
  });

  const query = new URLSearchParams();
  if (q) query.set('q', q);
  if (cat && cat !== 'Todas') query.set('category', cat);

  const { events } = await api(`/events${query.toString() ? '?' + query : ''}`);
  if (!isCurrent(token)) return;

  const cities = new Set(events.map((e) => e.city)).size;
  const stats = document.getElementById('hero-stats');
  if (stats) {
    stats.innerHTML = `
      <div><strong>${events.length}</strong><span>eventos disponíveis</span></div>
      <div><strong>${cities}</strong><span>cidades</span></div>
      <div><strong>100%</strong><span>inscrição online</span></div>`;
  }

  const area = document.getElementById('events-area');
  if (!area) return;
  area.innerHTML = events.length
    ? `<div class="event-grid">${events.map(eventCard).join('')}</div>`
    : `<div class="empty-state">
         <div class="empty-icon">🔍</div>
         <h3>Nenhum evento encontrado</h3>
         <p>Tente outra busca ou explore outras categorias.</p>
         <a class="btn btn-primary" href="#/">Ver todos os eventos</a>
       </div>`;
}
