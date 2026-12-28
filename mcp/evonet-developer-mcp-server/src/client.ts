import { randomUUID } from 'crypto';
import { EvonetConfig, resolveBaseUrl } from './config';
import { writeDebugLog } from './debuglog';

export interface ApiResponse {
  status: number;
  ok: boolean;
  data: any;
  /** The URL actually used for this request (contains no credentials) */
  url: string;
}

const REQUEST_TIMEOUT_MS = 30_000;

/** ISO 8601 with local time zone offset, e.g. 2026-12-16T19:06:00+08:00 (format required by the official DateTime header and merchantTransTime) */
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

/** merchantTransID is String(32): prefix + millisecond timestamp + random string, at most 32 characters in total */
export function newMerchantTransID(prefix: string): string {
  const rand = randomUUID().replace(/-/g, '').slice(0, 8);
  return `${prefix}${Date.now()}${rand}`.slice(0, 32);
}

export function newMerchantTransInfo(prefix: string): { merchantTransID: string; merchantTransTime: string } {
  return { merchantTransID: newMerchantTransID(prefix), merchantTransTime: isoNow() };
}

/** Idempotency-Key is at most 64 characters */
export function newIdempotencyKey(): string {
  return randomUUID().replace(/-/g, '');
}

/**
 * Calls the Evonet REST API. Authentication is KeyID + Key-based:
 * request headers Authorization=SignKey, KeyID, SignType=Key-based, DateTime; no additional signature.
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
      signal: controller.signal,
      // Never forward credential-bearing requests after a redirect to another host.
      redirect: 'error'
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
    // Network error or timeout: status=0. After a timeout, retry with the same Idempotency-Key instead of a new one.
    const reason = err?.name === 'AbortError' ? `Request timed out (${REQUEST_TIMEOUT_MS / 1000}s)` : err?.message ?? String(err);
    writeDebugLog(method, path, 0, body, { error: reason });
    return { status: 0, ok: false, data: { error: reason }, url };
  } finally {
    clearTimeout(timer);
  }
}
