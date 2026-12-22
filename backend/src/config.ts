export interface ApiConfig {
  host: string;
  port: number;
  corsOrigins: string[];
  databaseUrl?: string;
  secureCookies?: boolean;
}

export function readConfig(env: NodeJS.ProcessEnv = process.env): ApiConfig {
  const rawPort = env.API_PORT ?? '3001';
  const port = Number(rawPort);
  if (!/^\d+$/.test(rawPort) || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('API_PORT must be an integer between 1 and 65535');
  }
  const host = env.API_HOST ?? '127.0.0.1';
  if (!host.trim() || host !== host.trim()) throw new Error('API_HOST must be non-empty');
  const corsOrigins = (env.API_CORS_ORIGINS ?? 'http://localhost:5173,http://127.0.0.1:5173')
    .split(',').map(value => value.trim()).filter(Boolean);
  for (const origin of corsOrigins) {
    const parsed = new URL(origin);
    if (!['http:', 'https:'].includes(parsed.protocol) || parsed.origin !== origin) {
      throw new Error('API_CORS_ORIGINS must contain exact HTTP(S) origins');
    }
  }
  const databaseUrl = env.DATABASE_URL?.trim();
  if (databaseUrl) {
    let parsed: URL;
    try { parsed = new URL(databaseUrl); }
    catch { throw new Error('DATABASE_URL must be a PostgreSQL connection URL'); }
    if (!['postgresql:', 'postgres:'].includes(parsed.protocol) || !parsed.hostname || parsed.pathname.length < 2) {
      throw new Error('DATABASE_URL must be a PostgreSQL connection URL');
    }
  }
  const secureCookies = env.API_COOKIE_SECURE === 'true' || env.NODE_ENV === 'production';
  if (env.API_COOKIE_SECURE !== undefined && !['true', 'false'].includes(env.API_COOKIE_SECURE)) throw new Error('API_COOKIE_SECURE must be true or false');
  if (env.NODE_ENV === 'production' && (!corsOrigins.length || corsOrigins.some(origin => !origin.startsWith('https://')))) throw new Error('Production origins must use HTTPS');
  return { host, port, ...(secureCookies ? { secureCookies } : {}), corsOrigins: [...new Set(corsOrigins)], ...(databaseUrl ? { databaseUrl } : {}) };
}
