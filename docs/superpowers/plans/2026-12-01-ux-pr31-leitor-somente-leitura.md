# PR-31: leitor somente leitura (UX-T23, CL-glob-03, CL-glob-04, UX-T18)

**Meta:** o leitor (`client`) e o colaborador (`org_user`) não veem botão de escrita que o servidor recusa com 403. Só frontend; o servidor não muda (D-30 decide depois).

**Base:** `src/middleware/auth.ts` (~l.398): para `org_user` e `client`, POST/PUT/PATCH/DELETE só passam na lista fechada (checklist, passos, upload de evidência e documento, ciência de política, chat, MFA, senha, decidir pedido, aceite de risco, n.ot do técnico). Tudo o mais é 403.

## Tarefa 1: helper e catraca (TDD)

- Criar `frontend/src/somente-leitura.js`: `PAPEIS_SOMENTE_LEITURA = ['org_user','client']`, `somenteLeitura(user)`, `AVISO_SOMENTE_LEITURA` (texto "Somente leitura").
- Teste `frontend/test/somente-leitura.test.js`: helper por papel; `grc.js`, `monitor.js`, `compliance.js` usam `somenteLeitura(S.user)` e não comparam `role === 'org_user'`; para cada papel de leitura, Riscos, Análise crítica, SoA e Evidências não emitem os botões da lista `ESCRITA`; consultor continua vendo.

## Tarefa 2: telas

Escrita confirmada como 403 no servidor (rota, não na lista): `POST /projects/:id/risks`, `PUT /risks/:id`, `POST|PUT management-reviews`, `PUT /controls/:id`, `PUT /controls/:id/maturity`, `PUT|POST .../evidence/:id/{requisitos,validade}`, `signEvidence`, `POST /evidence/:id/riscos`.

- `grc.js` (Riscos): `isOrgUser = somenteLeitura(S.user)`; "+ Novo Risco" vira "Somente leitura".
- `monitor.js` (Análise crítica): idem para "+ Nova Análise Crítica" e "Editar Ata".
- `compliance.js` (Evidências): sem "Revisar", "Assinar CEO", "Avaliar com IA", "Ligar a controles", "Requisitos e validade", "Definir validade". Mantidos (o servidor permite): "+ Enviar evidência" (`/evidence/upload`), "Baixar", "Ver avaliação".
- `compliance.js` (SoA): justificativa `readonly` sem `data-action-blur`, maturidade `disabled`, barra de lote suprimida, `saveSoAJustification` retorna cedo para o leitor.

## Tarefa 3: CL-glob-03, UX-T18, rótulo, CL-glob-04

- `globals.js` `__saveSoAJustification`: `if (el.value === el.defaultValue) return;` e atualiza `defaultValue` depois de gravar.
- `globals.js` `loadAssessments`: só com `comercialAtivo()` e (`ehEquipeNess()` ou `ehComercial()`), igual ao que `assessments.ts` aceita (`somenteNess` ou `ehComercial`).
- `globals.js` cartão do usuário: `client` = "Leitor".
- `painel.js`: `somenteLeitura(S.user)` mostra "Ver dados da empresa" (o servidor só deixa editar equipe e `org_admin`, `podeEditarEmpresa`).

## Verificação

`cd frontend && npx vitest run` (suíte inteira). E2E `leitor-somente-leitura.spec.js` fica de fora: precisa de servidor na 8787, que o gate usa.
