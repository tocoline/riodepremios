import type { APIRoute } from 'astro';
import { getDB, dbFalhou } from '../lib/db';
import { indisponivel } from '../lib/cache';
import { paginas, concursos, semFuturo } from '../lib/sitemap';
import { SITE } from '../lib/site';
export const prerender = false;
export const GET: APIRoute = async ({ locals }) => {
  const db = getDB(locals);
  const [p, c] = await Promise.all([paginas(db), concursos(db)]);
  if (dbFalhou(db)) return indisponivel();
  const maior = (u: { lastmod: string }[]) => u.map((x) => semFuturo(x.lastmod)).sort().at(-1);
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n<sitemap><loc>${SITE.url}/sitemap-0.xml</loc><lastmod>${maior(p)}</lastmod></sitemap>\n<sitemap><loc>${SITE.url}/sitemap-concursos.xml</loc><lastmod>${maior(c)}</lastmod></sitemap>\n<sitemap><loc>${SITE.url}/sitemap-noticias.xml</loc></sitemap>\n</sitemapindex>`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600, s-maxage=21600' } });
};
