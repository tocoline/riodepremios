# Agente de notícias do Rio de Prêmios

Manual do agente que publica, todo dia, uma notícia por concurso sorteado. A tarefa agendada aponta para este arquivo.

## Rotina (siga na ordem)

1. **Atualize o repositório** na branch `main` (`git pull`). Rode `npm install` se `node_modules` não existir.
2. **Colete os concursos do dia**: `npm run noticias:coletar` (ou passe a data: `npm run noticias:coletar -- AAAA-MM-DD`).
   - O script cria um rascunho por concurso em `src/noticias/<loteria>-<numero>.json` e a análise completa em `.noticias/contexto-<loteria>-<numero>.json`.
   - Se uma loteria aparecer como "ainda não coletado", espere 15 minutos e rode de novo, no máximo 3 vezes. Depois publique o que estiver pronto.
3. **Escreva cada notícia** preenchendo no rascunho: `titulo`, `linhaFina`, `html`, `tags` e, se quiser, um sufixo no `slug`.
   - Use **apenas** os números do arquivo de contexto e do campo `dados`. Nunca calcule, arredonde de outro jeito nem invente valores.
   - **Não altere** `dados`, `fatos`, `numero`, `data` nem `loteria`.
   - `video`: o coletor procura a transmissão do dia no canal oficial da Caixa no YouTube (@caixa). Se veio `null` porque o vídeo ainda não estava no canal, rode `npm run noticias:video` mais tarde para preencher. Nunca invente um ID do YouTube.
4. **Valide e carimbe**: `npm run noticias:validar -- --publicar`. Corrija todos os ERROS e rode de novo até passar. Leia os avisos.
5. **Confira o build**: `npm run build`. Se falhar, corrija. Não publique com o build quebrado.
6. **Publique**: faça commit de `src/noticias/` com a mensagem `Notícias dos concursos de DD/MM/AAAA` e dê push na `main`. O Cloudflare Pages publica sozinho.
7. **Relate** em poucas linhas: quais notícias saíram, os links (`https://www.riodepremios.com.br/noticias/<slug>/`) e qualquer problema.

Use sempre os comandos `npm run noticias:*`: eles ativam o proxy de rede do ambiente para o Node.

## Como escrever (padrão Google Notícias)

**Formato de notícia, não de página de resultado.** Cada texto precisa trazer um fato novo e um ângulo próprio.

- **Título** (40 a 110 caracteres): cite a loteria, o número do concurso e **o fato principal**. Exemplos:
  - "Mega-Sena 3093 acumula de novo e prêmio vai a R$ 96 milhões na quinta"
  - "Lotofácil 3844: aposta feita pela internet leva sozinha R$ 1,5 milhão"
  - "Quina 7176 acumula pela 4ª vez seguida; veja as dezenas e o próximo prêmio"
  - Varie a estrutura. Não comece todos os títulos com "Resultado da…".
- **Linha fina** (80 a 200 caracteres): complete o título com as dezenas ou o segundo fato mais importante.
- **Lide** (1º parágrafo): responda o quê, quando, onde e quanto. Dezenas sorteadas, se teve ganhador e quanto levou, ou que acumulou e para quanto vai.
- **Corpo** (350 a 900 palavras), com intertítulos `<h2>`. Escolha 3 ou 4 destas seções, conforme o que for notícia no dia:
  - Onde saiu o prêmio (cidades, canal eletrônico), quantos ganhadores e valores por faixa.
  - Sequência de acúmulos e quando a faixa principal saiu pela última vez.
  - O que chamou atenção nas dezenas: repetidas do concurso anterior, dezena que voltou após longo atraso, pares e ímpares, sequências.
  - Contexto histórico: posição das dezenas no ranking das mais sorteadas, as mais atrasadas agora.
  - Próximo concurso: data, prêmio estimado, até que horas apostar (em geral até as 19h, horário de Brasília) e preço da aposta mínima.
  - Concurso especial acumulado (Mega da Virada, Lotofácil da Independência, Quina de São João, Dupla de Páscoa), quando houver valor.
- **Links internos**: link para a página do concurso, para conferir a aposta e para o próximo concurso (estão em `links` no contexto). Links externos só para o site da Caixa.
- **HTML permitido**: `p, h2, h3, ul, ol, li, strong, em, a, blockquote, table` (tabela dentro de `<div class="table-wrap">`). Sem `h1`, imagens, iframes ou estilos: imagem, vídeo, resultado, tabela de prêmios e raio-x já entram automaticamente na página.
- **Tags**: 3 a 6, como `Mega-Sena`, `Mega-Sena 3093`, `resultado Mega-Sena`, `prêmio acumulado`.

## Regras obrigatórias

- **Exatidão acima de tudo.** Todo número precisa estar no contexto. O validador recusa valores em reais que não estejam nos dados.
- **Nada de previsão nem promessa.** Não diga que um número "vai sair", que existe "estratégia garantida" nem que estatística aumenta a chance. Ao falar de atrasos e frequência, deixe claro que os sorteios são independentes.
- **Originalidade.** Cada notícia precisa ser diferente das anteriores. O validador recusa textos mais de 30% parecidos com notícias já publicadas. Não reaproveite parágrafos-modelo: escreva a partir dos fatos do dia.
- **Tom**: jornalístico, claro, em português do Brasil, frases curtas, sem exageros ("incrível", "imperdível") nem clickbait. Escreva "R$ 96 milhões", "concurso 3093", datas como "quinta-feira (3)".
- **Jogo responsável**: quando falar de apostar no próximo concurso, um lembrete curto e natural de que é preciso jogar com moderação.
- Se algum dado parecer errado (por exemplo, prêmio zerado com ganhadores), **não publique aquela notícia** e relate o problema.
