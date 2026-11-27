import { HttpError } from '../services/http-error.js';
import { sendJson, sendError } from './response.js';
import { parseCookies, readBody, parseId } from './request.js';
import {
  publicUser,
  registerUser,
  authenticateUser,
} from '../services/auth-service.js';
import { lookupCep } from '../services/cep-service.js';
import { getEventDetail, listEvents, createEvent, updateEvent, setEventStatus } from '../services/event-service.js';
import {
  listMyRegistrations,
  listEventRegistrations,
  csvRowsForEvent,
  createRegistration,
  cancelRegistration,
  setCheckIn,
} from '../services/registration-service.js';
import { findSessionWithUser, deleteSession } from '../data/sessions-repository.js';

export { HttpError, sendJson, sendError };

function sessionCookie(token) {
  return `session=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000`;
}

function clearSessionCookie() {
  return 'session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0';
}

function getAuth(req) {
  const token = parseCookies(req).session;
  if (!token) return null;
  return findSessionWithUser(token);
}

function requireAuth(req) {
  const user = getAuth(req);
  if (!user) throw new HttpError(401, 'Você precisa entrar na sua conta.');
  return user;
}

function sendCsv(res, eventId, rows) {
  const escape = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;
  const lines = [
    ['Codigo', 'Participante', 'Email', 'Ingresso', 'Quantidade', 'Total (R$)', 'Status', 'Check-in', 'Data'].map(escape).join(','),
    ...rows.map((r) =>
      [
        r.code, r.name, r.email, r.ticketName, r.quantity,
        (r.total_price / 100).toFixed(2).replace('.', ','), r.status,
        r.checked_in ? 'Sim' : 'Não', r.created_at,
      ].map(escape).join(',')
    ),
  ];
  res.writeHead(200, {
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="participantes-evento-${eventId}.csv"`,
    'Cache-Control': 'no-store',
  });
  res.end('\uFEFF' + lines.join('\r\n'));
}

export async function handleApi(req, res, url) {
  const pathname = url.pathname;
  const method = req.method;

  // ---- auth ----
  if (pathname === '/api/auth/me' && method === 'GET') {
    return sendJson(res, 200, { user: publicUser(getAuth(req)) });
  }

  if (pathname === '/api/auth/register' && method === 'POST') {
    const { user, token } = registerUser(await readBody(req));
    res.setHeader('Set-Cookie', sessionCookie(token));
    return sendJson(res, 201, { user });
  }

  if (pathname === '/api/auth/login' && method === 'POST') {
    const { user, token } = authenticateUser(await readBody(req));
    res.setHeader('Set-Cookie', sessionCookie(token));
    return sendJson(res, 200, { user });
  }

  if (pathname === '/api/auth/logout' && method === 'POST') {
    const token = parseCookies(req).session;
    if (token) deleteSession(token);
    res.setHeader('Set-Cookie', clearSessionCookie());
    return sendJson(res, 200, { ok: true });
  }

  // ---- CEP ----
  if (pathname === '/api/cep' && method === 'GET') {
    const address = await lookupCep(url.searchParams.get('cep'));
    return sendJson(res, 200, { address });
  }

  // ---- events ----
  if (pathname === '/api/events' && method === 'GET') {
    return sendJson(res, 200, {
      events: listEvents({
        mine: url.searchParams.get('mine') === '1',
        userId: getAuth(req)?.id || null,
        q: (url.searchParams.get('q') || '').trim(),
        category: (url.searchParams.get('category') || '').trim(),
        city: (url.searchParams.get('city') || '').trim(),
      }),
    });
  }

  if (pathname === '/api/events' && method === 'POST') {
    const user = requireAuth(req);
    return sendJson(res, 201, { event: createEvent(user, await readBody(req)) });
  }

  const eventMatch = pathname.match(/^\/api\/events\/(\d+)$/);
  if (eventMatch && method === 'GET') {
    const event = getEventDetail(parseId(eventMatch[1]), getAuth(req)?.id);
    if (!event) throw new HttpError(404, 'Evento não encontrado.');
    return sendJson(res, 200, { event });
  }
  if (eventMatch && method === 'PUT') {
    const user = requireAuth(req);
    return sendJson(res, 200, { event: updateEvent(user, parseId(eventMatch[1]), await readBody(req)) });
  }

  const eventStatusMatch = pathname.match(/^\/api\/events\/(\d+)\/status$/);
  if (eventStatusMatch && method === 'PATCH') {
    const user = requireAuth(req);
    const body = await readBody(req);
    return sendJson(res, 200, {
      event: setEventStatus(user, parseId(eventStatusMatch[1]), String(body.status || '')),
    });
  }

  const eventRegsMatch = pathname.match(/^\/api\/events\/(\d+)\/registrations$/);
  if (eventRegsMatch && method === 'GET') {
    const user = requireAuth(req);
    return sendJson(res, 200, {
      registrations: listEventRegistrations(user, parseId(eventRegsMatch[1])),
    });
  }

  const eventCsvMatch = pathname.match(/^\/api\/events\/(\d+)\/registrations\.csv$/);
  if (eventCsvMatch && method === 'GET') {
    const user = requireAuth(req);
    const eventId = parseId(eventCsvMatch[1]);
    return sendCsv(res, eventId, csvRowsForEvent(user, eventId));
  }

  // ---- registrations ----
  if (pathname === '/api/registrations' && method === 'GET') {
    const user = requireAuth(req);
    return sendJson(res, 200, { registrations: listMyRegistrations(user.id) });
  }

  if (pathname === '/api/registrations' && method === 'POST') {
    const user = requireAuth(req);
    return sendJson(res, 201, { registration: createRegistration(user, await readBody(req)) });
  }

  const cancelMatch = pathname.match(/^\/api\/registrations\/(\d+)\/cancel$/);
  if (cancelMatch && method === 'POST') {
    const user = requireAuth(req);
    return sendJson(res, 200, cancelRegistration(user, parseId(cancelMatch[1])));
  }

  const checkinMatch = pathname.match(/^\/api\/registrations\/(\d+)\/checkin$/);
  if (checkinMatch && method === 'POST') {
    const user = requireAuth(req);
    const body = await readBody(req);
    return sendJson(res, 200, setCheckIn(user, parseId(checkinMatch[1]), Boolean(body.checkedIn)));
  }

  throw new HttpError(404, 'Rota não encontrada.');
}
