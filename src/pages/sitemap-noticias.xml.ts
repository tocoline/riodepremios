// Sitemap do Google Notícias: só as notícias dos últimos 2 dias (regra do Google), gerado a cada publicação.
import type { APIRoute } from 'astro';
import { NOTICIAS, urlNoticia } from '../lib/noticias';
import { SITE } from '../lib/site';
export const prerender = true;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const GET: APIRoute = () => {
  const limite = Date.now() - 2 * 864e5;
  const itens = NOTICIAS.filter((n) => Date.parse(n.publicado) >= limite).slice(0, 1000);
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${itens.map((n) => `<url><loc>${SITE.url}${urlNoticia(n)}</loc><news:news><news:publication><news:name>${esc(SITE.nome)}</news:name><news:language>pt</news:language></news:publication><news:publication_date>${n.publicado}</news:publication_date><news:title>${esc(n.titulo)}</news:title></news:news></url>`).join('\n')}
</urlset>`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
