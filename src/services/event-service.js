import { HttpError } from './http-error.js';
import { withTransaction } from '../data/database.js';
import * as eventsRepo from '../data/events-repository.js';

const MAX_TIERS = 10;

function validateTicketTypes(raw, { allowIds = false } = {}) {
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new HttpError(400, 'Cadastre pelo menos um tipo de ingresso.');
  }
  if (raw.length > MAX_TIERS) throw new HttpError(400, 'Máximo de 10 tipos de ingresso.');

  return raw.map((tier, index) => {
    const name = String(tier?.name || '').trim();
    const priceCents = Number(tier?.priceCents);
    const quantity = Number(tier?.quantity);

    if (!name) throw new HttpError(400, `Informe o nome do ingresso ${index + 1}.`);
    if (!Number.isInteger(priceCents) || priceCents < 0) {
      throw new HttpError(400, `Preço inválido no ingresso "${name}".`);
    }
    if (!Number.isInteger(quantity) || quantity < 1) {
      throw new HttpError(400, `A capacidade do lote "${name}" deve ser maior que zero.`);
    }
    if (quantity > 100000) {
      throw new HttpError(400, `A capacidade do lote "${name}" é muito grande.`);
    }

    const result = { name, priceCents, quantity };
    if (allowIds && tier?.id !== undefined && tier?.id !== null && tier?.id !== '') {
      const id = Number(tier.id);
      if (!Number.isInteger(id) || id <= 0) {
        throw new HttpError(400, `Identificador inválido no ingresso "${name}".`);
      }
      result.id = id;
    }
    return result;
  });
}

function normalizeInput(body, { allowTierIds = false } = {}) {
  const title = String(body.title || '').trim();
  const description = String(body.description || '').trim();
  const category = String(body.category || 'Outros').trim() || 'Outros';
  const venue = String(body.venue || '').trim();
  const address = String(body.address || '').trim();
  const city = String(body.city || '').trim();
  const state = String(body.state || '').trim().toUpperCase().slice(0, 2);
  const imageUrl = String(body.imageUrl || '').trim();
  const startsAt = body.startsAt ? new Date(body.startsAt) : null;
  const endsAt = body.endsAt ? new Date(body.endsAt) : null;

  if (title.length < 3) throw new HttpError(400, 'Informe um título com pelo menos 3 caracteres.');
  if (!venue) throw new HttpError(400, 'Informe o local do evento.');
  if (!city) throw new HttpError(400, 'Informe a cidade do evento.');
  if (!startsAt || Number.isNaN(startsAt.getTime())) throw new HttpError(400, 'Informe a data de início.');
  if (endsAt && Number.isNaN(endsAt.getTime())) throw new HttpError(400, 'Data de término inválida.');
  if (endsAt && endsAt < startsAt) throw new HttpError(400, 'O término deve ser depois do início.');
  if (imageUrl && !/^https?:\/\//i.test(imageUrl)) {
    throw new HttpError(400, 'A imagem deve ser uma URL http(s).');
  }

  return {
    event: {
      title, description, category, venue, address, city, state, imageUrl,
      startsAt: startsAt.toISOString(),
      endsAt: endsAt ? endsAt.toISOString() : null,
    },
    tiers: validateTicketTypes(body.ticketTypes, { allowIds: allowTierIds }),
  };
}

export function getEventDetail(id, userId) {
  const event = eventsRepo.getEventDetailRow(id);
  if (!event) return null;

  const tiers = eventsRepo.getTicketTypes(id).map((tier) => ({
    id: tier.id,
    name: tier.name,
    priceCents: tier.priceCents,
    quantity: tier.quantity,
    sold: tier.sold,
    remaining: tier.remaining,
    hasRegistrations: tier.registrationCount > 0,
  }));
  const stats = eventsRepo.getEventStats(id);

  return {
    ...event,
    ticketTypes: tiers,
    registrations: stats.registrations,
    checkins: stats.checkins,
    isOrganizer: Boolean(userId && userId === event.organizerId),
  };
}

export function listEvents(params) {
  return eventsRepo.listEvents(params);
}

// Mantém o status público alinhado com a disponibilidade real dos lotes.
export function refreshAvailabilityStatus(eventId) {
  const event = eventsRepo.getEventById(eventId);
  if (!event || event.status === 'cancelled') return;
  const hasAvailability = eventsRepo.getTicketTypes(eventId).some((tier) => tier.remaining > 0);
  const status = hasAvailability ? 'published' : 'esgotado';
  if (event.status !== status) eventsRepo.setEventStatus(eventId, status);
}

export function createEvent(user, body) {
  const input = normalizeInput(body);
  if (new Date(input.event.startsAt).getTime() <= Date.now()) {
    throw new HttpError(400, 'A data de início deve ser futura.');
  }
  return withTransaction(() => {
    const eventId = eventsRepo.insertEvent({ organizerId: user.id, ...input.event });
    input.tiers.forEach((tier, index) => {
      eventsRepo.insertTicketType({ eventId, ...tier, position: index });
    });
    return getEventDetail(eventId, user.id);
  });
}

export function updateEvent(user, eventId, body) {
  const current = eventsRepo.getEventById(eventId);
  if (!current) throw new HttpError(404, 'Evento não encontrado.');
  if (current.organizer_id !== user.id) {
    throw new HttpError(403, 'Apenas o organizador pode editar este evento.');
  }

  const input = normalizeInput(body, { allowTierIds: true });
  return withTransaction(() => {
    eventsRepo.updateEvent(eventId, input.event);

    const existing = eventsRepo.getTicketTypes(eventId);
    const existingById = new Map(existing.map((tier) => [tier.id, tier]));
    const keptIds = new Set();

    input.tiers.forEach((tier, index) => {
      if (tier.id === undefined) {
        eventsRepo.insertTicketType({ eventId, ...tier, position: index });
        return;
      }
      if (!existingById.has(tier.id)) {
        throw new HttpError(400, 'Um dos lotes informados não pertence a este evento.');
      }
      if (keptIds.has(tier.id)) {
        throw new HttpError(400, 'Há lotes duplicados no formulário.');
      }
      keptIds.add(tier.id);

      const stored = existingById.get(tier.id);
      if (tier.quantity < stored.sold) {
        throw new HttpError(
          400,
          `A quantidade do lote "${tier.name}" não pode ser menor que ${stored.sold} ingresso(s) já vendido(s).`
        );
      }
      eventsRepo.updateTicketType(tier.id, { ...tier, position: index });
    });

    for (const stored of existing) {
      if (keptIds.has(stored.id)) continue;
      if (stored.sold > 0 || stored.registrationCount > 0) {
        throw new HttpError(400, `O lote "${stored.name}" já possui inscrições e não pode ser removido.`);
      }
      eventsRepo.deleteTicketType(stored.id);
    }

    refreshAvailabilityStatus(eventId);
    return getEventDetail(eventId, user.id);
  });
}

export function setEventStatus(user, eventId, status) {
  const current = eventsRepo.getEventById(eventId);
  if (!current) throw new HttpError(404, 'Evento não encontrado.');
  if (current.organizer_id !== user.id) {
    throw new HttpError(403, 'Apenas o organizador pode alterar o evento.');
  }
  if (!['published', 'cancelled', 'esgotado'].includes(status)) {
    throw new HttpError(400, 'Status inválido.');
  }
  eventsRepo.setEventStatus(eventId, status);
  return getEventDetail(eventId, user.id);
}
