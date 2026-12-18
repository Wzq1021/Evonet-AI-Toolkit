import * as fs from 'fs';

/** 设置 EVONET_DEBUG_LOG=<文件路径> 后，每次出站调用追加一行脱敏日志。 */
const SENSITIVE_KEY = /^(cardnumber|cvc|cvv|securitycode|signkey|authorization|password|secret|accesstoken)$/i;

export function maskCard(v: string): string {
  const digits = v.replace(/\D/g, '');
  return digits.length >= 8 ? `${'*'.repeat(digits.length - 4)}${digits.slice(-4)}` : '****';
}

/** 递归脱敏：卡号留后四位；CVV/密钥/授权头整体替换；token.value 只留末 4 位 */
export function maskDeep(value: unknown, parentKey = ''): unknown {
  if (Array.isArray(value)) return value.map((v) => maskDeep(v, parentKey));
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (/^cardnumber$/i.test(k) && typeof v === 'string') out[k] = maskCard(v);
      else if (SENSITIVE_KEY.test(k)) out[k] = '***';
      else if (k === 'value' && /^token$/i.test(parentKey) && typeof v === 'string') out[k] = `***${v.slice(-4)}`;
      else out[k] = maskDeep(v, k);
    }
    return out;
  }
  return value;
}

export function debugLogPath(): string | undefined {
  return process.env.EVONET_DEBUG_LOG || undefined;
}

export function writeDebugLog(method: string, endpoint: string, status: number, req: unknown, res: unknown): void {
  const file = debugLogPath();
  if (!file) return;
  try {
    const line = `[Evonet][${new Date().toISOString()}][${method} ${endpoint}] status=${status} req=${JSON.stringify(maskDeep(req) ?? null)} res=${JSON.stringify(maskDeep(res) ?? null)}\n`;
    fs.appendFileSync(file, line, { mode: 0o600 });
  } catch {
    /* 日志失败不影响调用 */
  }
}
