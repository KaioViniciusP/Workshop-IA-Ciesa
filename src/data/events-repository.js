import { db } from './database.js';

export function listEvents({ mine = false, userId = null, q = '', category = '', city = '' } = {}) {
  const where = [];
  const params = [];

  if (mine) {
    where.push('e.organizer_id = ?');
    params.push(userId);
  } else {
    where.push("e.status IN ('published', 'esgotado')");
  }

  if (q) {
    where.push('(e.title LIKE ? OR e.description LIKE ? OR e.venue LIKE ? OR e.city LIKE ?)');
    const like = `%${q}%`;
    params.push(like, like, like, like);
  }
  if (category && category !== 'Todas') {
    where.push('e.category = ?');
    params.push(category);
  }
  if (city) {
    where.push('e.city = ?');
    params.push(city);
  }

  const rows = db
    .prepare(
      `SELECT e.id, e.title, e.category, e.venue, e.city, e.state,
              e.image_url AS imageUrl, e.starts_at AS startsAt, e.ends_at AS endsAt,
              e.status, u.name AS organizerName,
              MIN(t.price_cents) AS minPrice,
              SUM(t.quantity) AS capacity,
              SUM(t.sold) AS sold
       FROM events e
       JOIN users u ON u.id = e.organizer_id
       LEFT JOIN ticket_types t ON t.event_id = e.id
       WHERE ${where.join(' AND ')}
       GROUP BY e.id
       ORDER BY e.starts_at ASC`
    )
    .all(...params);

  return rows.map((row) => ({ ...row, sold: row.sold || 0, capacity: row.capacity || 0 }));
}

export function getEventDetailRow(id) {
  return db
    .prepare(
      `SELECT e.id, e.organizer_id AS organizerId, e.title, e.description, e.category,
              e.venue, e.address, e.city, e.state, e.image_url AS imageUrl,
              e.starts_at AS startsAt, e.ends_at AS endsAt, e.status, e.created_at AS createdAt,
              u.name AS organizerName
       FROM events e JOIN users u ON u.id = e.organizer_id
       WHERE e.id = ?`
    )
    .get(id) || null;
}

export function getTicketTypes(eventId) {
  return db
    .prepare(
      `SELECT t.id, t.name, t.price_cents AS priceCents, t.quantity, t.sold,
              (t.quantity - t.sold) AS remaining,
              (SELECT COUNT(*) FROM registrations r WHERE r.ticket_type_id = t.id) AS registrationCount
       FROM ticket_types t
       WHERE t.event_id = ?
       ORDER BY t.position, t.id`
    )
    .all(eventId);
}

export function getEventStats(eventId) {
  return db
    .prepare(
      `SELECT COALESCE(SUM(quantity), 0) AS registrations,
              COALESCE(SUM(CASE WHEN checked_in = 1 THEN 1 ELSE 0 END), 0) AS checkins
       FROM registrations WHERE event_id = ? AND status = 'confirmed'`
    )
    .get(eventId);
}

export function getEventById(id) {
  return db.prepare('SELECT * FROM events WHERE id = ?').get(id) || null;
}

export function insertEvent(values) {
  const result = db
    .prepare(
      `INSERT INTO events (organizer_id, title, description, category, venue, address, city, state, image_url, starts_at, ends_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      values.organizerId, values.title, values.description, values.category,
      values.venue, values.address, values.city, values.state, values.imageUrl,
      values.startsAt, values.endsAt
    );
  return Number(result.lastInsertRowid);
}

export function updateEvent(id, values) {
  return db
    .prepare(
      `UPDATE events SET title = ?, description = ?, category = ?, venue = ?, address = ?,
                         city = ?, state = ?, image_url = ?, starts_at = ?, ends_at = ?
       WHERE id = ?`
    )
    .run(
      values.title, values.description, values.category, values.venue, values.address,
      values.city, values.state, values.imageUrl, values.startsAt, values.endsAt, id
    );
}

export function insertTicketType({ eventId, name, priceCents, quantity, position }) {
  return Number(
    db
      .prepare(
        'INSERT INTO ticket_types (event_id, name, price_cents, quantity, sold, position) VALUES (?, ?, ?, ?, 0, ?)'
      )
      .run(eventId, name, priceCents, quantity, position).lastInsertRowid
  );
}

export function updateTicketType(id, { name, priceCents, quantity, position }) {
  return db
    .prepare('UPDATE ticket_types SET name = ?, price_cents = ?, quantity = ?, position = ? WHERE id = ?')
    .run(name, priceCents, quantity, position, id);
}

export function countRegistrationsForTier(tierId) {
  return db.prepare('SELECT COUNT(*) AS count FROM registrations WHERE ticket_type_id = ?').get(tierId).count;
}

export function deleteTicketType(id) {
  return db.prepare('DELETE FROM ticket_types WHERE id = ?').run(id);
}

export function setEventStatus(id, status) {
  return db.prepare('UPDATE events SET status = ? WHERE id = ?').run(status, id);
}
