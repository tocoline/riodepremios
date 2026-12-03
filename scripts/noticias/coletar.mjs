#!/usr/bin/env node
// Coleta os concursos sorteados num dia e prepara uma notícia (rascunho) por concurso.
//   node scripts/noticias/coletar.mjs [AAAA-MM-DD]     (padrão: hoje no horário de Brasília)
// Para cada concurso do dia que ainda não tem notícia, cria:
//   src/noticias/<loteria>-<numero>.json   → rascunho com `dados` (oficiais) e `fatos` preenchidos; texto vazio
//   .noticias/contexto-<loteria>-<numero>.json → análise completa para o redator (não vai para o site)
// Os números vêm da API pública do próprio site (que lê o banco alimentado pela API da Caixa).
import { mkdir, writeFile, access } from 'node:fs/promises';
import { LOTERIAS, BASE, getJSON, hojeBR, dataBR, reais, reaisCurto, pad, buscarVideo } from './comum.mjs';

const dia = process.argv[2] ?? hojeBR();
if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) { console.error('Data inválida. Use AAAA-MM-DD.'); process.exit(1); }
const existe = (f) => access(f).then(() => true, () => false);

const ultimos = await getJSON(`${BASE}/api/ultimos.json`);
await mkdir('src/noticias', { recursive: true });
await mkdir('.noticias', { recursive: true });

const criadas = [], jaExistiam = [], semSorteio = [];
let video;
for (const l of LOTERIAS) {
  const ult = ultimos[l.slug];
  if (!ult) { semSorteio.push(l.nome); continue; }
  // o último concurso pode ser de hoje; se o coletor já pegou um concurso mais novo, procura para trás
  let c = null;
  for (let n = ult.numero; n > ult.numero - 3 && n > 0; n--) {
    const r = n === ult.numero ? ult : await getJSON(`${BASE}/api/resultado.json?loteria=${l.slug}&concurso=${n}`).catch(() => null);
    if (r?.data === dia) { c = r; break; }
    if (r && r.data < dia) break;
  }
  if (!c) { semSorteio.push(l.nome); continue; }
  const base = `${l.slug}-${c.numero}`;
  const arq = `src/noticias/${base}.json`;
  if (await existe(arq)) { jaExistiam.push(base); continue; }
  c = await getJSON(`${BASE}/api/resultado.json?loteria=${l.slug}&concurso=${c.numero}`); // registro completo
  if (!c.dezenas?.length || !c.premiacoes?.length) { console.warn(`⚠ ${base}: resultado ainda incompleto (sem rateio). Rode de novo mais tarde.`); continue; }

  const ctx = await analisar(l, c);
  if (video === undefined) video = await buscarVideo(dia);
  const dados = {
    dezenas: c.dezenas, dezenas_ordem: c.dezenas_ordem, dezenas2: c.dezenas2, extra: c.extra, premiacoes: c.premiacoes,
    acumulado: c.acumulado, arrecadacao: c.arrecadacao, proximo_numero: c.proximo_numero, proximo_data: c.proximo_data,
    proximo_estimativa: c.proximo_estimativa, acumulado_especial: c.acumulado_especial, local: c.local,
    cidades_ganhadoras: c.cidades_ganhadoras, especial: c.especial,
  };
  const rascunho = {
    slug: base, loteria: l.slug, numero: c.numero, data: c.data, publicado: '', atualizado: '',
    titulo: '', linhaFina: '', html: '', tags: [l.nome, `${l.nome} ${c.numero}`, `resultado ${l.nome}`],
    imagemAlt: `Dezenas sorteadas no concurso ${c.numero} da ${l.nome}: ${ctx.dezenasTexto}`,
    video, dados, fatos: ctx.fatos,
  };
  await writeFile(arq, JSON.stringify(rascunho, null, 2) + '\n');
  await writeFile(`.noticias/contexto-${base}.json`, JSON.stringify({ arquivo: arq, loteria: l.nome, ...ctx.contexto }, null, 2) + '\n');
  criadas.push(base);
}

console.log(`Dia ${dataBR(dia)}`);
console.log(`Rascunhos criados (${criadas.length}): ${criadas.join(', ') || '—'}`);
if (jaExistiam.length) console.log(`Já tinham notícia: ${jaExistiam.join(', ')}`);
if (semSorteio.length) console.log(`Sem concurso nesta data (ou ainda não coletado): ${semSorteio.join(', ')}`);
console.log(`Vídeo do sorteio: ${video ? `${video.titulo} (${video.youtubeId})` : 'não encontrado (deixe video: null)'}`);

// ---------------------------------------------------------------------------------------------
async function analisar(l, c) {
  const dig = l.tipo === 'colunas' ? 1 : 2;
  const dz = l.tipo === 'colunas' ? (c.dezenas_ordem ?? c.dezenas) : [...c.dezenas].sort((a, b) => a - b);
  const dezenasTexto = dz.map((d) => pad(d, dig)).join(' - ');
  const principal = c.premiacoes[0];
  const fatos = [];
  const contexto = {
    concurso: c.numero, data: c.data, dataTexto: dataBR(c.data, true), dezenas: dezenasTexto,
    dezenasOrdemDeSorteio: c.dezenas_ordem?.map((d) => pad(d, dig)).join(' - ') ?? null,
    segundoSorteio: c.dezenas2 ? [...c.dezenas2].sort((a, b) => a - b).map((d) => pad(d)).join(' - ') : null,
    extra: c.extra, acumulou: c.acumulado,
    faixaPrincipal: principal ? { descricao: principal.descricao, ganhadores: principal.ganhadores, premioPorAposta: principal.premio ? reais(principal.premio) : null } : null,
    premiacoes: c.premiacoes.map((p) => ({ faixa: p.descricao, ganhadores: p.ganhadores, premio: p.ganhadores ? reais(p.premio) : 'sem ganhador' })),
    cidadesGanhadoras: c.cidades_ganhadoras, localDoSorteio: c.local,
    arrecadacao: c.arrecadacao ? reais(c.arrecadacao) : null,
    proximoConcurso: c.proximo_numero ? { numero: c.proximo_numero, data: c.proximo_data ? dataBR(c.proximo_data, true) : null, premioEstimado: c.proximo_estimativa ? reaisCurto(c.proximo_estimativa) : null } : null,
    acumuladoParaConcursoEspecial: c.acumulado_especial ? reais(c.acumulado_especial) : null,
    links: { concurso: `/${l.slug}/concurso/${c.numero}/`, conferir: `/${l.slug}/conferir/`, proximo: c.proximo_numero ? `/${l.slug}/concurso/${c.proximo_numero}/` : null, atrasados: `/${l.slug}/numeros-atrasados/`, maisSaem: `/${l.slug}/numeros-que-mais-saem/`, estatisticas: `/${l.slug}/estatisticas/` },
  };
  fatos.push({ rotulo: 'Faixa principal', valor: c.acumulado ? 'Sem ganhador — acumulou' : `${principal.ganhadores} ${principal.ganhadores === 1 ? 'aposta' : 'apostas'} · ${reais(principal.premio)}${principal.ganhadores === 1 ? '' : ' cada'}` });
  if (c.proximo_estimativa) fatos.push({ rotulo: `Prêmio estimado do concurso ${c.proximo_numero}`, valor: reaisCurto(c.proximo_estimativa) });

  if (l.tipo === 'colunas') {
    const ant = await getJSON(`${BASE}/api/resultado.json?loteria=${l.slug}&concurso=${c.numero - 1}`).catch(() => null);
    const a = ant ? (ant.dezenas_ordem ?? ant.dezenas) : null;
    const iguais = a ? dz.map((d, i) => (d === a[i] ? i + 1 : 0)).filter(Boolean) : [];
    const soma = dz.reduce((s, d) => s + d, 0);
    fatos.push({ rotulo: 'Soma dos números', valor: String(soma) }, { rotulo: 'Colunas repetidas do concurso anterior', valor: a ? (iguais.length ? iguais.map((i) => `${i}ª`).join(', ') : 'nenhuma') : '—' });
    Object.assign(contexto, { somaDosNumeros: soma, colunasQueRepetiramDoAnterior: iguais, concursoAnterior: a ? a.join(' - ') : null });
    return { fatos, contexto, dezenasTexto };
  }

  const pares = dz.filter((d) => d % 2 === 0).length;
  const soma = dz.reduce((s, d) => s + d, 0);
  const consecutivas = [];
  for (let i = 1; i < dz.length; i++) if (dz[i] === dz[i - 1] + 1) consecutivas.push(`${pad(dz[i - 1])}-${pad(dz[i])}`);
  Object.assign(contexto, { pares, impares: dz.length - pares, soma, menor: pad(dz[0]), maior: pad(dz.at(-1)), paresConsecutivos: consecutivas });
  fatos.push({ rotulo: 'Pares e ímpares', valor: `${pares} pares · ${dz.length - pares} ímpares` }, { rotulo: 'Soma das dezenas', valor: String(soma) });

  // +Milionária: o histórico compacto não cobre trevos — compara só com o concurso anterior
  if (l.tipo === 'trevos') {
    const ant = await getJSON(`${BASE}/api/resultado.json?loteria=${l.slug}&concurso=${c.numero - 1}`).catch(() => null);
    const rep = ant ? dz.filter((d) => ant.dezenas.includes(d)) : [];
    fatos.push({ rotulo: 'Repetidas do concurso anterior', valor: ant ? (rep.length ? rep.map((d) => pad(d)).join(', ') : 'nenhuma') : '—' });
    Object.assign(contexto, { repetidasDoAnterior: rep.map((d) => pad(d)) });
    return { fatos, contexto, dezenasTexto };
  }

  const h = await getJSON(`${BASE}/api/historico.json?loteria=${l.slug}&v=2`);
  const idx = h.n.indexOf(c.numero);
  const sorteio = (i) => { const s = h.z[i], out = []; for (let k = 0; k < s.length; k += h.dig) out.push(Number(s.slice(k, k + h.dig))); return out; };
  const dupla = l.slug === 'dupla-sena';
  if (idx < 0) { contexto.aviso = 'Histórico ainda não inclui este concurso: análise de atrasos indisponível.'; return { fatos, contexto, dezenasTexto }; }

  const universo = []; for (let d = l.min; d <= l.max; d++) universo.push(d);
  const ultimaVez = new Map(), freq = new Map(universo.map((d) => [d, 0]));
  const atrasoAntes = {};
  for (let i = 0; i <= idx; i++) {
    const s = dupla && h.z2?.[i] ? [...sorteio(i), ...(() => { const t = h.z2[i], o = []; for (let k = 0; k < t.length; k += 2) o.push(Number(t.slice(k, k + 2))); return o; })()] : sorteio(i);
    if (i === idx) for (const d of dz) atrasoAntes[d] = ultimaVez.has(d) ? idx - ultimaVez.get(d) - 1 : idx;
    for (const d of new Set(s)) { ultimaVez.set(d, i); freq.set(d, freq.get(d) + 1); }
  }
  const total = idx + 1;
  const anterior = idx > 0 ? sorteio(idx - 1) : [];
  const repetidas = dz.filter((d) => anterior.includes(d));
  const voltaram = Object.entries(atrasoAntes).map(([d, a]) => ({ dezena: pad(Number(d)), concursosSemSair: a })).sort((x, y) => y.concursosSemSair - x.concursosSemSair);
  const atrasoAtual = universo.map((d) => ({ dezena: pad(d), concursosSemSair: ultimaVez.has(d) ? idx - ultimaVez.get(d) : total })).sort((x, y) => y.concursosSemSair - x.concursosSemSair);
  const ranking = universo.map((d) => ({ dezena: pad(d), vezes: freq.get(d) })).sort((x, y) => y.vezes - x.vezes);
  const posicao = (d) => ranking.findIndex((r) => r.dezena === pad(d)) + 1;

  // sequência de concursos sem ganhador na faixa principal (até este) e último ganhador
  const semGanhador = (i) => h.p[i]?.[0] === 0 && (!dupla || h.p2?.[i]?.[0] === 0);
  let seguidos = 0; for (let i = idx; i >= 0 && semGanhador(i); i--) seguidos++;
  let ultGanhador = null; for (let i = c.acumulado ? idx - 1 : idx - 1; i >= 0; i--) if (h.p[i]?.[0] > 0 || (dupla && h.p2?.[i]?.[0] > 0)) { ultGanhador = { concurso: h.n[i], data: dataBR(h.d[i]) }; break; }

  Object.assign(contexto, {
    concursosNoHistorico: total,
    repetidasDoAnterior: repetidas.map((d) => pad(d)),
    dezenasSorteadasComAtraso: voltaram.slice(0, 5),
    maisAtrasadasAgora: atrasoAtual.slice(0, 5),
    maisSorteadasDaHistoria: ranking.slice(0, 5),
    menosSorteadasDaHistoria: ranking.slice(-5).reverse(),
    posicaoDasDezenasNoRankingHistorico: dz.map((d) => ({ dezena: pad(d), posicao: posicao(d), vezes: freq.get(d) })),
    concursosSeguidosSemGanhador: c.acumulado ? seguidos : 0,
    ultimoConcursoComGanhadorAntesDeste: ultGanhador,
  });
  fatos.push(
    { rotulo: 'Repetidas do concurso anterior', valor: repetidas.length ? repetidas.map((d) => pad(d)).join(', ') : 'nenhuma' },
    { rotulo: 'Dezena que mais tempo ficou sem sair', valor: voltaram[0] ? `${voltaram[0].dezena} (${voltaram[0].concursosSemSair} concursos)` : '—' },
    { rotulo: 'Mais atrasada após este sorteio', valor: `${atrasoAtual[0].dezena} (${atrasoAtual[0].concursosSemSair} concursos)` },
  );
  if (c.acumulado && seguidos > 1) fatos.push({ rotulo: 'Concursos seguidos sem ganhador', valor: String(seguidos) });
  return { fatos, contexto, dezenasTexto };
}
