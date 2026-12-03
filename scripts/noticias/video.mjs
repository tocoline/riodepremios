#!/usr/bin/env node
// Preenche o vídeo oficial do sorteio (canal da Caixa no YouTube) nas notícias que ainda estão sem vídeo.
//   npm run noticias:video [-- AAAA-MM-DD]   (padrão: notícias dos últimos 3 dias)
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { buscarVideo, videoExiste } from './comum.mjs';
const so = process.argv[2];
const limite = new Date(Date.now() - 3 * 864e5).toISOString().slice(0, 10);
const cache = {};
let n = 0;
for (const f of (await readdir('src/noticias')).filter((f) => f.endsWith('.json'))) {
  const arq = `src/noticias/${f}`, x = JSON.parse(await readFile(arq, 'utf8'));
  if (x.video || (so ? x.data !== so : x.data < limite)) continue;
  cache[x.data] ??= await buscarVideo(x.data);
  const v = cache[x.data];
  if (!v || (await videoExiste(v.youtubeId)) === false) { console.log(`– ${f}: vídeo de ${x.data} não encontrado`); continue; }
  x.video = v;
  if (x.publicado) x.atualizado = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 19) + '-03:00';
  await writeFile(arq, JSON.stringify(x, null, 2) + '\n'); n++;
  console.log(`✓ ${f}: ${v.titulo} (${v.youtubeId})`);
}
console.log(`${n} notícia(s) atualizada(s).`);
