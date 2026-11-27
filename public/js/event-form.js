import { api } from './api-client.js';
import { CATEGORIES, esc, toDateTimeLocal } from './format.js';
import { showToast } from './ui.js';
import { setupCepField } from './cep-field.js';

function tierRowHtml(tier = {}, index = 0) {
  const sold = Number(tier.sold || 0);
  const hasRegistrations = Boolean(tier.hasRegistrations);
  const locked = sold > 0 || hasRegistrations;
  const hiddenId = tier.id
    ? `<input type="hidden" name="tier-id" value="${esc(tier.id)}" />`
    : '';
  const note = sold
    ? `<div class="tier-editor-note">${sold} vendido(s): a quantidade não pode ficar abaixo de ${sold}.</div>`
    : hasRegistrations
      ? '<div class="tier-editor-note">Este lote possui inscrições canceladas e não pode ser removido.</div>'
      : '';

  return `
    <div class="tier-editor" data-sold="${sold}" data-has-registrations="${hasRegistrations ? '1' : '0'}">
      ${hiddenId}
      <div>
        <div class="tier-editor-head">Nome do ingresso</div>
        <input class="input" name="tier-name" placeholder="Ex.: Pista, VIP, Gratuito" value="${esc(tier.name ?? (index === 0 ? 'Ingresso' : ''))}" required />
      </div>
      <div>
        <div class="tier-editor-head">Preço (R$)</div>
        <input class="input" name="tier-price" type="number" min="0" step="0.01" placeholder="0,00" value="${tier.priceCents != null ? (Number(tier.priceCents) / 100).toFixed(2) : '0'}" required />
      </div>
      <div>
        <div class="tier-editor-head">Quantidade</div>
        <input class="input" name="tier-qty" type="number" min="${Math.max(1, sold)}" step="1" placeholder="100" value="${esc(tier.quantity ?? '')}" required />
      </div>
      <button type="button" class="remove-tier" title="${locked ? 'Lote com inscrições não pode ser removido' : 'Remover'}" data-remove-tier ${locked ? 'disabled' : ''}>×</button>
      ${note}
    </div>`;
}

export function eventFormHtml(event = null) {
  const isEdit = Boolean(event);
  const tiers = isEdit && event.ticketTypes.length
    ? event.ticketTypes.map((tier, index) => tierRowHtml(tier, index)).join('')
    : tierRowHtml({}, 0);

  return `
    <form id="event-form" novalidate>
      <div class="form-error hidden" id="event-error"></div>

      <div class="form-section">
        <div class="form-section-head">
          <div><h2>Informações básicas</h2><p>Como as pessoas vão encontrar seu evento.</p></div>
        </div>
        <div class="form-group">
          <label for="title">Título do evento</label>
          <input class="input" id="title" name="title" placeholder="Ex.: Festival de Música de Verão" value="${esc(event?.title || '')}" required maxlength="120" />
        </div>
        <div class="form-row">
          <div class="form-group">
            <label for="category">Categoria</label>
            <select class="input" id="category" name="category">
              ${CATEGORIES.map((c) => `<option value="${esc(c)}" ${event?.category === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label for="imageUrl">Imagem de capa (URL) <span class="hint">opcional</span></label>
            <input class="input" id="imageUrl" name="imageUrl" type="url" placeholder="https://..." value="${esc(event?.imageUrl || '')}" />
          </div>
        </div>
        <div class="form-group">
          <label for="description">Descrição</label>
          <textarea class="input" id="description" name="description" placeholder="Conte os detalhes do evento, programação, o que está incluso...">${esc(event?.description || '')}</textarea>
        </div>
      </div>

      <div class="form-section">
        <div class="form-section-head">
          <div><h2>Data e local</h2><p>Onde e quando o evento acontece.</p></div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label for="startsAt">Início</label>
            <input class="input" id="startsAt" name="startsAt" type="datetime-local" value="${esc(toDateTimeLocal(event?.startsAt))}" required />
          </div>
          <div class="form-group">
            <label for="endsAt">Término <span class="hint">opcional</span></label>
            <input class="input" id="endsAt" name="endsAt" type="datetime-local" value="${esc(toDateTimeLocal(event?.endsAt))}" />
          </div>
        </div>
        <div class="form-group">
          <label for="venue">Local</label>
          <input class="input" id="venue" name="venue" placeholder="Ex.: Espaço das Américas" value="${esc(event?.venue || '')}" required />
        </div>
        <div class="form-group">
          <label for="cep">CEP <span class="hint">preenche o endereço automaticamente</span></label>
          <div class="cep-row">
            <input class="input" id="cep" name="cep" inputmode="numeric" autocomplete="postal-code" placeholder="00000000" maxlength="9" />
            <button class="btn btn-soft btn-sm" type="button" id="cep-search">Buscar endereço</button>
          </div>
          <div class="field-feedback" id="cep-feedback">Digite os 8 números do CEP para buscar o endereço.</div>
        </div>
        <div class="form-group">
          <label for="address">Endereço <span class="hint">rua, número e bairro</span></label>
          <input class="input" id="address" name="address" placeholder="Rua, número, bairro" value="${esc(event?.address || '')}" />
        </div>
        <div class="form-row-3">
          <div class="form-group">
            <label for="city">Cidade</label>
            <input class="input" id="city" name="city" placeholder="São Paulo" value="${esc(event?.city || '')}" required />
          </div>
          <div class="form-group">
            <label for="state">Estado</label>
            <input class="input" id="state" name="state" placeholder="SP" maxlength="2" value="${esc(event?.state || '')}" />
          </div>
          <div></div>
        </div>
      </div>

      <div class="form-section">
        <div class="form-section-head">
          <div><h2>Ingressos</h2><p>Defina os lotes, preços e quantidades disponíveis.</p></div>
          <button class="btn btn-soft btn-sm" type="button" id="add-tier">+ Adicionar lote</button>
        </div>
        <div id="tier-editors">${tiers}</div>
      </div>

      <div class="form-actions">
        <button class="btn btn-primary btn-lg" type="submit" id="event-submit">${isEdit ? 'Salvar alterações' : 'Publicar evento'}</button>
        <a class="btn btn-ghost btn-lg" href="#/my-events">Cancelar</a>
      </div>
    </form>`;
}

export function bindEventForm(form, { event = null, onDone } = {}) {
  const editors = form.querySelector('#tier-editors');
  const errorBox = form.querySelector('#event-error');
  let tierCount = editors.querySelectorAll('.tier-editor').length;

  setupCepField(form);

  form.querySelector('#add-tier').addEventListener('click', () => {
    if (tierCount >= 10) return showToast('Máximo de 10 lotes.', 'error');
    editors.insertAdjacentHTML('beforeend', tierRowHtml({}, tierCount));
    tierCount += 1;
  });

  editors.addEventListener('click', (clickEvent) => {
    const button = clickEvent.target.closest('[data-remove-tier]');
    if (!button) return;
    const row = button.closest('.tier-editor');
    if (Number(row.dataset.sold) > 0 || row.dataset.hasRegistrations === '1') {
      return showToast('Lotes com inscrições não podem ser removidos.', 'error');
    }
    if (editors.querySelectorAll('.tier-editor').length <= 1) {
      return showToast('É necessário pelo menos um lote de ingressos.', 'error');
    }
    row.remove();
    tierCount -= 1;
  });

  form.addEventListener('submit', async (submitEvent) => {
    submitEvent.preventDefault();
    errorBox.classList.add('hidden');

    const fd = new FormData(form);
    const tiers = [...editors.querySelectorAll('.tier-editor')].map((row) => {
      const id = row.querySelector('[name="tier-id"]')?.value;
      return {
        ...(id ? { id: Number(id) } : {}),
        name: row.querySelector('[name="tier-name"]').value.trim(),
        priceCents: Math.round((parseFloat(row.querySelector('[name="tier-price"]').value) || 0) * 100),
        quantity: parseInt(row.querySelector('[name="tier-qty"]').value, 10) || 0,
        sold: Number(row.dataset.sold),
      };
    });

    const payload = {
      title: String(fd.get('title') || '').trim(),
      category: fd.get('category'),
      imageUrl: String(fd.get('imageUrl') || '').trim(),
      description: String(fd.get('description') || '').trim(),
      startsAt: fd.get('startsAt') ? new Date(fd.get('startsAt')).toISOString() : '',
      endsAt: fd.get('endsAt') ? new Date(fd.get('endsAt')).toISOString() : '',
      venue: String(fd.get('venue') || '').trim(),
      address: String(fd.get('address') || '').trim(),
      city: String(fd.get('city') || '').trim(),
      state: String(fd.get('state') || '').trim(),
      ticketTypes: tiers.map(({ sold, ...tier }) => tier),
    };

    function fail(message) {
      errorBox.textContent = message;
      errorBox.classList.remove('hidden');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    if (!payload.title || payload.title.length < 3) return fail('Informe um título com pelo menos 3 caracteres.');
    if (!payload.startsAt) return fail('Informe a data e hora de início.');
    if (!event && new Date(payload.startsAt).getTime() <= Date.now()) {
      return fail('A data de início deve ser futura.');
    }
    if (!payload.venue || !payload.city) return fail('Informe o local e a cidade do evento.');
    if (tiers.some((t) => !t.name)) return fail('Informe o nome de todos os lotes.');
    if (tiers.some((t) => t.quantity < 1)) return fail('A capacidade de cada lote deve ser maior que zero.');
    if (tiers.some((t) => t.quantity < t.sold)) {
      return fail('A quantidade de um lote não pode ficar abaixo dos ingressos já vendidos.');
    }

    const button = form.querySelector('#event-submit');
    button.disabled = true;
    button.textContent = 'Salvando...';
    try {
      const { event: saved } = event
        ? await api(`/events/${event.id}`, { method: 'PUT', body: payload })
        : await api('/events', { method: 'POST', body: payload });
      showToast(event ? 'Evento atualizado com sucesso!' : 'Evento publicado com sucesso!');
      if (onDone) onDone(saved);
      else location.hash = `#/manage/${saved.id}`;
    } catch (error) {
      fail(error.message);
      button.disabled = false;
      button.textContent = event ? 'Salvar alterações' : 'Publicar evento';
    }
  });
}
