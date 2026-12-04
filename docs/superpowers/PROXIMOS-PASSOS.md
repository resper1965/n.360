# Próximos passos (estado em 04/12/2026)

Fonte do plano: `docs/superpowers/plans/2026-12-04-ux-execucao.md`. Este arquivo é o ponteiro de retomada: execute de cima para baixo.

## Estado

| Item | Valor |
|---|---|
| `main` | `17153e1` (Etapa 5a, #683) |
| P2 / PR-02 (estados) | mergeado (#673, `d0d4883`) |
| Etapa 0 (gate no Actions) | mergeada (#675, #676) |
| Etapa 0b | 0b.2 concluída (#675 e #678). 0b.1 concluída: `npm audit fix` (#678) e Dependabot (#652, #653, #656, #654). 0b.3 CodeQL aguarda o dono: `gh workflow enable codeql.yml --repo resper1965/n.360` |
| Etapa 1 (Onda 1) | mergeada (#677, `b616982`) |
| Etapa 2 (n.ot) | mergeada (#680, `297f85e`) |
| Etapa 3 (n.privacy) | mergeada (#679, `d83014d`) |
| Etapa 4 (n.iso e modal de decisão) | mergeada (#682, `5e39ac4`) |
| Etapa 5a (menu por papel e "onde estou") | mergeada (#683, `17153e1`) |
| Etapa 5b (início e aterrissagem por papel) | em PR (#684), branch `claude/ux-etapa-5b-inicio` |
| Etapa 7 (segurança) | em PR, branch `claude/ux-etapa-7-seguranca`; o merge espera a aprovação do dono |
| Etapa 6 (aceite e canal do titular) | mergeada (#681, `51272bd`) |

Decisão do dono tomada (PR #685): o endereço do MCP passa a ser `n360.ness.com.br/mcp` (`RECURSO_MCP`); o niso segue como recurso legado (`RECURSO_MCP_LEGADO`) para os conectores já emitidos, por dois providers escolhidos pelo host. Ver `docs/agente/mcp-cobertura-e-migracao.md`.

## Passos do agente, em ordem

1. Conferir o estado real:
   ```bash
   gh api "repos/resper1965/n.360/pulls?state=open" --jq '.[]|select(.head.ref|startswith("claude/"))|"#\(.number) \(.head.ref) \(.head.sha)"'
   gh api repos/resper1965/n.360/commits/main --jq .sha
   curl -s https://n360.ness.com.br/health
   ```
2. Etapa 5b: seguir o rito (revisão `opus`, Codex, gate, merge) no PR aberto.
3. Etapa 7: revisão de segurança (`opus`), Codex e gate no PR aberto; só o dono aprova o merge.
4. Pendência do dono: CodeQL (comando acima).

## Frase de retomada

> Leia `docs/superpowers/PROXIMOS-PASSOS.md` e `docs/superpowers/plans/2026-12-04-ux-execucao.md` e execute a partir do passo 1.
