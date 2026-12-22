#!/usr/bin/env node
// Evonet official docs lookup: search / read. Zero dependencies, Node 18+.
// Only developer.evonetonline.com may be accessed.

const BASE = 'https://developer.evonetonline.com';
const ALLOWED_HOST = 'developer.evonetonline.com';

async function get(url) {
  const u = new URL(url);
  if (u.protocol !== 'https:' || u.hostname !== ALLOWED_HOST) {
    throw new Error(`Only https://${ALLOWED_HOST} may be accessed, refused: ${url}`);
  }
  const res = await fetch(u, { redirect: 'manual', signal: AbortSignal.timeout(20000) });
  if (res.status >= 300 && res.status < 400) throw new Error(`Refusing to follow redirect: ${res.headers.get('location')}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${url}`);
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
  if (!terms.length) throw new Error('Please provide a keyword');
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
  if (!scored.length) return 'No matches in the index (the index only contains titles and summaries; try other keywords, or read a page directly and search its source text).';
  return scored.map(({ it }) => `- ${it.title}\n  ${it.url}${it.summary ? `\n  ${it.summary.slice(0, 160)}` : ''}`).join('\n');
}

async function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  const arg = rest.join(' ');
  if (cmd === 'search') console.log(await search(arg));
  else if (cmd === 'read' && arg) console.log(await get(normalizeUrl(arg)));
  else {
    console.error('Usage:\n  node evonet-docs.js search <keywords>\n  node evonet-docs.js read <URL or path fragment>');
    process.exit(2);
  }
}

main().catch((e) => { console.error(`Error: ${e.message}`); process.exit(1); });
