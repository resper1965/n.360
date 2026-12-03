# UX: lote de páginas públicas, relatórios do servidor e e-mails

Itens 33-45 da seção 8.2 do PLANO-UX-UI (IDs PUB-* em `ux/analise/publicas.md`). Um PR, uma tarefa por commit, teste vermelho antes de cada correção. Fora do escopo: `documento-proposta.ts` (hash de `documento-proposta.test.ts:278`), itens 45-51 e `frontend/src`.

Regras do design system v2: raio 0, sem sombra, ciano nunca como texto (`--accent-text`). Catracas mantidas: `telas-claras-tokens`, `emails-marca`, `publico-css`.

## T1 OAuth (PUB-OAU-01/04, parte de PUB-TRA-02)
- `src/routes/oauth-autorizacao.ts`: `*{box-sizing:border-box}`; `fieldset`+`legend` em clientes e papéis; `accent-color:#00ade8`, rádio 20 px, `.op{min-height:44px}`; contorno do input `#94a3b8`.
- Teste: estende "nenhum cliente vem pré-marcado" em `test/oauth-autorizacao.test.ts` (reaproveita o login; um login novo estoura o balde de IP do arquivo).

## T2 Relatórios (PUB-REL-01/02/03)
- `ropa.ts` e `platform.ts`: `dataBr()` no lugar de `toLocaleDateString()`; `<meta viewport>`; mapa `SELO_ROPA` (Active/Approved/Draft/Under Review) e `RISCO_PT` (low/medium/high), valor desconhecido sai como está.
- Teste: `test/ux-lote-relatorios.test.ts` (02:30 UTC de 11/10 vira 10/10 em Brasília).

## T3 E-mails (PUB-EML-01/05/06/10)
- `email-layout.ts`: rótulo sem `width:120px`/`nowrap`; `word-break` nos valores; `dados` em fonte de texto, peso 500, sem `<strong>`.
- `emails.ts`: `nome = titulo.replace(/^[^:\n]{2,24}:\s+/, '')` em título e dados do pedido de aprovação (o assunto mantém o título guardado).
- `avisos-prazo.ts`: `assuntoResumo(n)` exportado e usado pelo envio, por `emailResumo` e pelo gerador `scripts/emails-amostra.mjs`.
- Regenerar `docs/design/emails`; medir `scrollWidth` a 375 px nos 16 HTML.
- Teste: `test/ux-lote-emails.test.ts`.

## T4 Páginas públicas (PUB-AUD-03/04, POL-01/02, SOL-03/04, TRA-02)
- `auditor.js`: `aria-label` em Baixar; `tabindex=0 role=region aria-label` na tabela.
- `politicas.js`: botão `disabled` durante o envio (e reenvio ignorado), sem `setTimeout`, foco no código.
- `solicitacao.js`: opção "Escolha o tipo", validação, 400 vira texto útil nos dois fluxos.
- `publico.css`, `homologacao.css`: contorno de campo em `--text-dim`; `.pub-erro` com margem inferior.
- Testes em `frontend/test` (auditor-publico, politicas-otp-envio, solicitacao-consulta, publico-css).

## Pulados
- PUB-SOL-04 (linha de ajuda e prazo por tipo): precisa de texto jurídico por direito; só a opção inicial e a validação entram.
- PUB-EML-01 `@media (max-width:480px)` com padding 20 px: a rolagem sumiu sem ele (375 em 16/16); fica para quem pedir.
