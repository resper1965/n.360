# Próximos passos (estado em 04/12/2026)

Fonte do plano: `docs/superpowers/plans/2026-12-04-ux-execucao.md`. Este arquivo é o ponteiro de retomada: execute de cima para baixo.

## Estado

| Item | Valor |
|---|---|
| `main` | `82f706b` (#670 DS 2.5 e #672 plano, mergeados) |
| PR-02 (estados) | branch `claude/ux-pr02-estados`, com a `main` em 82f706b mesclada; é o próximo: abrir o PR, gate, merge |
| Workflow do gate | `.github/workflows/gate.yml` na `main`; roda quando existir a variável `GATE_NO_ACTIONS=true` |

## Comando do dono (PowerShell, qualquer pasta)

```powershell
gh variable set GATE_NO_ACTIONS --body true --repo resper1965/n.360
```

Para o PR-02, depois do gate verde, grave `gate/local=success` no SHA da cabeça do PR (rito, passo 9).

## Passos do agente, em ordem

1. Conferir o estado real:
   ```bash
   gh api "repos/resper1965/n.360/pulls?state=open" --jq '.[]|select(.head.ref|startswith("claude/"))|"#\(.number) \(.head.ref) \(.head.sha)"'
   gh api repos/resper1965/n.360/commits/main --jq .sha
   curl -s https://n360.ness.com.br/health
   ```
2. (feito) #672 e #670 mergeados; main em `82f706b`.
3. (feito) conferir `/health` com o SHA da main.
4. PR-02: a branch está pronta (merge e as duas tarefas do item P2 feitos); abrir o PR e seguir o rito.
5. Etapa 0 do plano (PR de teste do Actions, depois o PR `claude/ci-gate-rapido`).
6. Etapas 0b e 1 em paralelo, e as demais na ordem do painel (seção 1 do plano).

## Frase de retomada

> Leia `docs/superpowers/PROXIMOS-PASSOS.md` e `docs/superpowers/plans/2026-12-04-ux-execucao.md` e execute a partir do passo 1.
