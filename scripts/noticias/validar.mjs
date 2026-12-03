#!/usr/bin/env node
// Valida as notícias antes da publicação. Sai com código 1 se houver qualquer erro.
//   node scripts/noticias/validar.mjs [arquivos...]          (padrão: notícias ainda não publicadas)
//   node scripts/noticias/validar.mjs --publicar [arquivos]  (se tudo passar, carimba a data de publicação)
// Confere: campos obrigatórios, tamanho, HTML permitido, números do texto contra os dados oficiais,
// dados oficiais contra a API, título repetido, texto parecido demais com notícias anteriores e vídeo.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { POR_SLUG, BASE, getJSON, reais, reaisCurto, pad, videoExiste } from './comum.mjs';

const args = process.argv.slice(2);
const publicar = args.includes('--publicar');
const todas = [];
for (const f of (await readdir('src/noticias')).filter((f) => f.endsWith('.json')).sort()) {
  todas.push({ arq: `src/noticias/${f}`, n: JSON.parse(await readFile(`src/noticias/${f}`, 'utf8')) });
}
const pedidos = args.filter((a) => !a.startsWith('--'));
const alvo = pedidos.length ? todas.filter((t) => pedidos.some((p) => t.arq.endsWith(p.replace(/^\.\//, '')))) : todas.filter((t) => !t.n.publicado);
if (!alvo.length) { console.log('Nenhuma notícia pendente para validar.'); process.exit(0); }

const TAGS_OK = new Set(['p', 'h2', 'h3', 'ul', 'ol', 'li', 'strong', 'em', 'a', 'blockquote', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'div', 'br']);
const texto = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const norm = (s) => s.replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
const shingles = (s, k = 5) => { const w = texto(s).toLowerCase().replace(/[\d.,]+/g, '#').split(' '); const o = new Set(); for (let i = 0; i + k <= w.length; i++) o.add(w.slice(i, i + k).join(' ')); return o; };
const jaccard = (a, b) => { let i = 0; for (const x of a) if (b.has(x)) i++; return i / (a.size + b.size - i || 1); };

let falhas = 0;
for (const { arq, n } of alvo) {
  const erros = [], avisos = [];
  const l = POR_SLUG[n.loteria];
  if (!l) { console.log(`✗ ${arq}: loteria desconhecida "${n.loteria}"`); falhas++; continue; }
  const base = `${n.loteria}-${n.numero}`;
  const plano = texto(n.html ?? '');
  const palavras = plano ? plano.split(' ').length : 0;

  // 1. campos e tamanhos
  if (!arq.endsWith(`/${base}.json`)) erros.push(`o arquivo deveria se chamar ${base}.json`);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(n.slug ?? '') || !n.slug.startsWith(base) || n.slug.length > 90) erros.push(`slug inválido: deve começar com "${base}", só letras minúsculas, números e hífens, até 90 caracteres`);
  if (todas.some((t) => t.arq !== arq && t.n.slug === n.slug)) erros.push('slug já usado por outra notícia');
  if (!n.titulo || n.titulo.length < 40 || n.titulo.length > 110) erros.push(`título com ${n.titulo?.length ?? 0} caracteres (use 40 a 110)`);
  if (n.titulo && !n.titulo.includes(l.nome)) erros.push(`o título precisa citar "${l.nome}"`);
  if (n.titulo && !n.titulo.includes(String(n.numero))) erros.push(`o título precisa citar o número do concurso (${n.numero})`);
  if (!n.linhaFina || n.linhaFina.length < 80 || n.linhaFina.length > 200) erros.push(`linha fina com ${n.linhaFina?.length ?? 0} caracteres (use 80 a 200)`);
  if (palavras < 350) erros.push(`texto com ${palavras} palavras (mínimo 350)`);
  if (palavras > 1400) avisos.push(`texto longo (${palavras} palavras)`);
  if (!Array.isArray(n.tags) || n.tags.length < 3) erros.push('use pelo menos 3 tags');
  if (!n.imagemAlt || n.imagemAlt.length < 20) erros.push('imagemAlt vazio ou curto demais');
  if (todas.some((t) => t.arq !== arq && t.n.titulo && norm(t.n.titulo).toLowerCase() === norm(n.titulo ?? '').toLowerCase())) erros.push('título idêntico ao de outra notícia');

  // 2. HTML permitido
  for (const [, fecha, tag, attrs] of (n.html ?? '').matchAll(/<(\/?)([a-zA-Z0-9]+)([^>]*)>/g)) {
    const t = tag.toLowerCase();
    if (!TAGS_OK.has(t)) { erros.push(`tag <${t}> não permitida (sem h1, img, iframe, script, style)`); continue; }
    if (fecha) continue;
    if (/\son\w+=|style=|javascript:/i.test(attrs)) erros.push(`atributo não permitido em <${t}>`);
    if (t === 'div' && !/^\s*class="table-wrap"\s*$/.test(attrs)) erros.push('<div> só com class="table-wrap" (envolvendo tabelas)');
    if (t === 'a') {
      const href = (/href="([^"]*)"/.exec(attrs) ?? [])[1];
      if (!href) erros.push('link sem href');
      else if (!href.startsWith('/') && !/^https:\/\/(www\.)?(loterias\.caixa\.gov\.br|caixa\.gov\.br)\//.test(href)) erros.push(`link externo não permitido: ${href} (use links internos ou do site da Caixa)`);
    }
  }
  if (!/<h2>/.test(n.html ?? '')) erros.push('use intertítulos <h2>');
  if (!/href="\/[a-z-]+\/concurso\/\d+\/"/.test(n.html ?? '')) avisos.push('nenhum link para página de concurso no texto');

  // 3. dados oficiais conferidos na API
  try {
    const api = await getJSON(`${BASE}/api/resultado.json?loteria=${n.loteria}&concurso=${n.numero}`);
    const d = n.dados;
    const mesmo = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
    if (api.data !== n.data) erros.push(`data diverge da API (${api.data})`);
    for (const k of ['dezenas', 'dezenas2', 'acumulado', 'proximo_numero']) if (!mesmo(api[k], d[k])) erros.push(`dados.${k} diverge da API oficial — rode o coletor de novo`);
    const pr = (x) => (x ?? []).map((p) => `${p.descricao}|${p.ganhadores}|${Math.round(p.premio * 100)}`).join(';');
    if (pr(api.premiacoes) !== pr(d.premiacoes)) erros.push('dados.premiacoes diverge da API oficial (rateio pode ter sido atualizado) — atualize os dados');
    if (api.proximo_estimativa !== d.proximo_estimativa) erros.push('dados.proximo_estimativa diverge da API');
  } catch (e) { erros.push(`não foi possível conferir os dados na API: ${e.message}`); }

  // 4. números citados no texto precisam existir nos dados
  const d = n.dados;
  const sorteadas = new Set([...(d.dezenas ?? []), ...(d.dezenas2 ?? []), ...(d.dezenas_ordem ?? [])]);
  const completo = norm(`${n.titulo} ${n.linhaFina} ${plano}`);
  if (l.tipo !== 'colunas') for (const m of completo.matchAll(/\b\d{1,2}(?:\s*(?:[-–,]|\s e\s)\s*\d{1,2}){4,}\b/g)) {
    const fora = m[0].split(/\s*(?:[-–,]|\s e\s)\s*/).map(Number).filter((x) => !sorteadas.has(x));
    // listas de dezenas de outros contextos (ex.: mais atrasadas) são permitidas se vierem do contexto; avisa para revisão
    if (fora.length) avisos.push(`lista de números com dezenas que não saíram neste concurso: "${m[0]}" — confirme que é uma lista do contexto (atrasadas, mais sorteadas)`);
  }
  const valores = [...(d.premiacoes ?? []).map((p) => p.premio), d.proximo_estimativa, d.arrecadacao, d.acumulado_especial, l.preco].filter((v) => v != null && v > 0);
  const permitidos = new Set(valores.flatMap((v) => [norm(reais(v)), norm(reaisCurto(v)), norm(reaisCurto(v)).replace(/ milhões$/, v < 2e6 ? ' milhão' : ' milhões'), norm(reais(Math.round(v)))]).map((s) => s.replace(/,00$/, '')));
  for (const m of completo.matchAll(/R\$\s?\d(?:[\d.]*\d)?(?:,\d{1,2})?(?:\s(?:milhões|milhão|bilhões|bilhão|mil)\b)?/g)) {
    const v = norm(m[0]).replace(/^R\$(?=\d)/, 'R$ ').replace(/,00$/, '');
    if (!permitidos.has(v)) erros.push(`valor "${m[0]}" não confere com os dados oficiais (valores permitidos: ${[...permitidos].slice(0, 8).join(' | ')}…)`);
  }
  for (const m of completo.matchAll(/concurso (\d{2,5})/gi)) {
    const x = Number(m[1]);
    if (x > n.numero + 1) erros.push(`cita o concurso ${x}, que ainda não aconteceu`);
  }
  if (/garantid[oa]s?\s+(de\s+)?(ganhar|prêmio)|certeza de ganhar|vai sair no próximo|números? (certos?|que vão sair)/i.test(completo)) erros.push('promessa de ganho ou previsão de resultado (proibido)');

  // 5. originalidade: texto parecido demais com notícias anteriores
  const meu = shingles(n.html ?? '');
  for (const t of todas.filter((t) => t.arq !== arq && t.n.html && t.n.publicado).slice(-60)) {
    const s = jaccard(meu, shingles(t.n.html));
    if (s > 0.3) erros.push(`texto ${Math.round(s * 100)}% parecido com ${t.n.slug} — reescreva com outra abordagem (o Google penaliza conteúdo repetitivo)`);
  }

  // 6. vídeo
  if (n.video) {
    if (!/^[\w-]{11}$/.test(n.video.youtubeId ?? '') || !n.video.titulo) erros.push('video precisa de youtubeId (11 caracteres) e titulo, ou ser null');
    else { const ok = await videoExiste(n.video.youtubeId); if (ok === false) erros.push(`vídeo ${n.video.youtubeId} não existe no YouTube`); if (ok === null) avisos.push('não foi possível confirmar o vídeo no YouTube'); }
  }

  if (erros.length) { falhas++; console.log(`✗ ${arq}`); for (const e of erros) console.log(`   ERRO: ${e}`); }
  else console.log(`✓ ${arq} (${palavras} palavras)`);
  for (const a of avisos) console.log(`   aviso: ${a}`);

  if (!erros.length && publicar && !n.publicado) {
    const agora = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 19) + '-03:00';
    n.publicado = agora; n.atualizado = agora;
    await writeFile(arq, JSON.stringify(n, null, 2) + '\n');
    console.log(`   publicado em ${agora}`);
  }
}
if (falhas) { console.log(`\n${falhas} notícia(s) com erro. Corrija e rode de novo.`); process.exit(1); }
console.log('\nTudo certo.');
