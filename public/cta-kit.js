/*!
 * Chamadas (CTAs) do Rio de Prêmios para a página de vendas do Kit Números da Sorte.
 * Mesma mecânica do portal Números Mega-Sena: barra do topo, item no menu, cards no conteúdo,
 * slide-in após rolar, reforço depois de conferir e pop-up de saída (só computador).
 * Carregado em todas as páginas por src/layouts/Base.astro.
 * Para desligar tudo de uma vez: mude ATIVO para false.
 */
(function () {
  'use strict';
  var ATIVO = true;
  if (!ATIVO || window.__rpkLoaded) return;
  window.__rpkLoaded = true;

  var URL_VENDAS = 'https://kit.numerosmegasena.com/';
  var PRECO = 'R$ 47';
  var FIM_APOSTAS = new Date('2026-12-31T22:00:00-03:00').getTime(); // apostas da Virada encerram
  var CAMPANHA = 'virada2026';
  var AVISO = '18+ · Loteria é jogo de azar: nenhum método garante prêmio.';

  var path = location.pathname;
  var antesDaVirada = Date.now() < FIM_APOSTAS;

  /* ---------- utilidades ---------- */
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function sess(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) { return null; } }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function el(html) { var d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  /* ---------- modalidade a partir da URL ---------- */
  var MODS = {
    'mega-sena': 'Mega-Sena', 'lotofacil': 'Lotofácil', 'quina': 'Quina', 'lotomania': 'Lotomania',
    'dupla-sena': 'Dupla Sena', 'timemania': 'Timemania', 'dia-de-sorte': 'Dia de Sorte',
    'super-sete': 'Super Sete', 'mais-milionaria': '+Milionária'
  };
  var slug = (path.match(/^\/([^/]+)/) || [])[1];
  var MOD = MODS[slug] || null;
  var sub = MOD ? path.replace(/^\/[^/]+\/?/, '') : '';

  /* ---------- tipo de página ---------- */
  function tipoPagina() {
    if (path === '/' || path === '/index.html') return 'home';
    // páginas institucionais e o título de capitalização Rio de Prêmios: sem chamadas
    if (/^\/(rio-de-premios|jogo-responsavel|politica-de-privacidade|termos|contato|sobre|autores|metodologia|404)/.test(path)) return 'off';
    if (/^\/mega-da-virada\/(conferir|seus-numeros)/.test(path)) return 'conferir';
    if (/^\/mega-da-virada\/(calculadora-de-bolao|bolao-)/.test(path)) return 'bolao';
    if (/^\/mega-da-virada\/(gerador|simulador)/.test(path)) return 'calculadoras';
    if (/^\/mega-da-virada\/estatisticas/.test(path)) return 'estatisticas';
    if (/^\/mega-da-virada/.test(path)) return 'virada';
    if (/^\/ferramentas\/conferidor/.test(path)) return 'conferir';
    if (/^\/ferramentas\/calculadora-de-bolao/.test(path)) return 'bolao';
    if (/^\/ferramentas/.test(path)) return 'calculadoras';
    if (/^\/estatisticas/.test(path)) return 'estatisticas';
    if (/^\/ganhadores/.test(path)) return 'historico';
    if (MOD) {
      if (sub === '' || /^concurso\//.test(sub)) return 'concurso';
      if (/^(conferir|meus-numeros-ja-sairam|acertei-)/.test(sub)) return 'conferir';
      if (/^(estatisticas|numeros-que-mais-saem|numeros-atrasados|dezenas)/.test(sub)) return 'estatisticas';
      if (/^(gerador|fechamento|com-)/.test(sub)) return 'calculadoras';
      if (/^(resultados|ganhadores)/.test(sub)) return 'historico';
      return 'loteria';
    }
    return 'outras';
  }
  var TIPO = tipoPagina();
  if (TIPO === 'off') return;

  function link(posicao) {
    return URL_VENDAS + '?utm_source=riodepremios&utm_medium=' + encodeURIComponent(posicao) +
      '&utm_campaign=' + CAMPANHA + '&utm_content=' + encodeURIComponent(TIPO);
  }
  function track(posicao) {
    try { if (window.gtag) window.gtag('event', 'cta_kit_click', { cta_posicao: posicao, cta_pagina: TIPO }); } catch (e) {}
  }
  function trackView(posicao) {
    try { if (window.gtag) window.gtag('event', 'cta_kit_view', { cta_posicao: posicao, cta_pagina: TIPO, non_interaction: true }); } catch (e) {}
  }

  /* ---------- textos (copy) por contexto ---------- */
  var COPY = {
    concurso: {
      tag: MOD ? '🍀 Para o próximo concurso da ' + MOD : '🍀 Para o próximo concurso',
      h: 'Não foi dessa vez? <em>Monte o próximo jogo com método.</em>',
      p: 'Quem escolhe números por data de aniversário fica preso entre 1 e 31 e, se ganhar, divide o prêmio com muito mais gente. O Kit mostra como montar jogos ' + (MOD ? 'da ' + MOD + ' ' : '') + 'mais equilibrados, com estatística e fechamentos.',
      b: 'Quero jogar com método'
    },
    resultados: {
      tag: '🎯 Antes de fazer sua próxima aposta',
      h: 'Resultado conferido. <em>E o seu próximo jogo?</em>',
      p: 'Estratégias para Mega-Sena, Lotofácil, Quina, Lotomania e outras modalidades, além de um gerador de apostas baseado em estatística. Tudo em um kit só.',
      b: 'Conhecer o Kit'
    },
    estatisticas: {
      tag: '📊 Estatística na prática',
      h: 'Você já viu os números. <em>Agora use na hora de apostar.</em>',
      p: 'Saber quais dezenas mais saem é só o começo. O Kit transforma frequência, atrasos e equilíbrio entre pares e ímpares em jogos prontos para apostar, sem fazer conta.',
      b: 'Transformar estatística em jogo'
    },
    conferir: {
      tag: '🔍 Depois de conferir',
      h: 'Não premiou desta vez? <em>Organize melhor o próximo jogo.</em>',
      p: 'Jogos com sequências, só números baixos ou datas repetem os padrões de milhões de pessoas: se saírem, o prêmio é dividido com muita gente. Aprenda a montar combinações mais equilibradas.',
      b: 'Quero montar jogos melhores'
    },
    bolao: {
      tag: '👥 Para quem joga em grupo',
      h: 'Bolão bem montado <em>cobre muito mais combinações.</em>',
      p: 'Com fechamentos, o mesmo dinheiro do grupo cobre mais combinações do que apostas soltas. O Kit traz os fechamentos e o passo a passo para organizar o bolão sem confusão.',
      b: 'Ver os fechamentos do Kit'
    },
    calculadoras: {
      tag: '🧮 Além da ferramenta',
      h: 'Você já sabe as probabilidades. <em>Agora organize melhor seus jogos.</em>',
      p: 'A probabilidade de cada jogo não muda, mas dá para aproveitar melhor cada real apostado: equilíbrio, cobertura e fechamentos explicados passo a passo.',
      b: 'Conhecer o método'
    },
    historico: {
      tag: '📚 O histórico a seu favor',
      h: 'Anos de sorteios analisados <em>em um só lugar.</em>',
      p: 'O Kit reúne a análise dos padrões de sorteio dos últimos 10 anos e um gerador que usa esses dados para montar suas combinações.',
      b: 'Quero o Kit'
    },
    loteria: {
      tag: MOD ? '🍀 Para quem joga ' + MOD : '🍀 Kit Números da Sorte',
      h: 'Pare de escolher no improviso. <em>Jogue com método.</em>',
      p: 'E-book, gerador de apostas e estratégias ' + (MOD ? 'para a ' + MOD + ' e ' : '') + 'para todas as loterias da Caixa. Acesso imediato, com garantia de 7 dias.',
      b: 'Conhecer o Kit'
    }
  };
  var VIRADA = {
    tag: '🎆 Especial Mega da Virada 2026',
    h: 'A Virada não acumula. <em>Chegue preparado.</em>',
    p: 'É o único concurso do ano em que o prêmio principal sempre sai. Monte seus jogos ou o bolão com estatística e fechamentos, e não no improviso da fila da lotérica.',
    b: 'Quero me preparar para a Virada'
  };
  var GERAL = {
    tag: '🍀 Kit Números da Sorte',
    h: 'Pare de escolher no improviso. <em>Jogue com método.</em>',
    p: 'E-book, gerador de apostas e estratégias para todas as loterias da Caixa. Acesso imediato, com garantia de 7 dias.',
    b: 'Conhecer o Kit'
  };
  function copyPara(tipo) {
    if (COPY[tipo]) return COPY[tipo];
    if (antesDaVirada) return VIRADA;
    return GERAL;
  }

  /* ---------- estilos (acompanham o tema claro/escuro do site) ---------- */
  var css = '' +
    '.rpk *{box-sizing:border-box}' +
    '.rpk{--rpk-f:#07201a;--rpk-f2:#0c3327;--rpk-g:#f2c14e;--rpk-t:#eef2fb;--rpk-m:#a9c2b8;font-family:var(--font,Inter,system-ui,sans-serif)}' +
    '.rpk-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;background:linear-gradient(180deg,#ffd979,#f2b33d);color:#2a1700!important;font-weight:800;text-decoration:none!important;padding:15px 26px;border-radius:12px;font-size:16px;line-height:1.2;box-shadow:0 8px 24px -6px rgba(242,179,61,.7);transition:transform .2s,box-shadow .2s;position:relative;overflow:hidden;text-align:center}' +
    '.rpk-btn:hover{transform:translateY(-2px);box-shadow:0 14px 30px -6px rgba(242,179,61,.85)}' +
    '.rpk-btn::after{content:"";position:absolute;top:0;left:-120%;width:50%;height:100%;background:linear-gradient(110deg,transparent,rgba(255,255,255,.6),transparent);animation:rpkShine 3.4s infinite}' +
    '@keyframes rpkShine{0%{left:-120%}55%,100%{left:140%}}' +
    '.rpk-x{position:absolute;top:8px;right:10px;background:none;border:0;color:inherit;opacity:.6;font-size:22px;line-height:1;cursor:pointer;padding:4px}' +
    '.rpk-x:hover{opacity:1}' +
    '.rpk-aviso{font-size:11.5px;color:var(--rpk-m);opacity:.85;margin-top:8px}' +
    /* barra do topo */
    '.rpk-top{position:relative;background:linear-gradient(90deg,#07201a,#0f4a35 50%,#07201a);color:#fff;text-align:center;font-size:14px;padding:10px 44px;line-height:1.4}' +
    '.rpk-top a{color:var(--rpk-g)!important;font-weight:800;text-decoration:underline;text-underline-offset:3px}' +
    '.rpk-top b{color:var(--rpk-g);font-variant-numeric:tabular-nums}' +
    /* card no meio do conteúdo */
    '.rpk-card{position:relative;margin:2rem auto;max-width:var(--max,1200px);border-radius:20px;overflow:hidden;background:radial-gradient(600px 300px at 100% 0%,rgba(242,193,78,.22),transparent 60%),linear-gradient(135deg,var(--rpk-f),var(--rpk-f2));color:var(--rpk-t);padding:clamp(22px,4vw,36px);display:grid;grid-template-columns:1fr auto;gap:24px;align-items:center;box-shadow:0 20px 50px -24px rgba(7,32,26,.7);border:1px solid rgba(47,220,152,.18)}' +
    '.wrap .rpk-card,.narrow .rpk-card{max-width:none}' +
    '.rpk-card .rpk-tag{display:inline-block;font-size:12px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--rpk-g);background:rgba(242,193,78,.12);border:1px solid rgba(242,193,78,.3);padding:5px 11px;border-radius:999px;margin-bottom:12px}' +
    '.rpk-card h3{margin:0 0 8px;font-family:var(--display,inherit);font-size:clamp(20px,2.6vw,27px);line-height:1.2;color:#fff;font-weight:800}' +
    '.rpk-card h3 em{font-style:normal;color:var(--rpk-g)}' +
    '.rpk-card p{margin:0;color:#c6d8cf;font-size:15.5px;line-height:1.55;max-width:620px}' +
    '.rpk-card .rpk-side{text-align:center}' +
    '.rpk-card .rpk-price{font-size:13px;color:#c6d8cf;margin-top:10px}' +
    '.rpk-card .rpk-price b{color:#fff;font-size:15px}' +
    '.rpk-balls{position:absolute;right:-18px;bottom:-18px;display:flex;gap:6px;opacity:.13;pointer-events:none}' +
    '.rpk-balls i{width:46px;height:46px;border-radius:50%;background:#fff}' +
    '.rpk-card.rpk-mini{padding:20px 24px}' +
    '.rpk-card.rpk-mini p{display:none}' +
    /* slide-in */
    '.rpk-slide{position:fixed;right:20px;bottom:20px;z-index:9998;width:340px;max-width:calc(100vw - 32px);background:linear-gradient(135deg,var(--rpk-f),var(--rpk-f2));color:var(--rpk-t);border-radius:18px;padding:22px 22px 20px;box-shadow:0 24px 60px -12px rgba(0,0,0,.45);border:1px solid rgba(47,220,152,.18);transform:translateY(130%);transition:transform .45s cubic-bezier(.2,.9,.3,1.2)}' +
    '.rpk-slide.on{transform:none}' +
    '.rpk-slide h4{margin:0 26px 6px 0;font-size:18px;line-height:1.25;color:#fff}' +
    '.rpk-slide h4 em{font-style:normal;color:var(--rpk-g)}' +
    '.rpk-slide p{margin:0 0 14px;font-size:14px;color:#c6d8cf;line-height:1.5}' +
    '.rpk-slide .rpk-btn{width:100%}' +
    '.rpk-cd{display:flex;gap:6px;margin:0 0 14px}' +
    '.rpk-cd span{flex:1;background:rgba(255,255,255,.08);border-radius:10px;padding:6px 0;text-align:center;font-size:10px;text-transform:uppercase;letter-spacing:.06em;color:#a9c2b8}' +
    '.rpk-cd span b{display:block;font-size:20px;color:var(--rpk-g);letter-spacing:0;font-variant-numeric:tabular-nums}' +
    /* pop-up de saída */
    '.rpk-ov{position:fixed;inset:0;z-index:9999;background:rgba(3,10,8,.72);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:16px;opacity:0;transition:opacity .3s}' +
    '.rpk-ov.on{opacity:1}' +
    '.rpk-modal{position:relative;max-width:520px;width:100%;background:radial-gradient(500px 260px at 50% 0%,rgba(242,193,78,.25),transparent 70%),linear-gradient(160deg,var(--rpk-f),#04140f);color:var(--rpk-t);border-radius:24px;padding:38px 30px 30px;text-align:center;box-shadow:0 40px 80px -20px rgba(0,0,0,.6);border:1px solid rgba(242,193,78,.25)}' +
    '.rpk-modal h4{margin:6px 0 10px;font-family:var(--display,inherit);font-size:clamp(22px,4vw,30px);line-height:1.15;color:#fff}' +
    '.rpk-modal h4 em{font-style:normal;color:var(--rpk-g)}' +
    '.rpk-modal p{margin:0 0 20px;color:#c6d8cf;font-size:15.5px;line-height:1.55}' +
    '.rpk-modal .rpk-btn{width:100%;font-size:17px;padding:17px}' +
    '.rpk-modal .rpk-no{display:block;margin:14px auto 0;background:none;border:0;color:#8fae9f;font-size:13px;text-decoration:underline;cursor:pointer}' +
    '.rpk-modal .rpk-emo{font-size:44px;line-height:1}' +
    '.rpk-menu-top{font-size:13.5px;line-height:1.2;margin-right:6px;align-self:center}' +
    '@media (max-width:1199px){.rpk-menu-top{display:none}}' +
    '.rpk-menu{background:linear-gradient(180deg,#ffd979,#f2b33d);color:#2a1700!important;font-weight:800;border-radius:999px;padding:6px 14px!important;text-decoration:none;white-space:nowrap}' +
    '@media (max-width:700px){' +
      '.rpk-card{grid-template-columns:1fr;text-align:left}' +
      '.rpk-card .rpk-side{text-align:left}' +
      '.rpk-card .rpk-btn{width:100%}' +
      '.rpk-slide{left:0;right:0;bottom:0;width:auto;max-width:none;border-radius:18px 18px 0 0;padding:16px 16px 14px}' +
      '.rpk-slide p,.rpk-slide .rpk-cd{display:none}' +
      '.rpk-slide h4{font-size:16px}' +
      '.rpk-top{font-size:13px;padding:9px 38px}' +
    '}' +
    '@media (prefers-reduced-motion:reduce){.rpk *,.rpk{animation:none!important;transition:none!important}}';
  var st = document.createElement('style');
  st.id = 'rpk-css';
  st.textContent = css;
  document.head.appendChild(st);

  /* ---------- contagem regressiva ---------- */
  var timers = [];
  function falta() {
    var d = Math.max(0, FIM_APOSTAS - Date.now());
    return { d: Math.floor(d / 864e5), h: Math.floor(d % 864e5 / 36e5), m: Math.floor(d % 36e5 / 6e4), s: Math.floor(d % 6e4 / 1e3), total: d };
  }
  setInterval(function () { var f = falta(); timers.forEach(function (fn) { fn(f); }); }, 1000);

  /* ---------- 1. barra do topo ---------- */
  function barraTopo() {
    var hoje = new Date().toISOString().slice(0, 10);
    if (store('rpk_top_x') === hoje) return;
    var pos = 'barra_topo';
    var html = antesDaVirada
      ? '<div class="rpk rpk-top" role="region" aria-label="Oferta">⏳ Apostas da Mega da Virada encerram em <b data-rpk-cd>--</b> · <a href="' + link(pos) + '">Monte seus jogos com método por ' + PRECO + ' →</a><button class="rpk-x" aria-label="Fechar">×</button></div>'
      : '<div class="rpk rpk-top" role="region" aria-label="Oferta">🍀 Estratégias para todas as loterias da Caixa · <a href="' + link(pos) + '">Conheça o Kit por ' + PRECO + ' →</a><button class="rpk-x" aria-label="Fechar">×</button></div>';
    var bar = el(html);
    document.body.insertBefore(bar, document.body.firstChild);
    var cd = $('[data-rpk-cd]', bar);
    if (cd) timers.push(function (f) { cd.textContent = f.d + 'd ' + pad(f.h) + 'h ' + pad(f.m) + 'm ' + pad(f.s) + 's'; });
    $('a', bar).addEventListener('click', function () { track(pos); });
    $('.rpk-x', bar).addEventListener('click', function () { bar.remove(); store('rpk_top_x', hoje); });
  }

  /* ---------- 2. cards no meio do conteúdo ---------- */
  function card(c, pos, mini) {
    var n = el(
      '<aside class="rpk rpk-card' + (mini ? ' rpk-mini' : '') + '" aria-label="Kit Números da Sorte">' +
        '<div class="rpk-balls" aria-hidden="true"><i></i><i></i><i></i></div>' +
        '<div><span class="rpk-tag">' + c.tag + '</span><h3>' + c.h + '</h3><p>' + c.p + '</p></div>' +
        '<div class="rpk-side"><a class="rpk-btn" href="' + link(pos) + '" rel="sponsored">' + c.b + ' →</a>' +
        '<div class="rpk-price">Acesso imediato por <b>' + PRECO + '</b> · garantia de 7 dias</div>' +
        '<div class="rpk-aviso">' + AVISO + '</div></div>' +
      '</aside>');
    $('a', n).addEventListener('click', function () { track(pos); });
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { trackView(pos); io.disconnect(); } }); }, { threshold: .5 });
      io.observe(n);
    }
    return n;
  }
  // no nível do <main>, o card vai dentro de um .wrap (mesmas margens laterais do conteúdo)
  function emWrap(pai, node) {
    if (pai && pai.id === 'conteudo') { var w = document.createElement('div'); w.className = 'wrap rpk-wrap'; w.appendChild(node); return w; }
    return node;
  }
  function depois(alvo, node) { if (alvo && alvo.parentNode) { alvo.parentNode.insertBefore(emWrap(alvo.parentNode, node), alvo.nextSibling); return true; } return false; }
  function antes(alvo, node) { if (alvo && alvo.parentNode) { alvo.parentNode.insertBefore(emWrap(alvo.parentNode, node), alvo); return true; } return false; }
  // bloco de nível superior do <main> que contém o elemento (para o card ocupar a largura do conteúdo)
  function blocoDe(elm) {
    var main = $('#conteudo');
    if (!elm || !main) return null;
    while (elm.parentNode && elm.parentNode !== main) elm = elm.parentNode;
    return elm.parentNode === main ? elm : null;
  }
  // dentro do .wrap da seção, logo depois do elemento
  function depoisNoWrap(elm, node) {
    if (!elm) return false;
    var w = elm.closest('.wrap, .narrow');
    if (w) { var x = elm; while (x.parentNode && x.parentNode !== w) x = x.parentNode; return depois(x, node); }
    return depois(blocoDe(elm), node);
  }

  function cardsInline() {
    var main = $('#conteudo');
    if (!main) return;
    var c = copyPara(TIPO);
    var ok = false;
    var faq = $('.faq-sec');
    switch (TIPO) {
      case 'home':
        // depois do bloco de resultados (2ª seção) e um mini antes do FAQ
        var secs = $$(':scope > section, :scope > div.section', main);
        ok = depois(secs[1] || secs[0], card(antesDaVirada ? VIRADA : GERAL, 'home_apos_resultados'));
        if (faq) antes(blocoDe(faq) || faq, card(GERAL, 'home_antes_faq', true));
        break;
      case 'concurso':
        ok = depois(blocoDe($('.rc')), card(c, 'concurso_apos_resultado'));
        if (faq) antes(blocoDe(faq) || faq, card(antesDaVirada ? VIRADA : GERAL, 'concurso_final', true));
        break;
      case 'conferir':
      case 'bolao':
      case 'calculadoras':
        ok = depoisNoWrap($('.tool-ui'), card(c, TIPO + '_apos_ferramenta'));
        break;
      case 'estatisticas':
      case 'historico':
        var blocos = $$(':scope > section', main);
        ok = depois(blocos[1] || blocos[0], card(c, TIPO + '_meio'));
        break;
    }
    if (!ok) {
      // páginas genéricas: depois do 2º bloco de conteúdo, ou antes do FAQ, ou no fim
      var bl = $$(':scope > section, :scope > article, :scope > div.wrap:not(.phero)', main);
      var alvo = bl[1] || bl[0];
      if (!depois(alvo, card(c, TIPO + '_inline'))) {
        if (!(faq && antes(blocoDe(faq) || faq, card(c, TIPO + '_inline')))) main.appendChild(emWrap(main, card(c, TIPO + '_inline')));
      }
    }
  }

  /* ---------- 3. conferidor: reforço depois que a pessoa confere ---------- */
  function ganchoConferir() {
    $$('.conferidor [data-conf], .tool-ui [data-conf]').forEach(function (bt) {
      bt.addEventListener('click', function () { setTimeout(function () { abrirSlide('conferir_pos_check', COPY.conferir, true); }, 1800); });
    });
  }

  /* ---------- 4. slide-in após rolar a página ---------- */
  var slideAberto = false;
  function abrirSlide(pos, c, forcar) {
    if (slideAberto) return;
    if (!forcar && (sess('rpk_slide') || store('rpk_slide_x') > Date.now())) return;
    if (forcar && store('rpk_slide_x') > Date.now()) return;
    slideAberto = true;
    sess('rpk_slide', '1');
    var cdHtml = antesDaVirada
      ? '<div class="rpk-cd"><span><b data-d>--</b>dias</span><span><b data-h>--</b>horas</span><span><b data-m>--</b>min</span><span><b data-s>--</b>seg</span></div>'
      : '';
    var s = el(
      '<div class="rpk rpk-slide" role="dialog" aria-label="Oferta do Kit">' +
        '<button class="rpk-x" aria-label="Fechar">×</button>' +
        '<h4>' + c.h + '</h4><p>' + c.p + '</p>' + cdHtml +
        '<a class="rpk-btn" href="' + link(pos) + '" rel="sponsored">' + c.b + ' · ' + PRECO + '</a>' +
        '<div class="rpk-aviso">' + AVISO + '</div>' +
      '</div>');
    document.body.appendChild(s);
    requestAnimationFrame(function () { requestAnimationFrame(function () { s.classList.add('on'); }); });
    trackView(pos);
    if (cdHtml) timers.push(function (f) {
      $('[data-d]', s).textContent = pad(f.d); $('[data-h]', s).textContent = pad(f.h);
      $('[data-m]', s).textContent = pad(f.m); $('[data-s]', s).textContent = pad(f.s);
    });
    $('a', s).addEventListener('click', function () { track(pos); });
    $('.rpk-x', s).addEventListener('click', function () {
      s.classList.remove('on');
      store('rpk_slide_x', String(Date.now() + 2 * 864e5)); // some por 2 dias
      setTimeout(function () { s.remove(); }, 500);
    });
  }
  function slidePorRolagem() {
    function onScroll() {
      var h = document.documentElement;
      var pct = (h.scrollTop || document.body.scrollTop) / Math.max(1, h.scrollHeight - h.clientHeight);
      if (pct > 0.45) {
        window.removeEventListener('scroll', onScroll);
        abrirSlide('slide_rolagem', antesDaVirada ? VIRADA : copyPara(TIPO));
      }
    }
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  /* ---------- 5. pop-up de intenção de saída (só computador) ---------- */
  function popupSaida() {
    if (!window.matchMedia || !window.matchMedia('(pointer:fine)').matches) return;
    if (store('rpk_exit') > Date.now()) return;
    var armado = false;
    setTimeout(function () { armado = true; }, 8000); // só depois de 8s na página
    function onOut(e) {
      if (!armado || e.clientY > 10 || e.relatedTarget) return;
      document.removeEventListener('mouseout', onOut);
      store('rpk_exit', String(Date.now() + 3 * 864e5)); // no máximo 1 vez a cada 3 dias
      var pos = 'popup_saida';
      var h = antesDaVirada ? 'Antes de sair: <em>a Virada não espera.</em>' : 'Antes de sair: <em>jogue com método.</em>';
      var p = antesDaVirada
        ? 'Milhões de pessoas vão jogar as mesmas datas de aniversário de sempre. Chegue com jogos montados com estatística, fechamentos para o bolão e estratégias para todas as loterias.'
        : 'Estatística, fechamentos e um gerador de apostas para Mega-Sena, Lotofácil, Quina e outras modalidades.';
      var ov = el(
        '<div class="rpk rpk-ov" role="dialog" aria-modal="true" aria-label="Oferta do Kit">' +
          '<div class="rpk-modal"><button class="rpk-x" aria-label="Fechar">×</button>' +
            '<div class="rpk-emo">🍀</div><h4>' + h + '</h4><p>' + p + '</p>' +
            '<a class="rpk-btn" href="' + link(pos) + '" rel="sponsored">Quero o Kit por ' + PRECO + ' →</a>' +
            '<div class="rpk-aviso">' + AVISO + '</div>' +
            '<button class="rpk-no">Agora não</button>' +
          '</div></div>');
      document.body.appendChild(ov);
      requestAnimationFrame(function () { ov.classList.add('on'); });
      trackView(pos);
      function fechar() { ov.classList.remove('on'); setTimeout(function () { ov.remove(); }, 300); }
      $('a', ov).addEventListener('click', function () { track(pos); });
      $('.rpk-x', ov).addEventListener('click', fechar);
      $('.rpk-no', ov).addEventListener('click', fechar);
      ov.addEventListener('click', function (e) { if (e.target === ov) fechar(); });
      document.addEventListener('keydown', function esc(e) { if (e.key === 'Escape') { fechar(); document.removeEventListener('keydown', esc); } });
    }
    document.addEventListener('mouseout', onOut);
  }

  /* ---------- 6. item "Kit" destacado no menu (computador e celular) ---------- */
  function itemMenu() {
    if ($('.rpk-menu')) return;
    var pos = 'menu';
    var act = $('header .hdr-act');
    if (act) {
      var a = document.createElement('a');
      a.className = 'rpk-menu rpk-menu-top';
      a.href = link(pos); a.rel = 'sponsored';
      a.textContent = '🍀 Kit ' + PRECO;
      a.addEventListener('click', function () { track(pos); });
      act.insertBefore(a, act.firstChild);
    }
    var mnav = $('#mnav .wrap');
    if (mnav) {
      var m = document.createElement('a');
      m.className = 'rpk-menu';
      m.href = link('menu_celular'); m.rel = 'sponsored';
      m.style.cssText = 'display:block;text-align:center;margin:0 0 10px';
      m.textContent = '🍀 Kit Números da Sorte · ' + PRECO;
      m.addEventListener('click', function () { track('menu_celular'); });
      mnav.insertBefore(m, mnav.firstChild);
    }
  }

  /* ---------- iniciar ---------- */
  function init() {
    barraTopo();
    itemMenu();
    cardsInline();
    ganchoConferir();
    slidePorRolagem();
    popupSaida();
    var f = falta(); timers.forEach(function (fn) { fn(f); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
