// 最小 Evonet 服务端客户端（零依赖，Node 18+）。凭据只从环境变量读取，绝不下发到前端。
'use strict';
const crypto = require('crypto');

function baseUrl() {
  return (process.env.EVONET_BASE_URL || 'https://sandbox.evonetonline.com').replace(/\/+$/, '');
}

function requireEnv(name) {
  const v = process.env[name];
  if (!v) throw new Error(`缺少环境变量 ${name}（见 .env.example）`);
  return v;
}

/** 带时区偏移的 ISO 8601，如 2026-12-16T19:06:00+08:00 */
function isoNow(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  const off = -d.getTimezoneOffset();
  const abs = Math.abs(off);
  return (
    `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}` +
    `${off >= 0 ? '+' : '-'}${p(Math.floor(abs / 60))}:${p(abs % 60)}`
  );
}

/**
 * 调用 Evonet。idempotencyKey：写请求建议显式传入；超时重试时必须复用同一个 key 与同一请求体。
 */
async function evonet(method, path, body, idempotencyKey) {
  const headers = {
    Authorization: requireEnv('EVONET_SIGN_KEY'),
    KeyID: requireEnv('EVONET_KEY_ID'),
    SignType: 'Key-based',
    DateTime: isoNow(),
    'Content-Type': 'application/json',
  };
  if (method === 'POST') {
    headers['Idempotency-Key'] = (idempotencyKey || crypto.randomUUID().replace(/-/g, '')).slice(0, 64);
  }
  const res = await fetch(baseUrl() + path, {
    method,
    headers,
    body: method === 'POST' ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(30_000),
  });
  const json = await res.json().catch(() => ({}));
  return { httpStatus: res.status, ...json };
}

/** 接口调用成功 = result.code 为 S0000；业务是否支付成功还要看状态 */
const callOk = (r) => !!(r && r.result && r.result.code === 'S0000');

/** Drop-in / LinkPay 订单是否已支付成功（三要素同时满足） */
const isPaid = (r) =>
  callOk(r) &&
  !!r.merchantOrderInfo && r.merchantOrderInfo.status === 'Paid' &&
  !!r.transactionInfo && r.transactionInfo.status === 'captured';

module.exports = { evonet, isoNow, callOk, isPaid };
