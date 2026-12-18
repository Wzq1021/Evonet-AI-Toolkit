#!/usr/bin/env node
// Evonet 官方文档查询：search / read。零依赖，Node 18+。
// 仅允许访问 developer.evonetonline.com。

const BASE = 'https://developer.evonetonline.com';
const ALLOWED_HOST = 'developer.evonetonline.com';

async function get(url) {
  const u = new URL(url);
  if (u.protocol !== 'https:' || u.hostname !== ALLOWED_HOST) {
    throw new Error(`只允许访问 https://${ALLOWED_HOST}，拒绝：${url}`);
  }
  const res = await fetch(u, { redirect: 'manual', signal: AbortSignal.timeout(20000) });
  if (res.status >= 300 && res.status < 400) throw new Error(`拒绝跟随重定向：${res.headers.get('location')}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}：${url}`);
  return res.text();
}

function parseIndex(text) {
  const items = [];
  let section = '';
  for (const line of text.split('\n')) {
    if (line.startsWith('## ')) section = line.slice(3).trim();
    const m = line.match(/\[(.*?)\]\((https:\/\/developer\.evonetonline\.com\/[^)\s]+)\)(?::\s*(.*))?/);
    if (m) items.push({ section, title: m[1].trim(), url: m[2], summary: (m[3] || '').trim() });
  }
  return items;
}

function normalizeUrl(arg) {
  let u = arg.trim();
  if (!/^https?:\/\//.test(u)) u = `${BASE}/${u.replace(/^\/+/, '')}`;
  if (!u.endsWith('.md')) u += '.md';
  return u;
}

async function search(query) {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) throw new Error('请提供关键词');
  const items = parseIndex(await get(`${BASE}/llms.txt`));
  const scored = items
    .map((it) => {
      const hay = `${it.title} ${it.url} ${it.summary} ${it.section}`.toLowerCase();
      const score = terms.reduce((n, t) => n + (hay.includes(t) ? 1 : 0) + (it.title.toLowerCase().includes(t) ? 1 : 0), 0);
      return { it, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);
  if (!scored.length) return '索引里没有匹配项（索引只含标题与摘要；可换关键词，或直接 read 某页再在原文里查）。';
  return scored.map(({ it }) => `- ${it.title}\n  ${it.url}${it.summary ? `\n  ${it.summary.slice(0, 160)}` : ''}`).join('\n');
}

async function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  const arg = rest.join(' ');
  if (cmd === 'search') console.log(await search(arg));
  else if (cmd === 'read' && arg) console.log(await get(normalizeUrl(arg)));
  else {
    console.error('用法：\n  node evonet-docs.js search <关键词>\n  node evonet-docs.js read <URL 或路径片段>');
    process.exit(2);
  }
}

main().catch((e) => { console.error(`错误：${e.message}`); process.exit(1); });
