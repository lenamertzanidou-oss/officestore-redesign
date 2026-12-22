import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

// OWASP scrypt alternative: N=2^15, r=8, p=3. Keep work off the main thread.
const params = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const prefix = 'scrypt$32768$8$3$';
const dummySalt = Buffer.alloc(16);
const dummyKey = Buffer.alloc(64);
let running = 0;
function derive(password: string, salt: Buffer): Promise<Buffer> {
  if (running >= 2) return Promise.reject(new Error('PASSWORD_WORK_BUSY'));
  running++;
  return new Promise((resolve, reject) => scrypt(password, salt, 64, params, (error, key) => {
    running--;
    if (error) reject(error); else resolve(key);
  }));
}
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt);
  return prefix + salt.toString('hex') + '$' + key.toString('hex');
}
export async function verifyPassword(password: string, hash?: string | null): Promise<boolean> {
  const valid = typeof hash === 'string' && /^scrypt\$32768\$8\$3\$[0-9a-f]{32}\$[0-9a-f]{128}$/.test(hash);
  const parts = valid ? hash!.split('$') : [];
  const salt = valid ? Buffer.from(parts[4], 'hex') : dummySalt;
  const expected = valid ? Buffer.from(parts[5], 'hex') : dummyKey;
  const key = await derive(password, salt);
  return timingSafeEqual(expected, key) && valid;
}
