# Gate de PR no GitHub Actions (atende o `gate/local` sozinho)

Data: 03/12/2026. Situação: **branch pronta; só liga com a variável de repositório `GATE_NO_ACTIONS=true`**. O Actions está ligado
no repositório (`db-migrate.yml` e `uptime.yml` `active`; os demais `disabled_manually` um por um), então um workflow novo chega
ativo: o interruptor é a variável, sem ela todos os jobs são pulados. Objetivo: o dono parar de gravar o status à mão
(`ship.sh`), sem mudar o gate (`scripts/ci/gate.sh`), que continua rodando local para o dono e os agentes.

## O que entrega

- `.github/workflows/gate.yml`, três jobs, todos com `vars.GATE_NO_ACTIONS == 'true'`, só PR do mesmo repositório e fora de rascunho:
  - `pendente` (`statuses: write`, sem checkout): grava `gate/local=pending` no SHA da cabeça.
  - `gate` (`contents: read`, **sem token**, `GATE_SEM_STATUS=1`): checkout do SHA da cabeça, Node 22, cache npm, `bash scripts/ci/gate.sh`,
    `timeout-minutes: 60`. É o único que executa código do PR (`npm ci`, testes).
  - `status` (`statuses: write`, **sem checkout**, `needs: gate`, `!cancelled()`: grava `failure` se o gate reprova e nada se a execução é cancelada): grava `success` ou `failure` no SHA da cabeça.
  - `concurrency` por PR cancelando a antiga; gatilho único `pull_request` na `main` (opened, synchronize, reopened, ready_for_review);
    ações já usadas no repo, fixadas por SHA.
- `scripts/ci/gate.sh`: só `GATE_PLAYWRIGHT_DEPS=1` -> `playwright install --with-deps` (VM limpa; só o valor `1` liga). Sem a variável
  o uso local é idêntico. Nenhuma verificação afrouxada.
- `test/workflows-gate.test.ts`: trava interruptor, gatilho único, mesmo repositório, gate sem token e sem `statuses: write`, só
  `pendente`/`status` com `statuses: write` e sem checkout, checkout do SHA da cabeça, nenhum `pull_request_target`.

## Decisões de desenho

1. **Dois jobs para o token.** O código do PR roda no `gate` (postinstall do `npm ci`, testes). Com `statuses: write` ali, ele poderia
   gravar `gate/local=success` em qualquer SHA. Por isso o `gate` não tem token e o status sai de um job que não executa nada do PR.
2. **Checkout do SHA da cabeça, não do merge sintético.** O padrão de `pull_request` é um merge commit que a ruleset não vê.
3. **Não exigimos a base atual no head.** A ruleset tem `strict_required_status_checks_policy: true`: branch desatualizada não mergeia.
   "Atualizar branch" gera SHA novo, que roda de novo. `edited` **não** está nos types: editar título/descrição dispararia um run no mesmo grupo de concorrência, cancelaria o gate em andamento e deixaria `gate/local` em `pending` (merge bloqueado até rerun). Troca de base é rara e a ruleset strict força atualizar a branch, o que gera `synchronize`. Alternativa: falhar cedo se o head não contém a `main`.
4. **Workers = `nproc`** (4 no público, 2 no privado) em vez de 8.
5. Porta 8787 e `/tmp/gate.lock` são livres numa VM nova; Python 3 e `gh` vêm na imagem.

## Custo e tamanho do runner (documentação do GitHub, 03/12/2026)

- Público: `ubuntu-latest` = 4 vCPU, 16 GB, 14 GB SSD; minutos **grátis e ilimitados**.
- Privado: 2 vCPU, 8 GB; minutos do plano, depois cobrados, **por push em PR** (~25–35 min, estimativa minha). Em privado, desligar a
  variável e voltar ao `ship.sh`, ou usar runner próprio (plano `2026-11-19-saida-do-github-actions.md`).
- **Dúvida real:** 519 arquivos de backend com `cloudflare-pool` em 4 vCPU/16 GB deve caber; em 2 vCPU/8 GB pode estourar tempo.

## Risco residual (honesto)

Com `pull_request`, o workflow e o `gate.sh` que valem são os **do HEAD do PR**. Quem escreve o PR pode editá-los para o job `gate`
passar sem testar (o separar o token impede gravar status em outro SHA e roubar o token, não isso). O status protege contra
**acidente** (teste quebrado esquecido), não contra quem escreve o PR. Opções para o dono, não aplicadas:

- (a) **Aceitar** e revisar todo diff em `.github/` e `scripts/ci/` antes de mergear (o Codex também revisa).
- (b) **Segundo status obrigatório** gravado por um workflow `pull_request_target` que **não faz checkout do código do PR** e só
  reprova quando a lista de arquivos do PR (via API) toca `.github/**` ou `scripts/ci/**`, exigindo um sinal humano (ex.: label
  aplicada pelo dono, ou aprovação) para ficar verde. Não implementado.
- `CODEOWNERS` **não ajuda aqui**: já existe `* @resper1965`, então `require_code_owner_review` exigiria o dono em todo PR; se os PRs
  saem com a conta do dono, ele não aprova o próprio PR e todo merge trava.

## Ligar (dono) e teste de aceite

1. Mergear este PR (nada roda: sem a variável os jobs são pulados). Ligar: `gh variable set GATE_NO_ACTIONS --body true`.
2. Abrir um PR de teste só com um comentário. Conferir: `gate/local` vai de `pending` para `success` **no SHA da cabeça**
   (`gh api repos/resper1965/n.360/commits/<head>/statuses`), sem gravar à mão, e o merge libera.
3. Segundo teste: um teste quebrado num PR de teste; esperado `failure` no SHA novo.
4. Medir a duração real; decidir se mantém ligado.
5. Ao ligar, **atualizar o AGENTS.md** (~linha 1159: "gravado pelo `gate.sh`, via `ship.sh`") e a seção 0 do runbook.

## O que não foi provado

Não há runner aqui: o workflow **nunca rodou**. Não provados: sintaxe aceita pelo GitHub (só parse YAML local e testes de texto, sem
actionlint); tempo e memória em 4 vCPU; `--with-deps` na imagem atual; `statuses: write` por job gravando o contexto; **a ruleset
aceitar o status vindo do app do Actions** (ela não fixa `integration_id`; um `gh` local também grava, então não há distinção);
**PR do Dependabot**: o `github.token` dele é só leitura e `vars`/segredos podem não chegar, então os jobs `pendente`/`status`
podem falhar nele; `CI=true` no runner (muda comportamento de ferramentas; o gate já usa `CI=1` no Playwright); SHA das ações contra o
GitHub (já usadas em outros workflows; sessão sem acesso à API do repo).
