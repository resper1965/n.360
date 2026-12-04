#!/usr/bin/env bash
# Portão de PR, na máquina de quem mergeia: roda TUDO (tipos, build e testes do frontend, build do MCP, testes do backend e o
# E2E) e só então marca o commit com o status `gate/local`, que a regra da `main` exige. Substitui o build de branch do Workers
# Builds, que levava ~14 min, não rodava o E2E e não deixava ler o log por linha de comando.
#
#   bash scripts/ci/gate.sh          # no checkout do PR, árvore limpa; o status vai para o HEAD
#   GATE_SEM_STATUS=1 bash ...       # só roda, sem marcar o commit (uso local)
#   GATE_PASSO=<nome> bash ...       # só um grupo de passos (jobs paralelos do Actions; nunca marca o commit): tipos-e-build,
#                                    # frontend, backend ou e2e. GATE_SHARD=<i>/<n> fatia a suíte do backend. Sem elas roda tudo.
#
# Também roda no Actions (.github/workflows/gate.yml), que faz checkout do SHA da cabeça do PR (então o `git rev-parse HEAD`
# daqui é esse SHA), exporta GATE_SEM_STATUS=1 (sem token: quem grava o status é o job `status`), GATE_BACKEND_WORKERS (nº de CPUs) e GATE_PLAYWRIGHT_DEPS=1.
#
# Uma suíte por vez (nunca duas ao mesmo tempo: a máquina estoura timeout). `--retry=1` repete um teste que falhou uma vez,
# então um flake isolado não derruba o portão, mas o log mostra a repetição. O log inteiro fica em $LOG.
set -uo pipefail
cd "$(git rev-parse --show-toplevel)"
SHA=$(git rev-parse HEAD)
REPO=${GATE_REPO:-resper1965/n.360}
LOG="${TMPDIR:-${TEMP:-/tmp}}/gate-${SHA:0:10}.log"
: > "$LOG"

# Node >= 22 (undici 7/8 e workerd exigem). Abaixo disso o vitest do frontend quebra ao carregar
# o undici com um erro críptico ("Cannot read properties of undefined (reading 'bind')"); falhar
# claro aqui poupa a caçada. Veja .nvmrc / engines.node.
NODE_MAJOR=$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)
if [ "${NODE_MAJOR:-0}" -lt 22 ]; then
  echo "Node $(node -v 2>/dev/null || echo '?') — o projeto exige Node >= 22 (veja .nvmrc). Rode: nvm install 22 && nvm use 22"
  exit 2
fi

[ -z "$(git status --porcelain)" ] || { echo "Árvore suja: o status vale para um commit, commite antes."; exit 2; }

marcar() { # estado descrição
  [ "${GATE_SEM_STATUS:-0}" = "1" ] && return 0
  [ -n "${GATE_PASSO:-}" ] && return 0 # um passo isolado (job do Actions) nunca marca o commit
  gh api -X POST "repos/$REPO/statuses/$SHA" -f state="$1" -f context="gate/local" -f description="${2:0:130}" >/dev/null \
    || echo "Aviso: não consegui gravar o status no GitHub."
}

# O local do lock evita dois portões ao mesmo tempo.
LOCK="${TMPDIR:-${TEMP:-/tmp}}/gate.lock"
mkdir "$LOCK" 2>/dev/null || { echo "Outro portão está rodando ($LOCK). Espere ou apague o lock se morreu."; exit 3; }
trap 'rmdir "$LOCK" 2>/dev/null' EXIT

marcar pending "rodando em $(hostname)"
inicio=$(date +%s)
# Roda o vitest. Se ele sair com erro, mas SÓ porque um worker não subiu ('Failed to start forks worker', timeout de carga: todos os
# testes passaram e nenhum falhou), repete apenas esses arquivos, sozinhos. Falha de teste de verdade continua reprovando.
rodar_vitest() { # diretorio args...
  local dir=$1; shift
  local saida; saida=$(mktemp)
  (cd "$dir" && npx vitest run "$@") >"$saida" 2>&1; local rc=$?
  cat "$saida"
  # O pool do backend (cloudflare-pool) diz "Failed to start cloudflare-pool worker" / "Timeout starting cloudflare-pool runner" e, ao
  # morrer, deixa arquivos sem rodar e outros com falha de tabela: lista de arquivos não basta. Repete a suíte inteira, uma vez, com menos workers.
  # Falha de verdade falha de novo e reprova.
  if [ $rc -ne 0 ] && grep -qE "Failed to start (forks|cloudflare-pool) worker|Timeout starting cloudflare-pool" "$saida"; then
    echo ">> worker que não subiu por carga da máquina; repetindo a suíte com menos workers"
    local resto=(); for a in "$@"; do case "$a" in --maxWorkers=*) ;; *) resto+=("$a");; esac; done
    (cd "$dir" && npx vitest run "${resto[@]}" --maxWorkers=2); rc=$?
  fi
  rm -f "$saida"; return $rc
}

passo() { # nome comando...
  local nome=$1; shift
  echo "== $nome"
  echo "== $nome" >> "$LOG"
  if ! "$@" >> "$LOG" 2>&1; then
    echo "FALHOU: $nome (log completo: $LOG). Fim do log:"; tail -40 "$LOG"
    marcar failure "falhou: $nome"
    exit 1
  fi
}

# Instala só quando o package-lock mudou desde a última instalação naquela pasta (marca em node_modules/.lock-sha). O ship.sh
# reaproveita o mesmo worktree, então na maior parte dos PRs nada é instalado.
instalar() { # dir nome args-do-npm...
  local dir=$1 nome=$2; shift 2
  local marca="$dir/node_modules/.lock-sha" atual
  atual=$(git hash-object "$dir/package-lock.json")
  [ -f "$marca" ] && [ "$(cat "$marca")" = "$atual" ] && return 0
  passo "$nome" bash -c "cd '$dir' && npm $*"
  echo "$atual" > "$marca"
}

# Só os passos do GATE_PASSO (vazio = todos, como sempre foi).
quer() { [ -z "${GATE_PASSO:-}" ] || [ "$GATE_PASSO" = "$1" ]; }

# --include=dev nas três: com NODE_ENV=production (esta máquina) o npm ci pula as devDependencies e o tsc não acha o vitest.
# A raiz entra em todo passo: os testes do frontend importam ../src (zod) e o E2E sobe o Worker.
instalar . "Raiz: instalar" ci --include=dev --no-audit --no-fund
if quer tipos-e-build; then
  passo "Tipos" npx tsc --noEmit
  # Varre o repositório (inclusive .md) atrás de nome de cliente/pessoa: roda também em PR só de documentação, que pula o backend.
  passo "Sem dado de cliente" npx vitest run test/sem-dado-de-cliente.test.ts --maxWorkers=1 --testTimeout=30000 --hookTimeout=30000
fi
if quer tipos-e-build || quer e2e; then
  instalar frontend "Frontend: instalar" ci --include=dev --no-audit --no-fund
  passo "Frontend: build" bash -c "cd frontend && npm run build"
fi
if quer frontend; then
  instalar frontend "Frontend: instalar" ci --include=dev --no-audit --no-fund
  passo "Frontend: testes" rodar_vitest frontend --maxWorkers=3 --testTimeout=30000 --retry=1
fi
if quer tipos-e-build; then
  instalar mcp-server-niso "MCP: instalar" ci --include=dev --no-audit --no-fund
  passo "MCP: build" bash -c "cd mcp-server-niso && npm run build"
  # Auditoria de dependências (Etapa 0b.2): alta ou crítica reprova nos três pacotes. Roda todos antes de decidir, para listar tudo.
  # --include=dev: com NODE_ENV=production o npm audit omitiria as ferramentas que o próprio gate executa (vite, vitest, playwright).
  # GATE_AUDIT_BLOQUEIA=0 só avisa (saída de emergência se o registry do npm cair ou aparecer uma vulnerabilidade sem correção); o padrão bloqueia.
  auditar() {
    local rc=0 d
    for d in . frontend mcp-server-niso; do (cd "$d" && npm audit --audit-level=high --include=dev) || rc=1; done
    [ $rc -eq 0 ] || [ "${GATE_AUDIT_BLOQUEIA:-1}" != "1" ]
  }
  passo "Auditoria de dependências" auditar
  # O teste do script do Zeek (SECURITY.md, n.ot L3) roda com o Python da máquina; sem Python, avisa e segue.
  PY=""; for c in python3 python; do "$c" -c "import sys" >/dev/null 2>&1 && { PY=$c; break; }; done  # o atalho da loja do Windows existe e falha
  if [ -n "$PY" ]; then passo "Sensor de rede: resumo do Zeek" "$PY" scripts/test_n_ot_resumo_zeek.py
  else echo "Aviso: sem Python, o teste scripts/test_n_ot_resumo_zeek.py não rodou." | tee -a "$LOG"; fi
fi
if quer backend; then
  # Workers fixos (o padrão do vitest é núcleos - 1, e 19 workerd ao mesmo tempo estouram tempo nesta máquina) e 30 s por teste,
  # como o frontend: sob carga, teste de login e de lote passava dos 5 s e a repetição achava o banco da primeira tentativa.
  # O teste de desempenho do painel mede tempo de relógio: no meio da suíte paralela ele mede a carga da máquina, não o painel.
  # Sai da rodada principal (filtro por nome, regex) e roda sozinho, com um worker, logo depois (na fatia 1, se houver fatias).
  DESEMPENHO='mediana do painel abaixo de 300 ms'
  passo "Backend: testes" rodar_vitest . --exclude "nISO/**" --retry=1 --testTimeout=30000 --hookTimeout=30000 --maxWorkers=${GATE_BACKEND_WORKERS:-8} ${GATE_SHARD:+--shard=$GATE_SHARD} -t "^(?!.*$DESEMPENHO)"
  case "${GATE_SHARD:-1/1}" in 1/*) passo "Backend: desempenho do painel" npx vitest run test/painel.test.ts -t "$DESEMPENHO" --maxWorkers=1 ;; esac
fi
if quer e2e; then
  # GATE_PLAYWRIGHT_DEPS=1 (runner do Actions, VM limpa): instala também as bibliotecas de sistema do Chromium. Local: igual a antes.
  PW_DEPS=""; [ "${GATE_PLAYWRIGHT_DEPS:-0}" = "1" ] && PW_DEPS="--with-deps"
  passo "E2E: navegador" bash -c "cd frontend && npx playwright install $PW_DEPS chromium"
  # CI=1: uma nova tentativa por teste (playwright.config.js), como o --retry=1 do backend
  passo "E2E (Chromium)" bash -c "cd frontend && CI=1 npx playwright test --workers=2"
fi

dur=$(( $(date +%s) - inicio ))
marcar success "tipos, testes, build e E2E em $((dur/60)) min"
echo "Portão verde em $((dur/60)) min para ${SHA:0:10}."
