import { HttpError } from './http-error.js';

const BRASIL_API = 'https://brasilapi.com.br/api/cep/v1';
const UNAVAILABLE =
  'Não foi possível consultar o endereço agora. Preencha os dados manualmente e tente novamente mais tarde.';

export function sanitizeCep(value) {
  return String(value || '').replace(/\D/g, '');
}

export function isValidCep(cep) {
  return /^\d{8}$/.test(cep);
}

export async function lookupCep(rawCep) {
  const cep = sanitizeCep(rawCep);
  if (!isValidCep(cep)) {
    throw new HttpError(400, 'Digite um CEP com 8 números, sem pontos ou hífens.');
  }

  let response;
  try {
    response = await fetch(`${BRASIL_API}/${cep}`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(6000),
    });
  } catch {
    throw new HttpError(502, UNAVAILABLE);
  }

  if (response.status === 404) {
    throw new HttpError(400, 'CEP não encontrado. Confira o número e tente novamente.');
  }
  if (!response.ok) {
    throw new HttpError(502, UNAVAILABLE);
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw new HttpError(502, UNAVAILABLE);
  }

  return {
    cep,
    street: String(data.street || ''),
    neighborhood: String(data.neighborhood || ''),
    city: String(data.city || ''),
    state: String(data.state || '').toUpperCase().slice(0, 2),
  };
}
