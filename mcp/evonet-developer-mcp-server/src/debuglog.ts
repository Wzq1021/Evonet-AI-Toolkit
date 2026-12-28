import * as fs from 'fs';

/** When EVONET_DEBUG_LOG=<file path> is set, one masked log line is appended for every outbound call. */
const SENSITIVE_KEY = /^(cardnumber|first6no|cvc|cvv|securitycode|signkey|authorization|password|secret|accesstoken|email|phone|mobile|usercreateip|ipaddress|firstname|lastname|fullname|name|address|postalcode|zipcode|city|state|country)$/i;

export function maskCard(v: string): string {
  const digits = v.replace(/\D/g, '');
  return digits.length >= 8 ? `${'*'.repeat(digits.length - 4)}${digits.slice(-4)}` : '****';
}

/** Recursive masking: card numbers keep the last four digits; CVV/keys/authorization headers are fully replaced; token.value keeps only the last 4 characters */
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
    // appendFile's mode is applied only on creation; tighten a pre-existing file too.
    fs.chmodSync(file, 0o600);
  } catch {
    /* a logging failure must not affect the call */
  }
}
