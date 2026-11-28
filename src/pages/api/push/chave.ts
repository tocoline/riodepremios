// GET /api/push/chave → chave pública VAPID (o navegador precisa dela para se inscrever)
import type { APIRoute } from 'astro';
import { getDB } from '../../../lib/db';
import { chaves, tabelas } from '../../../lib/push';
export const prerender = false;
export const GET: APIRoute = async ({ locals }) => {
  const db = getDB(locals);
  if (!db) return Response.json({ erro: 'indisponível' }, { status: 503 });
  try { await tabelas(db); return Response.json({ chave: (await chaves(db)).publica }, { headers: { 'Cache-Control': 'public, max-age=3600, s-maxage=86400' } }); }
  catch { return Response.json({ erro: 'indisponível' }, { status: 503 }); }
};
