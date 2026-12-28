#!/usr/bin/env node
// Smoke test: mocks an Evonet API locally, calls every tool over the real MCP stdio protocol, and checks request headers/bodies and responses.
// Usage: npm run build && npm test
const https = require('https');
const { execFileSync } = require('child_process');
const assert = require('assert');
const path = require('path');
const os = require('os');
const fs = require('fs');
const { Client } = require('@modelcontextprotocol/sdk/client/index.js');
const { StdioClientTransport } = require('@modelcontextprotocol/sdk/client/stdio.js');

const seen = [];
let mock;
const handler = (req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    seen.push({ method: req.method, url: req.url, headers: req.headers, body: body ? JSON.parse(body) : undefined });
    res.setHeader('Content-Type', 'application/json');
    if (req.url.startsWith('/interaction/') && req.method === 'GET') {
      if (req.url.includes('b0024')) {
        return res.end(JSON.stringify({ result: { code: 'B0024', message: 'linkpay order not found', category: 'N' } }));
      }
      if (req.url.includes('authfail')) {
        res.statusCode = 401;
        return res.end(JSON.stringify({ result: { code: 'V0010', message: 'Signature error', category: 'N' } }));
      }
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
};

async function main() {
  const cfgDir = fs.mkdtempSync(path.join(os.tmpdir(), 'evonet-mcp-test-'));
  const key = path.join(cfgDir, 'localhost-key.pem');
  const cert = path.join(cfgDir, 'localhost-cert.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost', '-days', '1'], { stdio: 'ignore' });
  mock = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, handler);
  await new Promise((r) => mock.listen(0, r));
  const port = mock.address().port;
  const debugLog = path.join(cfgDir, 'debug.log');
  // Existing wide permissions must be tightened by the logger.
  fs.writeFileSync(debugLog, 'pre-existing log\n', { mode: 0o644 });
  fs.chmodSync(debugLog, 0o644);
  const env = {
    ...process.env,
    EVONET_DEBUG_LOG: debugLog,
    EVONET_KEY_ID: 'test-key-id',
    EVONET_SIGN_KEY: 'test-sign-key-for-unit-test-only',
    EVONET_ENV: 'UAT',
    EVONET_BASE_URL: `https://localhost:${port}`,
    EVONET_ALLOW_CUSTOM_BASE_URL: 'true',
    NODE_EXTRA_CA_CERTS: cert,
  };
  const entry = path.join(__dirname, '..', 'dist', 'index.js');

  const client = new Client({ name: 'smoke', version: '0' });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [entry], env }));
  const call = async (name, args = {}) => {
    const r = await client.callTool({ name, arguments: args });
    return { isError: !!r.isError, json: JSON.parse(r.content[0].text) };
  };

  const tools = (await client.listTools()).tools.map((t) => t.name);
  assert.strictEqual(tools.length, 19, `Expected 19 tools, got ${tools.length}`);

  assert.ok(!tools.includes('configure_evonet') && !tools.includes('clear_config'), 'There must be no tool that accepts keys through the conversation');

  // get_config must not leak either credential.
  const cfg = await call('get_config');
  assert.ok(!JSON.stringify(cfg.json).includes('for-unit-test-only'), 'get_config must not echo the full signKey');
  assert.ok(!JSON.stringify(cfg.json).includes('test-key-id'), 'get_config must not echo the full KeyID');

  // check_connection: expected not-found responses count as authentication passed; verify request headers
  const cc = await call('check_connection');
  assert.strictEqual(cc.json.connected, true);
  assert.ok(cc.json.summary.startsWith('SUCCESS'), cc.json.summary);
  const b0024 = await call('check_connection', { merchantOrderID: 'b0024' });
  assert.strictEqual(b0024.json.connected, true);
  assert.ok(b0024.json.summary.startsWith('SUCCESS'), b0024.json.summary);
  const authFail = await call('check_connection', { merchantOrderID: 'authfail' });
  assert.strictEqual(authFail.json.connected, false);
  assert.ok(authFail.json.summary.startsWith('FAILED'), authFail.json.summary);
  const h = seen[0].headers;
  assert.strictEqual(h.authorization, 'test-sign-key-for-unit-test-only');
  assert.strictEqual(h.keyid, 'test-key-id');
  assert.strictEqual(h.signtype, 'Key-based');
  assert.ok(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d[+-]\d\d:\d\d$/.test(h.datetime), `Wrong DateTime format: ${h.datetime}`);

  // create_interaction: returns both sessionID and linkUrl, and a subscription must carry userInfo.reference
  const ci = await call('create_interaction', { mode: 'linkpay', currency: 'HKD', value: '100', userInfo: { reference: 'u1', email: 'a@b.c' }, recurringProcessingModel: 'Subscription' });
  assert.strictEqual(ci.json.success, true);
  assert.ok(ci.json.sessionID && ci.json.linkUrl);
  const ib = seen[seen.length - 1];
  assert.strictEqual(ib.body.paymentMethod.recurringProcessingModel, 'Subscription');
  assert.ok(ib.body.merchantOrderInfo.merchantOrderID.length <= 32);
  assert.ok(ib.headers['idempotency-key']);
  const bad = await call('create_interaction', { currency: 'HKD', value: '1', recurringProcessingModel: 'Subscription' });
  assert.ok(bad.isError, 'A subscription without userInfo.reference must raise an error');

  // get_interaction: the three success conditions
  const gi = await call('get_interaction', { merchantOrderID: 'paid1' });
  assert.strictEqual(gi.json.paid, true);

  // create_payment: 3DS requires returnURL; IDs are at most 32 characters
  const noRet = await call('create_payment', { currency: 'HKD', value: '100', allowAuthentication: true, paymentMethod: { type: 'card' } });
  assert.ok(noRet.isError, 'allowAuthentication=true without returnURL must raise an error');
  const cp = await call('create_payment', { currency: 'HKD', value: '100', allowAuthentication: true, returnURL: 'https://m.example/r', captureAfterHours: '0', paymentMethod: { type: 'card', card: { cardInfo: { cardNumber: '4895330111111119', expiryDate: '1231' } } }, extra: { metadata: 'm1', transAmount: 'must-not-override' } });
  const pb = seen[seen.length - 1].body;
  assert.strictEqual(pb.metadata, 'm1');
  assert.strictEqual(pb.transAmount.value, '100', 'extra must not override core fields');
  assert.ok(pb.merchantTransInfo.merchantTransID.length <= 32);
  assert.ok(cp.json.nextStep.includes('https://3ds.example/x'));

  // refund / cancel / capture paths
  await call('refund_payment', { merchantTransID: 'pay1', currency: 'HKD', value: '10' });
  assert.strictEqual(seen[seen.length - 1].url, '/payment/pay1/refund');
  await call('cancel_payment', { merchantTransID: 'pay1' });
  assert.strictEqual(seen[seen.length - 1].url, '/payment/pay1/cancel');
  await call('capture_payment', { merchantTransID: 'pay1', currency: 'HKD', value: '10' });
  assert.strictEqual(seen[seen.length - 1].url, '/payment/pay1/capture');

  // Wallet subscription
  await call('create_payment_method', { currency: 'THB', paymentBrand: 'TrueMoney_Wallet', userReference: 'u1', userCreateIP: '1.2.3.4' });
  const pm = seen[seen.length - 1];
  assert.strictEqual(pm.url, '/paymentMethod');
  assert.strictEqual(pm.body.paymentMethod.type, 'e-wallet');
  assert.strictEqual(pm.body.transInitiator.platform, 'WEB');
  await call('get_payment_method', { merchantTransID: 'pm1' });
  assert.strictEqual(seen[seen.length - 1].url, '/paymentMethod?merchantTransID=pm1');

  // Reference data
  const rc = await call('explain_result_code', { code: 'I0051' });
  assert.ok(/funds/i.test(rc.json.message), JSON.stringify(rc.json));
  assert.ok((await call('explain_result_code', { code: 'S0000' })).json.message === 'Success');
  const pmj = await call('list_payment_methods', { market: 'japan', includeActionFlows: true });
  assert.ok(pmj.json.methods.length >= 10 && pmj.json.actionFlows.length >= 1);
  const kr = await call('list_payment_methods', { market: 'South Korea', includeActionFlows: true });
  assert.ok(kr.json.actionFlows.length >= 1, 'South Korea should match the Korea action flows');
  const tc = await call('list_test_cards');
  assert.strictEqual(tc.json.otp, '123456');
  assert.ok((await call('get_status_guide')).json.webhook.ack.includes('SUCCESS'));

  // diagnose_payment: read-only, interprets the status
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

  // docs_read: domain allowlist (does not depend on the network; the rejection happens before any request)
  for (const bad of ['https://evil.example/x', 'http://developer.evonetonline.com/docs/a', 'https://developer.evonetonline.com.evil.example/a', 'https://user@developer.evonetonline.com/a', 'file:///etc/passwd']) {
    const r = await call('docs_read', { url: bad });
    assert.ok(r.isError && r.json.message.includes('Only official documentation'), `Should reject ${bad}: ${JSON.stringify(r.json)}`);
  }

  // Debug log: written and masked
  const logTxt = fs.readFileSync(debugLog, 'utf8');
  assert.ok(logTxt.includes('[Evonet][') && logTxt.includes('POST /payment'), 'The debug log should be written');
  assert.ok(!logTxt.includes('4895330111111119') && logTxt.includes('************1119'), 'Card number must be masked down to the last four digits');
  assert.ok(!logTxt.includes('for-unit-test-only'), 'The log must not contain the SignKey');
  assert.strictEqual(fs.statSync(debugLog).mode & 0o777, 0o600, 'Debug log permissions must be tightened even for an existing file');

  await client.close();

  // Pure functions: documentation URL normalization, index parsing and ranking, masking
  const docs = require('../dist/docs.js');
  assert.strictEqual(docs.normalizeDocUrl('docs/result-code'), 'https://developer.evonetonline.com/docs/result-code.md');
  assert.strictEqual(docs.normalizeDocUrl('https://developer.evonetonline.com/reference/post_payment'), 'https://developer.evonetonline.com/reference/post_payment.md');
  const idx = docs.parseIndex('## A\n- [Refund API](https://developer.evonetonline.com/docs/refund.md): refund a txn\n- [Result Code](https://developer.evonetonline.com/docs/result-code.md)');
  assert.strictEqual(idx.length, 2);
  assert.strictEqual(docs.rankDocs(idx, 'refund')[0].title, 'Refund API');
  const { maskDeep } = require('../dist/debuglog.js');
  const { validateBaseUrl, SANDBOX_BASE_URL } = require('../dist/config.js');
  assert.strictEqual(validateBaseUrl(SANDBOX_BASE_URL), SANDBOX_BASE_URL);
  assert.throws(() => validateBaseUrl('http://sandbox.evonetonline.com'), /HTTPS/);
  assert.throws(() => validateBaseUrl('https://untrusted.example'), /EVONET_ALLOW_CUSTOM_BASE_URL/);
  assert.strictEqual(validateBaseUrl('https://merchant-issued.example', true), 'https://merchant-issued.example');
  const m = maskDeep({ card: { cardInfo: { cardNumber: '4895330111111119', cvc: '123' } }, token: { value: 'pmt_abcdef1234' }, email: 'buyer@example.com', userCreateIP: '1.2.3.4', other: 'ok' });
  assert.strictEqual(m.card.cardInfo.cvc, '***');
  assert.strictEqual(m.token.value, '***1234');
  assert.strictEqual(m.email, '***');
  assert.strictEqual(m.userCreateIP, '***');
  assert.strictEqual(m.other, 'ok');

  // Production blocks write operations by default; read-only mode hides write tools; tool group filtering
  const run = async (extraEnv, extraArgs = []) => {
    const c = new Client({ name: 'smoke2', version: '0' });
    await c.connect(new StdioClientTransport({ command: process.execPath, args: [entry, ...extraArgs], env: { ...env, ...extraEnv } }));
    return c;
  };
  const prod = await run({ EVONET_ENV: 'PROD' });
  const pr = await prod.callTool({ name: 'create_payment', arguments: { currency: 'HKD', value: '1', paymentMethod: { type: 'card' } } });
  assert.ok(pr.isError && pr.content[0].text.includes('EVONET_ALLOW_PROD_WRITES'), 'Write operations in PROD should be rejected by default');
  await prod.close();

  const ro = await run({ EVONET_READ_ONLY: 'true' });
  const roTools = (await ro.listTools()).tools.map((t) => t.name);
  assert.ok(!roTools.includes('create_payment') && roTools.includes('get_payment'), 'Read-only mode should hide write tools');
  await ro.close();

  const sub = await run({}, ['--tools=reference']);
  const subTools = (await sub.listTools()).tools.map((t) => t.name);
  assert.ok(subTools.every((n) => ['list_test_cards', 'list_payment_methods', 'explain_result_code', 'get_status_guide', 'describe_api'].includes(n)), subTools.join());
  await sub.close();

  console.log('OK  all smoke assertions passed (19 tools, request headers, request bodies, connection verdicts, base-URL guard, docs allowlist, debug-log masking and permissions, PROD protection, read-only mode, group filtering)');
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
