# Próximos passos (estado em 04/12/2026)

Fonte do plano: `docs/superpowers/plans/2026-12-04-ux-execucao.md`. Este arquivo é o ponteiro de retomada: execute de cima para baixo.

## Estado

| Item | Valor |
|---|---|
| `main` | `5e39ac4` (Etapa 4, #682) |
| P2 / PR-02 (estados) | mergeado (#673, `d0d4883`) |
| Etapa 0 (gate no Actions) | mergeada (#675, #676) |
| Etapa 0b | 0b.2 concluída (#675 e #678). 0b.1 parcial: `npm audit fix` feito (#678); Dependabot em andamento por outro agente (não mexer em `package*.json`). 0b.3 CodeQL aguarda o dono: `gh workflow enable codeql.yml --repo resper1965/n.360` |
| Etapa 1 (Onda 1) | mergeada (#677, `b616982`) |
| Etapa 2 (n.ot) | mergeada (#680, `297f85e`) |
| Etapa 3 (n.privacy) | mergeada (#679, `d83014d`) |
| Etapa 4 (n.iso e modal de decisão) | mergeada (#682, `5e39ac4`) |
| Etapa 5a (menu por papel e "onde estou") | em PR, branch `claude/ux-etapa-5a-menu` |
| Etapa 7 (segurança) | aguarda aprovação do dono |
| Etapa 6 (aceite e canal do titular) | mergeada (#681, `51272bd`) |

## Passos do agente, em ordem

1. Conferir o estado real:
   ```bash
   gh api "repos/resper1965/n.360/pulls?state=open" --jq '.[]|select(.head.ref|startswith("claude/"))|"#\(.number) \(.head.ref) \(.head.sha)"'
   gh api repos/resper1965/n.360/commits/main --jq .sha
   curl -s https://n360.ness.com.br/health
   ```
2. Etapa 5a: seguir o rito (revisão `opus`, Codex, gate, merge) no PR aberto.
3. Depois da 5a: 5b. A Etapa 7 só começa com a aprovação do dono.
4. Pendências do dono: CodeQL (comando acima) e Dependabot (0b.1).

## Frase de retomada

> Leia `docs/superpowers/PROXIMOS-PASSOS.md` e `docs/superpowers/plans/2026-12-04-ux-execucao.md` e execute a partir do passo 1.
