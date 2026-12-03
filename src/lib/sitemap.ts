// Geração dos sitemaps com <lastmod> real (data do sorteio ou da última alteração do conteúdo).
import { LOTERIAS, POR_API, VIRADA } from './loterias';
import { DEZENAS_FECHAMENTO } from './fechamento';
const FECHAMENTOS_ATUALIZADO = '2026-11-28';
import { GUIAS } from './guias';
import { NOTICIAS, urlNoticia } from './noticias';
import { SITE, CONTEUDO_ATUALIZADO } from './site';
import { RP, edicoesPublicadas, dataEdicao, proximaEdicao } from './riodepremios';
import { resumo, type Resumo } from './resumo';
import { SIGNOS } from './signos';
import { faixaAcertos } from './acertos';
import { cidadesComPagina } from './geo';
import { marcarFalha } from './db';

/** Resumos de todas as loterias (1 linha lida por loteria). */
async function resumos(db: any) {
  const r: Record<string, Resumo | null> = {};
  await Promise.all(LOTERIAS.map(async (l) => { r[l.api] = await resumo(db, l); }));
  return r;
}

export type Url = { loc: string; lastmod: string };
const d10 = (s?: string | null) => (s ? s.slice(0, 10) : CONTEUDO_ATUALIZADO);
const max = (...xs: (string | undefined | null)[]) => xs.filter(Boolean).map((x) => d10(x)).sort().at(-1) ?? CONTEUDO_ATUALIZADO;

/** Nenhum lastmod pode estar no futuro. */
export const semFuturo = (d: string) => { const hoje = new Date().toISOString().slice(0, 10); return d > hoje ? hoje : d; };
export function xml(urls: Url[]) {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${SITE.url}${u.loc}</loc><lastmod>${semFuturo(u.lastmod)}</lastmod></url>`).join('\n')}\n</urlset>`;
}
async function q(db: any, sql: string, ...b: any[]) {
  try { return ((await db.prepare(sql).bind(...b).all()).results ?? []) as any[]; } catch { marcarFalha(db); return []; }
}

/** Páginas (não concursos): fixas, hubs, arquivos por ano, Rio de Prêmios. */
export async function paginas(db: any): Promise<Url[]> {
  const res = await resumos(db);
  const atu = Object.fromEntries(Object.entries(res).filter(([, r]) => r).map(([k, r]) => [k, d10(r!.atualizado)]));
  const geral = max(...Object.values(atu) as string[]);
  const fixo = CONTEUDO_ATUALIZADO;
  const u: Url[] = [
    { loc: '/', lastmod: geral },
    ...['/estatisticas/', '/ferramentas/', '/guias/', '/sobre/', '/sobre/equipe-editorial/', '/autores/cinthia-carla-pereira/', '/metodologia/', '/jogo-responsavel/', '/contato/', '/politica-de-privacidade/', '/termos/',
      '/ferramentas/conferidor/', '/ferramentas/gerador-de-numeros/', '/ferramentas/calculadora-de-probabilidades/', '/ferramentas/calculadora-de-bolao/', '/ferramentas/premio-liquido/'].map((loc) => ({ loc, lastmod: fixo })),
    ...GUIAS.map((g) => ({ loc: `/guias/${g.slug}/`, lastmod: max(g.atualizado, fixo) })),
    ...(NOTICIAS.length ? [{ loc: '/noticias/', lastmod: d10(NOTICIAS[0].publicado) }] : []),
    ...NOTICIAS.map((n) => ({ loc: urlNoticia(n), lastmod: d10(n.atualizado || n.publicado) })),
  ];
  for (const l of LOTERIAS) {
    const a = atu[l.api] ?? fixo;
    u.push({ loc: `/${l.slug}/`, lastmod: a }, { loc: `/${l.slug}/resultados/`, lastmod: a }, { loc: `/${l.slug}/como-jogar/`, lastmod: fixo }, { loc: `/${l.slug}/premios/`, lastmod: a }, { loc: `/${l.slug}/conferir/`, lastmod: a }, { loc: `/${l.slug}/gerador/`, lastmod: fixo });
    if (l.tipo !== 'trevos') u.push({ loc: `/${l.slug}/meus-numeros-ja-sairam/`, lastmod: a });
    if (DEZENAS_FECHAMENTO[l.slug]) { u.push({ loc: `/${l.slug}/fechamento/`, lastmod: FECHAMENTOS_ATUALIZADO }); for (const v of DEZENAS_FECHAMENTO[l.slug]) u.push({ loc: `/${l.slug}/fechamento/${v}-dezenas/`, lastmod: FECHAMENTOS_ATUALIZADO }); }
    if (l.tipo === 'padrao') for (let n = l.escolhaMin; n <= l.escolhaMax; n++) u.push({ loc: `/${l.slug}/com-${n}-numeros/`, lastmod: fixo });
    for (const k of faixaAcertos(l)) u.push({ loc: `/${l.slug}/acertei-${k}-numeros/`, lastmod: a });
    const geo = res[l.api]?.geo;
    if (geo?.concursosComCidade) { u.push({ loc: `/${l.slug}/ganhadores/`, lastmod: a }); for (const uf of Object.keys(geo.ufs)) u.push({ loc: `/${l.slug}/ganhadores/${uf.toLowerCase()}/`, lastmod: a }); }
    if (l.tipo !== 'colunas' && res[l.api]) {
      u.push({ loc: `/${l.slug}/dezenas/`, lastmod: a });
      for (let d = l.min; d <= l.max; d++) u.push({ loc: `/${l.slug}/dezenas/${String(d).padStart(2, '0')}/`, lastmod: a });
    }
    if (l.tipo !== 'colunas') u.push({ loc: `/${l.slug}/estatisticas/`, lastmod: a }, { loc: `/${l.slug}/numeros-que-mais-saem/`, lastmod: a }, { loc: `/${l.slug}/numeros-atrasados/`, lastmod: a });
    for (const a of (res[l.api]?.anos ?? []).filter((x) => x.completo)) u.push({ loc: `/${l.slug}/resultados/${a.ano}/`, lastmod: d10(a.ult) });
  }
  const viradas = await q(db, "SELECT MAX(data) d FROM concursos WHERE loteria='megasena' AND especial=1");
  const vir = max(VIRADA.atualizado, viradas[0]?.d);
  for (const p of ['', 'resultados/', 'estatisticas/', 'calculadora-de-bolao/', 'simulador/', 'gerador/', 'premio-liquido/', 'como-apostar/', 'seus-numeros/', 'bolao-online/', 'quanto-rende/', 'quanto-custa-apostar/', 'premios-por-acertos/', 'como-jogar-online/', 'o-que-comprar/', 'palpites-por-signo/', 'conferir/', 'ate-que-horas-apostar/'])
    u.push({ loc: `/mega-da-virada/${p}`, lastmod: p === 'resultados/' || p === 'estatisticas/' ? max(viradas[0]?.d) : vir });
  for (const [pg, api] of [['lotofacil-da-independencia', 'lotofacil'], ['quina-de-sao-joao', 'quina'], ['dupla-de-pascoa', 'duplasena']]) u.push({ loc: `/${pg}/`, lastmod: atu[api] ?? fixo });
  for (const pg of ['horario-e-onde-assistir/', ...[1, 2, 3, 4, 5, 6].map((k) => `acertei-${k}-numeros/`), ...[5, 10, 15, 20, 25, 30, 50, 100].map((n) => `bolao-de-${n}-pessoas/`)]) u.push({ loc: `/mega-da-virada/${pg}`, lastmod: vir });
  const eds = await q(db, "SELECT data, atualizado_em FROM concursos WHERE loteria='megasena' AND especial=1 AND data >= '2008-12-31' AND (substr(data,6,5)='12-31' OR substr(data,6,2)='01')");
  for (const e of eds) { const a = Number(e.data.slice(0, 4)) - (e.data.slice(5, 7) === '01' ? 1 : 0); u.push({ loc: `/mega-da-virada/${a}/`, lastmod: d10(e.data) }); }
  if (!eds.some((e) => Number(e.data.slice(0, 4)) - (e.data.slice(5, 7) === '01' ? 1 : 0) === VIRADA.ano)) u.push({ loc: `/mega-da-virada/${VIRADA.ano}/`, lastmod: vir });
  const cps = await cidadesComPagina(db);
  if (cps.length) { u.push({ loc: '/ganhadores/', lastmod: geral }); for (const uf of new Set(cps.map((c) => c.uf))) u.push({ loc: `/ganhadores/${uf.toLowerCase()}/`, lastmod: geral }); for (const c of cps) u.push({ loc: `/ganhadores/${c.uf.toLowerCase()}/${c.slug}/`, lastmod: geral }); }
  for (const sg of SIGNOS) u.push({ loc: `/mega-da-virada/palpites-por-signo/${sg.slug}/`, lastmod: fixo });
  const prox = proximaEdicao();
  const rpAtu = dataEdicao(prox - 1);
  for (const p of ['', 'resultados/']) u.push({ loc: `/rio-de-premios/${p}`, lastmod: max(rpAtu, fixo) });
  for (const p of ['como-funciona/', 'bilhete-e-cadastro/', 'como-resgatar/']) u.push({ loc: `/rio-de-premios/${p}`, lastmod: fixo });
  return u;
}

/** Concursos: passados (data do sorteio, ou última atualização se recente), próximos e edições do Rio de Prêmios. */
export async function concursos(db: any): Promise<Url[]> {
  const u: Url[] = [];
  const hoje = Date.now();
  // próximos concursos (palpites): data da última atualização do concurso anterior
  const ult = await q(db, `SELECT c.loteria, c.proximo_numero, c.atualizado_em FROM concursos c JOIN (SELECT loteria, MAX(numero) m FROM concursos GROUP BY loteria) x
    ON c.loteria=x.loteria AND c.numero=x.m WHERE c.proximo_numero IS NOT NULL`);
  for (const r of ult) if (POR_API[r.loteria]) u.push({ loc: `/${POR_API[r.loteria].slug}/concurso/${r.proximo_numero}/`, lastmod: d10(r.atualizado_em) });
  if (!ult.some((r) => r.loteria === 'megasena' && r.proximo_numero === VIRADA.concurso)) {
    const tem = await q(db, "SELECT 1 FROM concursos WHERE loteria='megasena' AND numero=?", VIRADA.concurso);
    if (!tem.length) u.push({ loc: `/mega-sena/concurso/${VIRADA.concurso}/`, lastmod: VIRADA.atualizado });
  }
  // Rio de Prêmios: edição passada = data do sorteio; futura = data em que a página entrou (domingo anterior)
  const p = proximaEdicao();
  const entrouNoAr = p - 1 >= RP.baseEdicao ? dataEdicao(p - 1) : RP.publicado;
  for (const n of edicoesPublicadas().reverse()) u.push({ loc: `/rio-de-premios/edicao/${n}/`, lastmod: n < p ? dataEdicao(n) : entrouNoAr });
  // concursos já sorteados
  const res = await resumos(db);
  const ok = Object.fromEntries(Object.entries(res).map(([k, r]) => [k, new Set((r?.anos ?? []).filter((a) => a.completo).map((a) => a.ano))]));
  const rows = await q(db, 'SELECT loteria, numero, data, atualizado_em FROM concursos ORDER BY loteria, numero DESC LIMIT 48000');
  for (const r of rows) {
    if (!POR_API[r.loteria]) continue;
    if (!ok[r.loteria]?.has(Number(r.data.slice(0, 4)))) continue; // ano ainda incompleto: fica fora até completar
    const recente = hoje - Date.parse(r.data) < 3 * 864e5; // rateio pode ser atualizado nos primeiros dias
    u.push({ loc: `/${POR_API[r.loteria].slug}/concurso/${r.numero}/`, lastmod: recente ? max(r.data, r.atualizado_em) : r.data });
  }
  return u;
}
