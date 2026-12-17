// Drop-in + LinkPay 最小后端示例（零依赖）。
//   POST /api/orders            创建订单 → 返回 sessionID（Drop-in）与 linkUrl（LinkPay）
//   GET  /api/orders/:id        服务端向 Evonet 查询订单结果（以此为准）
//   POST /api/evonet/webhook    接收 Evonet 异步通知，返回纯文本 SUCCESS
//   POST /api/refunds           退款（示例）
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { evonet, isoNow, callOk, isPaid } = require('./evonet-client');

const PORT = Number(process.env.PORT || 3000);
const PUBLIC_BASE = () => process.env.PUBLIC_BASE_URL || `http://localhost:${PORT}`;
const SDK_ENV = () => process.env.EVONET_SDK_ENV || 'UAT'; // 生产改成 HKG_prod / BKK_prod / TYO_prod（按开户区域）

// 演示用内存存储；生产请换成数据库，并把 processedEvents 做成持久化幂等
const orders = new Map();
const processedEvents = new Set();

const send = (res, status, body, type = 'application/json') => {
  res.writeHead(status, { 'Content-Type': type });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
};

const readJson = (req) =>
  new Promise((resolve, reject) => {
    let s = '';
    req.on('data', (c) => {
      s += c;
      if (s.length > 1e6) req.destroy();
    });
    req.on('end', () => {
      try {
        resolve(s ? JSON.parse(s) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });

async function createOrder(req, res) {
  const { amount, currency, userReference, email } = await readJson(req);
  if (!/^\d+(\.\d{1,2})?$/.test(String(amount)) || !/^[A-Z]{3}$/.test(String(currency))) {
    return send(res, 400, { error: 'amount/currency 不合法' });
  }
  // merchantOrderID ≤ 32，字母数字
  const merchantOrderID = ('o' + Date.now() + Math.random().toString(36).slice(2, 8)).slice(0, 32);
  const body = {
    merchantOrderInfo: { merchantOrderID, merchantOrderTime: isoNow() },
    transAmount: { currency, value: String(amount) },
    validTime: 60,
    returnUrl: `${PUBLIC_BASE()}/return.html`,
    webhook: `${PUBLIC_BASE()}/api/evonet/webhook`, // 必须是 Evonet 能访问到的公网 HTTPS 地址
    userInfo: { reference: userReference || 'guest', ...(email ? { email } : {}) },
  };
  const r = await evonet('POST', '/interaction', body, merchantOrderID);
  if (!callOk(r)) {
    return send(res, 502, { error: (r.result && r.result.message) || 'Evonet 调用失败', code: r.result && r.result.code, category: r.result && r.result.category });
  }
  orders.set(merchantOrderID, { status: 'PENDING', amount, currency });
  send(res, 200, { merchantOrderID, sessionID: r.sessionID, linkUrl: r.linkUrl, environment: SDK_ENV() });
}

async function getOrder(res, id) {
  const r = await evonet('GET', `/interaction/${encodeURIComponent(id)}`);
  if (r.result && r.result.code === 'C0005') return send(res, 404, { error: '订单不存在' });
  const paid = isPaid(r);
  if (paid) {
    const merchantTransID = r.transactionInfo.merchantTransInfo && r.transactionInfo.merchantTransInfo.merchantTransID;
    orders.set(id, { ...(orders.get(id) || {}), status: 'PAID', merchantTransID });
  }
  send(res, 200, {
    paid,
    status: r.merchantOrderInfo && r.merchantOrderInfo.status,
    transactionStatus: r.transactionInfo && r.transactionInfo.status,
    code: r.result && r.result.code,
  });
}

async function webhook(req, res) {
  let n;
  try {
    n = await readJson(req);
  } catch {
    return send(res, 400, 'bad json', 'text/plain');
  }
  // 官方文档未提供 Webhook 签名机制：生产请叠加来源 IP 白名单；这里再用查询复核，不直接信通知内容
  const orderID = n.merchantOrderInfo && n.merchantOrderInfo.merchantOrderID;
  const transID = n.payment && n.payment.merchantTransInfo && n.payment.merchantTransInfo.merchantTransID;
  const state = (n.merchantOrderInfo && n.merchantOrderInfo.status) || (n.payment && n.payment.status);
  const eventKey = [n.eventCode, orderID || transID, state].join('|');
  if (processedEvents.has(eventKey)) return send(res, 200, 'SUCCESS', 'text/plain');
  try {
    if (orderID) {
      const r = await evonet('GET', `/interaction/${encodeURIComponent(orderID)}`);
      if (isPaid(r)) {
        const merchantTransID = r.transactionInfo.merchantTransInfo && r.transactionInfo.merchantTransInfo.merchantTransID;
        orders.set(orderID, { ...(orders.get(orderID) || {}), status: 'PAID', merchantTransID });
        console.log('[webhook] 订单已支付', orderID); // TODO: 发货/开通服务（需幂等）
      }
    }
    processedEvents.add(eventKey);
    send(res, 200, 'SUCCESS', 'text/plain'); // 纯文本 SUCCESS，不是 JSON
  } catch (e) {
    console.error('[webhook] 处理失败，返回 500 让 Evonet 重推', e.message);
    send(res, 500, 'error', 'text/plain');
  }
}

async function refund(req, res) {
  const { merchantOrderID, amount, currency } = await readJson(req);
  const o = orders.get(merchantOrderID);
  if (!o || !o.merchantTransID) {
    return send(res, 409, { error: '订单未支付或缺少 merchantTransID（先 GET /api/orders/:id）' });
  }
  const refundTransID = ('r' + Date.now() + Math.random().toString(36).slice(2, 8)).slice(0, 32);
  const r = await evonet(
    'POST',
    `/payment/${encodeURIComponent(o.merchantTransID)}/refund`,
    {
      merchantTransInfo: { merchantTransID: refundTransID, merchantTransTime: isoNow() },
      transAmount: { currency: currency || o.currency, value: String(amount) },
      webhook: `${PUBLIC_BASE()}/api/evonet/webhook`,
    },
    refundTransID
  );
  send(res, callOk(r) ? 200 : 502, { code: r.result && r.result.code, message: r.result && r.result.message, status: r.payment && r.payment.status });
}

const PUBLIC_DIR = path.join(__dirname, 'public');

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (req.method === 'POST' && url.pathname === '/api/orders') return await createOrder(req, res);
    if (req.method === 'GET' && url.pathname.startsWith('/api/orders/')) {
      return await getOrder(res, decodeURIComponent(url.pathname.slice('/api/orders/'.length)));
    }
    if (req.method === 'POST' && url.pathname === '/api/evonet/webhook') return await webhook(req, res);
    if (req.method === 'POST' && url.pathname === '/api/refunds') return await refund(req, res);
    if (req.method === 'GET') {
      const file = path.join(PUBLIC_DIR, url.pathname === '/' ? 'index.html' : url.pathname);
      if (file.startsWith(PUBLIC_DIR + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) {
        return send(res, 200, fs.readFileSync(file), file.endsWith('.html') ? 'text/html; charset=utf-8' : 'text/plain');
      }
    }
    send(res, 404, { error: 'not found' });
  } catch (e) {
    console.error(e);
    send(res, 500, { error: e.message });
  }
});

if (require.main === module) {
  server.listen(PORT, () => console.log(`Evonet 示例服务 http://localhost:${PORT}`));
}

module.exports = { server };
