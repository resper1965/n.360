# UX PR-02: estados vazio, erro e carregando (UX-T04, UX-T05)

**Meta:** um contrato só para os três estados, no componente e no roteador, em vez de editar 90 telas. Só frontend.

**Contrato (DS 2.5):**
- Vazio e erro: título em `h2` (sob o `h1` do cabeçalho; `h3` saltava nível).
- Erro: sempre "Tentar de novo" (menos no 403), com código curto (`Código 500 · abcdef12`: status e início do `request_id` do corpo do erro). Nunca a mensagem nem o corpo do servidor.
- Carregando: skeleton (`renderCarregando`, reaproveita `.pn-esq` do Painel), `role="status"`, texto "Carregando X…", sem spinner. `.loading` (markup antigo, 15 arquivos) vira skeleton só por CSS.
- Roteador (`render()` em `router.js`): ao trocar de tela mostra o skeleton; exceção da view (síncrona ou Promise rejeitada) vira `falhaDeCarga`. Refazer a mesma tela não apaga nada (sem piscar, sem perder foco), exceto se a tela mostra erro (aí volta ao skeleton).

## Tarefa 1: componente e CSS (`ui.js`, `style.css`)
1. Teste que falha: `ui.test.js` "contrato dos estados (C2)": `h2` e nenhum `h3`; erro sempre com botão; código curto escapado; `renderCarregando`; CSS sem `spin` nem `.empty-state h3`.
2. `renderEmptyState`/`renderErrorState` emitem `h2`; `codigoDoErro(erro)`; `renderCarregando(o)`.
3. CSS: `h3`→`h2` nos seletores, `.error-codigo`, `.carregando`, `.loading::after` skeleton (sem `@keyframes spin`, reduz movimento = estático). Sem cor fixa (tokens).
4. Ajustar os testes que consultam `h3` de estado: `ui.test.js`, `erro-de-carga.test.js`, `painel-view.test.js`, `produto.test.js`. (Os `h3` de `ot-*`, `bancada-*`, `atividade-*` são títulos próprios das views; ficam.)
5. `titular.js` passa o erro ao estado (código).

## Tarefa 2: ponto único no roteador (`router.js`)
1. Teste que falha: `estados-router.test.js` (skeleton ao trocar, mesma tela não apaga, "Tentar de novo" volta ao skeleton, exceção assíncrona e síncrona viram erro com código, erro tardio de tela que saiu não escreve).
2. `render()` guarda a tela desenhada e um contador; `desenharTela` devolve o que a view devolve; nome de tela sem view limpa o skeleton.

## Tarefa 3: todas as telas do router com a API em 500
1. Teste que falha: `estados-telas.test.js` percorre cada `S.view === '...'` do `router.js` (lidas do fonte), API dublada em 500: termina sem skeleton, sem branco, em `.error-state` com "Tentar de novo" (ou vazio com ação, para "sem projeto").
2. Corrigir as que mentiam: Propostas e Catálogo (vazio + toast), Mapa de risco, Pedidos (`e.message` na tela), Segurança do projeto, Organizações, SoA (código `req` inventado com `Math.random`) passam a `falhaDeCarga`/`renderErrorState`.
3. Isentas, com motivo no teste: `ai-chat` (pergunta, sem carga) e `conectar-agente` (instrução estática).

## Verificação
`npx vitest run --maxWorkers=2` (frontend inteiro), `git fetch origin main && git merge origin/main`, CHANGELOG, push.

## Revisão (correções no mesmo PR)
- Skeleton em modal: `.modal` tem o fundo das barras; nele as barras usam `color-mix(--text-dim 28%, --surface-2)` (conferido em PNG, claro e escuro). Impressão esconde o skeleton.
- 403: `titular` (abas pedidos e incidentes), Configurações e Config comercial passam o erro; Catálogo, Organizações, Propostas, Configurações e Config comercial usam o texto sem "neste projeto" (`escopo: 'org'`). O teste percorre as telas também com 403.
- Um só aviso no skeleton: `role="status"` com o texto, sem `aria-busy`. "Tentar de novo" leva o foco ao `#content`. Nome de tela sem view mostra erro com saída (antes, a tela anterior ficava).
- Teste "sem projeto" exige o seletor de projeto; vazios legítimos com saída (fichas sem id, controles sem catálogo) listados no teste.
- Removido `window.copiarCodigoRequisicao` (sem uso).
- Bug anterior ao PR, só registrado: `assessment-detail` usa `ASSESSMENT_BLOCKS` não definido (`commercial.js:297`), agora visível como erro. Fica fora do teste de 403.
