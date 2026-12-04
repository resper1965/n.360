# UX: lote CSS e atributos do frontend (PR-03 + PR-04 + quick wins restantes)

Base: origin/main 7ae5e89. Só frontend; nada de API, servidor ou permissão. Cada tarefa: teste de fonte que falha antes
(`import.meta.glob(..., ?raw)`, padrão de `frontend/test/ux-onda0-css.test.js`), correção, commit.

Arquivo de teste novo: `frontend/test/ux-lote-css.test.js`. Rodar: `cd frontend && npx vitest run`.

## Tarefa 1 - Tabelas (PR-03, UX-T02 etapa 1)
- `style.css`: `.table-container{overflow-x:auto; border:1px solid var(--border)}` (era `overflow:visible` e borda inline), dica de
  rolagem por sombras `background-attachment:local,scroll` só com tokens, 1ª coluna sticky acima de 640 px.
- `ui.js renderDataTable`: contêiner com `role="region" tabindex="0" aria-label` (`options.rotulo`, padrão "Tabela de dados"),
  sem `style` inline no contêiner e na `<table>` (vão para `.table-container table`).
- Efeito conhecido: o cabeçalho sticky passa a colar no contêiner, não no `#content` (a rolagem horizontal exige isso).

## Tarefa 2 - Alvos de toque e régua (PR-04 a)
- `@media (pointer: coarse)`: `.btn, .sidebar-nav, .sidebar-label, label.check, .form-input, .form-select` com `min-height:44px`.
- ≤640 px: `.sidebar-toggle` 44x44, `.notif-badge` 44x44, `.pn-regua` em 1 coluna.

## Tarefa 3 - Gaveta (PR-04 b, D-01: completar a gaveta)
- `gaveta.js`: scrim (`.gaveta-scrim`) e `inert` no `.main` enquanto a gaveta está aberta (observa a classe `collapsed`).
- Revisto (DS 2.5): ≤640 px não há trilha. Botão "Abrir menu" (`#abrir-menu`) no cabeçalho, gaveta modal com foco preso, Esc, clique no scrim e escolha de item fechando e devolvendo o foco; `body{padding-left:0}`. Painel de notificações com 60vh e itens de 44 px.

## Tarefa 4 - Listas e menu
- `lista.js`: contador com unidade ("Itens: 12 de 30"), some em lista vazia. "Mostrando 15 de N" no sino.
- `scrollIntoView({block:'nearest'})` do item ativo do menu.

## Tarefa 5 - Textos e atributos por tela
Acentos (compliance, assessment), "Riscos 0 · Evidências 0", "Métricas do SGSI", "Voltar às auditorias", `client`->"Cliente",
login.html (título e rodapé), `falhaDeCarga` em Desvios, "Sua decisão: aprovar a base", "Escolher pessoa…",
"Importar do projeto" no vazio de Partes, revalidação sem prazo.
