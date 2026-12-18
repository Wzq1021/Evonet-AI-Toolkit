#!/usr/bin/env node
// 比对商户流水与 Evonet Settlement Detail。零依赖，Node 18+。
// 列名默认取自官方公开示例文件的表头，可用参数覆盖。

const fs = require('fs');

const HELP = `用法：
  node reconcile.js --merchant <商户CSV> --settlement <SettlementDetail.csv> [选项]

商户CSV列：merchantTransID（必需）、amount、currency、type（可选）
选项（Evonet 文件列名，默认值来自官方示例文件）：
  --col-id        Merchant Txn ID
  --col-type      Txn Type
  --col-status    Txn Status
  --col-amt       Merchant Txn Amt
  --col-curr      Merchant Txn Curr
  --col-net       Net Merchant Sttl Amt
  --col-sttl-curr Merchant Sttl Curr
  --m-id merchantTransID   --m-amount amount   --m-currency currency   --m-type type
退出码：0 全部一致；1 有差异；2 参数/文件错误`;

function parseCsv(text) {
  text = text.replace(/^\uFEFF/, '');
  const rows = [];
  let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some((x) => x !== '')) rows.push(row);
      row = [];
    } else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); if (row.some((x) => x !== '')) rows.push(row); }
  if (!rows.length) return [];
  const head = rows[0].map((h) => h.trim());
  return rows.slice(1).map((r) => Object.fromEntries(head.map((h, i) => [h, (r[i] ?? '').trim()])));
}

function args() {
  const a = process.argv.slice(2), o = {};
  for (let i = 0; i < a.length; i++) {
    if (a[i] === '--help' || a[i] === '-h') { console.log(HELP); process.exit(0); }
    if (a[i].startsWith('--')) o[a[i].slice(2)] = a[++i];
  }
  return o;
}

// 用整数“分”比较，避免浮点误差（按最多 6 位小数处理）
function toUnits(s) {
  if (s === undefined || s === '') return null;
  const m = String(s).trim().match(/^(-?)(\d+)(?:\.(\d+))?$/);
  if (!m) return NaN;
  const frac = (m[3] || '').padEnd(6, '0').slice(0, 6);
  return BigInt(m[1] + m[2] + frac);
}
const fmt = (u) => {
  const neg = u < 0n;
  const s = (neg ? -u : u).toString().padStart(7, '0');
  const frac = s.slice(-6).replace(/0+$/, '').padEnd(2, '0');
  return `${neg ? '-' : ''}${s.slice(0, -6)}.${frac}`;
};
const abs = (u) => (u < 0n ? -u : u);

function main() {
  const o = args();
  if (!o.merchant || !o.settlement) { console.error(HELP); process.exit(2); }
  const C = {
    id: o['col-id'] || 'Merchant Txn ID', type: o['col-type'] || 'Txn Type', status: o['col-status'] || 'Txn Status',
    amt: o['col-amt'] || 'Merchant Txn Amt', curr: o['col-curr'] || 'Merchant Txn Curr',
    net: o['col-net'] || 'Net Merchant Sttl Amt', sc: o['col-sttl-curr'] || 'Merchant Sttl Curr',
  };
  const M = { id: o['m-id'] || 'merchantTransID', amount: o['m-amount'] || 'amount', currency: o['m-currency'] || 'currency', type: o['m-type'] || 'type' };

  let merchant, settle;
  try { merchant = parseCsv(fs.readFileSync(o.merchant, 'utf8')); settle = parseCsv(fs.readFileSync(o.settlement, 'utf8')); }
  catch (e) { console.error(`读取文件失败：${e.message}`); process.exit(2); }
  if (merchant.length && !(M.id in merchant[0])) { console.error(`商户 CSV 缺少列 ${M.id}；现有列：${Object.keys(merchant[0]).join(', ')}`); process.exit(2); }
  if (settle.length && !(C.id in settle[0])) { console.error(`Settlement 文件缺少列 ${C.id}；现有列：${Object.keys(settle[0]).join(', ')}`); process.exit(2); }

  const sMap = new Map(); const dupS = [];
  for (const r of settle) { const k = r[C.id]; if (!k) continue; if (sMap.has(k)) dupS.push(k); sMap.set(k, r); }
  const mMap = new Map(); const dupM = [];
  for (const r of merchant) { const k = r[M.id]; if (!k) continue; if (mMap.has(k)) dupM.push(k); mMap.set(k, r); }

  const extra = [], missing = [], mismatch = [];
  let matched = 0;
  for (const [k, m] of mMap) {
    const s = sMap.get(k);
    if (!s) { extra.push(k); continue; }
    const issues = [];
    if (m[M.type] && s[C.type] && m[M.type].toLowerCase() !== s[C.type].toLowerCase()) issues.push(`类型 ${m[M.type]} ≠ ${s[C.type]}`);
    if (m[M.currency] && s[C.curr] && m[M.currency].toUpperCase() !== s[C.curr].toUpperCase()) issues.push(`币种 ${m[M.currency]} ≠ ${s[C.curr]}`);
    const ma = toUnits(m[M.amount]), sa = toUnits(s[C.amt]);
    if (ma !== null && sa !== null) {
      if (Number.isNaN(Number(ma)) || Number.isNaN(Number(sa))) issues.push('金额无法解析');
      else if (abs(ma) !== abs(sa)) issues.push(`金额 ${m[M.amount]} ≠ ${s[C.amt]}`);
    }
    if (issues.length) mismatch.push(`${k}: ${issues.join('；')}`); else matched++;
  }
  for (const k of sMap) if (!mMap.has(k[0])) missing.push(k[0]);

  const sums = {};
  let badNet = 0;
  for (const r of settle) {
    const u = toUnits(r[C.net]);
    if (u === null) continue;
    if (Number.isNaN(Number(u))) { badNet++; continue; }
    const cur = r[C.sc] || '(未知币种)';
    sums[cur] = (sums[cur] || 0n) + u;
  }

  const list = (t, a) => console.log(`${t}（${a.length}）${a.length ? '\n  ' + a.slice(0, 50).join('\n  ') + (a.length > 50 ? `\n  …另有 ${a.length - 50} 条` : '') : ''}`);
  console.log(`商户流水 ${mMap.size} 笔，Settlement ${sMap.size} 笔，完全匹配 ${matched} 笔`);
  list('多账：商户有、Evonet Settlement 无（可能是未结算/跨日/失败，先进待匹配池，不要直接判错）', extra);
  list('少账：Evonet 有、商户无', missing);
  list('金额/币种/类型不一致', mismatch);
  if (dupM.length) list('商户 CSV 里重复的 merchantTransID', [...new Set(dupM)]);
  if (dupS.length) list('Settlement 里重复的 Merchant Txn ID', [...new Set(dupS)]);
  if (badNet) console.log(`注意：${badNet} 行的 ${C.net} 无法解析，未计入汇总`);
  console.log('\nSettlement 净结算额汇总（∑ Net Merchant Sttl Amt，按结算币种；未含 Miscellaneous 与 Transfer Fee）：');
  for (const [c, u] of Object.entries(sums)) console.log(`  ${c}: ${fmt(u)}`);
  process.exit(extra.length || missing.length || mismatch.length || dupM.length || dupS.length ? 1 : 0);
}
main();
