import { db } from './database.js';

export function listRegistrationsByUser(userId) {
  return db
    .prepare(
      `SELECT r.id, r.quantity, r.total_price AS totalPrice, r.code, r.status,
              r.checked_in AS checkedIn, r.created_at AS createdAt,
              e.id AS eventId, e.title AS eventTitle, e.starts_at AS startsAt,
              e.venue, e.city, e.state, e.status AS eventStatus, e.image_url AS imageUrl,
              t.name AS ticketName
       FROM registrations r
       JOIN events e ON e.id = r.event_id
       JOIN ticket_types t ON t.id = r.ticket_type_id
       WHERE r.user_id = ?
       ORDER BY r.created_at DESC`
    )
    .all(userId);
}

export function listRegistrationsByEvent(eventId) {
  return db
    .prepare(
      `SELECT r.id, r.quantity, r.code, r.status, r.checked_in AS checkedIn,
              r.total_price AS totalPrice, r.created_at AS createdAt,
              u.name AS userName, u.email AS userEmail, t.name AS ticketName
       FROM registrations r
       JOIN users u ON u.id = r.user_id
       JOIN ticket_types t ON t.id = r.ticket_type_id
       WHERE r.event_id = ?
       ORDER BY r.created_at DESC`
    )
    .all(eventId);
}

export function findRegistrationWithEvent(regId) {
  return db
    .prepare(
      `SELECT r.*, e.organizer_id AS eventOrganizerId, e.title AS eventTitle,
              e.status AS eventStatus, e.starts_at AS eventStartsAt
       FROM registrations r JOIN events e ON e.id = r.event_id
       WHERE r.id = ?`
    )
    .get(regId) || null;
}

export function getEventForRegistration(eventId) {
  return db.prepare('SELECT id, status, starts_at FROM events WHERE id = ?').get(eventId) || null;
}

export function getTicketTypeForRegistration(eventId, ticketTypeId) {
  return db
    .prepare('SELECT id, price_cents, quantity, sold, name FROM ticket_types WHERE id = ? AND event_id = ?')
    .get(ticketTypeId, eventId) || null;
}

export function codeExists(code) {
  return Boolean(db.prepare('SELECT 1 FROM registrations WHERE code = ?').get(code));
}

export function insertRegistration({ eventId, userId, ticketTypeId, quantity, totalPrice, code }) {
  return Number(
    db
      .prepare(
        `INSERT INTO registrations (event_id, user_id, ticket_type_id, quantity, total_price, code)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(eventId, userId, ticketTypeId, quantity, totalPrice, code).lastInsertRowid
  );
}

export function reserveTickets(tierId, quantity) {
  return db
    .prepare('UPDATE ticket_types SET sold = sold + ? WHERE id = ? AND sold + ? <= quantity')
    .run(quantity, tierId, quantity);
}

export function releaseTickets(tierId, quantity) {
  return db.prepare('UPDATE ticket_types SET sold = MAX(0, sold - ?) WHERE id = ?').run(quantity, tierId);
}

export function cancelRegistration(regId) {
  return db
    .prepare("UPDATE registrations SET status = 'cancelled', checked_in = 0 WHERE id = ?")
    .run(regId);
}

export function setCheckIn(regId, checkedIn) {
  return db.prepare('UPDATE registrations SET checked_in = ? WHERE id = ?').run(checkedIn ? 1 : 0, regId);
}

export function csvRows(eventId) {
  return db
    .prepare(
      `SELECT r.code, u.name, u.email, t.name AS ticketName, r.quantity,
              r.total_price, r.status, r.checked_in, r.created_at
       FROM registrations r
       JOIN users u ON u.id = r.user_id
       JOIN ticket_types t ON t.id = r.ticket_type_id
       WHERE r.event_id = ? ORDER BY r.created_at`
    )
    .all(eventId);
}
