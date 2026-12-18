// 用本地 mock 的 Evonet 验证示例后端：建单 → 查询确认 → Webhook(SUCCESS/幂等) → 退款。
'use strict';
const assert = require('assert');
const http = require('http');

const calls = [];
let paid = false;
const mock = http.createServer((req, res) => {
  let b = '';
  req.on('data', (c) => (b += c));
  req.on('end', () => {
    const body = b ? JSON.parse(b) : undefined;
    calls.push({ method: req.method, url: req.url, headers: req.headers, body });
    res.setHeader('Content-Type', 'application/json');
    if (req.method === 'POST' && req.url === '/interaction') {
      return res.end(JSON.stringify({ result: { code: 'S0000', message: 'Success' }, sessionID: 'sessabcdef1234567', linkUrl: 'https://pay.example/l/1', merchantOrderInfo: { status: 'Pending' } }));
    }
    if (req.method === 'GET' && req.url.startsWith('/interaction/')) {
      const id = decodeURIComponent(req.url.slice('/interaction/'.length));
      return res.end(JSON.stringify({
        result: { code: 'S0000', message: 'Success' },
        merchantOrderInfo: { merchantOrderID: id, status: paid ? 'Paid' : 'Pending' },
        transactionInfo: { status: paid ? 'captured' : 'auth_pending', merchantTransInfo: { merchantTransID: 'pay_tx_1' } }
      }));
    }
    if (req.method === 'POST' && req.url === '/payment/pay_tx_1/refund') {
      return res.end(JSON.stringify({ result: { code: 'S0000', message: 'Success' }, payment: { status: 'refund_pending' } }));
    }
    res.statusCode = 404;
    res.end('{}');
  });
});

async function main() {
  await new Promise((r) => mock.listen(0, '127.0.0.1', r));
  process.env.EVONET_KEY_ID = 'test-key-id';
  process.env.EVONET_SIGN_KEY = 'test-sign-key-for-unit-test-only';
  process.env.EVONET_BASE_URL = `http://127.0.0.1:${mock.address().port}`;
  const { server } = require('./server');
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (p, body) => fetch(base + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

  // 1. 建单：同时拿到 sessionID 与 linkUrl，凭据在请求头里且不返回给前端
  const created = await (await post('/api/orders', { amount: '100', currency: 'HKD', userReference: 'u1' })).json();
  assert.ok(created.sessionID && created.linkUrl && created.merchantOrderID);
  assert.ok(!JSON.stringify(created).includes('test-sign-key-for-unit-test-only'));
  const c = calls.find((x) => x.url === '/interaction');
  assert.strictEqual(c.headers.authorization, 'test-sign-key-for-unit-test-only');
  assert.strictEqual(c.headers.signtype, 'Key-based');
  assert.ok(c.headers['idempotency-key']);
  assert.ok(created.merchantOrderID.length <= 32);
  assert.strictEqual(c.body.userInfo.reference, 'u1');

  // 2. 未支付时服务端确认为 false
  assert.strictEqual((await (await fetch(`${base}/api/orders/${created.merchantOrderID}`)).json()).paid, false);

  // 3. Webhook：纯文本 SUCCESS，重复通知幂等
  paid = true;
  const note = { eventCode: 'Drop-in', merchantOrderInfo: { merchantOrderID: created.merchantOrderID, status: 'Paid' }, transactionInfo: { status: 'captured' } };
  const w1 = await post('/api/evonet/webhook', note);
  assert.strictEqual(w1.status, 200);
  assert.strictEqual(await w1.text(), 'SUCCESS');
  assert.strictEqual(w1.headers.get('content-type'), 'text/plain');
  const before = calls.length;
  assert.strictEqual(await (await post('/api/evonet/webhook', note)).text(), 'SUCCESS');
  assert.strictEqual(calls.length, before, '重复通知不应再次请求 Evonet');

  // 4. 服务端确认已支付，退款使用交易号 merchantTransID
  assert.strictEqual((await (await fetch(`${base}/api/orders/${created.merchantOrderID}`)).json()).paid, true);
  const rf = await (await post('/api/refunds', { merchantOrderID: created.merchantOrderID, amount: '10' })).json();
  assert.strictEqual(rf.code, 'S0000');
  assert.ok(calls.some((x) => x.url === '/payment/pay_tx_1/refund'));

  // 5. 参数校验
  assert.strictEqual((await post('/api/orders', { amount: '-1', currency: 'HKD' })).status, 400);

  console.log('OK  示例后端：建单 / 服务端确认 / Webhook 幂等 / 退款 全部通过');
  server.close();
  mock.close();
}

main().catch((e) => {
  console.error('FAIL', e);
  process.exit(1);
});
