// Funções compartilhadas pelos scripts de notícias.
// Reaproveita a configuração e a formatação do site (Node 22 executa os .ts direto, removendo os tipos).
process.removeAllListeners('warning');
export { LOTERIAS, POR_SLUG } from '../../src/lib/loterias.ts';
export { reais, reaisCurto, pad, dataBR, hojeBR } from '../../src/lib/format.ts';

export const BASE = process.env.RP_BASE ?? 'https://www.riodepremios.com.br';

export async function getJSON(url, tentativas = 3) {
  let erro;
  for (let i = 0; i < tentativas; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'riodepremios-noticias/1.0' }, signal: AbortSignal.timeout(30000) });
      if (r.ok) return await r.json();
      erro = new Error(`${r.status} em ${url}`);
      if (r.status === 404) break;
    } catch (e) { erro = e; }
    await new Promise((ok) => setTimeout(ok, 2000 * (i + 1)));
  }
  throw erro;
}

// Canal oficial da Caixa no YouTube, onde os sorteios são transmitidos ao vivo.
const CANAL_CAIXA = process.env.RP_CANAL_YOUTUBE ?? 'https://www.youtube.com/@canalcaixa/streams';

/**
 * Procura a transmissão do sorteio do dia no canal da Caixa (título com a data dd/mm/aaaa ou dd/mm).
 * Melhor esforço: se o YouTube não responder ou nada for encontrado, devolve null — nunca inventa um vídeo.
 */
export async function buscarVideo(dia) {
  const [y, m, d] = dia.split('-');
  try {
    const r = await fetch(CANAL_CAIXA, { headers: { 'Accept-Language': 'pt-BR', 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(20000) });
    if (!r.ok) return null;
    const html = await r.text();
    const vistos = new Set();
    for (const m2 of html.matchAll(/"videoId":"([\w-]{11})"[\s\S]{0,900}?"title":\{"runs":\[\{"text":"([^"]+)"/g)) {
      const [, id, titulo] = m2;
      if (vistos.has(id)) continue; vistos.add(id);
      const t = titulo.toLowerCase();
      const temData = t.includes(`${d}/${m}/${y}`) || t.includes(`${d}/${m}/${y.slice(2)}`) || new RegExp(`\\b${d}/${m}\\b`).test(t);
      if (temData && /sorteio|loteria/.test(t)) return { youtubeId: id, titulo, publicado: `${dia}T20:00:00-03:00` };
    }
  } catch { /* YouTube indisponível neste ambiente */ }
  return null;
}

/** Confere se um vídeo do YouTube existe (oEmbed). null = não foi possível verificar. */
export async function videoExiste(id) {
  try {
    const r = await fetch(`https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v=${id}`, { signal: AbortSignal.timeout(15000) });
    return r.ok;
  } catch { return null; }
}
