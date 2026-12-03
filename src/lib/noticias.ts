// Notícias dos concursos do dia, escritas pelo agente de conteúdo (veja scripts/noticias/INSTRUCOES.md).
// Cada notícia é um arquivo JSON em src/noticias/. Os números (dezenas, prêmios, ganhadores) ficam em `dados`,
// copiados da API oficial pelo script de coleta e conferidos pelo validador: o texto nunca é a fonte dos números.
import { POR_SLUG, type Loteria } from './loterias';

export interface Premiacao { faixa: number; descricao: string; ganhadores: number; premio: number }
export interface DadosConcurso {
  dezenas: number[]; dezenas_ordem: number[] | null; dezenas2: number[] | null;
  extra: { time?: string; mes?: string; trevos?: number[] } | null;
  premiacoes: Premiacao[]; acumulado: boolean; arrecadacao: number | null;
  proximo_numero: number | null; proximo_data: string | null; proximo_estimativa: number | null;
  acumulado_especial: number | null; local: string | null;
  cidades_ganhadoras: { cidade: string; uf: string; ganhadores: number }[] | null; especial: boolean;
}
export interface Fato { rotulo: string; valor: string }
export interface Noticia {
  slug: string; loteria: string; numero: number; data: string;
  publicado: string; atualizado: string;
  titulo: string; linhaFina: string; html: string; tags: string[];
  imagemAlt: string;
  video: { youtubeId: string; titulo: string; publicado?: string } | null;
  dados: DadosConcurso;
  fatos: Fato[];
}

const arquivos = import.meta.glob<Noticia>('../noticias/*.json', { eager: true, import: 'default' });

/** Notícias publicadas (com texto e data de publicação), da mais nova para a mais antiga. */
export const NOTICIAS: Noticia[] = Object.values(arquivos)
  .filter((n) => n.publicado && n.titulo && n.html)
  .sort((a, b) => b.publicado.localeCompare(a.publicado) || a.slug.localeCompare(b.slug));

export const loteriaDe = (n: Noticia): Loteria => POR_SLUG[n.loteria];
export const urlNoticia = (n: Noticia) => `/noticias/${n.slug}/`;
export const imagemNoticia = (n: Noticia) => `/imagem-concurso.png?l=${n.loteria}&n=${n.numero}&r=1`;

/** Notícia de um concurso (para o link na página do concurso). */
export function noticiaDoConcurso(slug: string, numero: number) {
  return NOTICIAS.find((n) => n.loteria === slug && n.numero === numero) ?? null;
}

/** Outras notícias: primeiro as do mesmo dia, depois as mais recentes da mesma loteria. */
export function relacionadas(n: Noticia, limite = 6) {
  const mesmoDia = NOTICIAS.filter((x) => x.slug !== n.slug && x.data === n.data);
  const mesma = NOTICIAS.filter((x) => x.slug !== n.slug && x.loteria === n.loteria && x.data !== n.data);
  return [...mesmoDia, ...mesma].slice(0, limite);
}
