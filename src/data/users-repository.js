import { db } from './database.js';

export function findUserByEmail(email) {
  return db.prepare('SELECT * FROM users WHERE email = ?').get(email) || null;
}

export function findUserById(id) {
  return db.prepare('SELECT * FROM users WHERE id = ?').get(id) || null;
}

export function emailExists(email) {
  return Boolean(db.prepare('SELECT 1 FROM users WHERE email = ?').get(email));
}

export function insertUser({ name, email, passwordHash }) {
  const result = db
    .prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)')
    .run(name, email, passwordHash);
  return Number(result.lastInsertRowid);
}
