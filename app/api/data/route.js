import { NextResponse } from 'next/server';
import { loadAll, clearCache } from '../../../lib/data';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  try {
    if (new URL(req.url).searchParams.get('fresh')) clearCache();
    const data = await loadAll();
    return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    const hint = e.status === 401 ? 'Notion rejected the token. Check NOTION_TOKEN on Vercel.'
      : e.status === 404 || e.code === 'object_not_found' ? 'Notion could not find a database. Share the System Databases page with your integration (••• → Connections).'
      : e.message;
    return NextResponse.json({ error: hint }, { status: 502 });
  }
}
