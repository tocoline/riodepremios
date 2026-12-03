// Pós-build: o Cloudflare Pages recusa o deploy se o _routes.json tiver regras sobrepostas
// (ex.: "/guias/*" e "/guias/como-fazer-bolao"). Remove as regras já cobertas por um curinga.
import { readFile, writeFile } from 'node:fs/promises';

export async function limparRotas(arq = 'dist/_routes.json') {
const r = JSON.parse(await readFile(arq, 'utf8'));
const limpar = (lista) => {
  const curingas = lista.filter((e) => e.endsWith('/*')).map((e) => e.slice(0, -1));
  return lista.filter((e) => !curingas.some((p) => e !== p + '*' && (e + '/').startsWith(p)));
};
const antes = r.include.length + r.exclude.length;
r.include = limpar(r.include); r.exclude = limpar(r.exclude);
const depois = r.include.length + r.exclude.length;
if (depois > 100) throw new Error(`_routes.json com ${depois} regras (limite do Cloudflare: 100)`);
await writeFile(arq, JSON.stringify(r, null, 2));
console.log(`_routes.json: ${antes} → ${depois} regras`);
}
