#!/usr/bin/env node
// Compare merchant transaction records with the Evonet Settlement Detail. Zero dependencies, Node 18+.
// Default column names come from the header of the official public sample file and can be overridden with options.

const fs = require('fs');

const HELP = `Usage:
  node reconcile.js --merchant <merchant CSV> --settlement <SettlementDetail.csv> [options]

Merchant CSV columns: merchantTransID (required), amount, currency, type (optional)
Options (Evonet file column names; defaults come from the official sample file):
  --col-id        Merchant Txn ID
  --col-type      Txn Type
  --col-status    Txn Status
  --col-amt       Merchant Txn Amt
  --col-curr      Merchant Txn Curr
  --col-net       Net Merchant Sttl Amt
  --col-sttl-curr Merchant Sttl Curr
  --m-id merchantTransID   --m-amount amount   --m-currency currency   --m-type type
Exit codes: 0 all consistent; 1 differences found; 2 argument/file error`;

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

// Compare as integer minor units to avoid floating-point errors (up to 6 decimal places are handled)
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
  catch (e) { console.error(`Failed to read file: ${e.message}`); process.exit(2); }
  if (merchant.length && !(M.id in merchant[0])) { console.error(`Merchant CSV is missing column ${M.id}; existing columns: ${Object.keys(merchant[0]).join(', ')}`); process.exit(2); }
  if (settle.length && !(C.id in settle[0])) { console.error(`Settlement file is missing column ${C.id}; existing columns: ${Object.keys(settle[0]).join(', ')}`); process.exit(2); }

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
    if (m[M.type] && s[C.type] && m[M.type].toLowerCase() !== s[C.type].toLowerCase()) issues.push(`type ${m[M.type]} ≠ ${s[C.type]}`);
    if (m[M.currency] && s[C.curr] && m[M.currency].toUpperCase() !== s[C.curr].toUpperCase()) issues.push(`currency ${m[M.currency]} ≠ ${s[C.curr]}`);
    const ma = toUnits(m[M.amount]), sa = toUnits(s[C.amt]);
    if (ma !== null && sa !== null) {
      if (Number.isNaN(Number(ma)) || Number.isNaN(Number(sa))) issues.push('amount cannot be parsed');
      else if (abs(ma) !== abs(sa)) issues.push(`amount ${m[M.amount]} ≠ ${s[C.amt]}`);
    }
    if (issues.length) mismatch.push(`${k}: ${issues.join('; ')}`); else matched++;
  }
  for (const k of sMap) if (!mMap.has(k[0])) missing.push(k[0]);

  const sums = {};
  let badNet = 0;
  for (const r of settle) {
    const u = toUnits(r[C.net]);
    if (u === null) continue;
    if (Number.isNaN(Number(u))) { badNet++; continue; }
    const cur = r[C.sc] || '(unknown currency)';
    sums[cur] = (sums[cur] || 0n) + u;
  }

  const list = (t, a) => console.log(`${t} (${a.length})${a.length ? '\n  ' + a.slice(0, 50).join('\n  ') + (a.length > 50 ? `\n  ... and ${a.length - 50} more` : '') : ''}`);
  console.log(`Merchant records: ${mMap.size}, Settlement records: ${sMap.size}, exact matches: ${matched}`);
  list('Extra records: in merchant data but not in Evonet Settlement (may be unsettled / cross-day / failed; put them in the pending-match pool first, do not judge them as errors directly)', extra);
  list('Missing records: in Evonet but not in merchant data', missing);
  list('Amount/currency/type mismatches', mismatch);
  if (dupM.length) list('Duplicate merchantTransID in merchant CSV', [...new Set(dupM)]);
  if (dupS.length) list('Duplicate Merchant Txn ID in Settlement', [...new Set(dupS)]);
  if (badNet) console.log(`Note: ${badNet} row(s) have an unparseable ${C.net} and are not included in the totals`);
  console.log('\nSettlement net settlement totals (sum of Net Merchant Sttl Amt, by settlement currency; Miscellaneous and Transfer Fee not included):');
  for (const [c, u] of Object.entries(sums)) console.log(`  ${c}: ${fmt(u)}`);
  process.exit(extra.length || missing.length || mismatch.length || dupM.length || dupS.length ? 1 : 0);
}
main();
