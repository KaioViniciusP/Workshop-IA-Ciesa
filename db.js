// Compatibilidade: os módulos de persistência/regras agora ficam em src/.
export { db, withTransaction } from './src/data/database.js';
export { hashPassword, verifyPassword, generateCode } from './src/services/crypto.js';
