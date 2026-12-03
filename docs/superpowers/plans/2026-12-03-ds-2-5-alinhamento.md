# Alinhar o n.360 ao NESS Design System 2.5

Data: 03/12/2026. Decisão do dono: seguir o DS 2.5. **A versão do DS usada pela app passa a 2.5** (era a v2 de fase 2; a citação em
`AGENTS.md` e no cabeçalho de `frontend/src/style.css` é atualizada na Tarefa 1). O menu do celular (botão "Abrir menu" + gaveta, PR #667)
já está conforme e **não é tocado**, só ganha a saída animada da Tarefa 2 em CSS (`gaveta.js` não muda).
Fonte: `CHANGELOG.md` 2.5.0 e `tokens.json` do DS. Testes de fonte em `frontend/test/ds-2-5.test.js` (`import.meta.glob ?raw`), escritos antes do código.

## O que NÃO se aplica à app (e por quê)

- **Pagination:** a app não tem componente de paginação (só o texto "Mostrando 15 de N" do sino, que já quebra linha).
- **Tabs:** `.abas` já rola na horizontal e `.aba` é `nowrap`; só um teste de catraca trava isso.
- **PageHeader, altura mínima:** `.page-header` não tem altura fixa; falta só a quebra do título longo e das ações.
- **Tooltip:** a app não tem componente; os dois equivalentes são `.sidebar-nav .tooltip` (trilha recolhida, só acima de 640 px) e
  `.roadmap-node .tooltip` (180 px, centrado no nó). Só o primeiro ganha `max-width: 240px`; o do roadmap fica como está (não sair da
  tela perto da borda exigiria posicionamento por JS: fora do escopo).
- **Templates renomeados/removidos, Avatar, BrandMark, Quadrant, StatusBadge, ProgressBar, BarList, Timeline, RiskMatrix:** a app não usa
  esses arquivos/componentes do DS.
- **Estados vazio/erro/carregando e skeleton:** PR-02 (`claude/ux-pr02-estados`). `renderEmptyState` e `.empty-state` não são tocados.
- **Tokens `--dur-*`:** a app nomeia a escala `--fast` 150, `--normal` 200, `--slow`; mantém os nomes (centenas de usos) e só **acrescenta
  `--dur-exit`**. `--ease-hover` não é pedido por nenhum ponto desta entrega.

## Tarefa 1: tokens (`--accent-text-strong`, `--dur-exit`, teto de 250 ms) e citação da versão

`#7fd6f6` sobre `#16191f` 10,8:1, sobre `#0e1116` 11,6:1, sobre `#1e232b` 9,7:1 (calculado; teste novo). `--slow` 300 -> 250 ms e os
`0.3s`/`0.4s` soltos (`modalIn`, `scaleIn`, `fadeIn`, `.sidebar-group`) passam a `var(--slow)`: nada acima de 250 ms no produto. Ficam
fora da regra os laços do esqueleto (`infinite`) e o realce de 3 s `pulse-highlight` de item novo (exceção deliberada: um único pulso de destaque, não transição de interface). O laço decorativo `pulse-node` do roadmap foi removido (o DS só permite laço no esqueleto); o nó em andamento fica estático. A varredura do teste lê também o `style="..."` inline de `globals.js` e `ui.js`.

Revisão no Chrome: `overflow-wrap: anywhere` tirava a largura mínima do botão e quebrava palavra no meio; vale `break-word`. O scrim leva posição e fundo na regra base (senão não esmaece). Com movimento reduzido o atraso de `visibility` da gaveta também é zerado.

```css
--accent-text-strong: #7fd6f6; /* texto de destaque / hover de texto: 10,8:1 sobre o card */
--dur-exit: 150ms;             /* saída de dialog, drawer e menu: sempre mais curta que a entrada */
--slow: 250ms;
```

## Tarefa 2: saída animada em Dialog, Drawer e Menu

Sem JS de atraso: `transition` com `display ... allow-discrete` + `@starting-style` (Chrome 116, Safari 17.4, Firefox 129; fora disso o
fechamento é instantâneo, sem quebrar). Teclado sem animação: `ui.js` marca `<html data-entrada="teclado|ponteiro">` (capture em `keydown` e
`pointerdown`) e toda transição de saída só vale em `[data-entrada="ponteiro"]` (também evita a gaveta deslizar no primeiro carregamento).
Foco e `inert` da gaveta seguem em `gaveta.js` (nada muda: o foco volta ao botão no mesmo quadro em que a classe `collapsed` entra).
Movimento reduzido: a regra global já existente zera as durações (mais estrita que "só opacidade"); o teste a trava.

```js
// ui.js
if (typeof document !== 'undefined') {
    const entrada = (v) => () => { document.documentElement.dataset.entrada = v; };
    document.addEventListener('keydown', entrada('teclado'), true);
    document.addEventListener('pointerdown', entrada('ponteiro'), true);
}
```

CSS: `#modal-overlay` (`.modal-overlay`) opaco/`pointer-events` por `.open`, `.modal` encolhe a 0,95 ao sair; `.sidebar.collapsed` no celular
sai por `translateX(-100%)` com `visibility` adiado em `--dur-exit`; `.gaveta-scrim`, `.mais-acoes-lista`, `.account-menu` e
`.notif-dropdown` esmaecem.

## Tarefa 3: DataTable (`renderDataTable`, `ui.js`)

O PR #667 já fez rolagem no contêiner, `role="region"` e `aria-label`: não se repete. Novo: `celula()` formata número (`pt-BR`, ponto no
milhar), `null`/`undefined`/`NaN`/infinito vira `—` + `.sr-only` "sem valor"; coluna `code: true` leva `class="tbl-code"` (mono, `nowrap`);
o rótulo do cabeçalho vai num `span.th-rot` limitado a duas linhas; vazio padrão "Nenhum registro." (`options.emptyState` segue valendo).
Quem passa `render` próprio ou HTML pronto em linha-array de texto não é alterado (só `null`/`undefined`/número cru).

## Tarefa 4: quebra de linha em 320 px

`.btn`/`.btn-primary`/`.btn-secondary`/`.btn-ghost`: `max-width:100%; white-space:normal; overflow-wrap:break-word` (a regra `td .acoes-linha .btn`
com `nowrap` é mais específica e continua). `.page-title` com `min-width:0; overflow-wrap:break-word`; `.header-actions-group` com `flex-wrap`.
`.sidebar-nav .tooltip` com `white-space:normal; width:max-content; max-width:240px`.

## Verificação

`cd frontend && npx vitest run --maxWorkers=2` verde; `test/ds-2-5.test.js` vermelho antes de cada tarefa. Não verificado em navegador:
as três saídas animadas, a quebra em 320 px e o recorte do cabeçalho em duas linhas.
