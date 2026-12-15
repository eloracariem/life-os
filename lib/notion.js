// Minimal Notion REST client (API version 2025-09-03, data sources).
// Server-only: the token never reaches the browser.
const API = 'https://api.notion.com/v1';
const VERSION = '2025-09-03';

export const DS = {
  goals: '4272ff19-57a2-81d1-b198-000b1942127d',
  milestones: '4272ff19-57a2-81c6-9294-000bd6915544',
  projects: '4272ff19-57a2-8140-ae16-000b5d78f2b6',
  tasks: '4272ff19-57a2-81b5-8d40-000bfa1394f2',
  clients: '4272ff19-57a2-8169-959c-000beccef12b',
  funds: '4272ff19-57a2-81c8-9d70-000b01500852',
  transactions: '4272ff19-57a2-814c-ae9e-000bf677eb15',
  plan: '4272ff19-57a2-8179-8f51-000bc91bdafa',
  ideas: '4272ff19-57a2-815a-bce6-000be3af2f66',
  vision: '4272ff19-57a2-810f-a09d-000ba5e85961',
  daily: '4272ff19-57a2-812e-981c-000b3e17b746',
  routines: '4272ff19-57a2-81a3-8335-000b7e514777',
  lifelog: '4272ff19-57a2-81eb-8cfa-000b49862b2e',
  lifestyle: '4272ff19-57a2-81a5-b75b-000b49664fe9',
  admin: '4272ff19-57a2-8165-bbb9-000b1cd11812',
  knowledge: '4272ff19-57a2-811f-ab09-000b68269c7e',
  career: '4272ff19-57a2-8107-926a-000b99225a5c',
  reviews: '4272ff19-57a2-81f7-a07c-000b654d6982',
  businesses: '4272ff19-57a2-8125-9ff1-000b6222da3d',
  bucket: '42c2ff19-57a2-81ba-a967-000bfa823bf2',
  appts: '42c2ff19-57a2-81d2-85f4-000bbb4a83a2',
  time: '4342ff19-57a2-8159-b106-000bf12f5048',
  chores: '4372ff19-57a2-819b-8727-000b24c545f6'
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function notion(path, { method = 'GET', body } = {}) {
  const token = process.env.NOTION_TOKEN;
  if (!token) throw new Error('NOTION_TOKEN is not set');
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(API + path, {
      method,
      headers: {
        Authorization: 'Bearer ' + token,
        'Notion-Version': VERSION,
        'Content-Type': 'application/json'
      },
      body: body ? JSON.stringify(body) : undefined,
      cache: 'no-store'
    });
    if (res.status === 429 || res.status >= 500) {
      const wait = Number(res.headers.get('retry-after')) * 1000 || 600 * (attempt + 1);
      await sleep(Math.min(wait, 4000));
      continue;
    }
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(json.message || ('Notion error ' + res.status));
      err.status = res.status;
      err.code = json.code;
      throw err;
    }
    return json;
  }
  const err = new Error('Notion is busy. Try again in a moment.');
  err.status = 429;
  throw err;
}

export async function queryAll(dsId, body = {}, max = Infinity) {
  const out = [];
  let cursor;
  do {
    const r = await notion(`/data_sources/${dsId}/query`, {
      method: 'POST',
      body: { page_size: 100, ...body, ...(cursor ? { start_cursor: cursor } : {}) }
    });
    out.push(...r.results);
    cursor = r.has_more && out.length < max ? r.next_cursor : null;
  } while (cursor);
  return out;
}

/* ---------- reading property values ---------- */
function formulaValue(f) {
  if (!f) return null;
  if (f.type === 'number') return f.number;
  if (f.type === 'string') return f.string;
  if (f.type === 'boolean') return f.boolean;
  if (f.type === 'date') return f.date ? f.date.start : null;
  return null;
}
function rollupValue(r) {
  if (!r) return null;
  if (r.type === 'number') return r.number;
  if (r.type === 'date') return r.date ? r.date.start : null;
  if (r.type === 'array') return r.array.map((x) => (x.type === 'relation' ? x.relation : val(x))).flat();
  return null;
}
export function val(p) {
  if (!p) return null;
  switch (p.type) {
    case 'title': return p.title.map((t) => t.plain_text).join('');
    case 'rich_text': return p.rich_text.map((t) => t.plain_text).join('');
    case 'number': return p.number;
    case 'select': return p.select ? p.select.name : null;
    case 'status': return p.status ? p.status.name : null;
    case 'multi_select': return p.multi_select.map((o) => o.name);
    case 'date': return p.date ? p.date.start : null;
    case 'checkbox': return p.checkbox;
    case 'relation': return p.relation.map((r) => r.id);
    case 'formula': return formulaValue(p.formula);
    case 'rollup': return rollupValue(p.rollup);
    case 'files': return p.files.map((f) => (f.type === 'file' ? f.file.url : f.external ? f.external.url : null)).filter(Boolean);
    case 'email': return p.email;
    case 'url': return p.url;
    case 'created_time': return p.created_time;
    default: return null;
  }
}
export const prop = (page, name) => val(page.properties[name]);
export const num = (page, name) => {
  const v = prop(page, name);
  if (typeof v === 'number') return v;
  if (typeof v === 'string' && v.trim() !== '' && !isNaN(Number(v))) return Number(v);
  return null;
};

/* ---------- writing property values ---------- */
export const W = {
  title: (s) => ({ title: [{ text: { content: String(s).slice(0, 1900) } }] }),
  text: (s) => ({ rich_text: s ? [{ text: { content: String(s).slice(0, 1900) } }] : [] }),
  // Long text is split into 1,900-character pieces (Notion allows 2,000 per piece), up to about 19,000 characters.
  long: (s) => {
    const t = String(s || '').slice(0, 19000);
    const parts = [];
    for (let i = 0; i < t.length; i += 1900) parts.push({ text: { content: t.slice(i, i + 1900) } });
    return { rich_text: parts };
  },
  files: (url) => ({ files: url ? [{ name: 'image', type: 'external', external: { url } }] : [] }),
  email: (e) => ({ email: e || null }),
  number: (n) => ({ number: n === null || n === '' || n === undefined || isNaN(Number(n)) ? null : Number(n) }),
  select: (s) => ({ select: s ? { name: String(s) } : null }),
  status: (s) => ({ status: { name: String(s) } }),
  date: (d) => ({ date: d ? { start: String(d).slice(0, 10) } : null }),
  // A start with a time (and an optional end), as ISO strings with their UTC offset.
  when: (start, end) => ({ date: start ? { start, end: end || null } : null }),
  multi: (arr) => ({ multi_select: (arr || []).filter(Boolean).map((name) => ({ name: String(name) })) }),
  url: (u) => ({ url: u || null }),
  relation: (ids) => ({ relation: (ids || []).filter(Boolean).map((id) => ({ id })) }),
  checkbox: (b) => ({ checkbox: !!b })
};

export function createPage(dsId, properties) {
  return notion('/pages', { method: 'POST', body: { parent: { type: 'data_source_id', data_source_id: dsId }, properties } });
}
export function trashPage(pageId) {
  return notion(`/pages/${pageId}`, { method: 'PATCH', body: { in_trash: true } });
}
export function updatePage(pageId, properties) {
  return notion(`/pages/${pageId}`, { method: 'PATCH', body: { properties } });
}
