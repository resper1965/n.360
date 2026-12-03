# Gate de PR no GitHub Actions (atende o `gate/local` sozinho)

Data: 03/12/2026. Situação: **branch pronta, nada habilitado**. O dono decide ligar. Objetivo: o dono parar de gravar o status à mão
(`ship.sh`), sem mudar o gate (`scripts/ci/gate.sh`), que continua rodando local para o dono e os agentes.

## O que entrega

- `.github/workflows/gate.yml`: `pull_request` na `main` (opened, synchronize, reopened, ready_for_review), só PR do mesmo
  repositório e fora de rascunho; `concurrency` por PR cancelando a execução antiga; `ubuntu-latest`, Node 22, cache npm dos três
  lockfiles; `permissions: contents: read, statuses: write`; `timeout-minutes: 60`; ações já usadas no repo, fixadas por SHA.
- `scripts/ci/gate.sh`: única mudança é `GATE_PLAYWRIGHT_DEPS=1` -> `playwright install --with-deps chromium` (VM limpa). Sem a
  variável, o comportamento é idêntico. Nenhuma verificação afrouxada.
- `test/workflows-gate.test.ts`: trava gatilho, permissões, mesmo repositório, SHA da cabeça, nenhum `pull_request_target`.

## Decisões de desenho

1. **Checkout do SHA da cabeça, não do merge sintético.** O padrão de `pull_request` é um merge commit que a ruleset não vê. Com
   `ref: head.sha`, o `git rev-parse HEAD` do gate.sh é o SHA certo e o script não precisou ler variáveis do Actions.
2. **Não exigimos a base atual no head.** A ruleset tem `strict_required_status_checks_policy: true`: branch desatualizada não
   mergeia. "Atualizar branch" gera SHA novo, que dispara de novo e é testado com a base atual. Falhar cedo por estar atrás economiza
   minutos só no privado. Alternativa, se o dono preferir: passo inicial que compara com `origin/main` e falha.
3. **Status gravado pelo próprio gate.sh** (`pending`, depois `success`/`failure`), com `GH_TOKEN=github.token`. Um passo final lê o status
   no SHA e falha o job se não estiver `success` (o script só "avisa" quando não consegue gravar).
4. **Workers = `nproc`** (4 no público, 2 no privado) em vez de 8 da máquina do dono.
5. Tudo o que o gate já faz fica igual: porta 8787 e `/tmp/gate.lock` são livres numa VM nova; Python 3 e `gh` vêm na imagem.

## Custo e tamanho do runner (documentação do GitHub, conferida em 03/12/2026)

- Repositório **público**: `ubuntu-latest` = 4 vCPU, 16 GB RAM, 14 GB SSD; minutos **grátis e ilimitados**.
- Repositório **privado**: `ubuntu-latest` = 2 vCPU, 8 GB; minutos do plano, depois cobrados. Cada execução (~25–35 min, estimativa:
  o gate local leva 22–30 min com 8 workers; com 4 vCPU não sei se fica igual) custa esses minutos **por push em PR**. Com 20 PRs por
  semana e 2 pushes cada, são ~1.000–1.400 min/semana. Por isso o workflow nasce desabilitado e o plano de voltar a privado
  (`2026-11-19-saida-do-github-actions.md`) segue valendo: em privado, desabilitar o `gate.yml` e voltar ao `ship.sh`, ou usar runner próprio.
- **Dúvida real:** 519 arquivos de backend com `cloudflare-pool` (workerd) em 4 vCPU/16 GB deve caber; em 2 vCPU/8 GB pode estourar
  tempo de teste (o gate já tem repetição para "worker que não subiu"). Só o primeiro PR mostra.

## Risco conhecido e mitigação

Num `pull_request` do mesmo repositório, o workflow que vale é o **da branch do PR**: quem abre o PR pode editar `gate.yml` ou
`gate.sh` para gravar `success` sem testar. Quem pode isso já tem escrita no repositório, e o merge exige PR; mitigação atual: o dono
revisa e mergeia todo PR e o Codex revisa. O token também pode ser usado por código de teste do PR (escreve só status).

Propostas **não aplicadas** (decisão do dono):
- CODEOWNERS já tem `/.github/ @resper1965`. Só vale se a ruleset ligar `require_code_owner_review` (hoje `false`, com 0 aprovações
  exigidas). Ligar exige que o dono aprove todo PR que toque `.github/` ou `scripts/ci/`: acrescentar `/scripts/ci/ @resper1965` ao CODEOWNERS.
- Ruleset de caminho restrito (`.github/workflows/**` e `scripts/ci/**`) com aprovação obrigatória, se o plano do GitHub permitir.
- Mais forte: status gravado por GitHub App ou usuário que o PR não controla, em vez do `github.token`. Mais trabalho, ainda não necessário.

## Habilitar (dono) e teste de aceite

1. Mergear este PR. Habilitar: `gh api -X PUT repos/resper1965/n.360/actions/workflows/gate.yml/enable` (ou UI).
2. Abrir um PR de teste só com um comentário. Conferir: o workflow Gate roda, `gate/local` fica `pending` e depois `success` **no SHA
   da cabeça do PR** (`gh api repos/resper1965/n.360/commits/<head>/statuses`), sem ninguém gravar à mão, e o merge libera.
3. Segundo teste: push de commit que quebra um teste num PR de teste; esperado `failure` no SHA novo e o `pending` antigo substituído.
4. Medir a duração real e decidir se mantém ligado (e o que fazer se o repo voltar a privado).

## O que não foi provado

Não há runner aqui: o workflow **nunca rodou**. Não provados: sintaxe aceita pelo GitHub (só parse YAML local e testes de texto),
tempo e memória em 4 vCPU, `--with-deps` na imagem atual, `gh` com `statuses: write` gravando o contexto, SHA das ações (já usadas
em outros workflows do repo; não revalidei contra o GitHub por falta de acesso da sessão).
