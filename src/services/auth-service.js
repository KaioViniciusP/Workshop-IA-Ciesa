import crypto from 'node:crypto';
import {
  findUserByEmail,
  findUserById,
  emailExists,
  insertUser,
} from '../data/users-repository.js';
import { insertSession } from '../data/sessions-repository.js';
import { hashPassword, verifyPassword } from './crypto.js';
import { HttpError } from './http-error.js';

export { hashPassword, verifyPassword } from './crypto.js';

export function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase();
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

export function publicUser(row) {
  if (!row) return null;
  return { id: row.id, name: row.name, email: row.email, createdAt: row.created_at };
}

export function createSessionToken(userId) {
  return insertSession(crypto.randomBytes(24).toString('hex'), userId);
}

export function registerUser(body) {
  const name = String(body.name || '').trim();
  const email = normalizeEmail(body.email);
  const password = String(body.password || '');

  if (name.length < 2) throw new HttpError(400, 'Informe seu nome completo.');
  if (!isValidEmail(email)) throw new HttpError(400, 'Informe um e-mail válido.');
  if (password.length < 6) throw new HttpError(400, 'A senha precisa de ao menos 6 caracteres.');
  if (emailExists(email)) throw new HttpError(409, 'Já existe uma conta com este e-mail.');

  const userId = insertUser({ name, email, passwordHash: hashPassword(password) });
  const user = publicUser(findUserById(userId));
  return { user, token: createSessionToken(userId) };
}

export function authenticateUser(body) {
  const email = normalizeEmail(body.email);
  const password = String(body.password || '');
  const row = findUserByEmail(email);
  if (!row || !verifyPassword(password, row.password_hash)) {
    throw new HttpError(401, 'E-mail ou senha incorretos.');
  }
  return { user: publicUser(row), token: createSessionToken(row.id) };
}
