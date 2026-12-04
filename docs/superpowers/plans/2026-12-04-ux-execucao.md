# UX/UI do n.360 — plano de execução

> **Para agentes:** SUB-SKILL OBRIGATÓRIA: superpowers:subagent-driven-development. Este arquivo é a fonte única do que fazer e do estado. Ao retomar uma sessão, leia a seção 1 (painel) e a seção 3 (rito) e siga do primeiro item em aberto. Cada etapa é um PR e abre com o seu plano de passos de código em `docs/superpowers/plans/AAAA-MM-DD-ux-etapa-<n>-<nome>.md` (skill writing-plans).

**Objetivo:** corrigir os achados de severidade crítica, alta e média da auditoria de UX/UI do n.360, alinhados ao NESS Design System 2.5, em 9 PRs.

**Arquitetura:** uma etapa por módulo ou camada; cada etapa é um PR. Dentro da etapa, grupos de tarefas com arquivos disjuntos rodam em paralelo em modelos rápidos (`sonnet` e `haiku`); a etapa inteira passa por uma revisão independente (`opus`) com Chrome real, uma rodada do Codex e um gate. Etapas de módulos diferentes andam em paralelo (2 PRs abertos).

**Stack:** Cloudflare Worker (Hono) + D1; frontend em JS puro com Vite; testes com Vitest (`frontend/test`, `test/`) e Playwright (`frontend/e2e`); gate em `scripts/ci/gate.sh`.

**Especificação:** `docs/auditoria-ux/PLANO-UX-UI.md` (auditoria: 263 achados com ID, severidade, evidência e correção; decisões D-01 a D-32 na seção 5 e 10) e `docs/auditoria-ux/analise/*.md` (evidência por área: `iso`, `privacy`, `ot`, `n360`, `publicas`, `cliente-leitor`, `entrada`). Design system: https://claude.ai/artifact/PMe52mzA3MzMGUVZYzRet5 (versão 2.5.0).

---

## 1. Painel de execução

Atualize esta tabela no PR de cada etapa (estado, PR, SHA do merge).

| # | Etapa | Estado | PR | Merge |
|---|---|---|---|---|
| P1 | Design system 2.5 (token, saída animada, tabelas, 320 px) | mergeado | #670 | `82f706b` |
| P2 | PR-02: estados vazio, erro e carregando | mergeado | #673 | `d0d4883` |
| 0 | Gate automático no Actions | mergeado | #675, #676 | `65602d6`, `c9d29e1` |
| 0b | Segurança do CI: CodeQL, `npm audit` e Dependabot | 0b.1 concluída (`npm audit fix` em #678; Dependabot: #652, #653, #656 e #654); 0b.2 concluída (#675 e #678); 0b.3 CodeQL aguarda o dono rodar `gh workflow enable codeql.yml --repo resper1965/n.360` | #675, #678 | `65602d6`, `6ddca17` |
| 1 | Fechar a Onda 1 e pendências de revisão | mergeado | #677 | `b616982` |
| 2 | n.ot | mergeado | #680 | `297f85e` |
| 3 | n.privacy | mergeado | #679 | `d83014d` |
| 4 | n.iso e modal de decisão do cliente | mergeado | #682 | `5e39ac4` |
| 5a | Menu por papel e "onde estou" | mergeado | #683 | `17153e1` |
| 5b | Início e aterrissagem por papel | em PR (branch `claude/ux-etapa-5b-inicio`) | #684 | |
| 6 | Aceite da proposta e canal do titular | mergeado | #681 | `51272bd` |
| 7 | Segurança: escrita do leitor e exportação | em PR (branch `claude/ux-etapa-7-seguranca`); o merge espera a aprovação do dono | (número ao abrir) | |

**Já na `main`** (`17153e1`, Etapas 0 a 4, 5a e 6 e P1/P2 mergeadas; o lote abaixo é o da `bba193f`): Onda 0 (#657), E-1 sessão e retorno (#659), PR-31 leitor somente leitura no front (#662), lote de públicas, relatórios e e-mails (#663), lote de CSS e menu do celular conforme o DS 2.5 (#667), workflow do gate (#668).

**Ordem:** Etapa 0 → P1 → P2 → (0b ‖ Etapa 1) → (2 ‖ 3) → (4 ‖ 6) → (5a ‖ 7) → 5b.

**Reserva** (entra quando houver pedido): seção 6 do `PLANO-UX-UI.md`, linhas PR-18, PR-28, PR-29, PR-30 e os itens de severidade baixa; verificação pós-deploy automática do `/health`; backup agendado do D1 para o R2.

## 2. Papéis

| Quem | Faz |
|---|---|
| Dono | Duas ações únicas na partida, a aprovação dos PRs de CI e da Etapa 7 (seção 2.1); recebe um resumo a cada merge |
| Agente coordenador | Conduz tudo de ponta a ponta: despacha planejador, implementadores e revisor, integra, abre o PR, responde ao Codex, acompanha o gate do Actions, faz o squash-merge, confere o deploy e atualiza o painel |
| Planejador da etapa (subagente `sonnet`) | Confere cada `arquivo:linha` no código atual e escreve o plano da etapa com os grupos paralelos |
| Implementadores (subagentes `sonnet` e `haiku`, em paralelo) | Cada um implementa um grupo de tarefas em worktree própria, com TDD e um commit por tarefa |
| Revisor (subagente `opus`, um por etapa) | Lê o diff da etapa inteira, prova no Chrome o que é visual, avalia usabilidade e clareza de operação, roda a suíte e responde "aprovado" ou "bloqueado" |

## 2.1 Autonomia

A execução é autônoma do primeiro PR ao último. O dono age nestes momentos:

| Momento | Ação do dono | Quantas vezes |
|---|---|---|
| Partida | `gh variable set GATE_NO_ACTIONS --body true --repo resper1965/n.360` | 1 |
| Partida | `gh api -X POST repos/resper1965/n.360/statuses/150809031b1154117fee5728b108d945d556b927 -f state=success -f context=gate/local -f description="gate de nuvem verde"` (libera o #670, cujo gate rodou antes do Actions) | 1 |
| Etapas 0 e 0b | Aprovar os dois PRs de CI (`claude/ci-gate-rapido`, `claude/ci-seguranca`) e rodar `gh workflow enable codeql.yml --repo resper1965/n.360` | 1 cada |
| Etapa 7 | Aprovar o PR de segurança depois de ler o resumo da revisão | 1 |

O coordenador decide sozinho com estas regras:

- **Decisões de produto:** valem as recomendações já aprovadas (D-01 a D-32, seções 10.1 e 10.2 da auditoria) e os padrões adotados em cada etapa. Uma dúvida nova é resolvida pela opção que o NESS Design System 2.5 indica; na falta dela, pela de menor mudança para o usuário, registrada no PR.
- **Merge automático** quando as quatro condições valem no SHA da cabeça: revisor `opus` respondeu "aprovado"; todos os achados do Codex foram corrigidos e respondidos; `gate/local=success` gravado pelo Actions; `mergeable_state=clean`.
- **A `main` andou:** o coordenador mescla a `main` na branch e empurra; o Actions roda o gate sozinho no SHA novo.
- **Gate vermelho:** o coordenador lê o log, corrige a causa na branch e empurra. Falha de carga ou de rede no runner ganha uma reexecução.
- **Revisão bloqueada:** as correções voltam ao grupo que escreveu o código e a revisão é repetida.
- **Acompanhamento sem espera ativa:** depois de cada push, o coordenador agenda um retorno em 30 minutos (`send_later`) para ler o status do gate e seguir o rito; os eventos do PR (`subscribe_pr_activity`) acordam a sessão para o Codex e para o merge.
- **Visibilidade:** a cada merge, uma mensagem curta ao dono com o que entrou, o SHA em produção e a próxima etapa; o painel da seção 1 é a fonte do estado.

O dono é chamado fora desses momentos em três situações: a mesma etapa foi bloqueada pela revisão duas vezes pelo mesmo motivo; o gate falhou duas vezes pela mesma causa depois da correção; um PR toca `.github/` ou `scripts/ci/` (esse tipo de PR espera a aprovação dele).

## 3. Rito de cada etapa

1. **Worktree e branch.** `cd /home/user/n.360 && git fetch origin main && git worktree add /home/user/wt-ux-<n> -b claude/ux-etapa-<n>-<nome> origin/main`; ligar `node_modules` e `frontend/node_modules` por symlink a `/home/user/n.360`.
2. **Plano da etapa.** O planejador (`sonnet`) lê a especificação dos itens (IDs da seção 5 abaixo), confere cada `arquivo:linha` no código atual e escreve `docs/superpowers/plans/AAAA-MM-DD-ux-etapa-<n>-<nome>.md` com passos de código e de teste.
3. **Implementação em paralelo** (seção 3.1: um subagente por grupo, todos despachados juntos; cada brief manda carregar a skill `ponytail` no nível `full`). TDD: teste que falha, correção, teste que passa, commit. Testes de fonte usam `import.meta.glob(..., { query: '?raw', eager: true })`. Vitest sempre com `--maxWorkers=2`, uma execução por vez. Suíte inteira do frontend verde (`cd frontend && npx vitest run --maxWorkers=2`) e os testes de servidor dos arquivos tocados (`npx vitest run test/<arquivo> --maxWorkers=2`). E2E dos specs tocados: `cd frontend && npx vite build && CI=1 npx playwright test e2e/<spec> --workers=1`.
4. **Commits.** Cada mensagem termina com `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>` e `Claude-Session: https://claude.ai/code/session_01UEbxiCMkH9iY67oGxibHpT`. Conferir `git branch --show-current` antes de cada commit e push; push com `git push -u origin <branch>`.
5. **PR aberto como pronto** logo que a suíte passa, para o Codex revisar em paralelo com o revisor: `gh api -X POST repos/resper1965/n.360/pulls -f title=... -f head=<branch> -f base=main -F draft=true -F body=@<arquivo>` e em seguida `gh api -X POST repos/resper1965/n.360/pulls/<n>/ccr/ready_for_review`; assinar com `subscribe_pr_activity`. O corpo segue `.github/pull_request_template.md` e termina com `🤖 Generated with [Claude Code](https://claude.com/claude-code)` e o link da sessão.
6. **Revisão independente** (subagente `opus`, só leitura): diff contra `origin/main`, tamanho do diff frente ao que a tarefa pede (ponytail), conformidade com o DS 2.5, usabilidade e clareza de operação de cada tela tocada, Chrome real para menu, modal, foco, 320 e 375 px (servir `frontend/dist` numa porta diferente da 8787), suíte inteira, primeira linha "aprovado" ou "bloqueado".
7. **Um push de correções** com os achados do revisor e do Codex (responder em cada thread do Codex com o SHA da correção e o rodapé `_Generated by [Claude Code](https://claude.ai/code)_`). Re-revisão quando houve bloqueio.
8. **Atualizar com a `main`.** `git fetch origin main && git merge origin/main`; no conflito de `CHANGELOG.md`, manter os dois lados.
9. **Gate.** O push dispara o workflow `gate.yml`, que grava `gate/local` no SHA da cabeça. Conferir com `gh api repos/resper1965/n.360/commits/<sha>/status --jq .state` no retorno agendado. Contingência com o Actions indisponível: em `/home/user/n.360`, `git checkout --detach <sha>` e `setsid nohup bash -c 'bash scripts/ci/gate.sh > <scratchpad>/gate-<n>.txt 2>&1; echo EXIT=$? >> <scratchpad>/gate-<n>.txt' &`, acompanhado por Monitor até o `EXIT=`, e o comando de `gate/local` vai ao dono com o SHA copiado de `git rev-parse`.
10. **Merge automático** com as quatro condições da seção 2.1: `gh api -X PUT repos/resper1965/n.360/pulls/<n>/merge -f merge_method=squash -f sha=<sha>`; conferir `curl -s https://n360.ness.com.br/health` com o SHA do merge; enviar o resumo ao dono.
11. **Painel.** Atualizar a seção 1 deste arquivo no PR da etapa seguinte.

Se a `main` andar com o gate em curso, repetir os passos 8 e 9 no SHA novo.

## 3.1 Modelos e paralelismo

A execução roda em paralelo em modelos rápidos e baratos; o modelo mais forte fica para a revisão.

| Trabalho | Modelo | Como paraleliza |
|---|---|---|
| Plano da etapa e tarefas com lógica (regra de prazo, permissão, foco, roteador, servidor) | `sonnet` | um subagente por grupo de arquivos |
| Tarefas mecânicas (rótulos, textos, atributos ARIA, CSS por token, testes de fonte, CHANGELOG) | `haiku` | um subagente por grupo de arquivos |
| Revisão da etapa, revisão de segurança e prova no Chrome | `opus` | um por etapa, depois da integração |
| Coordenação, integração, gate e merge | modelo da sessão | um |

Funcionamento dentro de uma etapa:

1. O planejador divide as tarefas em **grupos de arquivos disjuntos** e registra os grupos no plano da etapa.
2. Cada grupo roda num subagente próprio, em worktree `/home/user/wt-ux-<n>-<grupo>` e branch `claude/ux-etapa-<n>-<grupo>`, criadas a partir da branch da etapa. Todos os grupos da etapa são despachados na mesma mensagem.
3. Cada subagente roda só os testes dos arquivos que tocou (`--maxWorkers=2`) e entrega o SHA.
4. O coordenador integra os grupos na branch da etapa com `git merge`, roda a suíte inteira uma vez e segue o rito a partir do passo 5.
5. Duas etapas de módulos diferentes andam ao mesmo tempo, cada uma com os seus grupos.

Grupos paralelos por etapa (tarefas da seção 5):

| Etapa | Grupos em paralelo | Modelo |
|---|---|---|
| 1 | A: 1.1 e 1.2 (cartões) · B: 1.3 (entrada) · C: 1.4, 1.6, 1.7 · D: 1.5 (gaveta) | A, D `sonnet`; B, C `haiku` |
| 2 | A: 2.1 (desvios) · B: 2.2 e 2.3 (base e sites) · C: 2.4 (painel, servidor) · D: 2.5 (relatório) | A, B, C `sonnet`; D `haiku` |
| 3 | A: 3.1 e 3.2 (prazos e incidentes) · B: 3.3 (RIPD) · C: 3.4 (terceiros e RoPA) · D: 3.5 e 3.6 (encarregado e rótulos) | A, B, C `sonnet`; D `haiku` |
| 4 | A: 4.1 e 4.2 (controles e importação) · B: 4.3 (selos) · C: 4.4 (levantamento e modal) · D: 4.5 e 4.6 (decisão do cliente) | A, C, D `sonnet`; B `haiku` |
| 5a | A: 5a.1 e 5a.2 (menu e sino) · B: 5a.3 e 5a.4 (módulo e projeto) · C: 5a.5 (glossário) | A, B `sonnet`; C `haiku` |
| 5b | A: 5b.1 e 5b.5 (textos e rótulos) · B: 5b.2 e 5b.4 (aterrissagem e carga) · C: 5b.3 (Início por papel) | A `haiku`; B, C `sonnet` |
| 6 | A: 6.1 e 6.2 (aceite e comprovante) · B: 6.3 (titular) · C: 6.4 e 6.5 (relatórios e auditor) | A, B `sonnet`; C `haiku` |
| 7 | A: 7.1 e 7.3 (leitor) · B: 7.2 (assistente) · C: 7.4 (exportação) | todos `sonnet` |

## 4. Regras do trabalho

- **O NESS Design System 2.5 é mandatário** em toda tela, página pública, relatório e e-mail: tokens, componentes e regras de texto vêm dele (https://claude.ai/artifact/PMe52mzA3MzMGUVZYzRet5, `project/README.md` e `project/tokens.json`). Resumo: raio 0, superfície chapada com hairline de 1px, um accent `#00ADE8` (como texto, `--accent-text`), carregando em skeleton, movimento de até 250 ms, teclado com resposta imediata, texto em português com acento.
- **Toda análise e revisão de UX/UI tem foco em usabilidade e clareza de operação:** a pessoa entende onde está, o que a tela pede e qual é o próximo passo; a ação principal de cada tela é evidente; cada estado (vazio, carregando, erro, sucesso) diz a consequência e o que fazer; o fluxo chega à primeira ação útil no menor número de toques.
- **Código pelo método ponytail** (skill `ponytail`, nível `full`, carregada por todo implementador antes de editar): a menor mudança completa; primeiro reaproveitar o que o repositório já tem (helper, componente, padrão), depois a plataforma (CSS e HTML nativos) e as dependências instaladas; um teste pequeno por lógica nova; o diff inclui todos os chamadores, testes e fixtures que a mudança alcança.
- Dados de exemplo fictícios em código, teste, doc e commit (`Cliente Exemplo`, `A. Usuário`).
- Dois PRs de UX abertos por vez.
- Toda mudança visível nasce com teste que falha antes; o que depende de navegador é provado no Chrome pela revisão.
- Mensagem de erro diz a consequência e traz "Tentar de novo"; 403 explica o alcance do papel.
- Mudança de permissão no servidor acontece na Etapa 7, com teste por rota e revisão de segurança.
- Itens de cada etapa: linhas de severidade Crítica, Alta e Média do módulo em `docs/auditoria-ux/PLANO-UX-UI.md`, seção 4.

## 5. Etapas

### P1 e P2 — Fila de partida

- [ ] P1: com o `gate/local` do #670 gravado na partida, o coordenador faz o squash-merge e confere o `/health`.
- [x] P2 (feito na branch): em `/home/user/wt-pr02` (branch `claude/ux-pr02-estados`): `git merge origin/main` (CHANGELOG com os dois lados); acrescentar o texto "Carregando…" aos três `.loading` de modal (`frontend/src/views/security.js:39`, `bancada.js:529`, `compliance.js:85`) e uma rota própria para `sem-acesso-produto` que chama `semAcesso(c)` (`frontend/src/globals.js:~1732`, `router.js`), cada um com teste; abrir o PR; gate; merge.

### Etapa 0 — Gate automático no Actions

**Entrega:** o `gate/local` passa a ser gravado pelo workflow em cada PR.

- [ ] Dono: os dois comandos da partida (seção 2.1).
- [ ] Coordenador: PR de teste com uma linha em `docs/runbook-publicacao.md`; conferir em `gh api repos/resper1965/n.360/commits/<sha>/statuses` a sequência `pending` → `success` gravada pelo Actions; medir a duração no runner.
- [ ] Coordenador: segundo commit no mesmo PR com um teste que falha de propósito; conferir `failure`; reverter o commit e conferir `success`; merge do PR de teste.
- [ ] Atualizar `AGENTS.md` (~linha 1159, "gravado pelo gate.sh") e `docs/runbook-publicacao.md` com o fluxo novo e a duração medida.
- [ ] Regra para o CI: todo PR que toca `.github/` ou `scripts/ci/` espera a aprovação do dono; o revisor `opus` aponta esses arquivos no topo do parecer.

**Otimização do gate** (um PR de CI, branch `claude/ci-gate-rapido`, depois do PR de teste; espera a aprovação do dono por tocar `.github/` e `scripts/ci/`):

| Tarefa | Arquivos | Teste | Aceite |
|---|---|---|---|
| 0.1 Gate em jobs paralelos: `tipos-e-build`, `frontend` (vitest), `backend` em matriz de 4 fatias (`vitest run --shard=<i>/4`), `e2e` (Playwright); o job `status` grava `success` quando todos passam | `.github/workflows/gate.yml`, `scripts/ci/gate.sh` (aceita `GATE_PASSO=<nome>` e `GATE_SHARD=<i>/<n>`; sem as variáveis roda tudo, como hoje) | `test/workflows-gate.test.ts`: `status` depende de todos os jobs; só `pendente` e `status` têm `statuses: write`; soma das fatias cobre a suíte inteira (`--shard` 1/4 a 4/4) | duração do gate no runner medida antes e depois e registrada no runbook |
| 0.2 Cache do npm (três lockfiles) e do navegador do Playwright (`~/.cache/ms-playwright`, chave pela versão do Playwright) | `.github/workflows/gate.yml` | teste de workflow confere as chaves de cache | segunda execução reaproveita o cache |
| 0.3 Caminho leve para PR só de documentação (`docs/**`, `*.md`): job `escopo` lista os arquivos do PR pela API (`gh api repos/<repo>/pulls/<n>/files`), sem checkout do código; com só documentação, `status` grava `success` depois de `tipos-e-build` | `.github/workflows/gate.yml` | teste de workflow: `escopo` sem checkout; os jobs pesados dependem da saída de `escopo` | PR só de documentação fica verde em minutos |

**Aceite:** dois PRs seguidos entram com `gate/local` gravado pelo Actions.

### Etapa 0b — Segurança do CI

**Branch:** `claude/ci-seguranca`. Espera a aprovação do dono (toca `.github/` e `scripts/ci/`). Anda em paralelo com a Etapa 1.

| Tarefa | Arquivos | Teste | Aceite |
|---|---|---|---|
| 0b.1 Dependências: mergear os PRs do Dependabot abertos (#649 a #656, #669, #671), um a um, com o gate verde em cada | os próprios PRs | gate do Actions em cada PR | `gh api repos/resper1965/n.360/dependabot/alerts --jq 'map(select(.state=="open" and .security_advisory.severity=="critical"))\|length'` devolve 0 |
| 0b.2 `npm audit --audit-level=high` bloqueante no gate, nos três pacotes (raiz, `frontend`, `mcp-server-niso`) | `scripts/ci/gate.sh` (passo "Auditoria de dependências"), `.github/workflows/gate.yml` | execução local do passo com saída 0 depois do 0b.1 | gate falha com vulnerabilidade alta ou crítica |
| 0b.3 CodeQL religado (`gh workflow enable codeql.yml`, comando do dono) com as ações na versão dos PRs #649 a #651 | `.github/workflows/codeql.yml` | `test/workflows-actions-sha.test.ts` | uma análise concluída na `main`, visível em `gh api "repos/resper1965/n.360/actions/workflows/codeql.yml/runs?per_page=1"` |

### Etapa 1 — Fechar a Onda 1 e pendências de revisão

**Branch:** `claude/ux-etapa-1-onda1`. **Itens:** PR-06, PR-07, PR-20 e pendências.

| Tarefa | Arquivos | Teste | Aceite |
|---|---|---|---|
| 1.1 Helper `renderCartoes` e cartões ≤640 px em Evidências, Propostas e Incidentes (UX-T02 etapa 2A) | `frontend/src/ui.js`, `views/compliance.js`, `grc.js`, `titular.js`, `style.css` | U do helper; E2E a 375 px: cada cartão mostra a ação e o prazo | "Assinar" e o prazo da ANPD visíveis a 375 px |
| 1.2 Cartões em Desvios, Assessment e Sites (etapa 2B) | `views/ot-desvios.js`, `ot-assessment.js`, `ot.js` | `frontend/e2e/ot.spec.js` a 375 px | ação visível a 375 px |
| 1.3 Entrada: erro de senha junto do campo, auxiliar `marcarErro` (N360-auth-03/06/08, UX-T06) | `frontend/login.html`, `views/security.js`, `style.css` | U `marcarErro`; `frontend/e2e/login-desafio.spec.js` | campo com `aria-invalid` e mensagem ligada por `aria-describedby` |
| 1.4 SoA: a justificativa compara com o último valor enviado | `frontend/src/globals.js:~30` | U: A→B, sair, A, sair antes do primeiro PUT terminar: o segundo envio acontece | servidor e tela com o mesmo valor |
| 1.5 Menu do celular: Shift+Tab a partir de `#abrir-menu` com a gaveta fechada segue para o elemento anterior da página | `frontend/src/gaveta.js`, `style.css` | E2E a 375 px | o foco passa por fora da gaveta fechada |
| 1.6 `ot-agente`: erro com "Tentar de novo" | `frontend/src/views/ot*.js` (tela do agente de coleta) | U com API em 500 | `.error-state` com botão |
| 1.7 `assessment-detail`: definir `ASSESSMENT_BLOCKS` | `frontend/src/views/commercial.js:297` | U: a tela desenha com um levantamento de exemplo | tela abre com dados |

### Etapa 2 — n.ot

**Branch:** `claude/ux-etapa-2-not`. **Itens:** PR-08, PR-09, PR-10 (crítica, alta e média de `OT-*`). **Decisões aplicadas:** D-20, D-21, D-22, D-04. **Abertura:** conferir que `GET /ot/desvios` devolve tipo, fabricante e zona do ativo sem IP e MAC (V-13).

| Tarefa | Arquivos | Teste | Aceite |
|---|---|---|---|
| 2.1 Desvios: um botão "Tratar" e "Mais ações" com uma linha por verbo; identidade do ativo; foco mantido ao filtrar; erro com "Tentar de novo" | `views/ot-desvios.js`, `ot.js`, serviço de desvios | U: 1 botão visível por linha; E2E: filtrar mantém o foco no select; U servidor do contrato do GET | desvio de ativo mostra tipo, fabricante e zona |
| 2.2 Base: modal de aprovação com resumo (zonas, ativos, não verificados); consultor vê o nome do Gestor | `views/ot-base.js`, `ot-site.js`, `ot-configuracao.js` | U do resumo; E2E: aprovar mostra as contagens | contagens no modal antes de confirmar |
| 2.3 Sites numa lista com coluna Situação; "nenhum site foi atribuído a você; peça ao administrador"; "Vencido" a partir do início do projeto; revogar sonda por digitação | `views/ot.js`, `ot-site.js` | U por estado; E2E da lista | uma lista para Implantação e Operação |
| 2.4 Painel: "Em dia" somente com zero desvio aberto e zero pendência exigida; papel sem sondas lê "não visível para o seu papel" | `frontend/src/views/painel.js`, `src/services/painel.ts:76-79` | U servidor `test/painel-ot-*.test.ts` | Painel coerente com a aba Desvios |
| 2.5 Relatório impresso: A4 paisagem, `colgroup`, `thead` repetido | `views/ot-relatorio.js`, `ot-saidas.js` | U do HTML; PDF gerado no Chrome pela revisão | cabeçalho inteiro e coluna Justificativa legível |

### Etapa 3 — n.privacy

**Branch:** `claude/ux-etapa-3-privacy`. **Itens:** PR-11, PR-12, PR-13 (crítica, alta e média de `PRV-*`, `CL-ropa-*`). **Decisões:** D-08, D-10, D-11, D-12, D-16. **Abertura:** conferir o cálculo de prazo em dias úteis com feriados no servidor (V-09) e registrar o resultado no plano da etapa; a partir dele, mostrar a data-limite e "há N dias".

| Tarefa | Arquivos | Teste | Aceite |
|---|---|---|---|
| 3.1 Prazos: data-limite nas listas de pedidos e incidentes; selo do menu igual à contagem da aba | `views/titular.js`, `selos-menu.js` | U `diasAte(prazo)`; U de contrato menu = aba | mesmas contagens no menu e na aba |
| 3.2 Faixa "Comunicação à ANPD atrasada" com botão "Registrar comunicação"; incidente abre com o mínimo ("Ciência = agora") e pede a classificação em seguida | `views/titular.js:~565` | U da faixa; E2E do registro | botão na faixa |
| 3.3 RIPD: barra "N de M campos", aprovação exige os obrigatórios, só a assinatura aprova | `views/ripd-ficha.js`, `privacy.js` | `frontend/e2e/ripd-ficha.spec.js` | RIPD incompleto mostra o que falta |
| 3.4 Terceiros em 5 colunas; "Vigente" coerente com as faltas; RoPA com `?ropa=<id>` na URL e leitura separada da edição | `views/terceiros.js`, `privacy.js` | `fornecedores.spec.js`, `ropa-abas.spec.js` | ficha do RoPA abre pelo link |
| 3.5 Encarregado como primeiro passo quando falta, DPO em campo próprio, painel do orgadmin sem corte | `views/encarregado*.js` | E2E do painel como orgadmin | painel inteiro a 1280 e 375 px |
| 3.6 Régua e metas por módulo: n.privacy mostra os requisitos da LGPD; "Atividade de tratamento" como nome único; RIPD por extenso na primeira ocorrência | `views/privacy.js`, `documentos.js`, `training.js`, `rotulos.js` | U dos rótulos por módulo | régua do n.privacy com requisitos da LGPD |

### Etapa 4 — n.iso e modal de decisão do cliente

**Branch:** `claude/ux-etapa-4-iso`. **Itens:** PR-14, PR-15, PR-16, PR-32 (crítica, alta e média de `ISO-*`, `CL-ped-*`). **Decisões:** D-04, D-07, D-13, D-17. **Depende de:** Etapa 1.

| Tarefa | Arquivos | Teste | Aceite |
|---|---|---|---|
| 4.1 Controles com busca e ordem natural (A.5.2 antes de A.5.10) | `views/compliance.js`, `lista.js` | U da ordenação; `frontend/e2e/listas.spec.js` | achar "A.8.2" digitando |
| 4.2 Importação de documentos: resultado fica na tela com a lista de ignorados e o motivo | `views/documentos.js`, `organizar-politicas.js` | U do resultado persistido | lista de ignorados visível após importar |
| 4.3 Selos honestos: "100% definidos como aplicáveis"; régua de fases coerente com "Em operação"; CAPA e Painel com a mesma regra de atraso; bloqueios de assinatura em destaque | `views/compliance.js`, `painel.js`, `monitor.js`, `grc.js` | U dos rótulos e da regra | cobertura expressa aplicabilidade, implementação e evidência em separado |
| 4.4 Levantamento a 375 px e cabeçalho do modal com título e Fechar numa linha | `views/assessment*.js`, `ui.js:~45`, `style.css:~465` | E2E a 375 px; U do cabeçalho; foco, Esc e retorno dos modais | `assessment-detail` utilizável a 375 px |
| 4.5 Modal de decisão: resumo primeiro, rodapé fixo com Aprovar e Recusar, foco inicial no resumo, rótulos em português; fluxo de senha e hash preservado | modal de pedido (`views/meus-pedidos.js` ou equivalente), `ui.js`, `style.css` | U a 1280×800 e 375; E2E `n360.spec.js` abre o pedido e acha "Aprovar" na primeira tela | ações na primeira tela |
| 4.6 Caminho único "Aprovações" com contagem e faixa "Aguardando você" na tela de origem | `views/*` de pedidos, menu | U da contagem | um caminho para aprovar |

### Etapa 5a — Menu por papel e "onde estou"

**Branch:** `claude/ux-etapa-5a-menu`. **Itens:** PR-17 e E-3 (`N360-shell-*`, UX-T09, UX-T19, UX-T20, ENT-02, ENT-03, ENT-04, ENT-08, ENT-10). **Decisões:** D-02 fase 1, D-31 (revisada na 5a: o item "Dados de titular" passou a valer para todos os papéis, porque abre o catálogo de categorias de dados, sem PII, com GET legível por quem lê o projeto e PUT só da equipe ness e do org_admin; a rota `/data-subject` não é a dele), 10.1.

| Tarefa | Arquivos | Teste | Aceite |
|---|---|---|---|
| 5a.1 Menu mostra a cada papel os itens que a rota aceita; item de projeto fica desabilitado com explicação quando falta projeto | `frontend/login.html`, `produto.js:~331-350`, `globals.js` | E2E novo `frontend/e2e/menu-papeis.spec.js`, por papel | todo item do menu abre uma tela com conteúdo |
| 5a.2 Itens do menu como `<a href>` com `aria-current`; sino como `<button>` com `aria-expanded` e Esc | `login.html`, `globals.js`, `router.js` | U dos atributos; E2E por teclado | menu e sino operáveis por teclado |
| 5a.3 Seletor de módulo na barra lateral em toda tela de módulo, com todos os módulos da pessoa; logo como link para o Início; título indica o módulo | `login.html`, `produto.js` | E2E: do n.privacy chega ao n.ot por qualquer tela | módulo atual sempre visível |
| 5a.4 Seletor de projeto: com vários projetos e nenhum ativo, pergunta qual; no hub, some | `globals.js:~1670`, `project.js` | U do início sem projeto ativo | o usuário escolhe o projeto |
| 5a.5 Glossário de nomes do menu (Agentes, Identidade, Usuários, Configuração comercial) | `login.html`, `rotulos.js` | U dos rótulos | um nome por item |

### Etapa 5b — Início e aterrissagem por papel

**Branch:** `claude/ux-etapa-5b-inicio`. **Itens:** PR-19, E-2, E-4 a e b (`N360-inicio-*`, ENT-01, ENT-06, ENT-07, ENT-09, ENT-11). **Decisões:** D-03, D-29. **Padrões adotados:** aterrissa no último módulo e projeto usados; com um projeto e um módulo vai direto ao módulo; os três módulos são frentes de uma casca só; MFA segue opcional; teto de 24 h com reautenticação no lugar; nome "Projeto"; link de e-mail para outro projeto pergunta antes de trocar; comercial com seção própria no hub.

| Tarefa | Arquivos | Teste | Aceite |
|---|---|---|---|
| 5b.1 Texto do `/` cita n.iso, n.privacy e n.ot e define projeto e módulo | `frontend/src/produto.js:~328` | U do texto | os três módulos na abertura |
| 5b.2 Aterrissagem por papel (consultor: último módulo e projeto; comercial: seção Comercial; 1 projeto × 1 módulo: direto) | `globals.js:~1620-1690` (`initApp`) | U por papel; E2E das 5 personas com um toque a menos que na `analise/entrada.md` | primeira ação útil em menos toques |
| 5b.3 Início por papel: consultor com filtro "só atrasados" e ordem por prazo; dirigente de organização direta com trilho de um passo; técnico com os itens que tem | `views/painel.js`, `painel/produto.js` | U por papel; E2E a 375 px sem texto sobreposto | Início do dirigente com "criar o primeiro projeto" |
| 5b.4 Marca e título certos no primeiro quadro; chamadas de carga por papel (hub e técnico só as suas) | `frontend/public/marca.js` carregado por `<script src>` no `login.html` (mesma origem, dentro do CSP `script-src 'self'`), `globals.js` (`loadAll`) | teste de rede por papel | primeiro quadro com a marca do módulo |
| 5b.5 Organizações, Identidade, Agentes (endereço n.360) e Usuários (papel em português) | `views/organizacoes.js`, `admin.js`, `conectar-agente.js` | U dos rótulos e do comando | comando do agente com o domínio n.360 |

### Etapa 6 — Aceite da proposta e canal do titular

**Branch:** `claude/ux-etapa-6-publicas`. **Itens:** PR-26, PUB-SOL-01/02, PUB-REL (metadados), D-26. **Decisões:** D-06, D-09, D-26, D-27. **Abertura:** conferir o que `public-propostas.ts` envia ao aceitar (V-10). A revisão inclui `docs/agente/seguranca.md`.

| Tarefa | Arquivos | Teste | Aceite |
|---|---|---|---|
| 6.1 Aceite em dois passos com resumo (número, valor, nome, cargo); documento visível após o aceite com "Baixar/Imprimir cópia" | `frontend/public/proposta.js:~165-185` | U do passo de revisão | resumo antes de confirmar |
| 6.2 Comprovante por e-mail ao signatário com número, hash e data | `src/routes/public-propostas.ts`, `src/services/emails.ts` | U servidor do envio; amostra em `docs/design/emails/` | e-mail de comprovante enviado |
| 6.3 Canal do titular identifica controlador e encarregado e mostra a data prevista; link inválido é barrado ao abrir | `frontend/public/solicitacao.js`, API de abertura | U servidor: abertura devolve organização e canal; U da página | titular sabe a quem entrega os dados |
| 6.4 Relatórios RoPA e RIPD com "Gerado em… por…" e selo de pendência com assinatura faltando | `src/routes/ropa.ts`, `platform.ts` | `test/ux-lote-relatorios.test.ts` estendido | relatório com data e autor |
| 6.5 Portal do auditor com data e hora do retrato, resumo, âncoras e exportação CSV da SoA | `frontend/public/auditor.js` | U da exportação | auditor cita dado com data |

### Etapa 7 — Segurança: escrita do leitor e exportação

**Branch:** `claude/ux-etapa-7-seguranca`. **Decisões:** D-30, D-31. Revisão de segurança dedicada, com um teste de servidor por rota e por papel; o merge acontece com a aprovação do dono.

| Tarefa | Arquivos | Teste | Aceite |
|---|---|---|---|
| 7.1 Lista de escritas própria do papel leitor (`client`): envia evidência e documento e dá ciência; decisão de pedido e aceite de risco ficam com o colaborador e o gestor | `src/middleware/auth.ts:~398` e rotas de pedidos e de aceite | `test/` por rota: 403 ao leitor, 200 ao colaborador | servidor e front com a mesma regra |
| 7.2 Assistente em modo leitura para o leitor, com aviso antes de enviar contexto do projeto | rotas de chat, `frontend/src/views/ai-chat*.js` | U servidor e U da tela | leitor consulta sem gravar |
| 7.3 Front: `somenteLeitura` reflete a lista nova; botões de decisão e de aceite somem para o leitor | `frontend/src/somente-leitura.js`, `grc.js`, modal de pedido | `frontend/test/somente-leitura.test.js` estendido | tela do leitor sem ação que o servidor recusa |
| 7.4 Exportação do projeto com justificativa e MFA, como a exportação do n.ot, e registro na trilha | rota `GET /projects/:id/export`, tela de exportação | U servidor: exige MFA e justificativa; trilha registra | exportação rastreável |

## 6. Retomada de sessão

1. Ler a seção 1 deste arquivo.
2. Conferir o estado real: `gh api "repos/resper1965/n.360/pulls?state=open" --jq '.[]|"#\(.number) \(.head.ref) \(.head.sha)"'`, `gh api repos/resper1965/n.360/commits/main --jq .sha` e `curl -s https://n360.ness.com.br/health`.
3. Seguir o rito da seção 3 a partir do primeiro item em aberto.
