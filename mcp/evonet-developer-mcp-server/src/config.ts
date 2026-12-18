export type Environment = 'UAT' | 'PROD';

export interface EvonetConfig {
  keyId: string;
  signKey: string;
  environment: Environment;
  /** 覆盖默认 API 根地址。UAT 默认沙箱；PROD 默认官方生产地址。 */
  baseUrl?: string;
  webhook?: string;
  returnUrl?: string;
}

export const SANDBOX_BASE_URL = 'https://sandbox.evonetonline.com';
/** 官方 Migration Guide 中给出的生产地址；以客户经理下发的为准 */
export const PROD_BASE_URL = 'https://api.evonetonline.com';

export function resolveBaseUrl(config: EvonetConfig): string {
  const url = config.baseUrl || (config.environment === 'PROD' ? PROD_BASE_URL : SANDBOX_BASE_URL);
  return url.replace(/\/+$/, '');
}

/** 凭据只从环境变量读取：不接受对话传入，也不写入磁盘。 */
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
    keyId: config.keyId,
    signKey: maskSecret(config.signKey),
    environment: config.environment,
    baseUrl: resolveBaseUrl(config),
    webhook: config.webhook ?? null,
    returnUrl: config.returnUrl ?? null,
    source: 'env'
  };
}
