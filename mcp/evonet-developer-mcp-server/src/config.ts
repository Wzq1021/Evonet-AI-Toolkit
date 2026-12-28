export type Environment = 'UAT' | 'PROD';

export interface EvonetConfig {
  keyId: string;
  signKey: string;
  environment: Environment;
  /** Overrides the default API base URL. UAT defaults to the sandbox; PROD defaults to the official production URL. */
  baseUrl?: string;
  webhook?: string;
  returnUrl?: string;
}

export const SANDBOX_BASE_URL = 'https://sandbox.evonetonline.com';
/** Production URL given in the official Migration Guide; the one provided by your account manager takes precedence */
export const PROD_BASE_URL = 'https://api.evonetonline.com';

const OFFICIAL_BASE_URLS = new Set([SANDBOX_BASE_URL, PROD_BASE_URL]);

/**
 * A SignKey is sent with every API request. A custom endpoint therefore needs an
 * explicit opt-in, rather than silently accepting a typo or an untrusted URL.
 */
export function validateBaseUrl(rawUrl: string, allowCustom = false): string {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('EVONET_BASE_URL must be an absolute HTTPS URL.');
  }
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.search || parsed.hash) {
    throw new Error('EVONET_BASE_URL must be an HTTPS URL without credentials, query parameters, or a fragment.');
  }
  const normalized = parsed.toString().replace(/\/+$/, '');
  if (!OFFICIAL_BASE_URLS.has(normalized) && !allowCustom) {
    throw new Error('EVONET_BASE_URL is not an official default endpoint. Set EVONET_ALLOW_CUSTOM_BASE_URL=true only for an HTTPS endpoint issued by Evonet.');
  }
  return normalized;
}

export function resolveBaseUrl(config: EvonetConfig): string {
  const url = config.baseUrl || (config.environment === 'PROD' ? PROD_BASE_URL : SANDBOX_BASE_URL);
  return validateBaseUrl(url, process.env.EVONET_ALLOW_CUSTOM_BASE_URL === 'true');
}

/** Credentials are read from environment variables only: they are never accepted from the conversation and never written to disk. */
export function loadConfig(): EvonetConfig | null {
  const keyId = process.env.EVONET_KEY_ID;
  const signKey = process.env.EVONET_SIGN_KEY;
  if (!keyId || !signKey) return null;
  const env = (process.env.EVONET_ENV || 'UAT').toUpperCase();
  return {
    keyId,
    signKey,
    environment: env === 'PROD' ? 'PROD' : 'UAT',
    baseUrl: process.env.EVONET_BASE_URL || undefined,
    webhook: process.env.EVONET_WEBHOOK_URL || undefined,
    returnUrl: process.env.EVONET_RETURN_URL || undefined
  };
}

export function maskSecret(secret: string): string {
  if (secret.length <= 8) return '****';
  return `${secret.slice(0, 6)}****${secret.slice(-4)}`;
}

export function safeConfigView(config: EvonetConfig): Record<string, unknown> {
  return {
    configured: true,
    keyId: maskSecret(config.keyId),
    signKey: maskSecret(config.signKey),
    environment: config.environment,
    baseUrl: resolveBaseUrl(config),
    webhook: config.webhook ?? null,
    returnUrl: config.returnUrl ?? null,
    source: 'env'
  };
}
