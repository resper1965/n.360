# Próximos passos (estado em 04/12/2026)

Fonte do plano: `docs/superpowers/plans/2026-12-04-ux-execucao.md`. Este arquivo é o ponteiro de retomada: execute de cima para baixo.

## Estado

| Item | Valor |
|---|---|
| `main` e produção | `bba193fd366eb1edfc1aa21d8f3f1e504acaab42` |
| PR #670 (DS 2.5) | aprovado, Codex limpo, gate verde; cabeça `150809031b1154117fee5728b108d945d556b927`; aguarda `gate/local` |
| PR #672 (plano e auditoria, só docs) | cabeça `23211e818b4d2be961f33cda3309e802581a6806`; gate local iniciado em 04/12 09:50 UTC, saída em `<scratchpad>/gate-plano2.txt` |
| PR-02 (estados) | branch `claude/ux-pr02-estados`, aprovado; abre PR depois do #670 |
| Workflow do gate | `.github/workflows/gate.yml` na `main`; roda quando existir a variável `GATE_NO_ACTIONS=true` |

## Comandos do dono (PowerShell, qualquer pasta)

```powershell
gh variable set GATE_NO_ACTIONS --body true --repo resper1965/n.360
gh api -X POST repos/resper1965/n.360/statuses/150809031b1154117fee5728b108d945d556b927 -f state=success -f context=gate/local -f description="gate de nuvem verde"
```

Para o #672, depois do gate verde:

```powershell
gh api -X POST repos/resper1965/n.360/statuses/23211e818b4d2be961f33cda3309e802581a6806 -f state=success -f context=gate/local -f description="gate de nuvem verde"
```

## Passos do agente, em ordem

1. Conferir o estado real:
   ```bash
   gh api "repos/resper1965/n.360/pulls?state=open" --jq '.[]|select(.head.ref|startswith("claude/"))|"#\(.number) \(.head.ref) \(.head.sha)"'
   gh api repos/resper1965/n.360/commits/main --jq .sha
   curl -s https://n360.ness.com.br/health
   ```
2. #672: ler `tail -3 <scratchpad>/gate-plano2.txt`. Com `EXIT=0` e `gate/local=success`, mergear. Sem `EXIT=`, rodar o gate de novo (rito, passo 9) em `/home/user/n.360` no SHA da cabeça.
   ```bash
   gh api repos/resper1965/n.360/commits/23211e818b4d2be961f33cda3309e802581a6806/status --jq .state
   gh api -X PUT repos/resper1965/n.360/pulls/672/merge -f merge_method=squash -f sha=23211e818b4d2be961f33cda3309e802581a6806
   ```
3. #670: com `gate/local=success`, mergear e conferir o `/health`.
   ```bash
   gh api repos/resper1965/n.360/commits/150809031b1154117fee5728b108d945d556b927/status --jq .state
   gh api -X PUT repos/resper1965/n.360/pulls/670/merge -f merge_method=squash -f sha=150809031b1154117fee5728b108d945d556b927
   ```
4. PR-02: em `/home/user/wt-pr02`, `git fetch origin main && git merge origin/main` (CHANGELOG com os dois lados), aplicar as duas tarefas do item P2 do plano, abrir o PR e seguir o rito.
5. Etapa 0 do plano (PR de teste do Actions, depois o PR `claude/ci-gate-rapido`).
6. Etapas 0b e 1 em paralelo, e as demais na ordem do painel (seção 1 do plano).

## Frase de retomada

> Leia `docs/superpowers/PROXIMOS-PASSOS.md` e `docs/superpowers/plans/2026-12-04-ux-execucao.md` (na `main` depois do #672; antes disso, na branch `claude/ux-pr02-estados`) e execute a partir do passo 1.
