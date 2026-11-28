// POST /api/push/inscrever  { endpoint, keys: { p256dh, auth }, loterias: ['lotofacil', ...] | ['*'] }
// POST /api/push/inscrever  { endpoint, cancelar: true }   → remove a inscrição
import type { APIRoute } from 'astro';
import { getDB } from '../../../lib/db';
import { POR_SLUG } from '../../../lib/loterias';
import { tabelas, endpointValido, enviarPush } from '../../../lib/push';
export const prerender = false;

const b64 = /^[A-Za-z0-9_-]+={0,2}$/;
export const POST: APIRoute = async ({ request, locals }) => {
  const db = getDB(locals);
  if (!db) return Response.json({ erro: 'indisponível' }, { status: 503 });
  let d: any; try { d = await request.json(); } catch { return Response.json({ erro: 'json inválido' }, { status: 400 }); }
  const endpoint = String(d?.endpoint ?? '');
  if (!endpointValido(endpoint)) return Response.json({ erro: 'endpoint inválido' }, { status: 400 });
  await tabelas(db);
  if (d.cancelar) { await db.prepare('DELETE FROM push_inscricoes WHERE endpoint=?1').bind(endpoint).run(); return Response.json({ ok: true }); }
  const p256dh = String(d?.keys?.p256dh ?? ''), auth = String(d?.keys?.auth ?? '');
  if (!b64.test(p256dh) || p256dh.length < 80 || p256dh.length > 100 || !b64.test(auth) || auth.length < 16 || auth.length > 30) return Response.json({ erro: 'chaves inválidas' }, { status: 400 });
  const pedidas: string[] = Array.isArray(d.loterias) ? d.loterias.map(String) : ['*'];
  const loterias = pedidas.includes('*') ? '*' : pedidas.filter((s) => POR_SLUG[s]).slice(0, 20).join(',');
  if (!loterias) return Response.json({ erro: 'escolha ao menos uma loteria' }, { status: 400 });
  const novo = !(await db.prepare('SELECT 1 FROM push_inscricoes WHERE endpoint=?1').bind(endpoint).first());
  await db.prepare('INSERT INTO push_inscricoes (endpoint, p256dh, auth, loterias, criado_em) VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT(endpoint) DO UPDATE SET p256dh=excluded.p256dh, auth=excluded.auth, loterias=excluded.loterias')
    .bind(endpoint, p256dh, auth, loterias, new Date().toISOString()).run();
  // confirmação imediata na primeira inscrição (mostra que está funcionando)
  if (novo) {
    const nomes = loterias === '*' ? 'todas as loterias' : loterias.split(',').map((s) => POR_SLUG[s].nome).join(', ');
    const envio = enviarPush(db, { endpoint, p256dh, auth }, { title: 'Avisos ativados ✅', body: `Você vai receber o resultado de ${nomes} assim que sair.`, url: '/', tag: 'boas-vindas', icon: '/icon-192.png' }).catch(() => 0);
    (locals as any)?.runtime?.ctx?.waitUntil?.(envio);
  }
  return Response.json({ ok: true, loterias });
};
