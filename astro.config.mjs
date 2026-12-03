import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';

// Sitemaps são gerados pelo próprio site (src/pages/sitemap-*.xml.ts), com lastmod real.
export default defineConfig({
  site: 'https://www.riodepremios.com.br',
  output: 'static',
  trailingSlash: 'ignore', // a barra final é garantida pelo middleware (depois das regras do site antigo)
  // O _routes.json do Cloudflare aceita só 100 regras: as notícias (estáticas) entram com uma regra única
  adapter: cloudflare({ platformProxy: { enabled: true }, imageService: 'passthrough', routes: { extend: { exclude: [{ pattern: '/noticias/*' }, { pattern: '/guias/*' }, { pattern: '/mega-da-virada/palpites-por-signo/*' }] } } }),
  build: { inlineStylesheets: 'auto' },
});
