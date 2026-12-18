import { randomUUID } from 'crypto';
import { EvonetConfig, resolveBaseUrl } from './config';
import { writeDebugLog } from './debuglog';

export interface ApiResponse {
  status: number;
  ok: boolean;
  data: any;
  /** 本次请求实际使用的 URL（不含任何凭据） */
  url: string;
}

const REQUEST_TIMEOUT_MS = 30_000;

/** ISO 8601，带本地时区偏移，如 2026-12-16T19:06:00+08:00（官方 DateTime 头与 merchantTransTime 的格式要求） */
export function isoNow(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const offsetMin = -date.getTimezoneOffset();
  const sign = offsetMin >= 0 ? '+' : '-';
  const abs = Math.abs(offsetMin);
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}` +
    `${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`
  );
}

/** merchantTransID 为 String(32)：前缀 + 毫秒时间戳 + 随机串，总长不超过 32 */
export function newMerchantTransID(prefix: string): string {
  const rand = randomUUID().replace(/-/g, '').slice(0, 8);
  return `${prefix}${Date.now()}${rand}`.slice(0, 32);
}

export function newMerchantTransInfo(prefix: string): { merchantTransID: string; merchantTransTime: string } {
  return { merchantTransID: newMerchantTransID(prefix), merchantTransTime: isoNow() };
}

/** Idempotency-Key ≤ 64 字符 */
export function newIdempotencyKey(): string {
  return randomUUID().replace(/-/g, '');
}

/**
 * 调用 Evonet REST API。认证为 KeyID + Key-based：
 * 请求头 Authorization=SignKey、KeyID、SignType=Key-based、DateTime；无额外签名。
 */
export async function request(
  config: EvonetConfig,
  method: 'GET' | 'POST',
  path: string,
  body?: unknown,
  idempotencyKey?: string
): Promise<ApiResponse> {
  const url = `${resolveBaseUrl(config)}${path}`;
  const headers: Record<string, string> = {
    Authorization: config.signKey,
    KeyID: config.keyId,
    SignType: 'Key-based',
    DateTime: isoNow(),
    MsgID: randomUUID().replace(/-/g, ''),
    'Content-Type': 'application/json'
  };
  if (method === 'POST') {
    headers['Idempotency-Key'] = (idempotencyKey ?? newIdempotencyKey()).slice(0, 64);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method,
      headers,
      body: method === 'POST' && body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal
    });
    const text = await res.text();
    let data: any;
    try {
      data = text ? JSON.parse(text) : undefined;
    } catch {
      data = { raw: text.slice(0, 2000) };
    }
    writeDebugLog(method, path, res.status, body, data);
    return { status: res.status, ok: res.ok, data, url };
  } catch (err: any) {
    // 网络错误或超时：status=0。超时后应使用相同 Idempotency-Key 重试，而不是换 key。
    const reason = err?.name === 'AbortError' ? `请求超时（${REQUEST_TIMEOUT_MS / 1000}s）` : err?.message ?? String(err);
    writeDebugLog(method, path, 0, body, { error: reason });
    return { status: 0, ok: false, data: { error: reason }, url };
  } finally {
    clearTimeout(timer);
  }
}
