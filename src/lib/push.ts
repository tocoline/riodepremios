// Notificações Web Push sem serviço externo: chaves VAPID guardadas no D1 (geradas na primeira vez),
// criptografia aes128gcm (RFC 8291) e autenticação VAPID (RFC 8292) com a WebCrypto do Worker.
// Envio: quando entra um resultado novo, cria-se uma tarefa na fila; cada checagem em segundo plano
// envia um lote de inscritos (avançando um cursor com trava otimista, para não duplicar entre isolates).
import { LOTERIAS, POR_API, VIRADA, type Loteria } from './loterias';
import { SITE } from './site';

const enc = new TextEncoder();
const b64u = (buf: ArrayBuffer | Uint8Array) => { const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf); let s = ''; b.forEach((x) => (s += String.fromCharCode(x))); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const deB64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
const concat = (...a: Uint8Array[]) => { const r = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let o = 0; for (const x of a) { r.set(x, o); o += x.length; } return r; };

// serviços de push dos navegadores (evita que alguém cadastre um endereço qualquer para o site chamar)
const HOSTS_PUSH = [/(^|\.)fcm\.googleapis\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)push\.apple\.com$/, /(^|\.)notify\.windows\.com$/];
export function endpointValido(u: string) {
  try { const x = new URL(u); return x.protocol === 'https:' && HOSTS_PUSH.some((r) => r.test(x.hostname)) && u.length < 1000; } catch { return false; }
}

export async function tabelas(db: any) {
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS push_config (chave TEXT PRIMARY KEY, valor TEXT NOT NULL)'),
    db.prepare("CREATE TABLE IF NOT EXISTS push_inscricoes (endpoint TEXT PRIMARY KEY, p256dh TEXT NOT NULL, auth TEXT NOT NULL, loterias TEXT NOT NULL DEFAULT '*', criado_em TEXT NOT NULL)"),
    db.prepare('CREATE TABLE IF NOT EXISTS push_fila (id INTEGER PRIMARY KEY AUTOINCREMENT, loteria TEXT NOT NULL, numero INTEGER NOT NULL, payload TEXT NOT NULL, cursor INTEGER NOT NULL DEFAULT 0, concluido INTEGER NOT NULL DEFAULT 0, enviados INTEGER NOT NULL DEFAULT 0, criado_em TEXT NOT NULL, UNIQUE(loteria, numero))'),
  ]);
}

let chavesCache: { publica: string; privada: JsonWebKey } | null = null;
/** Par de chaves VAPID: gerado uma única vez e guardado no banco. */
export async function chaves(db: any) {
  if (chavesCache) return chavesCache;
  const ler = async () => (await db.prepare("SELECT valor FROM push_config WHERE chave='vapid'").first())?.valor as string | undefined;
  let v = await ler();
  if (!v) {
    const kp = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as CryptoKeyPair;
    const publica = b64u(await crypto.subtle.exportKey('raw', kp.publicKey) as ArrayBuffer);
    const privada = await crypto.subtle.exportKey('jwk', kp.privateKey);
    await db.prepare("INSERT OR IGNORE INTO push_config (chave, valor) VALUES ('vapid', ?1)").bind(JSON.stringify({ publica, privada })).run();
    v = await ler(); // se dois isolates gerarem ao mesmo tempo, vale a que foi gravada primeiro
  }
  chavesCache = JSON.parse(v!);
  return chavesCache!;
}

async function hmac(chave: Uint8Array, dados: Uint8Array) {
  const k = await crypto.subtle.importKey('raw', chave, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, dados));
}

/** Criptografa a mensagem para uma inscrição (RFC 8291, aes128gcm, um único registro). */
export async function criptografar(payload: string, p256dh: string, auth: string) {
  const uaPublic = deB64u(p256dh), segredo = deB64u(auth);
  const eph = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])) as CryptoKeyPair;
  const asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', eph.publicKey) as ArrayBuffer);
  const uaKey = await crypto.subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey } as any, eph.privateKey, 256));
  const prkKey = await hmac(segredo, ecdh);
  const ikm = await hmac(prkKey, concat(enc.encode('WebPush: info\0'), uaPublic, asPublic, new Uint8Array([1])));
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, concat(enc.encode('Content-Encoding: aes128gcm\0'), new Uint8Array([1])))).slice(0, 16);
  const nonce = (await hmac(prk, concat(enc.encode('Content-Encoding: nonce\0'), new Uint8Array([1])))).slice(0, 12);
  const k = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const cifrado = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, k, concat(enc.encode(payload), new Uint8Array([2]))));
  const cab = new Uint8Array(21); cab.set(salt, 0); new DataView(cab.buffer).setUint32(16, 4096); cab[20] = 65;
  return concat(cab, asPublic, cifrado);
}

const jwtCache = new Map<string, { t: string; exp: number }>();
export async function vapid(aud: string, k: { publica: string; privada: JsonWebKey }) {
  const c = jwtCache.get(aud);
  if (c && c.exp - Date.now() > 3600e3) return c.t;
  const exp = Math.floor(Date.now() / 1000) + 12 * 3600;
  const corpo = `${b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })))}.${b64u(enc.encode(JSON.stringify({ aud, exp, sub: SITE.url })))}`;
  const chave = await crypto.subtle.importKey('jwk', k.privada, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const assin = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, chave, enc.encode(corpo));
  const t = `${corpo}.${b64u(assin)}`;
  jwtCache.set(aud, { t, exp: exp * 1000 });
  return t;
}

/** Envia uma notificação. Retorna o status HTTP (201 = entregue; 404/410 = inscrição expirada). */
export async function enviarPush(db: any, ins: { endpoint: string; p256dh: string; auth: string }, payload: object) {
  const k = await chaves(db);
  const aud = new URL(ins.endpoint).origin;
  const corpo = await criptografar(JSON.stringify(payload), ins.p256dh, ins.auth);
  const r = await fetch(ins.endpoint, {
    method: 'POST',
    headers: { TTL: '43200', Urgency: 'high', 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', Authorization: `vapid t=${await vapid(aud, k)}, k=${k.publica}` },
    body: corpo,
  });
  return r.status;
}

function linkPush(path: string, campanha: string) {
  const u = new URL(path, SITE.url);
  u.searchParams.set('utm_source', 'push'); u.searchParams.set('utm_medium', 'notificacao'); u.searchParams.set('utm_campaign', campanha);
  return u.pathname + u.search;
}

/** Texto da notificação de um resultado. */
export function mensagem(l: Loteria, c: { numero: number; dezenas: number[]; premiacoes: { ganhadores: number; premio: number }[]; acumulado: boolean; proximo_estimativa: number | null }) {
  const dig = l.tipo === 'colunas' ? 1 : 2;
  const dz = c.dezenas.map((d) => String(d).padStart(dig, '0')).join(' ');
  const f = c.premiacoes?.[0];
  const rateio = c.premiacoes?.some((p) => p.ganhadores > 0);
  const extra = !rateio ? 'Toque para conferir seu jogo.'
    : f?.ganhadores ? `${f.ganhadores} ganhador${f.ganhadores > 1 ? 'es' : ''} na faixa principal. Confira seu jogo.`
    : `Acumulou!${c.proximo_estimativa ? ` Próximo prêmio: R$ ${(c.proximo_estimativa / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} milhões.` : ''}`;
  if (l.slug === 'mega-sena' && c.numero === VIRADA.concurso)
    return { title: `🎆 Saiu o resultado da Mega da Virada ${VIRADA.ano}!`, body: `${dz}\n${rateio ? extra.replace('Acumulou!', 'Sem ganhador da sena: o prêmio vai para a quina.') : 'Toque para conferir seus jogos.'}`, url: linkPush(`/mega-da-virada/${VIRADA.ano}/`, 'resultado-virada'), tag: 'resultado-mega-sena', icon: '/icon-192.png' };
  return { title: `Saiu o resultado da ${l.nome} ${c.numero}`, body: `${dz}\n${extra}`, url: linkPush(`/${l.slug}/concurso/${c.numero}/`, `resultado-${l.slug}`), tag: `resultado-${l.slug}`, icon: '/icon-192.png' };
}

const INTERVALO = 45e3, LOTE = 150;
let ultimaChecagem = 0;
/**
 * Em segundo plano (middleware), no máximo a cada 45 s por isolate:
 * 1) resultado novo (das últimas 36 h) de cada loteria vira uma tarefa na fila (UNIQUE evita duplicar);
 * 2) envia um lote de inscritos da tarefa pendente mais antiga.
 */
export async function notificar(db: any, host: string) {
  if (!db || host !== new URL(SITE.url).host || Date.now() - ultimaChecagem < INTERVALO) return;
  ultimaChecagem = Date.now();
  try {
    await tabelas(db);
    const limite = new Date(Date.now() - 3 * 3600e3 - 36 * 3600e3).toISOString().slice(0, 10);
    const res = await db.batch(LOTERIAS.map((l) => db.prepare('SELECT loteria, numero, data, dezenas, premiacoes, acumulado, proximo_estimativa FROM concursos WHERE loteria=? ORDER BY numero DESC LIMIT 1').bind(l.api)));
    const novas = [];
    for (const r of res) {
      const c = (r.results ?? [])[0]; const l = c && POR_API[c.loteria];
      if (!l || c.data < limite) continue;
      let dezenas: number[] = [], premiacoes: any[] = [];
      try { dezenas = JSON.parse(c.dezenas); premiacoes = JSON.parse(c.premiacoes || '[]'); } catch { continue; }
      novas.push(db.prepare('INSERT OR IGNORE INTO push_fila (loteria, numero, payload, criado_em) VALUES (?1, ?2, ?3, ?4)')
        .bind(l.slug, c.numero, JSON.stringify(mensagem(l, { numero: c.numero, dezenas, premiacoes, acumulado: !!c.acumulado, proximo_estimativa: c.proximo_estimativa })), new Date().toISOString()));
    }
    if (novas.length) await db.batch(novas);

    const tarefa = await db.prepare('SELECT id, loteria, payload, cursor FROM push_fila WHERE concluido=0 ORDER BY id LIMIT 1').first();
    if (!tarefa) return;
    const lote = ((await db.prepare("SELECT rowid AS rid, endpoint, p256dh, auth FROM push_inscricoes WHERE rowid > ?1 AND (loterias='*' OR instr(',' || loterias || ',', ?2) > 0) ORDER BY rowid LIMIT ?3")
      .bind(tarefa.cursor, `,${tarefa.loteria},`, LOTE).all()).results ?? []) as any[];
    const novoCursor = lote.length ? lote[lote.length - 1].rid : tarefa.cursor;
    // trava otimista: só quem conseguir avançar o cursor envia este lote
    const up = await db.prepare('UPDATE push_fila SET cursor=?1, concluido=?2, enviados=enviados+?3 WHERE id=?4 AND cursor=?5')
      .bind(novoCursor, lote.length < LOTE ? 1 : 0, lote.length, tarefa.id, tarefa.cursor).run();
    if (!up.meta?.changes || !lote.length) return;
    const payload = JSON.parse(tarefa.payload);
    const expiradas: string[] = [];
    for (let i = 0; i < lote.length; i += 30) {
      await Promise.all(lote.slice(i, i + 30).map(async (ins) => {
        try { const s = await enviarPush(db, ins, payload); if (s === 404 || s === 410) expiradas.push(ins.endpoint); } catch { /* tenta na próxima vez que houver resultado */ }
      }));
    }
    if (expiradas.length) await db.batch(expiradas.map((e) => db.prepare('DELETE FROM push_inscricoes WHERE endpoint=?1').bind(e)));
    console.log('push', tarefa.loteria, lote.length, 'enviadas,', expiradas.length, 'expiradas');
    await db.prepare("DELETE FROM push_fila WHERE concluido=1 AND criado_em < ?1").bind(new Date(Date.now() - 7 * 86400e3).toISOString()).run();
  } catch (e) { console.error('notificar', String(e)); }
}
