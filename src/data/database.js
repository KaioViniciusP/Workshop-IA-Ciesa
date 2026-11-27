import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hashPassword, generateCode } from '../services/crypto.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..', '..');
const dbPath = process.env.DB_PATH || path.join(rootDir, 'data.sqlite');

export const db = new DatabaseSync(dbPath);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  organizer_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Outros',
  venue TEXT NOT NULL,
  address TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  starts_at TEXT NOT NULL,
  ends_at TEXT,
  status TEXT NOT NULL DEFAULT 'published',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (organizer_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS ticket_types (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  price_cents INTEGER NOT NULL DEFAULT 0,
  quantity INTEGER NOT NULL,
  sold INTEGER NOT NULL DEFAULT 0,
  position INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS registrations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  ticket_type_id INTEGER NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  total_price INTEGER NOT NULL DEFAULT 0,
  code TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'confirmed',
  checked_in INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (ticket_type_id) REFERENCES ticket_types(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_events_starts ON events(starts_at);
CREATE INDEX IF NOT EXISTS idx_tickets_event ON ticket_types(event_id);
CREATE INDEX IF NOT EXISTS idx_regs_event ON registrations(event_id);
CREATE INDEX IF NOT EXISTS idx_regs_user ON registrations(user_id);
`);

export function withTransaction(fn) {
  db.exec('BEGIN');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

function seed() {
  const { count } = db.prepare('SELECT COUNT(*) AS count FROM users').get();
  if (count > 0) return;

  const addDays = (days, hour = 19) => {
    const d = new Date(Date.now() + days * 86400000);
    d.setHours(hour, 0, 0, 0);
    return d.toISOString();
  };

  const insertUser = db.prepare(
    'INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)'
  );
  const anaId = Number(insertUser.run('Ana Martins', 'ana@exemplo.com', hashPassword('senha123')).lastInsertRowid);
  const brunoId = Number(insertUser.run('Bruno Costa', 'bruno@exemplo.com', hashPassword('senha123')).lastInsertRowid);
  const carlaId = Number(insertUser.run('Carla Souza', 'carla@exemplo.com', hashPassword('senha123')).lastInsertRowid);
  const diegoId = Number(insertUser.run('Diego Alves', 'diego@exemplo.com', hashPassword('senha123')).lastInsertRowid);

  const events = [
    {
      title: 'Festival Sonhos de Verão',
      description:
        'Uma noite inteira de música ao vivo com as principais bandas do cenário nacional. O Festival Sonhos de Verão reúne indie, pop e eletrônico em um dos espaços mais icônicos de São Paulo. Estrutura completa com praça de alimentação, área de descanso e estacionamento.',
      category: 'Música',
      venue: 'Espaço das Américas',
      address: 'Rua Tagipuru, 795',
      city: 'São Paulo',
      state: 'SP',
      imageUrl: 'https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?auto=format&fit=crop&w=1200&q=70',
      startsAt: addDays(20, 19),
      endsAt: addDays(20, 23),
      organizerId: anaId,
      tiers: [
        { name: 'Pista', priceCents: 8000, quantity: 300, sold: 124 },
        { name: 'Pista Premium', priceCents: 15000, quantity: 120, sold: 76 },
        { name: 'Camarote VIP', priceCents: 25000, quantity: 40, sold: 33 },
      ],
    },
    {
      title: 'Workshop de IA na Prática',
      description:
        'Um dia intensivo para aprender a aplicar inteligência artificial em produtos e processos reais. Você vai construir agentes, automatizar fluxos e entender como avaliar modelos. Inclui material de apoio, certificado e coffee break.',
      category: 'Tecnologia',
      venue: 'Hub Inovação Rio',
      address: 'Av. Atlântica, 1500',
      city: 'Rio de Janeiro',
      state: 'RJ',
      imageUrl: 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1200&q=70',
      startsAt: addDays(8, 9),
      endsAt: addDays(8, 18),
      organizerId: brunoId,
      tiers: [
        { name: 'Ingresso presencial', priceCents: 20000, quantity: 80, sold: 41 },
        { name: 'Ingresso + gravação', priceCents: 27000, quantity: 40, sold: 12 },
      ],
    },
    {
      title: 'Feira Gastronômica Sabores do Brasil',
      description:
        'Três dias de celebração da culinária brasileira com mais de 40 expositores, aulas de chefs convidados e apresentações culturais. Entrada gratuita, com opções para todos os gostos e restrições alimentares.',
      category: 'Gastronomia',
      venue: 'Praça da Liberdade',
      address: 'Praça da Liberdade, s/n',
      city: 'Belo Horizonte',
      state: 'MG',
      imageUrl: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=1200&q=70',
      startsAt: addDays(35, 11),
      endsAt: addDays(37),
      organizerId: anaId,
      tiers: [
        { name: 'Entrada gratuita', priceCents: 0, quantity: 500, sold: 187 },
        { name: 'Kit degustação', priceCents: 6000, quantity: 150, sold: 64 },
      ],
    },
    {
      title: 'Corrida Noturna da Cidade',
      description:
        'Corrida de 5 km e 10 km pelas ruas iluminadas de Curitiba. Kit do atleta com camiseta, medalha, chip de cronometragem e hidratação durante todo o percurso. Largada às 20h com show de encerramento.',
      category: 'Esportes',
      venue: 'Parque Barigui',
      address: 'Av. Manoel Ribas, 2100',
      city: 'Curitiba',
      state: 'PR',
      imageUrl: 'https://images.unsplash.com/photo-1552674605-db6ffd4facb5?auto=format&fit=crop&w=1200&q=70',
      startsAt: addDays(14, 20),
      endsAt: addDays(14, 23),
      organizerId: carlaId,
      tiers: [
        { name: '5 km', priceCents: 7000, quantity: 250, sold: 130 },
        { name: '10 km', priceCents: 9000, quantity: 250, sold: 98 },
      ],
    },
    {
      title: 'Stand-up: Rindo da Vida',
      description:
        'Um espetáculo de humor com dois comediantes de destaque e participação especial surpresa. Textos novos, improviso e histórias absurdas do cotidiano. 90 minutos de risada garantida em um teatro intimista.',
      category: 'Arte e Cultura',
      venue: 'Teatro Paulo Autran',
      address: 'Av. Independência, 900',
      city: 'Porto Alegre',
      state: 'RS',
      imageUrl: 'https://images.unsplash.com/photo-1516280440614-37939bbacd81?auto=format&fit=crop&w=1200&q=70',
      startsAt: addDays(5, 21),
      endsAt: addDays(5, 23),
      organizerId: diegoId,
      tiers: [
        { name: 'Plateia', priceCents: 5000, quantity: 180, sold: 92 },
        { name: 'Camarote', priceCents: 8000, quantity: 30, sold: 17 },
      ],
    },
  ];

  const insertEvent = db.prepare(`
    INSERT INTO events (organizer_id, title, description, category, venue, address, city, state, image_url, starts_at, ends_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertTier = db.prepare(`
    INSERT INTO ticket_types (event_id, name, price_cents, quantity, sold, position)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const tierIds = {};
  for (const ev of events) {
    const eventId = Number(
      insertEvent.run(
        ev.organizerId, ev.title, ev.description, ev.category, ev.venue,
        ev.address, ev.city, ev.state, ev.imageUrl, ev.startsAt, ev.endsAt
      ).lastInsertRowid
    );
    ev.tiers.forEach((tier, index) => {
      const tierId = Number(
        insertTier.run(eventId, tier.name, tier.priceCents, tier.quantity, tier.sold, index).lastInsertRowid
      );
      tierIds[`${ev.title}|${tier.name}`] = { id: tierId, price: tier.priceCents, eventId };
    });
  }

  const insertReg = db.prepare(`
    INSERT INTO registrations (event_id, user_id, ticket_type_id, quantity, total_price, code, status, checked_in)
    VALUES (?, ?, ?, ?, ?, ?, 'confirmed', ?)
  `);

  const samples = [
    ['Festival Sonhos de Verão', 'Pista', brunoId, 2, 1],
    ['Festival Sonhos de Verão', 'Pista Premium', carlaId, 1, 0],
    ['Workshop de IA na Prática', 'Ingresso presencial', carlaId, 1, 0],
    ['Workshop de IA na Prática', 'Ingresso + gravação', diegoId, 1, 0],
    ['Feira Gastronômica Sabores do Brasil', 'Kit degustação', brunoId, 2, 0],
    ['Corrida Noturna da Cidade', '10 km', anaId, 1, 0],
    ['Stand-up: Rindo da Vida', 'Plateia', diegoId, 2, 1],
  ];

  for (const [title, tierName, userId, quantity, checkedIn] of samples) {
    const info = tierIds[`${title}|${tierName}`];
    if (!info) continue;
    insertReg.run(
      info.eventId, userId, info.id, quantity, info.price * quantity,
      generateCode(), checkedIn
    );
  }
}

seed();
