# MCP do agente consultor: endereço e cobertura por aplicação

Investigação de 04/12/2026 (biblioteca `@cloudflare/workers-oauth-provider` 1.2.4). Fatos com arquivo e linha; o que não foi verificado está no fim.

## 1. Migração do endereço do MCP (niso para n360)

**Como a biblioteca prende o recurso.**
- Cada grant e cada token carrega UM recurso (audiência). `validateAccessToken` devolve `null` se a audiência gravada não for igual (`isExactResource`) ao recurso configurado (`node_modules/@cloudflare/workers-oauth-provider/dist/oauth-provider.js:2943-2950`).
- No pedido de autorização e na troca do código, `resource` precisa ser um URI válido (`resource_invalid`) e casar com o recurso configurado (`resource_mismatch`, `:1723-1731`, `:405-408`). `resource` ausente assume o recurso único.
- Por isso, trocar `resourceMetadata.resource` num provider só invalidaria todo token e grant emitido para o niso. Não há lista de aliases nem `resourceMatches` configurável: a comparação só ignora maiúscula em esquema e host (`:994`).
- O modo de um recurso só (`OAuthProvider` com `apiRoute`) exige que a rota esteja sob o recurso (`assertRouteCoveredByResource`, `:2772`). Aceitar dois recursos no MESMO provider exigiria o modo por papéis (`OAuthAuthorizationServer` + um `OAuthResourceServer` por recurso, `docs/resource-servers.md`), que também fixa um `issuer` único e troca `env.OAUTH_PROVIDER` por `getOAuthApi`: reescrita do fluxo de autorização, risco alto para conectores vivos.

**Resposta: dá para aceitar dois recursos ao mesmo tempo**, sem tocar na biblioteca: dois `OAuthProvider` (um por recurso) sobre o mesmo KV, despachados pelo host (`providerDoHost`, `src/index.ts`). Clientes, grants e tokens ficam no mesmo `OAUTH_KV`; cada host anuncia o próprio recurso e o próprio issuer (a origem da requisição, como já era).

**Descoberta.** O cliente MCP chama `/mcp` sem token, recebe 401 com `resource_metadata` e lê `/.well-known/oauth-protected-resource/mcp` NO MESMO host; o `resource` do documento tem de ser a URL conectada. Daí o despacho por host: no n360 sai `https://n360.ness.com.br/mcp`, no niso sai `https://niso.ness.com.br/mcp` (`test/mcp-dominio.test.ts`, `test/url-canonica.test.ts`).

**Conectores já emitidos.** Claude Code, Cursor e Codex guardam a URL do servidor e o token/refresh. Eles seguem chamando `niso.ness.com.br/mcp`, `/oauth/token` e `/.well-known`: o `fica()` mantém esses caminhos no host niso sem 308 (`src/config/url.ts`, `FICAM`) e o provider legado valida o token com o recurso de antes. O refresh também (provado em teste). Nada quebra. Token do niso no host n360 dá 401 (e vice-versa): é o esperado, o conector refaz o login se o dono trocar a URL dele.

**Não se faz:** redirecionar (308) o `/mcp` do niso (cliente MCP não segue de forma confiável) nem remover `RECURSO_MCP_LEGADO`. Remover o legado só depois de medir que nenhum conector usa mais o niso (não há essa métrica hoje) e avisar os clientes.

**Troca de ambiente.** `env.OAUTH_PROVIDER` é gravado pela biblioteca no objeto `env`, que o runtime reaproveita; com dois providers o helper de um serviria ao outro (recurso errado). Por isso o despacho passa uma cópia do `env` por requisição (`{ ...env }`, `src/index.ts`).

## 2. Cobertura por aplicação (agente consultor, `/mcp`)

| App | O agente consultor alcança? | Onde está provado |
|---|---|---|
| n.iso | Sim: `niso_ler`/`niso_executar` sobre `/api/v1/...`, ferramentas nomeadas, decisões, roteiros e skills (`src/mcp/contexto.ts`, `src/mcp/skills-gerado.ts`). 403 por módulo na faixa `iso` (`FAIXA_DO_SEGMENTO`, `src/modulos.ts`). | `test/mcp-remoto.test.ts`, `test/agente-paridade.test.ts` |
| n.privacy | Sim: `niso_privacy_*` (só rascunho), leitura nomeada, roteiros e skills. Rascunhos de IA ficam na tela (`FORA_DO_AGENTE`). 403 por módulo na faixa `privacy`. | idem |
| n.ot | **Não, de propósito.** | abaixo |

**n.ot: por que o agente não alcança.**
- `FORA_DO_AGENTE` recusa `/api/v1/projects/:id/ot` e sub-rotas com "o n.ot é só pela interface" (`src/middleware/agente.ts:98`, modelo de ameaças P0-2: o inventário do ARCiber não vai ao modelo). A recusa vem antes do 403 de módulo e vale com ou sem o módulo.
- A própria rota também recusa agente e chave de API (`src/routes/ot.ts:37-43`); `podeVerOt` falha fechado para agente (`src/services/ot-visibilidade.ts:3-9`).
- Dado do n.ot em rota do núcleo é filtrado: `requisitos-situacao` (`src/services/situacao-requisitos.ts:19`, `fonteVisivel` em `src/modulos.ts:142-150`), catálogo de requisitos e painel (`src/services/painel.ts:477-485`) não entregam fonte nem site do n.ot ao agente.
- `niso_ler`/`niso_executar` passam por `resolverAgente`, então o mesmo bloqueio vale por elas (`src/mcp/servidor.ts:316`, `caminhoSeguro` só impede rota pública e de login).
- Teste: `test/agente-paridade.test.ts:84` (`GET /projects/p-a/ot/requisitos` é 403).
- O n.ot tem OUTRO MCP, separado: `/ot-coleta/mcp` (`src/index.ts`, `src/mcp/ot-coleta.ts`), fora do OAuth, chave `otc_` por projeto, 4 ferramentas de COLETA (`ler_depara`, `criar_sessao_documental`, `registrar_achados`, `encerrar_sessao`): grava achado em rascunho, não lê inventário, quem revisa é a pessoa (`docs/n-ot-agente.md`).

**O que o agente consultor consegue por módulo.** n.iso: ler tudo e gravar adequação (controles, SoA, riscos, evidência, política em rascunho), decidir só com "sim" e motivo. n.privacy: ler RoPA, DPIA, requisitos, titular, incidentes, terceiros; gravar rascunho. n.ot: nada (nem ler); a coleta de documentos é pelo MCP de coleta.

**O que falta para o n.ot ser coberto como os outros** (não feito, e depende de decisão do dono sobre o modelo de ameaças P0-2):
1. Decisão de que parte do n.ot pode sair para o modelo (hoje: nenhuma). Sem ela, abrir qualquer rota é regressão de segurança.
2. Ferramentas nomeadas `niso_ot_*` (leitura de situação, lacunas, sites sem inventário), com máscara do n.ot, como `niso_privacy_*`.
3. Retirar `ot` de `FORA_DO_AGENTE` só nas rotas aprovadas, com allow-list e teste (como `COMERCIAL_DO_AGENTE`), e ajustar `podeVerOt` e `fonteVisivel`.
4. Mapa e roteiros do n.ot em `src/mcp/contexto.ts` e uma skill (`agent-skills`), e o texto de consentimento em `ALCANCE_PAPEL` (`src/routes/oauth-autorizacao.ts`).
5. Texto de `instructions` e `niso_contexto`: hoje dizem "n.iso e n.privacy" (`src/mcp/contexto.ts:7,20`), o que é VERDADE para o agente. Só passa a "n.360 com os 3 módulos" quando 1 a 4 existirem. Observação: `niso_contexto` lista `n.ot` em "Módulos deste projeto" quando o projeto o tem (`contexto.ts:110`), embora o agente não o alcance.

Por isso a Parte C (ajustar contexto, mapa e skills para os 3 módulos) NÃO foi feita.

## 3. Não verificado

- Conectores reais em produção (Claude Code, Cursor, Codex, ChatGPT) contra o provider novo: só testes no workerd local. O refresh do conector legado foi provado em teste, o refresh no n360 não tem teste próprio (mesmo código).
- Se algum cliente MCP rejeita o `issuer` por host; não há `issuer` fixo, cada host devolve o seu.
- Rota do Worker no Cloudflare para `n360.ness.com.br/mcp` e `/oauth` (já é o host do app; não conferi no painel).
- O widget/DNS e a allowlist de IP do tenant no host novo.
