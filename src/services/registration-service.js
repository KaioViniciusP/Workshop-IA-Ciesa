import { HttpError } from './http-error.js';
import { withTransaction } from '../data/database.js';
import { generateCode } from './crypto.js';
import { refreshAvailabilityStatus } from './event-service.js';
import * as eventsRepo from '../data/events-repository.js';
import * as regsRepo from '../data/registrations-repository.js';

function parseId(value, label) {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(404, `${label} não encontrado.`);
  return id;
}

function requireEventOrganizer(user, eventId) {
  const event = eventsRepo.getEventById(eventId);
  if (!event) throw new HttpError(404, 'Evento não encontrado.');
  if (event.organizer_id !== user.id) {
    throw new HttpError(403, 'Apenas o organizador pode ver os participantes.');
  }
  return event;
}

export function listMyRegistrations(userId) {
  return regsRepo.listRegistrationsByUser(userId);
}

export function listEventRegistrations(user, eventId) {
  requireEventOrganizer(user, eventId);
  return regsRepo.listRegistrationsByEvent(eventId);
}

export function csvRowsForEvent(user, eventId) {
  requireEventOrganizer(user, eventId);
  return regsRepo.csvRows(eventId);
}

export function createRegistration(user, body) {
  const eventId = parseId(body.eventId, 'Evento');
  const ticketTypeId = parseId(body.ticketTypeId, 'Tipo de ingresso');
  const quantity = Number(body.quantity);

  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
    throw new HttpError(400, 'Quantidade deve ser entre 1 e 10.');
  }

  const event = regsRepo.getEventForRegistration(eventId);
  if (!event) throw new HttpError(404, 'Evento não encontrado.');
  if (event.status !== 'published') {
    throw new HttpError(400, 'Este evento não está aceitando inscrições.');
  }

  const tier = regsRepo.getTicketTypeForRegistration(eventId, ticketTypeId);
  if (!tier) throw new HttpError(404, 'Tipo de ingresso não encontrado.');
  if (tier.quantity - tier.sold < quantity) {
    throw new HttpError(409, 'Ingressos esgotados para este lote.');
  }

  let code = generateCode();
  while (regsRepo.codeExists(code)) code = generateCode();

  return withTransaction(() => {
    const reserved = regsRepo.reserveTickets(tier.id, quantity);
    if (reserved.changes !== 1) throw new HttpError(409, 'Ingressos esgotados para este lote.');
    const total = tier.price_cents * quantity;
    const id = regsRepo.insertRegistration({
      eventId, userId: user.id, ticketTypeId: tier.id, quantity, totalPrice: total, code,
    });
    refreshAvailabilityStatus(eventId);
    return {
      id, eventId, ticketTypeId: tier.id, ticketName: tier.name,
      quantity, totalPrice: total, code, status: 'confirmed',
    };
  });
}

export function cancelRegistration(user, regId) {
  const reg = regsRepo.findRegistrationWithEvent(regId);
  if (!reg) throw new HttpError(404, 'Inscrição não encontrada.');
  if (reg.user_id !== user.id && reg.eventOrganizerId !== user.id) {
    throw new HttpError(403, 'Você não pode cancelar esta inscrição.');
  }
  if (reg.status === 'cancelled') throw new HttpError(400, 'Inscrição já cancelada.');

  return withTransaction(() => {
    regsRepo.cancelRegistration(regId);
    regsRepo.releaseTickets(reg.ticket_type_id, reg.quantity);
    refreshAvailabilityStatus(reg.event_id);
    return { ok: true };
  });
}

export function setCheckIn(user, regId, checkedIn) {
  const reg = regsRepo.findRegistrationWithEvent(regId);
  if (!reg) throw new HttpError(404, 'Inscrição não encontrada.');
  if (reg.eventOrganizerId !== user.id) {
    throw new HttpError(403, 'Apenas o organizador pode fazer check-in.');
  }
  if (reg.status !== 'confirmed') throw new HttpError(400, 'Esta inscrição está cancelada.');
  regsRepo.setCheckIn(regId, checkedIn);
  return { ok: true, checkedIn: Boolean(checkedIn) };
}
