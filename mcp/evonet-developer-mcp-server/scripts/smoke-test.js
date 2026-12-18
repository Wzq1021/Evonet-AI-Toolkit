#!/usr/bin/env node
// 冒烟测试：本地 mock 一个 Evonet API，通过真实 MCP stdio 协议调用各工具，核对请求头/请求体与返回。
// 用法：npm run build && npm test
const http = require('http');
const assert = require('assert');
const path = require('path');
const os = require('os');
const fs = require('fs');
const { Client } = require('@modelcontextprotocol/sdk/client/index.js');
const { StdioClientTransport } = require('@modelcontextprotocol/sdk/client/stdio.js');

const seen = [];
const mock = http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    seen.push({ method: req.method, url: req.url, headers: req.headers, body: body ? JSON.parse(body) : undefined });
    res.setHeader('Content-Type', 'application/json');
    if (req.url.startsWith('/interaction/') && req.method === 'GET') {
      if (req.url.includes('paid')) {
        return res.end(JSON.stringify({ result: { code: 'S0000', message: 'Success' }, merchantOrderInfo: { merchantOrderID: 'paid1', status: 'Paid' }, transactionInfo: { status: 'captured' } }));
      }
      return res.end(JSON.stringify({ result: { code: 'C0005', message: 'Request resource merchantOrderID not exist', category: 'N' } }));
    }
    if (req.method === 'GET' && req.url.startsWith('/payment/')) {
      if (req.url.includes('auth1')) return res.end(JSON.stringify({ result: { code: 'S0000', message: 'Success' }, payment: { status: 'authorized' } }));
      if (req.url.includes('dec1')) return res.end(JSON.stringify({ result: { code: 'S0000', message: 'Success' }, payment: { status: 'declined', failureCode: 'I0051', failureReason: 'insufficient funds' } }));
    }
    if (req.url === '/interaction') {
      return res.end(JSON.stringify({ result: { code: 'S0000', message: 'Success' }, sessionID: 'sess_1234567890abcd', linkUrl: 'https://pay.example/l/1', merchantOrderInfo: { merchantOrderID: JSON.parse(body).merchantOrderInfo.merchantOrderID, status: 'Pending' } }));
    }
    if (req.url === '/payment') {
      return res.end(JSON.stringify({ result: { code: 'S0000', message: 'Success' }, action: { type: 'threeDSRedirect', threeDSData: { method: 'GET', url: 'https://3ds.example/x' } }, payment: { status: 'verify_pending' } }));
    }
    res.end(JSON.stringify({ result: { code: 'S0000', message: 'Success' }, payment: { status: 'refund_pending' } }));
  });
});

async function main() {
  await new Promise((r) => mock.listen(0, '127.0.0.1', r));
  const port = mock.address().port;
  const cfgDir = fs.mkdtempSync(path.join(os.tmpdir(), 'evonet-mcp-test-'));
  const debugLog = path.join(cfgDir, 'debug.log');
  const env = {
    ...process.env,
    EVONET_DEBUG_LOG: debugLog,
    EVONET_KEY_ID: 'test-key-id',
    EVONET_SIGN_KEY: 'test-sign-key-for-unit-test-only',
    EVONET_ENV: 'UAT',
    EVONET_BASE_URL: `http://127.0.0.1:${port}`,
  };
  const entry = path.join(__dirname, '..', 'dist', 'index.js');

  const client = new Client({ name: 'smoke', version: '0' });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [entry], env }));
  const call = async (name, args = {}) => {
    const r = await client.callTool({ name, arguments: args });
    return { isError: !!r.isError, json: JSON.parse(r.content[0].text) };
  };

  const tools = (await client.listTools()).tools.map((t) => t.name);
  assert.strictEqual(tools.length, 19, `应有 19 个工具，实际 ${tools.length}`);

  assert.ok(!tools.includes('configure_evonet') && !tools.includes('clear_config'), '不应再有通过对话传入密钥的工具');

  // get_config 不泄露完整密钥
  const cfg = await call('get_config');
  assert.ok(!JSON.stringify(cfg.json).includes('for-unit-test-only'), 'get_config 不得回显完整 signKey');

  // check_connection：C0005 视为鉴权通过；校验请求头
  const cc = await call('check_connection');
  assert.ok(cc.json.verdict.includes('鉴权通过'), cc.json.verdict);
  const h = seen[0].headers;
  assert.strictEqual(h.authorization, 'test-sign-key-for-unit-test-only');
  assert.strictEqual(h.keyid, 'test-key-id');
  assert.strictEqual(h.signtype, 'Key-based');
  assert.ok(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d[+-]\d\d:\d\d$/.test(h.datetime), `DateTime 格式不对: ${h.datetime}`);

  // create_interaction：同时返回 sessionID 与 linkUrl，且订阅必须带 userInfo.reference
  const ci = await call('create_interaction', { mode: 'linkpay', currency: 'HKD', value: '100', userInfo: { reference: 'u1', email: 'a@b.c' }, recurringProcessingModel: 'Subscription' });
  assert.strictEqual(ci.json.success, true);
  assert.ok(ci.json.sessionID && ci.json.linkUrl);
  const ib = seen[seen.length - 1];
  assert.strictEqual(ib.body.paymentMethod.recurringProcessingModel, 'Subscription');
  assert.ok(ib.body.merchantOrderInfo.merchantOrderID.length <= 32);
  assert.ok(ib.headers['idempotency-key']);
  const bad = await call('create_interaction', { currency: 'HKD', value: '1', recurringProcessingModel: 'Subscription' });
  assert.ok(bad.isError, '订阅缺 userInfo.reference 必须报错');

  // get_interaction：成功判定三要素
  const gi = await call('get_interaction', { merchantOrderID: 'paid1' });
  assert.strictEqual(gi.json.paid, true);

  // create_payment：3DS 需要 returnURL；ID ≤ 32
  const noRet = await call('create_payment', { currency: 'HKD', value: '100', allowAuthentication: true, paymentMethod: { type: 'card' } });
  assert.ok(noRet.isError, 'allowAuthentication=true 缺 returnURL 必须报错');
  const cp = await call('create_payment', { currency: 'HKD', value: '100', allowAuthentication: true, returnURL: 'https://m.example/r', captureAfterHours: '0', paymentMethod: { type: 'card', card: { cardInfo: { cardNumber: '4895330111111119', expiryDate: '1231' } } }, extra: { metadata: 'm1', transAmount: 'must-not-override' } });
  const pb = seen[seen.length - 1].body;
  assert.strictEqual(pb.metadata, 'm1');
  assert.strictEqual(pb.transAmount.value, '100', 'extra 不得覆盖核心字段');
  assert.ok(pb.merchantTransInfo.merchantTransID.length <= 32);
  assert.ok(cp.json.nextStep.includes('https://3ds.example/x'));

  // refund / cancel / capture 路径
  await call('refund_payment', { merchantTransID: 'pay1', currency: 'HKD', value: '10' });
  assert.strictEqual(seen[seen.length - 1].url, '/payment/pay1/refund');
  await call('cancel_payment', { merchantTransID: 'pay1' });
  assert.strictEqual(seen[seen.length - 1].url, '/payment/pay1/cancel');
  await call('capture_payment', { merchantTransID: 'pay1', currency: 'HKD', value: '10' });
  assert.strictEqual(seen[seen.length - 1].url, '/payment/pay1/capture');

  // 钱包订阅
  await call('create_payment_method', { currency: 'THB', paymentBrand: 'TrueMoney_Wallet', userReference: 'u1', userCreateIP: '1.2.3.4' });
  const pm = seen[seen.length - 1];
  assert.strictEqual(pm.url, '/paymentMethod');
  assert.strictEqual(pm.body.paymentMethod.type, 'e-wallet');
  assert.strictEqual(pm.body.transInitiator.platform, 'WEB');
  await call('get_payment_method', { merchantTransID: 'pm1' });
  assert.strictEqual(seen[seen.length - 1].url, '/paymentMethod?merchantTransID=pm1');

  // 参考数据
  const rc = await call('explain_result_code', { code: 'I0051' });
  assert.ok(/funds/i.test(rc.json.message), JSON.stringify(rc.json));
  assert.ok((await call('explain_result_code', { code: 'S0000' })).json.message === 'Success');
  const pmj = await call('list_payment_methods', { market: 'japan', includeActionFlows: true });
  assert.ok(pmj.json.methods.length >= 10 && pmj.json.actionFlows.length >= 1);
  const kr = await call('list_payment_methods', { market: 'South Korea', includeActionFlows: true });
  assert.ok(kr.json.actionFlows.length >= 1, 'South Korea 应匹配到 Korea 的 action 流程');
  const tc = await call('list_test_cards');
  assert.strictEqual(tc.json.otp, '123456');
  assert.ok((await call('get_status_guide')).json.webhook.ack.includes('SUCCESS'));

  // diagnose_payment：只读，解读状态
  const d1 = await call('diagnose_payment', { kind: 'payment', id: 'auth1' });
  assert.strictEqual(d1.json.verdict, 'action_required');
  assert.ok(d1.json.nextActions.join().includes('capture_payment'));
  const d2 = await call('diagnose_payment', { kind: 'payment', id: 'dec1' });
  assert.strictEqual(d2.json.verdict, 'failed');
  assert.ok(d2.json.findings.join().includes('I0051'));
  const d3 = await call('diagnose_payment', { kind: 'interaction', id: 'paid1' });
  assert.strictEqual(d3.json.verdict, 'success');
  const d4 = await call('diagnose_payment', { kind: 'interaction', id: 'nope' });
  assert.strictEqual(d4.json.verdict, 'failed');
  assert.ok(d4.json.findings.join().includes('C0005'));

  // docs_read：域名白名单（不依赖网络，拒绝发生在请求之前）
  for (const bad of ['https://evil.example/x', 'http://developer.evonetonline.com/docs/a', 'https://developer.evonetonline.com.evil.example/a', 'https://user@developer.evonetonline.com/a', 'file:///etc/passwd']) {
    const r = await call('docs_read', { url: bad });
    assert.ok(r.isError && r.json.message.includes('只允许'), `应拒绝 ${bad}: ${JSON.stringify(r.json)}`);
  }

  // 调试日志：写入且已脱敏
  const logTxt = fs.readFileSync(debugLog, 'utf8');
  assert.ok(logTxt.includes('[Evonet][') && logTxt.includes('POST /payment'), '应写入调试日志');
  assert.ok(!logTxt.includes('4895330111111119') && logTxt.includes('************1119'), '卡号必须脱敏为后四位');
  assert.ok(!logTxt.includes('for-unit-test-only'), '日志不得含 SignKey');

  await client.close();

  // 纯函数：文档地址规范化、索引解析与排序、脱敏
  const docs = require('../dist/docs.js');
  assert.strictEqual(docs.normalizeDocUrl('docs/result-code'), 'https://developer.evonetonline.com/docs/result-code.md');
  assert.strictEqual(docs.normalizeDocUrl('https://developer.evonetonline.com/reference/post_payment'), 'https://developer.evonetonline.com/reference/post_payment.md');
  const idx = docs.parseIndex('## A\n- [Refund API](https://developer.evonetonline.com/docs/refund.md): refund a txn\n- [Result Code](https://developer.evonetonline.com/docs/result-code.md)');
  assert.strictEqual(idx.length, 2);
  assert.strictEqual(docs.rankDocs(idx, 'refund')[0].title, 'Refund API');
  const { maskDeep } = require('../dist/debuglog.js');
  const m = maskDeep({ card: { cardInfo: { cardNumber: '4895330111111119', cvc: '123' } }, token: { value: 'pmt_abcdef1234' }, other: 'ok' });
  assert.strictEqual(m.card.cardInfo.cvc, '***');
  assert.strictEqual(m.token.value, '***1234');
  assert.strictEqual(m.other, 'ok');

  // 生产环境默认禁止写操作；只读模式隐藏写工具；工具分组过滤
  const run = async (extraEnv, extraArgs = []) => {
    const c = new Client({ name: 'smoke2', version: '0' });
    await c.connect(new StdioClientTransport({ command: process.execPath, args: [entry, ...extraArgs], env: { ...env, ...extraEnv } }));
    return c;
  };
  const prod = await run({ EVONET_ENV: 'PROD' });
  const pr = await prod.callTool({ name: 'create_payment', arguments: { currency: 'HKD', value: '1', paymentMethod: { type: 'card' } } });
  assert.ok(pr.isError && pr.content[0].text.includes('EVONET_ALLOW_PROD_WRITES'), 'PROD 写操作默认应被拒绝');
  await prod.close();

  const ro = await run({ EVONET_READ_ONLY: 'true' });
  const roTools = (await ro.listTools()).tools.map((t) => t.name);
  assert.ok(!roTools.includes('create_payment') && roTools.includes('get_payment'), '只读模式应隐藏写工具');
  await ro.close();

  const sub = await run({}, ['--tools=reference']);
  const subTools = (await sub.listTools()).tools.map((t) => t.name);
  assert.ok(subTools.every((n) => ['list_test_cards', 'list_payment_methods', 'explain_result_code', 'get_status_guide', 'describe_api'].includes(n)), subTools.join());
  await sub.close();

  console.log('OK  所有冒烟断言通过（19 个工具、请求头、请求体、diagnose、docs 白名单、调试日志脱敏、PROD 保护、只读模式、分组过滤）');
}

main()
  .catch((e) => {
    console.error('FAIL', e.message || e);
    process.exitCode = 1;
  })
  .finally(() => {
    mock.close();
    setTimeout(() => process.exit(process.exitCode || 0), 100);
  });
