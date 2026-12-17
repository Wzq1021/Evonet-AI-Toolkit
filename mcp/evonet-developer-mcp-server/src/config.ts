import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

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

export function configDir(): string {
  return process.env.EVONET_CONFIG_DIR || path.join(os.homedir(), '.evonet-mcp');
}

export function configPath(): string {
  return path.join(configDir(), 'config.json');
}

export function resolveBaseUrl(config: EvonetConfig): string {
  const url = config.baseUrl || (config.environment === 'PROD' ? PROD_BASE_URL : SANDBOX_BASE_URL);
  return url.replace(/\/+$/, '');
}

let memoryConfig: EvonetConfig | null = null;

function fromEnv(): EvonetConfig | null {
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

function isValid(c: any): c is EvonetConfig {
  return c && typeof c.keyId === 'string' && typeof c.signKey === 'string' && (c.environment === 'UAT' || c.environment === 'PROD');
}

/** 优先级：本进程内存（configure_evonet 写入）> 环境变量 > 本地配置文件 */
export function loadConfig(): EvonetConfig | null {
  if (memoryConfig) return memoryConfig;
  const env = fromEnv();
  if (env) return env;
  try {
    const raw = JSON.parse(fs.readFileSync(configPath(), 'utf8'));
    return isValid(raw) ? raw : null;
  } catch {
    return null;
  }
}

export function saveConfig(config: EvonetConfig, persist = true): void {
  memoryConfig = config;
  if (!persist) return;
  const dir = configDir();
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const file = configPath();
  fs.writeFileSync(file, JSON.stringify(config, null, 2), { mode: 0o600 });
  fs.chmodSync(file, 0o600);
}

export function clearConfig(): void {
  memoryConfig = null;
  try {
    fs.unlinkSync(configPath());
  } catch {
    /* 文件不存在即可 */
  }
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
    source: memoryConfig ? 'session' : fromEnv() ? 'env' : 'file'
  };
}
