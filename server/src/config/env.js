import dotenv from 'dotenv';

dotenv.config();

export const DEFAULT_ORIGINS = ['http://localhost:5173', 'http://127.0.0.1:5173'];

export function normalizeOrigin(origin) {
  if (typeof origin !== 'string') return '';
  return origin
    .trim()
    .replace(/^['"]+|['"]+$/g, '')
    .trim()
    .replace(/\/+$/, '');
}

export function parseCorsOrigins(raw) {
  if (!raw || !raw.trim()) return [...DEFAULT_ORIGINS];
  const parsed = raw
    .split(',')
    .map(normalizeOrigin)
    .filter(Boolean);
  return parsed.length > 0 ? Array.from(new Set(parsed)) : [...DEFAULT_ORIGINS];
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Checks whether an incoming Origin header matches the configured allow-list.
 * Supports exact origins (after trailing-slash normalization) and wildcard
 * DNS-label patterns such as `https://brief-ready-*.vercel.app`.
 */
export function isOriginAllowed(origin, allowedOrigins = env.corsOrigins) {
  if (!origin) return true;
  const normalized = normalizeOrigin(origin);
  if (!normalized) return false;

  for (const entry of allowedOrigins) {
    const pattern = normalizeOrigin(entry);
    if (!pattern) continue;
    if (pattern === '*' || pattern === normalized) {
      return true;
    }
    if (pattern.includes('*')) {
      const regexSource = `^${escapeRegExp(pattern).replace(/\\\*/g, '[a-zA-Z0-9-]+')}$`;
      if (new RegExp(regexSource, 'i').test(normalized)) {
        return true;
      }
    }
  }
  return false;
}

function isPlaceholderValue(value) {
  if (!value || !value.trim()) return true;
  const normalized = value.trim().toLowerCase();
  return (
    normalized.startsWith('your_') ||
    normalized.includes('placeholder') ||
    normalized === 'changeme'
  );
}

const rawCorsOrigin =
  process.env.CORS_ORIGIN ||
  process.env.CORS_ORIGINS ||
  process.env.FRONTEND_URL ||
  '';

const aiProviderRaw = (process.env.AI_PROVIDER || 'gemini').trim().toLowerCase();
const aiProvider = ['anthropic', 'openai', 'gemini'].includes(aiProviderRaw)
  ? aiProviderRaw
  : 'gemini';

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: (process.env.NODE_ENV || 'development').trim(),
  hasExplicitCorsOrigin: Boolean(rawCorsOrigin.trim()),
  corsOrigins: parseCorsOrigins(rawCorsOrigin),
  mongodbUri: isPlaceholderValue(process.env.MONGODB_URI)
    ? ''
    : process.env.MONGODB_URI.trim(),
  aiProvider,
  anthropicApiKey: isPlaceholderValue(process.env.ANTHROPIC_API_KEY)
    ? ''
    : process.env.ANTHROPIC_API_KEY.trim(),
  anthropicModel: (process.env.ANTHROPIC_MODEL || 'claude-3-5-sonnet-latest').trim(),
  openaiApiKey: isPlaceholderValue(process.env.OPENAI_API_KEY)
    ? ''
    : process.env.OPENAI_API_KEY.trim(),
  openaiModel: (process.env.OPENAI_MODEL || 'gpt-4o-mini').trim(),
  geminiApiKey: isPlaceholderValue(process.env.GEMINI_API_KEY)
    ? ''
    : process.env.GEMINI_API_KEY.trim(),
  geminiModel: (process.env.GEMINI_MODEL || 'gemini-2.0-flash').trim(),
};

export function hasConfiguredAiKey(provider = env.aiProvider) {
  if (provider === 'anthropic') return Boolean(env.anthropicApiKey);
  if (provider === 'openai') return Boolean(env.openaiApiKey);
  if (provider === 'gemini') return Boolean(env.geminiApiKey);
  return false;
}
