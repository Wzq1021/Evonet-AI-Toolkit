// Official documentation lookup: only developer.evonetonline.com (https) may be accessed.
const DOCS_HOST = 'developer.evonetonline.com';
const DOCS_BASE = `https://${DOCS_HOST}`;
const TIMEOUT_MS = 20_000;
const MAX_READ_CHARS = 60_000;

export interface DocItem {
  section: string;
  title: string;
  url: string;
  summary: string;
}

/** Validates and normalizes a documentation URL: only paths under https://developer.evonetonline.com are accepted; .md is appended automatically */
export function normalizeDocUrl(input: string): string {
  const raw = String(input ?? '').trim();
  if (!raw) throw new Error('Please provide a documentation URL or path');
  const full = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `${DOCS_BASE}/${raw.replace(/^\/+/, '')}`;
  let u: URL;
  try {
    u = new URL(full);
  } catch {
    throw new Error(`Invalid documentation URL: ${raw}`);
  }
  if (u.protocol !== 'https:' || u.hostname !== DOCS_HOST || u.username || u.password || (u.port && u.port !== '443')) {
    throw new Error(`Only official documentation under https://${DOCS_HOST} may be read; rejected: ${raw}`);
  }
  u.hash = '';
  u.search = '';
  if (!u.pathname.endsWith('.md') && u.pathname !== '/llms.txt') u.pathname += '.md';
  return u.toString();
}

async function fetchText(url: string): Promise<string> {
  const res = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (res.status >= 300 && res.status < 400) throw new Error(`Refusing to follow redirect: ${res.headers.get('location') ?? ''}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${url}`);
  return res.text();
}

export function parseIndex(text: string): DocItem[] {
  const items: DocItem[] = [];
  let section = '';
  for (const line of text.split('\n')) {
    if (line.startsWith('## ')) section = line.slice(3).trim();
    const m = line.match(/\[(.*?)\]\((https:\/\/developer\.evonetonline\.com\/[^)\s]+)\)(?::\s*(.*))?/);
    if (m) items.push({ section, title: m[1].trim(), url: m[2], summary: (m[3] ?? '').trim() });
  }
  return items;
}

export function rankDocs(items: DocItem[], query: string, limit = 10): DocItem[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  return items
    .map((it) => {
      const hay = `${it.title} ${it.url} ${it.summary} ${it.section}`.toLowerCase();
      const title = it.title.toLowerCase();
      const score = terms.reduce((n, t) => n + (hay.includes(t) ? 1 : 0) + (title.includes(t) ? 1 : 0), 0);
      return { it, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.it);
}

export async function searchDocs(query: string, limit = 10): Promise<DocItem[]> {
  return rankDocs(parseIndex(await fetchText(`${DOCS_BASE}/llms.txt`)), query, limit);
}

export async function readDoc(input: string): Promise<{ url: string; truncated: boolean; content: string }> {
  const url = normalizeDocUrl(input);
  const text = await fetchText(url);
  return { url, truncated: text.length > MAX_READ_CHARS, content: text.slice(0, MAX_READ_CHARS) };
}
