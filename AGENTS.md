# n.360 — Manifesto do Agente

Se voce esta lendo isto, voce e o agente responsavel por continuar o
desenvolvimento do **n.360**, a plataforma de GRC da ness., e dos seus
modulos: **n.iso** (ISO 27001/27701, em `/iso`), **n.privacy** (LGPD/ANPD, em
`/privacy`) e **n.ot** (ARCiber, ONS RO-CB.BR.01, em `/ot`; o que existe esta no item do n.ot em "O que e o n.360, em uma tela", abaixo). O repositorio, o Worker e o banco ainda se chamam `niso` por
historia; nao e o nome do produto.

Este arquivo descreve o que **existe hoje**. Historico de sprint vive no
`CHANGELOG.md` — nao acrescente narrativa de entrega aqui, ela envelhece e
passa a mentir para o proximo agente.

Convencao de escrita: AGENTS.md sem acentos, exceto em literal de codigo, de API ou de banco, que fica igual ao
codigo (mensagem de erro, nota gravada no banco, texto comparado num `WHERE` ou numa sonda).

## Regra numero um: nao afirme sem evidencia

Em 2026-08-03, tres resumos diferentes afirmaram que PRs estavam mergeados e
que migrations 0013–0018 tinham sido aplicadas. Nenhuma das duas coisas era
verdade. O custo foi real: cinco funcionalidades quebradas em producao
(criar ativo, criar webhook, criar e revogar API key, criar DPIA, mudanca de
escopo) e ninguem percebeu, porque os relatorios diziam que estava tudo bem.

Entao:

- **Mergeado** so depois de `git cat-file -e origin/main:<arquivo>` responder.
- **Aplicado** so depois de `PRAGMA table_info(...)` mostrar a coluna.
- **Em producao** so depois de uma sonda contra a API viva. Desde o item 0.2 do
  `enterprise-grade-plan.md` (hoje em `docs/arquivo/`), `/health` distingue versao — ele devolve o SHA do
  commit publicado, injetado no deploy:

  ```
  curl -s https://n360.ness.com.br/health
  # {"status":"ok","version":"<sha>","deployment_id":"...","deployed_at":"...","app_url":"https://n360.ness.com.br"}
  ```

  (`niso.ness.com.br/health` responde o mesmo: `/health` e `/api/*` ficam no dominio antigo.)

  Compare o `version` com o SHA que voce espera. `"dev"` significa que a var nao
  foi injetada — deploy feito fora do workflow.

  A sonda antiga continua util como segunda evidencia, porque prova COMPORTAMENTO
  e nao so um rotulo:

  ```
  curl -s -X POST -H "Content-Type: application/json" -d "{}" \
    https://n360.ness.com.br/api/v1/auth/login
  ```

  Codigo atual devolve o envelope completo:

  ```json
  {"error":"Payload inválido","details":[
    {"path":"email","message":"Invalid input: expected string, received undefined"},
    {"path":"password","message":"Invalid input: expected string, received undefined"}]}
  ```

  Formato anterior ao #34 devolvia os `issues` crus do zod dentro de `details`,
  com `"code"`, `"expected"`, `"received":"undefined"` e `"message":"Required"`.
  O que distingue e a forma de cada item, nao o envelope — `error` e `details`
  existem nos dois. `test/validation-contract.test.ts` fixa esse contrato.

Cole a saida. Sem saida colada, a afirmacao nao conta.

E vale para contagem tambem: o PR que introduziu esta regra afirmou "46 tabelas"
porque `grep -c 'CREATE TABLE'` contou duas linhas de COMENTARIO, e "7 de 23
testes mockam o D1" porque `grep vi.fn()` casa mock de qualquer coisa. Os
numeros certos eram 44 e 2 de 22. `grep` conveniente nao e evidencia — confira o
que o padrao realmente casou antes de escrever o numero. **Todo numero neste arquivo
traz ao lado o comando que o mede**; numero sem comando nao entra.

## O que e o n.360, em uma tela

- **Um Worker, um banco (D1 `niso-db`), um deploy.** O endereco canonico e `https://n360.ness.com.br`
  (`APP_URL` em `wrangler.jsonc`). `/` e o Inicio do n.360 (a lista dos projetos que a pessoa alcanca, sem projeto ativo; o cliente ve o projeto dele ja aberto) e o grupo "Conta e acessos",
  `/iso*` a casca do n.iso, `/privacy*` a do n.privacy e `/ot*` a do n.ot. O CAMINHO decide a casca (`frontend/src/produto.js`);
  o servidor entrega o mesmo `login.html` para todos.
- **Um cadastro so.** Partes, itens, documentos, RoPA, DPIA, evidencias, pedidos e incidentes sao do nucleo e
  servem aos dois modulos. O que e so de um modulo fica na faixa dele.
- **A trava e do servidor:** `src/modulos.ts` poe cada rota de projeto numa faixa (`nucleo`, `iso`, `privacy`, `ot`).
  Faixa de modulo exige o modulo no projeto (`projeto_modulos`) **e** na pessoa (`usuario_modulos`, migration
  0066); senao 403. Rota nova de projeto sem faixa reprova em `test/modulos-produto.test.ts`.
- **n.ot (spec `2026-10-30-n-ot-modulo-n360-design`, fatias N1 a N4 e P1-1, migrations 0089 a 0092):** faixa `ot`, todas as rotas
  sob `/api/v1/projects/:projectId/ot/…`: catalogo RO-CB.BR.01 Rev.00 (`GET …/ot/requisitos`), inventario (sites, zonas, ativos,
  fluxos, acesso por site), coleta em lotes, revelar e conformidade em `src/routes/ot.ts`; indicadores, exportacao e IA em
  `src/routes/ot-saidas.ts`.
  A spec-mae do n.ot (`2026-10-30-n-ot-modulo-n360-design`) e o modelo de ameacas (P0-1 a P0-8) nao estao neste repositorio; as
  regras P0 em vigor sao as deste arquivo (este bullet e todo trecho que cita P0) e as dos testes que as travam (`grep -ln "P0-[0-9]" test/*.test.ts`).
  Duas regras do modelo de ameacas que nao podem regredir: **P0-1, o `ot` nunca e concedido automaticamente** (o gatilho
  `usuario_modulos_padrao` nao o da a ninguem, e habilitar o `ot` no projeto nao o da aos clientes; so `PUT /users/:id/modulos`
  ou `POST /users` com `modulos`, com trilha; a caixa do n.ot na tela Usuarios nunca nasce marcada) e **P0-2, sem chave de API
  nem agente MCP** (`otApp` responde 403 a `apikey:` e a `agente`; `/projects/:id/ot` esta em `FORA_DO_AGENTE`). Frontend:
  casca `/ot` com uma tela (`views/ot.js`) e subtelas no endereco (`?ot=`, `TELAS_OT` em `frontend/src/ot-navegacao.js`; menu `SO_OT`
  em `produto.js`, tres grupos em `frontend/login.html`, mostrados por `atualizarItemOt`). **Vocabulario (spec `2026-11-26-n-ot-implantacao-e-operacao-design`):**
  cada site esta em **Implantacao** (4 etapas: 1 Cadastrar, 2 Levantar, 3 Revisar, 4 Aprovar a base), em **Operacao** ou em **Obra**.
  Quem decide e o servidor: `areaEEtapa` e `faltaParaAvancar` (puras, `src/services/ot-fase.ts`) alimentam `GET /ot/sites/:id/situacao`
  (`area`, `etapa`, `falta`, `ativos`) e `por_site[].area/etapa` do painel; a fase do banco (`ot_sites.fase`) nao mudou e a tela so traduz
  (`AREA`, `ETAPAS_IMPLANTACAO`, `rotuloDaArea` em `ot-comum.js`). Os nomes antigos de modo e de fase nao aparecem mais em tela.
  **Menu em tres grupos:** Operacao (Painel, Sites, Desvios de todos os sites, Assessment RO-CB.BR.01, Relatorios), Implantacao (Sites em implantacao)
  e Configuracao, so de quem edita: Acessos de tecnicos (`montarAcessos`, `views/ot.js`), Sondas (so com `ver_sondas`), Agente de coleta e Integracao ness.OS
  (`views/ot-configuracao.js`; as tres vieram da tela unica de acessos e sondas, que foi dividida) e Fornecedores de OT. **Painel e a tela inicial** (`views/painel.js`, `?modulo=ot`): sem `?ot=` abre a tela
  que o servidor manda (`tela_inicial`), `?ot=painel` abre o Painel e o `?ot=inicio` antigo cai nele; o Inicio do n.ot saiu. Sites e Site (`views/ot-site.js`):
  na Implantacao e na Obra o site e um assistente de 4 etapas, uma por vez (abas `cadastrar`, `levantar`, `revisar`, `base`; as seguintes ficam "ainda nao"; o cartao "Para avancar" mostra `falta`);
  na Operacao ha cinco abas, Desvios primeiro: `desvios`, `saude` (Saude da coleta), `inventario` (so leitura), `mudancas` (lotes do site depois da base aprovada, abertas, concluidas e recusadas dos ultimos 7 dias; "Registrar mudanca" abre uma visita) e `revalidacao` (prazo para todos; a lista de ativos do ARCiber a revalidar so para quem tem `aprovar_lote`).
  **Links profundos:** `?ot=site&site=<id>&aba=<aba>` (a aba efetiva volta ao endereco; aba que a area nao tem cai na que a contem ou em Desvios); o sino e os avisos de prazo levam o alvo (`/ot?site=<id>` na obra, `/ot?desvio=<id>` no aceite, `/ot?ot=assessment` na revisao; `telaOt` em `src/services/avisos-prazo.ts`); o webhook `ot.desvio` segue em `/ot/desvios/<id>`; os itens do Painel levam `site` e `aba` (`desvios`, `revisar`, `base`, `saude`, `assessment`, `sondas`).
  Assessment (`views/ot-assessment.js`), Relatorios (`views/ot-saidas.js`) e Fornecedores de OT (`views/ot-fornecedores.js`) seguem como telas; a coleta em lote (`views/ot-coleta.js`) abre dentro de Revisar (`views/ot-revisao.js`).
  **Papeis pelo servidor:** `GET /ot/permissoes` (`permissoesOt`, `src/services/ot-permissoes.ts`) devolve os booleanos `editar`, `criar_lote`, `aprovar_lote`, `ver_sondas`, `gestor`, `leitor`, `tecnico`, `acao_corretiva` e `tela_inicial`
  (`implantacao` so para quem edita e nao tem site permitido em operacao; senao `painel`); a tela os le (`carregarPermissoes`, `pode`) e nunca recalcula papel, so ESCONDE o que a API recusaria. **Leitor** (`ehLeitorOt`: papel de cliente que nao e o Gestor ARCiber do projeto nem o tecnico):
  um middleware de `src/routes/ot.ts` so deixa os GET de `ROTAS_DO_LEITOR` (requisitos, assessment, conformidade, indicadores, relatorio/conformidade, permissoes; 403 no resto, tambem em `ot-saidas` e `ot-depara`, mesmo prefixo); a tela do leitor e Painel, Assessment e Relatorios; sem `por_zona` nos indicadores, sem `subsidio` nem `site_id` no assessment e sem `site` na regua.
  **Implantacao do projeto:** a tela Implantacao (`montarImplantacao`) abre com a lista de verificacao de 9 passos (`GET /ot/implantacao`, `listaDeVerificacao` em `src/services/ot-implantacao.ts`; so quem edita; um `db.batch`, so contagens: modulo, Gestor ARCiber, tecnicos, primeiro site, sonda com primeiro envio, agente (opcional), fornecedores, assessment, primeira base) e, abaixo, os sites em implantacao; criar um site abre o site novo.
  Papeis e formulario do ativo em `src/ot-comum.js`. IP/MAC aparecem como a API devolve e ficam so na memoria da tela; "Revelar" (platform_admin, ativo mascarado) pede o
  motivo e mostra o valor num modal que some em 30 s. **P1-1 (step-up):** revelar e exportar (`POST …/ot/exportacao`, com
  `justificativa` no corpo) exigem o carimbo `totp_em` da sessao, gravado por `/auth/mfa/verify`, dos ultimos 10 min (403
  `codigo: totp_necessario`, mesmo com SSO), justificativa sem IP/MAC em `audit_logs.justification`, teto por hora em `rate_limits`
  (revelar 20/pessoa e 60/projeto; exportar 5/pessoa e 15/projeto; 429 `teto_por_hora`) e aviso ao Gestor ARCiber titular e suplente
  (sino de quem alcanca o projeto e e-mail da governanca), tudo em `src/services/ot-stepup.ts`; a tela pede o codigo (de novo se errado, sem
  perder a justificativa) e repete (`comStepUp` em `ot-comum.js`). O aviso do sino (`/projects/:id/ot`) leva ao n.ot; trocar de projeto zera os filtros de site e zona e o lote aberto (`renderOt`). A conformidade mostra so os tres estados do servidor (nunca "atende"). No hub o n.ot abre pelo botao "Abrir no n.ot" da linha do projeto no Inicio, que so aparece quando a carteira ou o painel trazem o modulo; `nav-ot` segue em `SO_OT` so para `produtoDaTela`; os itens do menu do n.ot so aparecem no `/ot`, com projeto **e** pessoa com o modulo (`atualizarItemOt`);
  o painel e a carteira trazem o n.ot so a quem tem o modulo e nao e papel de cliente na carteira (`src/services/painel-ot.ts`: contagem e nome de site, nunca IP, MAC nem nome de ativo; chave de API e agente nunca recebem). No `?modulo=ot` o painel e o Painel do n.ot (`/ot`, tela inicial; endereco limpo, sem `?ot=`): `respostaDoOt` corta por papel (Gestor ARCiber e equipe: `fazer`, `passos`, `por_site`; tecnico: `meu_trabalho` (achados dele em rascunho e lote dele recusado, so dos sites dele), `por_site` e numeros so dos sites dele; leitor: so a frase e `conformidade: {resumo}`, os numeros da RO-CB, sem desvio, vencimento nem `proximo`). O Inicio do n.360 nao recebe nada disso. Quadros do `?modulo=ot` em `src/services/painel-ot-quadros.ts` (`quadrosOt`): um db.batch de consultas agrupadas por site mais o de `conformidadePorSite`, nunca consulta por site; o resumo da RO-CB usa `resumoDoAssessment` (o mesmo de `GET /ot/assessment`); desvios por mes pela data de Sao Paulo (`primeira_vez` -3 h); rotulo de vencimento e nome de site ou codigo de requisito. Tela: `quadroConformidade`, `quadroDesvios`, `quadroVencimentosOt` em `frontend/src/views/painel.js`, com `graficoCobertura(temas, partes)` e `graficoPedidos(valores, meses, serie, coluna)` (rotulos opcionais; sem eles, o padrao do n.iso e do n.privacy). Sonda no painel (item, coluna, credencial) e na carteira (contagem e frase de sonda parada, por projeto) segue `podeVerCompleto`, o mesmo criterio da rota de sonda. Avisos de prazo do n.ot: fontes `ot_aceite` e `ot_obra` (so o Gestor ARCiber, D-7 e D0) e `ot_revisao`, todas com o modulo no projeto (`src/services/avisos-prazo.ts`); a exportacao de portabilidade omite as linhas `ot_*` de `avisos_prazo`. Fornecedores (contagem por papel, situacao por `situacaoDe` de terceiros.ts; `sem_vpn` so conta para `acesso_remoto`, 0 nos outros papeis) e riscos (mapa `{p, i, n}`) do `?modulo=ot` saem em `completo` (so Gestor ARCiber e equipe) e leem `ot_fornecedores` e `ot_referencias` (0115/0116, conferidas em producao em 23/11/2026): o painel inteiro cai se essas tabelas faltarem. Tela: `quadroFornecedores` e `quadroRiscosOt` (com `graficoMapa`) em `frontend/src/views/painel.js`; so contagens, nunca nome de fornecedor, ativo ou titulo de risco.
  Coleta (N3, migration 0092): `POST …/ot/lotes/manual` (JSON; a planilha entra pelo de-para do levantamento, o multipart `POST …/ot/lotes` saiu na E3) entram em `ot_lotes`/`ot_lote_itens` (`src/services/ot-coleta.ts`); nada grava direto
  no inventario. O tecnico (`org_user`) so cria lote, nos sites de `ot_site_acessos` (entrada exata no allow-list de `auth.ts`);
  aprovar/rejeitar e de quem `podeVerCompleto` e nunca de quem criou o lote; a aprovacao grava `verificado_por` e
  `ultima_verificacao_em` (a evidencia do 4.3.1) so quando o item trouxe todos os campos do 4.3.1; item que muda um deles sem
  recoletar zera a verificacao (`toca431`). Ativo e fluxo nao tem escrita direta (PR3c): `POST`/`PUT`/`DELETE` de `/ot/ativos` e `/ot/fluxos` respondem 404; so entram, mudam (`alvo_id`) ou saem (`remover`) por lote, e a alteracao de fluxo nao muda pontas (item com erro). Remover ativo que ainda tem fluxo ativo e recusado (`FLUXO_ATIVO`, PR3d), salvo se o mesmo lote remove esses fluxos; a aprovacao aplica remocoes de fluxo, depois criacoes e alteracoes, e por ultimo as remocoes de ativo. A base exige ao menos um ativo no site (`condicoesDaBase`; 409 ao pedir sem ativo; com zonas e sem ativo o passo e `levantar`). Zona so muda ou sai com o site em implantacao (`em_levantamento`) ou em obra (`em_obra`): em operacao ou com a base em aprovacao, 409 (`TRAVA_ZONA`, `FASES_ZONA` em `src/routes/ot.ts`). Alvo da mescla alterado depois da revisao volta o
  item a pendente e o lote a `em_revisao` (P1-4). A marca de duplicata (`possivel_duplicata`, `possiveis_duplicatas`) so sai para
  quem `podeVerCompleto` (A1). O export de portabilidade (`POST /projects/:id/export`, com TOTP e justificativa) nunca leva tabela `ot_*` (prefixo, em
  `src/portabilidade.ts`). Troca de papel ou projeto nao concede `ot` (`recalcularModulos`). Export de ferramenta OT (Nozomi etc.)
  nao existe: sem amostra.
  Levantamento (L1 da descoberta operacional, migracao 0093, `src/services/ot-levantamento.ts`): sessoes de entrevista, visita e
  documento, roteiro de 15 perguntas (`GET …/ot/roteiro`), achados confrontados com o inventario e enviados ao lote existente
  (`/levantamentos*`, incl. `…/:id/achados` e `…/:id/enviar`; a planilha do documento entra pelo de-para).
  Operador so por funcao e turno; texto livre recusa IP/MAC/CPF/e-mail/telefone; o confronto com o inventario so sai para quem
  `podeVerCompleto`; achado so entra no inventario por lote aprovado; a leitura sem mascara da sessao vai a trilha
  (`ot.inventario.ver_sensivel`). Retencao (`src/manutencao.ts`): descartado sai em 30 dias (90 dias se veio da sonda, com `chave_sensor`); rascunho de sessao encerrada ha
  30 dias sai; rascunho de sessao aberta nao expira; `enviado` sem lote ou de lote apagado volta a rascunho apos 1 dia (rede de seguranca: o item recusado e o lote rejeitado devolvem na hora). Chaves do `roteiro` so as de `ot_roteiro_perguntas` (400 nas demais). Leituras com `LIMIT` explicito (`TETO_LEITURA_OT`) por causa do teto de 500 linhas
  da consulta. Frontend: aba Levantamento (`views/ot-levantamento.js`) com notas em autosave, roteiro para achado, aba inicial
  por papel, confirmacoes com o conteudo e contagem nas abas.
  Achado de fluxo (L2, migracao 0094, `src/services/ot-fluxo-achado.ts`): validado pelo esquema do fluxo, pontas so do site da sessao; o confronto pela chave das pontas diz novo, confirma ou contradiz (externo/VPN diferente). A aprovacao do lote cria o fluxo ou atualiza so protocolo, porta, finalidade, externo e via_vpn (pontas e direcao nunca). Migracao 0094: `ot_achados.pergunta_id` e `lote_item_id`; achado de item recusado volta a rascunho na hora, com `lote_item_id` mantido (o motivo continua legivel; os achados mostram `desfecho`); recusar um item ou rejeitar o lote devolve os achados a rascunho imediatamente e a manutencao so cobre lote expirado ou ausente.
  De-para (L4, migracao 0095, `src/services/ot-depara.ts`, `src/services/ot-documento.ts`, `src/routes/ot-depara.ts` montado depois do otApp): na sessao de documento, planilha CSV/XLSX vira achados por mapeamento coluna→campo (proposto pela IA a partir do cabecalho e de 5 linhas mascaradas, ou pelo nome da coluna; perfil salvo em `ot_perfis_depara` por assinatura do cabecalho, reaplicado sem IA); TXT/DOCX vira achados de ativo sugeridos pela IA (`origem = 'ia'`), com a evidencia conferida no texto mascarado. Rotas `…/levantamentos/:id/depara/planilha/proposta`, `…/planilha/aplicar`, `…/depara/texto`, `GET/DELETE …/depara/perfis`. Padroes provisorios (pontos do dono): modelo `reasoningModel`; teto 10 por pessoa e 30 por projeto por hora; trecho 3000 caracteres, 20 trechos, 60 mil caracteres, 25 itens e 6000 tokens por trecho; texto extrai so ativo.
  Agente externo de coleta (L5, migracao 0096, `src/services/ot-agente.ts`, `src/mcp/ot-coleta.ts`, rotas `/ot/agente*` em `src/routes/ot.ts`, guia `docs/n-ot-agente.md`): chave `ot_coleta` (7 dias por padrao, maximo 30) so vale em `POST /ot-coleta/mcp` e e recusada em toda `/api/v1` e em `/mcp` (falha fechada em `src/middleware/auth.ts`); 4 ferramentas (`ler_depara`, `criar_sessao_documental`, `registrar_achados`, `encerrar_sessao`), sem leitura de inventario, so ativo, sem zona, lote JSON-RPC recusado; interruptor so do Gestor ARCiber, chaves emitidas/revogadas pelo Gestor ou consultoria designada; tetos: 120 chamadas/hora e 20 sessoes/dia por chave, 200 achados por chamada e 2000 por sessao. O arquivo passa pelo modelo do agente sem a mascara do n.ot.
  Sensor de rede (L3, migracao 0097, `src/services/ot-rede.ts`, `POST /levantamentos/:id/depara/rede` em `src/routes/ot-depara.ts`, script `scripts/n-ot-resumo-zeek.py`, guia `docs/n-ot-sensor-rede.md`): resumo `n.ot-resumo-rede/1` (so IP, MAC, portas, protocolo e horarios; sem payload) sobe como arquivo na sessao de documento, validado por zod estrito e descartado; so quem ve o inventario completo importa (403 aos demais). Ativo novo e achado com nome gerado sem IP; IP conhecido sem MAC gera achado que completa o MAC; fluxo e `novo` ou `confirma` (nunca `contradiz`, o sensor nao ve VPN). Fluxo com ponta interna fora do inventario fica em `ot_fluxos_pendentes` (so hashes, 90 dias) e `resolverPendentes` (chamada em `src/services/ot-coleta.ts` na aprovacao) o transforma em achado; tetos 2000 pendencias e 2000 achados por sessao. Rede interna = privados + `faixas_internas` do site. Sem R2 e sem IA. E visibilidade e conformidade, nao deteccao de ataque.
  Envio automatico (migracao 0101, `src/routes/ot-sensor.ts`, `src/services/ot-sensor.ts`, `scripts/n-ot-resumo-zeek.py --enviar`, `scripts/instalar-sonda.sh`): `POST /ot-sensor/resumo`, fora do `/api`, so com a credencial `ots_…` (por sonda, ate 2 ativas, 365 dias; `faixa_origem` obrigatoria; IP so de `CF-Connecting-IP`; 30 envios aceitos/dia). Resposta e so `{ recebido, envio_id }` (sem contagem: seria oraculo do inventario); envio idempotente pela impressao do corpo. `filtrarNovidade` pula o que ja e rascunho, pendencia ou descartado ha menos de 90 dias (chave HMAC com o site; externo vira `ext`); sem novidade nao nasce sessao. Saude por sonda: em dia ate 26 h, atrasada ate 72 h, parada acima ou sem credencial valida; o cron dos avisos manda e-mail ao Gestor ARCiber so das paradas. Tela: area "Sondas" em "Acessos e agente" e os cartoes "Saude da coleta" e "Pontos a esclarecer" no topo de "Levantamento". Instalador para Ubuntu 24.04 (Zeek LTS do OBS + ICSNPP); `zeek-lts` nao se atualiza sozinho de proposito (ABI dos plugins).
  Desvios (migracao 0108, `src/services/ot-desvio.ts`, `src/services/webhook-entrega.ts`, rotas `GET /desvios`, `POST /desvios/:id/tratar` e `/aceitar` em `src/routes/ot.ts`, aba "Desvios" em `frontend/src/views/ot-desvios.js`, guia `docs/n-ot-sensor-rede.md`): so no caminho do sensor, em todo envio aceito, sobre o plano ANTES do `filtrarNovidade` (desvio nao e novidade); a importacao manual nao cria desvio. Ciclo: `aberto`; `tratado` (nota obrigatoria; reabre e avisa se o sensor ve de novo); `aceito` (so o Gestor ARCiber, justificativa e prazo de ate 90 dias; reaparecer vencido ou o cron diario o reabre como `aceite_vencido`); `regularizado` (automatico quando um lote aprova o item que veio de achado do sensor, via `fecharRegularizados`). Limite conhecido: desvio cujo item entra no inventario por outro caminho fica `aberto` ate alguem marcar `tratado`. Webhook `ot.desvio` (`entregarEvento`): so para webhook cujo `events` contem exatamente `ot.desvio` (sem curinga); cadastrar exige ver o inventario completo; assinado (`X-nISO-Signature`), ate 3 tentativas (agora, +2 s, +10 s), 5 s cada, sem seguir redirect (3xx = falha), falha soma `failure_count`; o corpo nao leva IP, MAC nem hash de IP (pontas por nome de ativo e zona), ate 200 itens por POST mais `nao_listados`; um POST por resumo aceito com item novo ou reaberto e um por fechamento ou reabertura na tela ou no cron. "Aceito" nao e a excecao formal 5.1.1. Cartao "Pontos a esclarecer" mostra "N desvios abertos".
  Fase do site e base (migracao 0110, `src/services/ot-fase.ts`, `GET /ot/sites/:id/situacao`, `POST /ot/sites/:id/base/{pedir,aprovar,devolver}`, `frontend/src/views/ot-base.js`): `ot_sites.fase` (`em_levantamento`, `base_em_aprovacao`, `em_operacao`, `em_obra`) mais `base_pedida_em/por` e `base_aprovada_em/por`. A equipe pede; so o Gestor ARCiber (`ehGestorArciber`) aprova (corpo `{declaracao:true}`, condicoes no WHERE do UPDATE) ou devolve com motivo. `detectarDesvios` so roda em site `em_operacao`. O tecnico (`org_user`) escreve so o que esta em `ESCRITAS_DO_TECNICO` (`src/services/ot-inventario.ts`), nos sites concedidos. "Trazer dados" substituiu o multipart `POST /ot/lotes`. O cabecalho do site (regua e Proximo passo) leva o unico `.btn-primary`; com lote ou levantamento aberto, o primario e o da tela de dentro.
  Obra (migracao 0111, `ot_sites.obra_*`; `abrirObra`/`renovarObra`/`vencerObras` em `src/services/ot-fase.ts`, `POST /ot/sites/:id/obra/{abrir,renovar}`): so o Gestor ARCiber abre (`{justificativa, ate}`, ate 90 dias) e renova UMA vez; `pedirBase` vale tambem a partir de `em_obra` e `aprovarBase` limpa a obra. REGRA: em `em_obra`, ou em `base_em_aprovacao` com `obra_ate`, `detectarDesvios` roda `silencioso` (grava, sem webhook); os abertos saem num unico webhook ao fechar (`decidirBase`) ou vencer (`encerrarObrasVencidas` no `CRON_AVISOS`, que tambem grava `ot.site.obra_vencida` e avisa o Gestor). Obra valida ate o fim do dia `obra_ate` (dia de SP).
  Assessment da RO-CB.BR.01 (migracao 0112, `ot_avaliacoes` e `ot_requisito_evidencias`; `src/services/ot-avaliacao.ts`, rotas `/ot/assessment*` e `GET /ot/relatorio/conformidade` em `src/routes/ot.ts`, `frontend/src/views/ot-assessment.js` e `ot-relatorio.js`, guia `docs/n-ot-assessment.md`): item tecnico vem do inventario (pior caso dos sites que contam) e nao se edita; item de politica e autoavaliado por quem edita o n.ot. REGRA: so o Gestor ARCiber (`ehGestorArciber`) confirma; editar tira a confirmacao; justificativa obrigatoria salvo em `atende` (CHECK na tabela); confirmar vale so para a versao vista (o corpo leva o `updated_at` lido; mudou, 409); desligar evidencia tira a confirmacao, ligar nao; ao confirmar, `proxima_revisao` fica a data que o consultor gravou e, so se vazia, vira hoje (SP) + 12 meses; a data gravada e dia real e >= hoje (SP). No relatorio, IP e MAC sao mascarados na justificativa e no nome do arquivo de evidencia (este tambem na tela); nao cite nome de ativo (a tela avisa). O relatorio grava `ot.relatorio.conformidade` na trilha. O 5.1.1 (excecoes) fica fora deste ciclo.
  O n.ot aponta para o nucleo (onda 3, spec `docs/superpowers/specs/2026-11-17-onda3-n-ot-no-nucleo-design.md`; so o que existe): (1) `podeVerOt(db, user, projectId)` (`src/services/ot-visibilidade.ts`, ASYNC: sempre `await`) = pessoa com o modulo `ot` na pessoa E no projeto; agente e chave de API nunca; falha fechada. `GET /projects/:id/audit-trail`, `GET /projects/:id/audit-pack`, `GET .../export/audit-log` (CSV) e `exportarProjeto` (`src/portabilidade.ts`, 4o argumento `veOt`, padrao falso) omitem as linhas de `audit_logs` com `action LIKE 'ot.%'` (`SEM_ACAO_OT`) de quem nao tem o n.ot; teste `test/ot-trilha-oculta.test.ts`. (2) `ot_referencias` (migration 0115, aplicada em producao em 18/11/2026; `src/services/ot-referencias.ts`) e um SATELITE `ot_*` (fora da exportacao): liga risco, acao corretiva ou incidente a site, ativo ou desvio do n.ot; so as rotas `GET/POST /ot/referencias` e `DELETE /ot/referencias/:id` o leem ou escrevem, nenhuma leitura do nucleo passa por ele (unica excecao: a leitura pontual que so RECUSA, no item 4); teste `test/ot-referencias.test.ts`. (3) `POST /ot/desvios/:id/acao` (`src/services/ot-desvio-acao.ts`): exige o n.iso no projeto (409 sem ele), titulo escrito pela pessoa e validado (sem IP/MAC e sem o nome de ativo, zona ou site do projeto, comparado sem acento, caixa, espaco nem pontuacao, no titulo, na descricao e no responsavel: `citaNomeOt`), idempotente por `UNIQUE(ot_desvio_id)` (um batch: acao, referencia e desvio `tratado` com a nota "Ação corretiva aberta"); o vinculo nascido do desvio nao se remove (`DELETE` da referencia responde 409); agente e chave recusados; teste `test/ot-desvio-acao.test.ts`. (4) REGRA: quem criou a acao a partir do desvio nao a conclui (`criadorDaAcaoDoDesvio`, 403 ao passar para `Closed` em `PUT /capa/:id` e em `PUT` da acao do incidente em `src/routes/titular.ts`; o criador e `ot_referencias.criado_por`). Frontend: botao "Criar acao corretiva" em `views/ot-desvios.js` e bloco "Vinculo com o n.ot" (`frontend/src/ot-vinculo.js`) nos detalhes de risco, acao e incidente, so para quem tem o modulo `ot` na pessoa e no projeto. (5) FORNECEDOR DE OT: `ot_fornecedores` (migration 0116, aplicada em producao em 18/11/2026; satelite `ot_*`, fora da exportacao) liga uma `parte` fornecedora ativa a site e/ou fluxo do n.ot com o papel integrador, fabricante ou acesso_remoto; servico `src/services/ot-fornecedores.ts`, rotas `GET/POST/DELETE /ot/fornecedores` e `POST /ot/fornecedores/:id/perguntas-padrao`. A leitura reusa `FLUXO_VISIVEL` (site e as duas pontas do fluxo) e esconde parte inativa; o `UNIQUE` comum nao barra duplicata com NULL, entao ha indice unico com `COALESCE(...,'')` e o `INSERT ... WHERE NOT EXISTS` devolve o existente (200). `mesclar.ts` move os vinculos com a flag `oculto`: a previa da juncao nunca mostra vinculos do OT (nem a contagem). As 4 perguntas genericas (`src/data/ot-perguntas-fornecedor.ts`) entram como perguntas do PROJETO (`origem` 'projeto', `tipo` NULL); a rota exige o modulo `privacy` (pessoa e projeto). Tela `frontend/src/views/ot-fornecedores.js`. Decisao do dono (19/11/2026): no envio (`criarHomologacao`) as 4 perguntas so entram para o fornecedor com linha em `ot_fornecedores` (ids deterministicos de `idsDasPerguntasOt`); pista fraca aceita: quem nao tem o n.ot pode notar perguntas a mais, de texto generico.
- **Organizacao direta (spec `2026-11-16-onda1-organizacao-direta-design`, migration 0113):** `organizations.tipo` e `'consultoria'` ou
  `'direta'`, definido na criacao (so `platform_admin`) e imutavel. E lido SO do banco, da organizacao da SESSAO (`org_id`), nunca do
  `X-Org-Id`: `tipoDaOrg` e `adminDireto(db, user, projectId)` em `src/services/organizacao.ts`; `gestorArciberDireto` em
  `src/services/ot-inventario.ts` (`ot-conformidade.ts` re-exporta so `CARGO_GESTOR_ARCIBER`; admin direto que consta como Gestor ARCiber
  em `project_governance`, por e-mail). O `authMiddleware` poe `user.org_direta` (tipo da organizacao ATIVA: a da sessao, ou o `X-Org-Id` do `platform_admin`) (UX, `ehComercial` e a excecao do achado de auditoria em
  `src/middleware/auth.ts` (`isAuditWrite`: o `consultoria_admin` direto registra achado); nunca confiar no que vem do cliente). O admin
  direto e o `consultoria_admin` e exerce os atos so de `org_admin` apenas em projeto da propria direta; as travas: Gestor ARCiber (obra,
  base, desvio), `podeVerCompleto`, `painel-ot`, `adminDireto` em `ropa-abas/ficha.ts` e `situacao.ts` (`papelDe` direto), avisos de
  prazo, `podeMexerEmAssinaturaDe`, `podeRevogarAprovacao` e `data-subject`. **Quem criou nao decide** (vale em toda organizacao):
  pedido, base do site, avaliacao do n.ot e encerrar incidente. O agente conta como quem o concedeu: no incidente a comparacao e pela
  conta (`agente_conta`, o e-mail real, porque `criado_por` leva o rotulo "agente de X"; sem `agente_conta` o encerramento e negado); em
  base e avaliacao compara-se `users.id`, e o agente carrega o id real de quem concedeu (`userId` em `src/middleware/agente.ts`). A tela recebe so booleanos, nunca ids: `eu_pedi_a_base` (situacao do site, `src/services/ot-fase.ts`) e `eu_avaliei` (avaliacao, `src/services/ot-avaliacao.ts`); com eles o botao de aprovar/confirmar some para quem pediu ou avaliou. `migrate-27701` e `migrate-27701-2025` devolvem tambem `sem_requisito` (ids dos controles do padrao-alvo ainda sem `requisito_id`). A
  direta nao tem area comercial (`ehComercial` nega com `org_direta`), nem conta de cliente (so `platform_admin`, break-glass). **Identidade:** `GET /org/config` e `PUT /org/config` do `consultoria_admin` da direta devolvem SO `nome`, `cnpj`, `corDestaque` e `seloNiso` (`soIdentidade` em `src/routes/organizacao.ts`, o mesmo subconjunto no GET e no PUT; `POST /org/logo` so devolve `ok`, `chave`, `tamanho`; nunca preco, margem, prefixo ou textos) e a tela `identidade-org` fica visivel para ele; `PUT /org/config` da direta recusa com 403 prefixo, numeracao, preco, textos e secoes da proposta. **SSO/SCIM/transferencia recusam a direta** (`tipoDoProjeto` e `MSG_DIRETA_SEM_CLIENTE` em `src/services/organizacao.ts`): `POST .../scim-token` e `POST /scim/v2/Users` dao 403, `PUT .../sso` so recusa `ativo: true` (desligar segue permitido), o `provisionar` do SSO lanca erro; **SCIM `PUT`/`PATCH` com `active: true` numa conta inativa de projeto direto tambem dao 403** (desativar segue valendo, e o desprovisionamento); `transferirProjeto` devolve `destino_direta_com_clientes` (409 em `platform.ts`) se o projeto tem conta de cliente e o destino e direta. Convite de stakeholder segue permitido na direta (travado por `test/remediacao-gaps.test.ts`). Plano: a direta nasce com `plan = 'direta'` (a consultoria, `'consultoria'`). Agente e chave de API nunca passam por essas travas.
- **Dominios antigos:** `niso.ness.com.br` e `nprivacy.ness.com.br` respondem 308 para `/iso` e `/privacy`, mas
  `/api/*`, `/scim/*`, `/mcp`, `/oauth/*`, `/.well-known/*`, `/health`, `/politicas*`, `/auditor*`, `/proposta*` e
  `/homologacao*` ficam no lugar (`fica` em `src/config/url.ts`). Detalhe em "URL canonica", abaixo.

## Stack

Cloudflare Workers (Hono) + D1 + KV + R2 + Workers AI. Frontend SPA
Vanilla JS, sem framework, bundle via Vite. Deploy por `wrangler deploy`.

- **Backend**: `src/index.ts` e o composition root que monta os sub-routers de
  dominio: **68 arquivos em `src/routes/`** (`ls src/routes/*.ts | grep -vc '\.test\.ts$'`,
  2026-11-23). A lista nominal envelhecia a cada PR; leia o diretorio.
- **Painel de entrada** (estudo `docs/design/diagnostico-2026-10-14/dashboard-entrada.md`, direcao A; decisoes adotadas na secao 10
  dele): `GET /api/v1/projects/:id/painel?modulo=iso|privacy` (sem `?modulo`, os modulos do projeto que a pessoa tem; faixa `nucleo`
  com a mesma recusa de modulo feita na rota) e `GET /api/v1/carteira` (projetos de `projetosVisiveis`, consultas agrupadas; fora do
  agente). A frase de saude e o estado do programa sao funcoes puras (`saudeDoProjeto`, `estadoDoPrograma` em `src/services/painel.ts`)
  sobre a mesma lista de "O que fazer"; projeto vazio e "Comecando", nunca "Em dia". O cliente recebe so a frase, as linhas dos
  modulos e `decisoes`. As `prioridades` da visao do encarregado ganharam `grupo`, `quando`, `contexto`, `acao` e `aba` (so campos
  novos: o menu le as contagens). Tela: `frontend/src/views/painel.js` (+ `painel-graficos.js`), Inicio do n.360 (`inicio`: lista por `montarLista` sobre `GET /api/v1/carteira`; "Ver situacao" pede `GET /projects/:id/painel` sem `?modulo` so ao abrir a linha, com cache de 60 s, e nao muda o projeto ativo; quadro "Minhas aprovacoes" no topo com `GET /api/v1/pedidos` quando ha pedido esperando a pessoa, invalidado ao decidir por `window.invalidarInicio`; o cliente com `client_project_id` ve so o projeto dele), do
  n.iso (`dashboard`) e do n.privacy (`encarregado`); uma chamada por entrada, cache de 60 s em `S.painel`, selos do menu do
  n.privacy vindos do proprio painel. O funil comercial e a tela `comercial` (`renderComercial`, `views/dashboard.js`).
  **Painel do n.iso (Frente 4):** a lista "O que fazer" traz tambem fornecedor com avaliacao vencida (filtro `vendors::vencidos`; `situacao` em `GET /vendors`) e pedido esperando decisao (conta so os pedidos abertos do projeto em que a pessoa e destinataria pendente, o mesmo casamento de `GET /api/v1/pedidos`; o item fica fora da visao do cliente, que tem `decisoes`); os selos do menu do n.iso vem do painel (`modulos.iso.selos`, `frontend/src/selos-menu.js`) e chegam tambem a visao do cliente; fornecedor reprovado conta como atraso, como no n.privacy.
  **Filtro por situacao:** o item traz `filtro` (chave fechada de `FILTROS` em `frontend/src/filtro-painel.js`, nunca dado); o botao
  navega com `{ filtroPainel }`, o `navigate` o apaga na navegacao seguinte e a lista de destino (titular pedidos/incidentes,
  terceiros, evidencias, CAPA) abre filtrada com o chip "Filtro: ... — limpar" (`filtrarDoPainel`). Do n.360 ao modulo a chave vai no
  `sessionStorage` (`n360_filtro`), nunca no endereco. Acoes vencidas das atividades abrem a faixa "vencidas" das acoes por prazo.
- **Prontidao para a certificacao (n.iso, onda 2 do diagnostico de 15/10)**: `GET /api/v1/projects/:id/prontidao` (faixa `iso`, rota em
  `src/routes/readiness.ts`, regras em `src/services/prontidao.ts`). `CRITERIOS` e o catalogo: cada um com a clausula da ISO/IEC
  27001:2022, o estagio (1 documental, 2 operacao; fonte: skill `agent-skills/prontidao-certificacao/`), a tela e a acao; `avaliarProntidao`
  (funcao pura) da a situacao (atendido, pendente, nao se aplica), o motivo, o numero, o veredito (nunca "conforme"; sempre com a
  ressalva de pre-avaliacao), o que falta (estagio, depois o que destrava mais) e `do_cliente`. Criterio novo so com clausula de origem e
  dado verificavel no cadastro. **O indicador de progresso do n.iso e um so**: "X de Y controles aplicaveis implementados", pela
  `SQL_CLASSE_CONTROLE` de `src/services/classe-controle.ts` (Painel, Prontidao, Jornada, gap-analysis, Bancada, readiness,
  coherence, medidas do RoPA e cobertura da LGPD; `Compliant` legado conta como feito; a SoA na tela usa o espelho
  `frontend/src/classe-controle.js`, conferido por teste); evidencia vencida e `SQL_EVIDENCIA_VENCIDA` e vencida ou nao conforme e
  `SQL_EVIDENCIA_RUIM`, de `src/services/evidencia-regras.ts`. Nao some contagem no cliente nem leia campo que a API nao devolve.
  **Controle e atividade (Frente 4):** `GET /api/v1/controls/:id/atividades` lista as atividades do RoPA que usam o controle como medida; a tela de controles mostra "Usado em N atividades" e pede confirmacao antes de mudar o controle para nao implementado.
  **Regras unicas (Frente 2A, 20/10/2026):** "hoje" e o dia de Sao Paulo em todo prazo e vencimento (`hojeEmSaoPaulo`/`diaMaisSP` em
  `src/services/hoje.ts`; `hojeSP`/`emDiasSP` em `frontend/src/hoje.js`; teste que varre o fonte em `test/hoje-sp.test.ts` e
  `frontend/test/hoje-sp.test.js`); o marco "Em operacao desde" e `SQL_MARCO_DO_PROGRAMA` (`painel.ts`: colunas gravadas, RIPD e pedido
  aprovado; mais, so para quem tem o `ot` (o bloco `ot` do painel existe so para essa pessoa), a primeira `ot_sites.base_aprovada_em` dos sites dela: `blocoOt`, `marco`; `primeiroMarco` em `src/services/programa.ts`); fornecedor e `SQL_EH_FORNECEDOR` (`src/services/terceiros.ts`: organizacao ativa que nao e so parte interessada), o mesmo
  na lista do n.iso, no n.privacy, no Painel, na Bancada e no ponto de partida.
  Tela: aba "Prontidao para certificar" da Jornada (`frontend/src/views/jornada.js` desenha as abas; `frontend/src/views/prontidao.js` desenha a aba). `certification` e alias (`ALIAS_DE_TELA`, com `jornadaAba: 'prontidao'`): avisos (`TELA_DO_AVISO`), e-mails, `TELAS` do catalogo de passos e `navigate('certification')` seguem validos; `test/passos-telas-alias.test.ts` cobra que todo destino do catalogo tem ramo ou alias. Sem fases, a Jornada
  oferece "Carregar as fases" (`POST /api/v1/projects/:id/phases`, so a equipe, 409 se ja tem) e a prontidao, nunca um ao outro;
  ligar o n.iso num projeto tambem carrega as fases. O Monitor saiu (onda 4): a grade etapa x fase fica no topo da Jornada (`frontend/src/bancada/grade.js`, recolhida em "Fases por etapa"); `?tela=monitor` e alias da Jornada (`ALIAS_DE_TELA` em `frontend/src/produto.js`, lido por `navigate` e `pedidoDoHub`). Tela que sair do menu entra nessa lista, nunca vira 404.
- **Pedidos de aprovacao/ciencia (acesso de stakeholders)**: tabelas `pedidos`
  (conteudo congelado + SHA-256) e `pedido_destinatarios` (a prova por pessoa).
  Regras em `src/services/pedidos.ts` (`podePedir`, `autoridadeNoPedido`,
  `conferirVigencia`, `registrarDecisao`). Rotas: `/api/v1/pedidos*` (o
  destinatario; unico prefixo de dado do papel `stakeholder`),
  `/api/v1/projects/:projectId/pedidos*` (quem pede: criar, ciencia em lote,
  painel, reenvio), `/api/v1/public/pedidos/ver|codigo|ciencia` (link com codigo,
  token so no corpo) e `POST /api/v1/public/auditor/pedidos` (a prova, para o
  auditor externo, token no corpo, paginada; o portal inteiro esta em
  `src/routes/public-auditor.ts`). **A prova e imutavel**: o trigger
  `pedido_dest_prova_imutavel` recusa UPDATE em linha decidida, e
  `pedido_prova_imutavel` (0043) recusa mudar hash, conteudo e documento de
  qualquer pedido e status/substituto de pedido fechado (`org_id` fica livre:
  a transferencia de projeto o atualiza). DELETE fica livre no banco so para o
  projeto cascatear. No fonte, todo `UPDATE pedidos` leva `status = 'aberto'` e
  todo `UPDATE pedido_destinatarios` leva `status = 'pendente'` na WHERE do
  proprio statement (a unica excecao e `UPDATE pedidos SET org_id = ?`), sem
  DELETE nem REPLACE; `test/pedidos-prova.test.ts` le o fonte e reprova o que
  fugir disso. Correcao e pedido novo. Ninguem define a senha de outra pessoa: no `PUT /users/:id` o gestor so pede a redefinicao
  (`redefinir_senha`; `password` de outro e ignorado), a senha vira `SEM_SENHA` e o link de criar senha vai ao e-mail da conta; o
  e-mail de outra conta so o `platform_admin` troca. Conta com `requires_password_change = 1` nao aprova nem assina ate trocar a senha (`recusaSenhaDeOutro` em `src/helpers.ts`, nos pedidos, no lote e
  nas assinaturas diretas). A linha de quem assina na governanca (`linhaDeAssinatura`: Direcao, Lider SGSI/CISO, DPO/encarregado)
  so o `org_admin` do proprio projeto cria, altera ou remove (`podeMexerEmAssinatura`), tambem pela parte encarregada.
- **E-mail do pedido de aprovacao**: `POST /api/v1/projects/:projectId/pedidos` com papel `ciso`/`ceo` manda a cada destinatario, uma vez, o
  `emailPedidoAprovacao` (quem pede, tipo e titulo, papel, "sem data marcada", botao para `/?tela=meus-pedidos`, `reply_to` de quem pediu;
  `telaPedida` em `frontend/src/produto.js` aceita `meus-pedidos` para qualquer papel). Nao ha reenvio para aprovacao (o "Reenviar" e so da
  ciencia por link). Falha de envio vai ao log (`pedido_aprovacao_email_falhou`) e o pedido continua criado. Teste: `test/emails-avisos.test.ts`.
- **Aprovacao em lote** (`POST /api/v1/pedidos/lote`): nao e caminho novo de aprovacao. Cada item passa por `decidirPedido` (`src/routes/pedidos.ts`) ou `assinarEvidencia` (`src/routes/evidence.ts`), as mesmas funcoes da rota individual; a senha e conferida uma vez e o `hash_visto` de cada item tem de bater com o conteudo atual. So aprova, ate 50 itens, fora do agente. Mexer na regra de autoridade ou de segregacao e mexer nas duas funcoes, e o lote acompanha.
- **Evidencia: leitura e vinculo N:N (migration 0119).** A evidencia liga a varios controles por `evidencia_controles`; `evidence.control_id`
  segue como o primeiro vinculo. `GET /api/v1/evidence/:id` devolve a evidencia com `control_ids` (`comControles`), `avaliacao_ia`,
  `evaluation_*` e as aprovacoes, sem IP nem navegador das assinaturas (`semRastroDeAssinatura`); inexistente e de outro projeto sao o mesmo
  404 (o `ForbiddenError` de `requireResourceAccess` vira 404). O agente auditor le essa rota (allow-list `foraDoAuditor`). A lista
  `GET /projects/:projectId/evidence` aceita `?controlId=` (id da linha ou codigo, `idDoControle`), filtra por `evidencia_controles` e mantem a
  paginacao; controle inexistente da lista vazia (200).
- **URL canonica**: `src/config/url.ts` (`appUrl(env)`, var `APP_URL`; o padrao do codigo e o `wrangler.jsonc` sao
  `https://n360.ness.com.br`, desde o #340). Link de e-mail, base do
  SCIM e CORS saem dali, nunca do host da requisicao. `niso.ness.com.br` e `nprivacy.ness.com.br` respondem 308 para
  `/iso` e `/privacy` do n.360 (`HOST_DO_MODULO`); `n-iso.ness.com.br` e `niso.ness.workers.dev` tambem, para `/iso`
  (#290). **Ficam no dominio antigo, sem redirecionar** (`fica(caminho)`): `/api/*`, `/scim/*`, `/mcp`, `/oauth/*`,
  `/.well-known/*`, `/health`, `/politicas*`, `/auditor*`, `/proposta*`, `/homologacao*` (links ja enviados, IdP de SCIM, conectores MCP, chaves
  de API). **SSO:** o `redirect_uri` enviado ao IdP e a constante `URL_NISO` (`niso`, o unico que os IdPs dos clientes cadastraram)
  quando o `appUrl` e o padrao de producao (`APP_URL_PADRAO`); com outro `APP_URL`, e o proprio `APP_URL` (`redirectUriDe` em
  `src/routes/public.ts`). Telas: o login pergunta `POST /api/v1/public/sso/iniciar` (`entrarComSso`, `frontend/src/globals.js`) e a equipe configura SSO, SCIM e politica em `frontend/src/views/seguranca-projeto.js`. So o redirecionamento final (`/#sso_token=`, `/#sso_erro=`) e absoluto no `appUrl`. **MCP:** o recurso anunciado e `RECURSO_MCP`
  (`https://n360.ness.com.br/mcp`); o `niso` segue como recurso LEGADO (`RECURSO_MCP_LEGADO`, `https://niso.ness.com.br/mcp`) para os
  conectores ja emitidos. Sao DOIS `OAuthProvider` (`provider`, `providerLegado`, `src/index.ts`) sobre o mesmo `OAUTH_KV`, escolhidos pelo
  host da requisicao (`providerDoHost`): a biblioteca prende cada token a um recurso so (RFC 8707) e o provider de modo unico aceita um so.
  Token do niso vale so no niso; o do n360, so no n360. Nunca remova o legado nem redirecione o `/mcp` do niso. `hostsPermitidosMcp` aceita os dois hosts.
  Cobertura por modulo e plano da migracao: `docs/agente/mcp-cobertura-e-migracao.md`. **Volta atras:** `APP_URL`
  de volta para `niso` (o Worker e o frontend deixam de redirecionar: o host do `APP_URL` nunca redireciona, e o frontend le o
  `app_url` do `/health`). Sem dado nem migration; o widget do Turnstile precisa ter os dois hostnames.
- **Nomes padronizados**: `normalizarNome` (`src/services/nomes.ts`) roda ao gravar parte, departamento e ativo (esquemas em `src/schemas/nucleo.ts` e os gravadores que os contornam: `partes.ts`, `vendors.ts`, `encarregado-pessoa.ts`, `importacao.ts`, `itens.ts`). Gravador novo de nome passa por ela. O que ja estava gravado se arruma em Partes > Mais > Padronizar nomes (`src/services/padronizar-nomes.ts`; o agente usa `niso_padronizar_nomes`); nada e unido sozinho. A duplicata de parte ou item se mescla em Padronizar nomes (`POST /projects/:id/mesclar`, `src/services/mesclar.ts`: previa sem `confirmar`, uma transacao, duplicado inativo, trilha `cadastro.mesclado` so com ids; fora do agente).
- **E-mail**: todo e-mail sai de `montarEmail` (`src/services/email-layout.ts`, o involucro: tabela de 600px, fundo claro, marca do produto e `ness.` com o ponto em #00ade8, "Quem pede", "O que fazer", "Até quando" em dd/mm/aaaa de Brasilia, botao #0e1116 com texto branco, link em texto, rodape com o motivo e o contato, e a versao em texto puro). O texto de cada e-mail mora em `src/services/emails.ts` (o resumo de prazos em `avisos-prazo.ts`); `enviarEmail` exige `{ html, text }`. Remetente sempre `@ness.com.br`: `remetente(produto, quem)` da "Cliente via n.360" ou "n.360 | ness.", e `replyTo` vai para quem pediu. E-mail novo entra em `emails.ts`, ganha amostra em `scripts/emails-amostra.mjs` (gera `docs/design/emails/`) e teste em `test/emails-marca.test.ts`. O convite nao leva senha: leva o link de criar a senha (ver Contas).
- **Contas**: conta de usuario se **desativa**, nao se apaga (`PUT /api/v1/users/:id/ativo`; `DELETE /api/v1/users/:id` so desativa). Apagar de verdade e `DELETE ...?definitivo=1`, so `platform_admin`; conta com historico (FK sem cascata, ex. marcacoes de checklist e aceites de termo) e ANONIMIZADA em vez de apagada: fica sem identidade e sem acesso, o e-mail e liberado e a trilha leva `user.anonimizado`. Conta desativada nao entra por senha, SSO, agente MCP nem sessao aberta; chave de API e do projeto, nao da pessoa, e continua valendo ate ser revogada em Chaves de API. Ninguem desativa nem exclui a propria conta (409). Nao reintroduza `DELETE FROM users` fora dessa rota.
  **Convite com link (15/10/2026, migration 0077):** conta nova (`POST /users`, organizacao nova e seu reenvio, convite de stakeholder) nasce SEM
  senha utilizavel (`SEM_SENHA` = `convite:sem-senha-local`, que `verifyPassword` nunca casa) e com `requires_password_change = 1`;
  `enviarBoasVindas` (`src/routes/users.ts`) emite o convite (`src/services/convite.ts`: `genToken`, so o SHA-256 em `convites_senha`, 72 h,
  uma linha por conta) e o e-mail leva `appUrl/#convite=<token>` (fragmento) e nunca senha. A tela (`consumirConvite`/`doCriarSenha` em
  `frontend/src/globals.js`, caixa `criar-senha-box` em `login.html`) manda o token no CORPO de `POST /api/v1/auth/criar-senha` (publico,
  10 por IP a cada 10 min, `criarSenhaSchema` com a politica de senha de sempre) e entra pelo login normal. O "Esqueci a senha" tem um
  codigo de 6 digitos por conta (`reset_conta:<id>` no KV; o novo substitui o anterior), pedido no maximo 5 vezes por hora por conta, e
  `POST /auth/reset-password` exige e-mail e codigo, com 5 tentativas por hora por conta (`rateLimitD1`), de qualquer IP. Uso unico pelo `DELETE ... RETURNING`;
  reenviar (`POST /users/:id/reenviar-convite`, quem gere a conta, 5/h por conta, so com primeiro acesso pendente) substitui a linha e
  invalida o link anterior. Token desconhecido, vencido, usado, substituido, de conta desativada ou de SSO/SCIM: a MESMA resposta 400.
  Dominio de e-mail com SSO ativo (`configPorDominio`) nao ganha link; um dominio tem no maximo um SSO ativo (`PUT /projects/:id/sso` da 409)
  e dominio de provedor publico nao tem SSO. `password` no `POST /users` e aceito e IGNORADO. Trilha
  `auth.senha_criada_convite` e `user.convite_reenviado`, sem o token. Anonimizar apaga o convite. Teste: `test/convite-senha.test.ts`.
- **IP e navegador so para a equipe**: `semIpENavegador` (`src/helpers.ts`) tira `ip_address` e `user_agent` de quem nao e `ehEquipeNess` (o agente roda como `client`, entao perde) em audit-pack, audit-trail e `policy-acknowledgments`; em `GET /data-subject` so o principal nao humano (agente, chave de API) perde, porque o `org_admin` atende o titular (art. 18) com esses dados. Leitura nova de trilha passa por ela. Teste: `test/rastro-ip-leituras.test.ts`.
- **Middleware**: `src/middleware/auth.ts` (sessao, chave de API, RBAC
  write-guard por metodo+rota) e `src/middleware/project-access.ts` (isolamento
  multi-tenant em `/api/v1/projects/:projectId/*`).
- **Services** (`src/services/`, 117 arquivos em 2026-12-01: `ls src/services/*.ts | wc -l`; mais 20 em `src/services/ropa-abas/`, `ls src/services/ropa-abas/*.ts | wc -l`): entre eles
  `soa-logic.ts` (gate de aplicabilidade N/A da SoA; os 93 controles do Anexo A 2022 estao em `src/data/iso27001-2022.ts`), `migration-service.ts` (2013→2022),
  `pedidos.ts`, `organizacao.ts`, `fechar-venda.ts`,
  `preco-proposta.ts`, `transferencia-projeto.ts`, `totp.ts`, `data-subject.ts`.
- **Agents** (`src/agents/`): policy, evidence, assessment, control-adequacao,
  phase-interpretation, readiness, importacao, privacidade e politica-secao (`ls src/agents`). O `privacidade` so
  RASCUNHA no n.privacy (sugestao do tratamento, resposta ao titular, comunicacao de incidente): a saida
  passa por zod estrito, nada e gravado no registro e a trilha `agente.rascunho` nao leva o texto
  (`src/services/rascunhos-privacy.ts`). O copiloto da entrevista do RoPA (`POST .../ropa/copiloto`,
  `src/services/copiloto-ropa.ts`) segue a mesma regra, mas chama o modelo `reasoning` direto em JSON mode: so PROPOE
  respostas a partir de uma descricao livre, nunca decide sensivel, crianca nem transferencia, e a tela marca cada proposta.
- **Frontend**: `frontend/src/` → `frontend/dist`, servido pelo binding ASSETS.
  - `frontend/login.html` — o app de verdade (login + SPA), entrada do Vite
    (`vite.config.js: rollupOptions.input`), com `src/main.js`, `router.js`,
    `state.js` (estado global `S`), `api.js`, `ui.js`, `globals.js`,
    `src/views/*.js`. Serve `/`, `/login` e toda rota desconhecida. Desde
    2026-09-29 a tela de entrada E a landing: login na primeira dobra, secoes
    institucionais abaixo, tudo dentro de `#login-overlay`
    (`docs/superpowers/specs/2026-09-29-landing-login-design.md`). **Nao
    recrie `frontend/public/index.html`**: ele voltaria a tomar `/` com CSS
    proprio — foi assim que a landing antiga saiu da marca. Sem `index.html`,
    `/` cai no catch-all de `src/index.ts`, que entrega `/login`
    (`test/landing-raiz.test.ts`). Atencao: `vite.config.js` tem
    `emptyOutDir: false`, entao um `dist/index.html` de build antigo sobrevive
    localmente — apague antes de testar a raiz com `wrangler dev`.
  - `frontend/public/politicas.html` — portal publico de confirmacao de
    leitura de politica (LGPD art. 18 / ISO A.6.3). Serve `/politicas`
    (`/politicas.html` redireciona, 307, via `html_handling` do Workers
    Assets). Ficou fora de `dist/` por meses ate 2026-08 — nao estava na
    lista de entradas do Vite, entao nunca era copiado; qualquer link externo
    para ele caia silenciosamente na tela de login. Confira antes de mexer:
    `curl -sL <dominio>/politicas.html` deve devolver o titulo "Ciência de políticas | n.360 · ness."
    (o `<title>` de `frontend/public/politicas.html`), nao o do app.
  - `frontend/public/auditor.html` (+ `auditor.js`, `auditor.css`) — portal do auditor externo,
    somente leitura. Serve `/auditor`; o link sai de `POST /api/v1/projects/:id/auditor-token` (cartao
    em Auditorias) com o token no fragmento, e a pagina fala so com `/api/v1/public/auditor/*`
    (`src/routes/public-auditor.ts`), token no corpo, so o hash no banco.
  - `frontend/public/homologacao.html` (+ `homologacao.js`, `homologacao.css`) — questionario de homologacao do fornecedor.
    Serve `/homologacao`; o link sai de `POST /api/v1/projects/:id/homologacoes` com o token no fragmento, e a pagina fala so
    com `/api/v1/public/homologacao/*` (`src/routes/public-homologacao.ts`), token no corpo, so o hash no banco.
  - Arquivo novo em `frontend/public/` e copiado como esta — mesmo padrao de
    `marked.min.js`, `favicon.svg`. Nao precisa de entrada no Vite.
- **Schema**: `schema.sql` — **144 tabelas** (2026-11-30: `grep -oE '^\s*CREATE TABLE( IF NOT EXISTS)? +[a-z_0-9]+' schema.sql | awk '{print $NF}' | sort -u | wc -l`;
  em 2026-10-05 o mesmo 58 (antes da 0046) saiu do `schema.sql` aplicado num SQLite em memoria). Migrations
  numeradas em `migrations/`, ultima a **0123** em 124 arquivos (2026-11-30: `ls migrations/*.sql | tail -1`, `ls migrations/*.sql | wc -l`; ha tres 0002, de antes da numeracao estavel, e duas 0096, duas 0097 e duas 0101, de PRs paralelos: `ls migrations | cut -c1-4 | sort | uniq -d`). Procedimento
  de migration nova e o que ha de particular (0011 neutralizada, buraco 0031–0033) em
  `migrations/README.md` — leia antes de tocar em migration.
- **Cadastro da empresa (migration 0071)**: `empresas`, 1:1 com `projects` (`project_id` e a chave), em `src/services/empresas.ts`
  e `src/routes/empresa.ts` (`GET/PUT /projects/:id/empresa`, faixa `nucleo`; edita a equipe com acesso e o `org_admin`). CNPJ so
  digitos com digito verificador (`cnpjValido` em `src/schemas/corpos.ts`), unico por organizacao (409); sem CPF de ninguem. As colunas
  antigas de `projects` (cnpj, employee_count, sector, client_name) sao espelhadas a cada gravacao. `POST /projects` aceita `empresa` e
  `pessoas` (representante e DPO viram `partes`, o DPO com o vinculo `encarregado`) no mesmo batch. `GET /projects/consulta-cnpj/:cnpj`
  (BrasilAPI pelo servidor, sem QSA) e so de `platform_admin`/`consultoria_admin`, com limite por usuario, e fica fora do agente.
- **Inventario (ativos)**: vive em `itens` (nucleo fino) + `item_seguranca` (bloco do n.iso, 1:1), antes `assets`
  (migration 0048). `src/services/itens.ts` traduz as duas tabelas para o formato antigo da API de ativos
  (`name`, `owner`, `status` Active/Removido...), entao tela, MCP e CSV nao mudaram. Coluna nova no inventario:
  acrescente em `CAMPOS` la, nunca interpole nome vindo da requisicao.
- **Documentos (politicas)**: `documentos` + `documento_versoes` (migration 0050, fatia 3.1), em `src/services/documentos.ts`
  e `src/routes/documentos.ts`. Uma versao vigente e um rascunho por documento (indices parciais unicos); hash e o SHA-256
  canonico dos pedidos. **O documento e a unica fonte da politica**; `compliance_controls.description` e nota do
  controle e `policy_versions` e so historico (nenhum codigo novo as le como texto de politica). Nao existe mais escritor por controle
  (`politica-escrita.ts` saiu), e o **agente (MCP) grava rascunho** (`niso_criar_politica`, `niso_gerar_secao`) e publica pela ferramenta `niso_publicar_documento`, com confirmacao, motivo e o hash do rascunho
  (a rota decide por `c.get('user')?.agente === true`; publicar e `POST .../versoes/:n/publicar?hash=`; a tela manda o hash
  do rascunho que mostrou e rascunho regravado depois da 409; descartar o rascunho tambem e decisao); `PUT /controls/:id` recusa ao agente mudar `description` fora da justificativa de N/A. `POST .../documentos/importar` copia para ca so o que tem sinal de politica (versao, aprovacao
  ou pedido); `description` preenchida nao basta (em producao e texto de catalogo em quase todo controle). Com historico em `policy_versions`, o `description` do controle NAO entra como versao (e nota do controle); so entra quando nao ha historico. **Politica tematica (spec `docs/superpowers/specs/2026-10-23-politicas-tematicas-design.md`):** a cobertura e `documento_requisitos` x `compliance_controls.requisito_id`; `GET /projects/:id/documentos/cobertura` (`src/services/cobertura-politicas.ts`) conta controle aplicavel coberto por politica VIGENTE; a tela Documentos mostra o indicador, os controles sem politica e a coluna Controles, e a de Controles mostra 'Coberto por'. 'Gestao de politicas' saiu do menu e a tela por controle saiu com as suas rotas (geracao, lote, modelos, leitura e relatorio da politica do controle, versoes, restauracao e `POST/PUT /controls/:id/approve`: respondem 404, lista em `test/politicas-retirada.test.ts`); `generate-document`, `approve-document` e `checklist/:itemId/generate` ficam. **Geracao (PR2):** catalogo `src/data/temas-politica.ts` (16 temas, `grep -c "codigo: 'POL-" src/data/temas-politica.ts`, sugestao de controles; PSI com esqueleto proprio); `POST /projects/:id/politicas` cria o documento em rascunho com o esqueleto `## N. Titulo` e liga os requisitos (tema ja existente: 409, reconhecido pelo codigo no inicio do titulo); `POST .../documentos/:id/secoes/:n/gerar` gera UMA secao (`PoliticaSecaoAgent`, contexto de `contextoDaPolitica` em `src/services/contexto-politica.ts`, sem e-mail nem dado de titular), detecta corte (`ModelRunResult.cortada`; uma continuacao, depois o aviso 'Secao incompleta') e confere antes de gravar (`conferirSecao`, 422 sem gravar). Sempre rascunho; regra `ia` do limite de taxa. Tela: pagina `politica` (`frontend/src/views/politica.js`; os controles cobertos se editam ali, com rascunho) e 'Nova politica' em Documentos.
  **Organizar (PR3, sem migration):** `src/routes/politicas.ts`, faixa `nucleo`, so a equipe (`ehEquipeNess`), cada ato com `logAudit`, nada automatico. `GET /projects/:id/politicas/organizar` lista o que ha para arrumar (`sem_cobertura` traz `requisito_id`); `POST .../politicas/organizar/incorporar` liga o requisito do controle ao documento tematico e marca a origem `obsoleto` (o texto nao e copiado; nenhuma versao e apagada); `POST .../documentos/:id/promover` zera `origem_control_id` e faz do documento por controle uma politica propria. Tela `organizar-politicas`, em "Mais" de Documentos. `POST .../documentos/importar` pode recriar documento por controle, que reaparece em Organizar.
  **Ciencia por versao (3.3, migration 0051)**: `pedidos.tipo = 'documento'` tem `ref_id = documentos.id` e congela a versao
  VIGENTE (`titulo`, `texto`, `numero`; `DOCUMENTOS.documento` em `src/services/pedidos.ts` e um subselect). Publicar versao
  (rota ou escritor de politica) chama `conferirPedidosDoDocumento(c, 'documento', ...)` e substitui o pedido aberto; a ciencia
  da versao antiga fica no pedido antigo. O portal publico `/politicas` lista so documentos com versao vigente e grava a ciencia
  por `registrarCienciaPortal`: linha de `pedido_destinatarios` JA DECIDIDA (`canal = 'portal'`, hash, IP, user-agent) num pedido
  `ciente` "em pe" (`criado_por = 'sistema:portal'`, um aberto por documento, indice unico parcial). Quem leu pelo portal nao e
  copiado para o pedido novo; a ciencia leva o `numero` lido e versao que ja nao e a vigente da 409 sem registrar. O codigo do portal
  (`POST /public/policies/request-otp`) so vai a e-mail ligado ao projeto (conta, governanca, ou o mesmo dominio de conta ou governanca do cliente, fora `DOMINIOS_PUBLICOS` e da consultoria; parte pessoa
  NAO abre o portal pelo e-mail exato, pois o agente cadastra parte e nao pode ampliar o acesso por ai; o DPO entra pela governanca); fora disso a resposta e a
  mesma e nada e enviado; limites por IP, projeto e e-mail; o nome digitado nao vai no e-mail. Nada novo entra em `policy_acknowledgments` pelo portal; o registro manual interno
  (`POST /projects/:id/policy-acknowledgments`) ainda escreve nela ate a 3.4: a propria ciencia qualquer papel registra; a de outra pessoa,
  so a equipe ou o `org_admin`, com trilha `policy.ciencia_registrada`; o agente nao registra. A aprovacao CISO/CEO de documento e o pedido `tipo = 'documento'` (3.4, abaixo). O pedido `tipo = 'politica'` novo (aprovacao ou ciencia) responde 400; os antigos seguem legiveis e decidiveis, e as colunas `ciso_/ceo_approved_*` do controle so servem de leitura (prontidao A.5.1, avisos de prazo, auditor). A coerencia R4 (`control_approved_without_policy`) le a cobertura vigente (`coberturaDePoliticas`) ou `policy_versions`, nunca `description`.
  **Tela, hierarquia e aprovacao por versao (3.4)**: `frontend/src/views/documentos.js` (`#nav-documentos`). A hierarquia e regra do
  servidor (`validarHierarquia`: politica sem pai; norma sob politica; procedimento sob norma ou politica; ciclo e impossivel por
  construcao). `PUT /documentos/:id` edita metadados (nunca o texto), `POST .../revisar` renova `revisar_ate` sem versao, e a
  fonte `documento` de `src/services/avisos-prazo.ts` avisa a revisao vencida. A aprovacao CISO/CEO de documento e **derivada
  dos pedidos** (`tipo = 'documento'`, papel `ciso`/`ceo`): vale o pedido aprovado cujo hash e o do conteudo vigente agora, entao
  versao nova invalida sozinha sem apagar prova; `registrarDecisao` nao assina nada em controle/DPIA para documento (a prova e a
  linha do destinatario). `GET /documentos/:id/ciencias` lista quem deu ciencia de qual versao e por qual canal.
  **Excecoes (3.5, migration 0052)**: `documento_excecoes` (escopo, motivo, `vence_em`, `status` ativa|revogada) em
  `src/services/excecoes.ts`, rotas `/documentos/:id/excecoes` (listar, criar, editar, `POST .../revogar`). A aprovacao e um pedido
  `tipo = 'excecao'` (`ref_id` = a excecao, congela escopo/motivo/prazo, papel `ciso`/`ceo`); a situacao e DERIVADA (revogada,
  vencida, aprovada, aguardando, sem_pedido) e mudar escopo/motivo/prazo invalida a aprovacao sozinho. Revogar cancela o pedido
  aberto; o agente revoga pela ferramenta `niso_revisar_documento`, com confirmacao e motivo. A fonte `excecao` dos avisos de prazo avisa o vencimento.
- Mapeamento: `PUT /requisitos/mapeamentos` com `validado_juridico` recarimba validado_por/validado_em pela sessao mesmo se so tipo/nota mudou (editar = revalidar; carimbo = ultimo validador).
- **Catalogo de requisitos (fatia 2, migration 0053)**: `requisito_fontes`, `requisitos` e `requisito_mapeamentos` sao GLOBAIS (sem
  `project_id`); `documento_requisitos` liga documento a requisito (por projeto) e `compliance_controls.requisito_id` liga o controle.
  Servico em `src/services/requisitos.ts` (`semearCatalogo`, `ligarControles`, `lacunasDaFonte`), rotas em `src/routes/requisitos.ts`
  (`/api/v1/requisitos*`, e `/projects/:id/requisitos/lacunas` e `/documentos/:id/requisitos`). Depois do seed o BANCO e a fonte da
  verdade: titulo e mapeamento sao dado editavel so pelo `platform_admin`, com `logAudit`; o seed e `INSERT OR IGNORE` e nunca
  sobrescreve edicao. Mapeamento `proposto` so aparece para consultor e administrador; `validado_juridico` exige `validado_por` e
  `validado_em` (CHECK). A cobertura de um artigo (`lacunasDaFonte`) conta documento VIGENTE ligado ou controle `Implemented` (ou `Compliant`, legado) ligado por
  mapeamento validado `equivalente`; `Implemented` com mapeamento `parcial` e parcial, e `Partial`/`In Progress` dao no maximo parcial
  (`equivalente` ou `parcial`); `Planned`, `Missing`, N/A e sem status, `relacionado` e `proposto` nao cobrem (`test/requisitos-cobertura-status.test.ts`). LGPD e GDPR entram por
  material juridico revisado, nao por codigo. O agente so le (`FORA_DO_AGENTE`).
  **Requisito nao aplicavel (migration 0107, spec `docs/superpowers/specs/2026-11-09-requisito-nao-aplicavel-design.md`):** `requisito_exclusoes` (por
  projeto e requisito; justificativa de 20 a 2000 caracteres, CHECK no banco; `decidido_por`/`decidido_em` do servidor; sem historico proprio, a trilha
  `requisito.excluido`/`requisito.reincluido` sem o texto). `lacunasDaFonte` da `nao_aplicavel` ao excluido e aos descendentes (`exclusao.herdada_de`), que
  vence a cobertura e mantem as `origens`; `resumoDeLacunas` traz `nao_aplicaveis` e o `total` so dos aplicaveis (o painel do encarregado usa o mesmo
  resumo). `PUT|DELETE /projects/:id/requisitos/:requisitoId/exclusao` (faixa `privacy`), so a equipe (`ehEquipeNess`); filho de excluido da 409; o agente
  pela decisao `niso_excluir_requisito` (`excluir`, `reincluir`). Tela de Requisitos: cartao e filtro "Nao aplicaveis", a justificativa, o autor e a data
  na linha, e "Marcar como nao aplicavel"/"Voltar a aplicar" no detalhe do requisito, so para a equipe.
- **Catalogo unico de requisitos (migration 0114, spec `docs/superpowers/specs/2026-11-17-onda2-catalogo-de-requisitos-design.md`):** `requisitos` ganha `texto`, `fonte_texto` e `categoria`; a ONS RO-CB.BR.01 e a fonte `ons-ro-cb-br-01` com os MESMOS ids de `ot_requisitos`, que fica como satelite e aponta para ela por `ot_requisitos.requisito_id`. `ot_avaliacoes` e `ot_requisito_evidencias` seguem `ot_*` (a portabilidade exporta toda tabela com `project_id` que nao comece por `ot_`, e P0-2). **Visibilidade (P0-2):** `FONTES_DO_OT`/`fonteVisivel`/`veFontesDoOt` (`src/modulos.ts`, ASYNC: sempre `await`): so a PESSOA com o modulo `ot` ve a fonte ONS; agente e chave de API nunca; `platform_admin` ve (tem todos os modulos). Fonte oculta e indistinguivel de inexistente (404, lista vazia ou `desconhecidos`), em `GET /requisitos*`, nas rotas `/projects/:id/requisitos/*`, em `POST /politicas` e em `base_legal_id` do RoPA (nunca ONS). `definirRequisitosDoDocumento`/`DaEvidencia` preservam as ligacoes ocultas de quem nao as ve. **Situacao unica derivada:** `situacaoUnica` e `situacaoDoItemTecnico` (`src/services/situacao-unica.ts`) nunca regravam `compliance_controls.status`; `Planned` vale `nao_atende`; `Excluded` (trim, sem caixa) vale `nao_se_aplica` por decisao do dono em 17/11/2026, SO na leitura unica (o indicador/`classeDoControle` seguem contando-o como andamento; 1 controle em producao); item tecnico do n.ot nunca e `atende`. **Leitura unica** (`leituraUnica`, `src/services/situacao-requisitos.ts`) e uma FUNCAO, nao VIEW, exposta em `GET /projects/:projectId/requisitos-situacao` (faixa `nucleo`): linhas `n.iso` exigem pessoa e projeto com `iso`; linhas `n.ot` exigem pessoa e projeto com `ot` e `fonteVisivel`. **Indicador:** `indicador_por_norma` e irmao de `indicador` em `/prontidao` (o numero somado nao muda). **Mapeamento:** validacao em lote por PAR de fontes (`POST /requisitos/mapeamentos/validar` com `de_fonte` e `para_fonte`), com `GET /requisitos/mapeamentos/previa` (`LIMITE_PREVIA` = 100 projetos, `truncado`; efeito exato por `lacunasDaFonte(..., { simular })`); `validado_por`/`validado_em` saem da sessao em `POST`/`PUT /requisitos/mapeamentos` (o corpo e ignorado). **Texto so onde a licenca permite:** `fonteAceitaTexto` (`src/services/requisitos.ts`) e falso para fonte `iso*`; `PUT /requisitos/:id` (so `platform_admin`) aceita `texto` com `fonte_texto` obrigatorio e responde 400 para ISO; a trilha registra "texto atualizado (N caracteres)", nunca o texto. Sonda de producao, so leitura: `scripts/sonda-onda2.sql` (rodar antes de aplicar a 0114).
- **Tipo da parte muda (pessoa <-> organizacao, sem migration):** `PUT /partes/:id` aceita `tipo` opcional; mudar o tipo e so da equipe (`ehEquipeNess` e nunca `user.agente`, entao chave de API, agente e cliente recebem 403; mandar o mesmo tipo nao e mudar); `recusaDeMudarTipo` (`src/services/partes.ts`) responde 409 quando a mudanca quebraria algo. Pessoa -> organizacao: `user_id`, vinculo `encarregado` ou `responsavel`, ou linha do DPO na governanca (`membroDpoDaParte`). Organizacao -> pessoa: CNPJ (o que fica depois do pedido), `terceiro_tipo`, `avaliacoes_terceiro`, `criticidades_terceiro`, `homologacoes`, `vendors`, `ot_fornecedores`, `documento_partes`, `documentos_arquivo_partes`, `tratamento_externo_parceiros`, vinculo de papel de organizacao (`operador`, `cocontrolador`, `suboperador`, `terceiro`) ou alvo de vinculo `alvo_tipo = 'parte'`; a mensagem e generica e nunca cita o n.ot. So ao virar organizacao, com vinculo `terceiro` no projeto, o PUT cria o perfil em `vendors` (edicao comum nao recria perfil apagado) (o que o gatilho `vendor_perfil_do_terceiro` faria). Trilha: `parte.tipo_alterado`. Ligar pessoa como operador/cocontrolador/suboperador/destinatario de tratamento ja era 400 (`POST /partes/:id/vinculos`); o dado antigo continua legivel e a aba Agentes avisa com atalho para o cadastro. `test/partes-tipo.test.ts`.
- **RoPA como tratamento ligado (fatia 4, migrations 0054 e 0055)**: `ropa_records` CONTINUA sendo a tabela do tratamento (sem rename:
  a spec diz `tratamentos`, mas renomear tocaria 30+ arquivos por so um nome). `src/services/tratamentos.ts` e as rotas
  `/projects/:id/ropa/:rid/{ligacoes,itens,departamentos,transferencias,diagrama}` ligam o registro a itens, departamentos e
  transferencias (`tratamento_itens`, `tratamento_departamentos`, `tratamento_transferencias`, todas com `project_id`); as PARTES do
  tratamento sao `parte_vinculos` com `alvo_tipo = 'tratamento'` (sem tabela propria) e a base legal e `ropa_records.base_legal_id` →
  `requisitos`. Excluir o registro apaga as ligacoes e os vinculos. O diagrama Mermaid e DERIVADO (`diagramaDoTratamento`), nunca
  guardado, com rotulos sanitizados. A aprovacao por pedido (`tipo = 'tratamento'`, 0055 reconstroi `pedidos` no molde da 0051 e ja
  aceita `avaliacao_terceiro` da fatia 6) congela o registro e tudo o que ele liga (o diagrama sai dessas colunas); e DERIVADA
  (`aprovacoesDoProjeto(..., 'tratamento')`), mudar registro, item, departamento, parte ou transferencia invalida e substitui o pedido
  aberto, status nao. **Decisao do dono (26/10/2026, D6):** trocar os titulares, os dados ou os ativos da Coleta (o que entra no conteudo congelado; a descricao da Coleta nao entra) de uma atividade aprovada por pedido deixa a aprovacao desatualizada e pede nova aprovacao, sem mexer na prova do pedido anterior; `test/ropa-etapas-rotas.test.ts` fixa isso. Convive com a aprovacao direta antiga (`POST .../approve`), que no n.privacy saiu da tela (onda 2: a aprovacao da
  atividade e so o pedido, na etapa 5 da pagina da atividade; o POST segue no servidor por compatibilidade, o n.iso ainda assina no modal
  Detalhes, e a assinatura antiga gravada conta como aprovacao feita). `GET .../ligacoes` traz `aprovacao_anterior` (a aprovacao mais
  recente quando nenhuma vale mais, porque a atividade mudou depois) e `pedidos_abertos`. `POST /projects/:id/ropa/importar` (CSV) cria
  `Draft`, devolve as linhas recusadas e nao duplica (chave: finalidade).
- **Ficha da atividade em abas (n.privacy, migration 0079, PR1; spec `docs/superpowers/specs/2026-10-16-ropa-abas-design.md`).** A atividade de
  tratamento abre em `frontend/src/views/atividade.js` como cabecalho (nome, responsavel, areas, descricao), nove abas livres na ordem e com os
  rotulos do legado (Escopo, Tratamento de Dados, Agentes de Tratamento, Medidas de Seguranca, Base Juridica, Controle de GAPs, Teste de Impacto,
  Riscos, Logs ROPA) e o menu "Acoes". Um modulo por aba em `frontend/src/atividade/` (`montar(painel, ctx)` devolve `{ esvaziar }`, que a casca chama
  antes de trocar de aba); nao ha botao "Salvar" global: cada aba grava sozinha ("Salvo as HH:MM") ou ao confirmar o proprio modal. A aba Tratamento
  de Dados e as seis etapas (PR2, abaixo). **Rotas** em `src/routes/ropa-abas.ts`
  (`/projects/:id/ropa/:rid/{ficha,escopo,agentes,medidas,base-juridica,gaps,logs,conferencia,situacao,relatorio,riscos/motivos}`), faixa `privacy`;
  os esquemas ficam em `src/schemas/ropa-abas.ts`, os servicos em `src/services/ropa-abas/` e o conteudo fixo em `src/data/ropa-abas/` (as opcoes
  ja confirmadas pelo dono; nao sobra marca `// proposta:`, `git grep -n "// proposta:" -- src` vazio em 2026-11-05). **A situacao e DERIVADA, nunca gravada** (`situacaoDaAtividade`): Rascunho, Em Revisao,
  Aprovada (vem dos pedidos de aprovacao com o hash vigente) e Cancelada (`status = 'Inactive'`); `POST .../situacao` so envia para revisao, reabre,
  cancela e reativa, e aprovar continua sendo o pedido (`src/services/pedidos.ts`). `GET .../conferencia` lista bloqueios e avisos e o menu "Acoes"
  devolve o motivo de cada item desabilitado, em texto. Atividade aprovada por pedido nao se apaga (`DELETE /ropa/:id` da 409; cancele pela situacao) e o `PUT /ropa/:id` com `status` diferente do gravado passa pela situacao (`Inactive` cancela, `Under Review` envia para revisao; o agente recebe 403, a ferramenta `niso_situacao_atividade` vale so em `/situacao`; chave de API, papel `client`, tambem recebe 403 ao cancelar ou enviar para revisao por ali). Atividade cancelada recusa escrita (409) pelas abas e tambem pelas sub-rotas antigas
  (`projectRopaApp.use('/:recordId/*')` e `PUT /ropa/:id` em `src/routes/ropa.ts`). **O hash dos pedidos nao mudou** (`pedidos.ts`, `documentos.ts` e as
  migrations 0001 a 0078 estao congelados): so escrita que toca coluna congelada (`finalidade`, `international_transfers`, `transfer_safeguards`,
  principal da base) chama `conferirPedidosDoDocumento`; volume, descricao, nome, papeis, medidas, gaps, riscos, impacto e situacao mantem a aprovacao.
  **Os catalogos nascem VAZIOS** (decisao do dono de 16/10): nenhuma lista de titulares, dados, medidas ou motivos de risco e semeada; cada tela explica o
  vazio e oferece criar ali mesmo. Gap e a mesma `corrective_actions` do n.iso (com `recomendacao` e anexos PDF/DOC de ate 5 MiB, conferidos pelo
  conteudo); o agente MCP escreve nas abas e muda a situacao pela ferramenta `niso_situacao_atividade` (confirmacao e motivo); apagar risco, acao, gap ou medida vai por `niso_executar` com confirmacao; nao anexa nem imprime o relatorio (`FORA_DO_AGENTE`). Importar do
  legado e etapa separada: o modelo de importacao segue sem a pergunta `alto_risco` (`PERGUNTAS_IMPORTAVEIS`). **Remocoes (PR3, pacote R):** o
  modal "Ligacoes da atividade" (`frontend/src/views/tratamento-ligacoes.js`) saiu; a API dos seus blocos continua (partes, transferencias, LIA, RIPD,
  Word da LIA, pedido de aprovacao e importacao de planilha). A rota `ropa-entrevista` redireciona para a ficha (com `?modo=guiado` quando ha atividade
  gravada; sem ela, a lista do RoPA), e o consentimento abre a ficha. `niso_privacy_ropa_detalhe` devolve situacao, etapas e medidas. O modo guiado e o painel
  `frontend/src/atividade/guiado.js` sobre as abas (a pergunta vem de `ficha.proxima_pergunta`); o motor da entrevista em `ropa-entrevista.js` saiu. E2E do sistema vazio em
  `frontend/e2e/ropa-abas.spec.js`; formas de resposta que a tela le em `test/ropa-abas-formas-front.test.ts`.
- **Tratamento de Dados por etapa (PR2, sem migration; plano `docs/arquivo/planos/2026-10-16-ropa-abas.md`).** A aba tem seis etapas em ordem
  (`ETAPAS` em `src/schemas/ropa-abas.ts`). A Coleta define titulares e dados; as outras usam so o que ela definiu, e cada titular tem situacao
  por etapa (`definido` ou `nao_usa`). As etapas 2 a 6 travam (409 no servidor) enquanto a Coleta estiver pendente. A situacao de cada etapa e
  DERIVADA (`situacaoDaEtapa`, `src/services/ropa-abas/etapas.ts`: concluida, pendente com `faltas`, ou nao aplicavel). **A Eliminacao tem ativos
  proprios (migration 0087, 27/10/2026)**, na mesma `tratamento_etapa_itens` das outras etapas (a 0087 refaz a tabela para o CHECK aceitar
  `eliminacao` e copia os ativos do Armazenamento, entao a atividade antiga continua vendo os mesmos); sem ativo ela fica pendente, salvo com o
  Armazenamento Nao Aplicavel. Escrita que muda o texto
  congelado (titulares, dados, sensivel, ativos, prazo, descarte) reescreve o hash em `src/services/ropa-abas/derivada.ts` e so ai chama
  `conferirPedidosDoDocumento`. Catalogos do projeto (`catalogo_itens`: titulares e dados; medidas e motivos de risco) nascem vazios e se criam na
  tela (`GET/POST/PUT /projects/:id/catalogos/:tipo`, `src/services/ropa-abas/catalogos.ts`); ativo, area e parceiro reusam `/assets`,
  `/departamentos` e `/partes`. Contagens (2026-10-18, salvo onde marcado): 6 etapas (`ETAPAS`); 8 rotas de etapa e 3 de catalogo em `src/routes/ropa-abas.ts`
  (`grep -c "ropaAbasApp\.\(get\|put\|post\)('/etapas" src/routes/ropa-abas.ts`; `grep -c "catalogosApp\.\(get\|put\|post\)(" src/routes/ropa-abas.ts`);
  21 modulos em `frontend/src/atividade/` (2026-10-21, `ls frontend/src/atividade/*.js | wc -l`); 33 testes de backend `ropa-*` (2026-11-05, `ls test/ropa-*.test.ts | wc -l`).
  Copiloto por etapa (`POST .../ropa/:rid/etapas/:etapa/rascunho`, `src/services/copiloto-etapa.ts`, botao em cada etapa editavel): PROPOE a
  descricao a partir da ficha e de uma nota opcional; a pessoa aceita (Aceitar copia o texto para o campo e o autosave grava), nada grava sozinho.
  Sem base (nenhum titular na Coleta, ativo, area, descricao nem nota) o modelo nao e chamado (`sem_base: true`, sem trilha); com base, a resposta traz `fontes` (o que foi enviado).
  E2E das etapas vazias em `frontend/e2e/ropa-etapas.spec.js`.
- **Orgaos publicos destinatarios (migration 0097):** na aba Agentes, um orgao por linha (`tratamento_orgaos_publicos`: nome e obrigacao legal,
  ate 20 por atividade, gatilho de projeto), rotas `GET|POST /projects/:id/ropa/:rid/orgaos-publicos` e `PUT|DELETE .../:id` (faixa `privacy`),
  servico `src/services/ropa-abas/orgaos-publicos.ts`. `ropa_records.recipients` segue no conteudo congelado: cada escrita o regrava a partir das
  linhas (`textoDosOrgaos`) e, se mudou, confere os pedidos. O texto livre antigo sai como `texto_anterior` ate o primeiro cadastro, que o substitui (a tela pede confirmacao).
  Na aba Controle de GAPs, `pendente` so quando ha gap aberto sem responsavel; gap aberto com os campos preenchidos conta como feito (`estadoDasAbas`).
- **DPIA e LIA do tratamento (fatia 5, migration 0056)**: `dpia_assessments.ropa_id` tem integridade no BANCO por tres triggers
  (`dpia_ropa_do_projeto_ins/_upd` recusam registro inexistente OU de outro projeto; `dpia_ropa_apagada` zera a referencia ao apagar o
  tratamento), sem reconstruir a tabela (assinatura e deriva historica). `lia_assessments` e a LIA (uma por tratamento, `ropa_id`
  unico, some com ele; concluir exige finalidade, necessidade, balanceamento e conclusao; concluida so reabre). `src/services/lia.ts`:
  `liaExigida` vale quando a base do catalogo OU o texto livre diz "legitimo interesse" (sem acento nem caixa) e so aparece em
  `GET .../ropa/:rid/ligacoes` (`lia`, `dpias`, `dpia_pendente`), nao bloqueia. `POST .../ropa/:rid/dpia` cria a DPIA `Draft` ligada e
  pre-preenchida (409 com o id se ja existe). As duas familias de colunas da DPIA NAO foram unificadas (hash de aprovacoes existentes).
- **Teste de impacto do tratamento (migration 0072)**: `tratamento_impacto` (uma resposta `sim|nao|nao_sei` por pergunta, chave
  `(ropa_id, pergunta)`, some com o tratamento) e `ropa_records.impacto_finalizado_em`. O catalogo (13 perguntas: 2 de criterio geral e
  11 de especifico) e a regra moram em `src/services/impacto.ts`: RIPD `recomendado` com ao menos um geral E um especifico em "sim";
  sem isso, `dispensavel_a_confirmar` so com as 13 respondidas sim ou nao, senao `incompleto`. E sugestao: `dpia_required` continua
  decisao humana. Rotas `GET/PUT /projects/:id/ropa/:rid/impacto` (faixa `privacy`); o agente responde mas nao finaliza (403 com
  `finalizar`). Fica FORA do conteudo congelado da aprovacao (nada entra em `COLUNAS_DPIA` nem em `DOCUMENTOS.tratamento.colunas`):
  responder nao substitui pedido. A DPIA criada do tratamento herda tambem base legal e retencao (`necessity_proportionality`),
  destinatarios (fluxo), riscos do registro e as respostas "sim" do teste (`risks_identified`); DPIA e LIA guardam `origem_hash`, o hash
  do conteudo do tratamento quando nasceram. Nunca perguntar de novo: `GET .../impacto` traz por pergunta `curto` (o motivo em portugues
  da recomendacao) e `da_atividade` (`respostasDaAtividade`): sensivel, crianca e transferencia (coluna ou transferencia ligada) so propoem
  "sim" (o 0 tambem e o padrao de quem nao respondeu); legitimo interesse propoe "sim" pela base principal, adicional ou GDPR, e "nao" so
  quando ha base e nenhuma e legitimo interesse. `resposta` continua sendo so o gravado (importacao e RIPD leem assim) e a recomendacao so
  conta o gravado: a proposta vira resposta quando a pessoa salva. Na tela: etapa 2 da pagina da atividade (proposta marcada "Vindo da
  atividade: confira", uma recomendacao so, a do servidor, `frontend/src/recomendacao-ripd.js`) e "Novo RIPD" que escolhe a atividade e
  cria por `POST .../ropa/:rid/dpia`.
- **Riscos e acoes da atividade (F2, migration 0073)**: `risks.ropa_id` e `corrective_actions.ropa_id` (SET NULL ao apagar a atividade)
  e o risco residual (`residual_impact`, `residual_probability`, `residual_level` calculado no servidor). E o MESMO cadastro do n.iso:
  `src/services/riscos-atividade.ts` (com `riskLevel`, a faixa unica de nivel) serve as sub-rotas `/projects/:id/ropa/:rid/{riscos,acoes}`
  e o mapa `GET /projects/:id/ropa/riscos-mapa` (so riscos com atividade), todos na faixa `privacy` (`SUBROTAS_PRIVACY`); as rotas por id
  (`/risks/:id`, `/capa/:id`) e as listas `/risks` e `/capa` continuam `iso`. Toda consulta filtra `ropa_id` E `project_id`. Apagar o
  risco anula `risk_id` da acao antes (a acao sobrevive). O `PUT /risks/:id` parcial preserva e aceita `ropa_id` e residual. O agente cria
  e edita; aceitar risco (`status: Accepted`) a rota recusa ao agente (ato do cliente); concluir acao (`Closed`) e decisao (`niso_concluir_acao`) e o DELETE vai por `niso_executar` com confirmacao. Regra R1 do
  `coherence` ignora risco com `ropa_id`; o aviso de prazo de acao em projeto sem n.iso leva a `/ropa`. Telas: etapa 4 da pagina da
  atividade (aba Riscos, `frontend/src/atividade/aba-riscos.js`), "Mapa de
  risco" na secao Avaliar do n.privacy (`views/mapa-de-risco.js`, nivel por texto em cada celula, mesma faixa do `riskLevel`; ele e a matriz do n.iso, `grc.js`, usam
  `frontend/src/nivel-risco.js`; "Abrir a atividade" leva a pagina dela); o painel do encarregado conta riscos
  altos em aberto e acoes vencidas das atividades (`riscos` em `GET .../encarregado`).
- **Ciclo de vida e bases legais da atividade (F3, migration 0074)**: `tratamento_ciclo` (uma linha por etapa: coleta, uso,
  compartilhamento interno e externo, armazenamento, eliminacao; `registrada` ou `nao_aplicavel`; um `item_id` opcional, SET NULL; chave
  `(ropa_id, etapa)`; gatilhos `tratamento_ciclo_do_projeto_*` recusam tratamento ou item de outro projeto) em `src/services/ciclo.ts`, e
  `tratamento_bases` (bases ADICIONAIS do catalogo, so incisos do art. 7 e do art. 11 e, quando existirem, art. 6 e 9 do GDPR) mais
  `ropa_records.base_gdpr` (texto livre: o catalogo `gdpr` nao tem requisitos) em `src/services/bases.ts`. `base_legal_id` continua a
  PRINCIPAL, sem copia; adicional igual a ela e 400. Rotas `GET/PUT /projects/:id/ropa/:rid/{ciclo,bases}` (faixa `privacy`; o agente
  grava as duas). Tudo FORA do conteudo congelado: nao chamam `conferirPedidosDoDocumento`. Quem le: LIA exigida (`lerLigacoes`) e o
  painel do encarregado (sem base, LIA pendente) consideram principal, adicional e GDPR; a DPIA criada do tratamento herda o ciclo
  (fluxo) e as bases (necessidade); o relatorio do RoPA mostra os dois. Selo "mudou na origem": `origem_mudou` em `GET .../ligacoes`
  (LIA e DPIAs) e em `GET /projects/:id/dpia`, comparando `origem_hash` com o hash atual (`comOrigemMudou` em `src/services/lia.ts`); so
  aviso. Entrevista: origem e eliminacao gravam a descricao da coleta e da eliminacao; a pergunta `ciclo` (so com a atividade gravada,
  etapas do servidor: a atividade nova grava e segue direto para ela) e `bases_adicionais`/`base_gdpr` no bloco D; so o que mudou e regravado.
- **Pagina da atividade (n.privacy, onda 2 do diagnostico de 15/10, sem migration)**: `frontend/src/views/atividade.js`, tela
  `ropa-atividade` (`window.abrirAtividade(projectId, ropaId)`; e pagina e nao painel porque o app tem um modal so e dela se abrem o pedido
  de aprovacao, o RIPD e as ligacoes). Trilha de cinco etapas (Dados da atividade, Teste de impacto, RIPD ou LIA, Riscos e acoes,
  Aprovacao), cada uma com o estado escrito (`etapasDaAtividade`: feito, pendente, nao se aplica, mudou depois da aprovacao, aguardando
  decisao) e o proximo passo como a UNICA acao primaria da tela (`etapaDoProximoPasso`; os formularios reaproveitados recebem
  `primaria = false`). RIPD na etapa 3 quando exigido, recomendado pelo teste ou ja criado (o pedido do RIPD fica no detalhe dele); LIA
  quando a base e legitimo interesse. A linha do RoPA no n.privacy tem um botao so, "Abrir"; o Painel (acoes por prazo) e o mapa de risco
  tambem abrem a pagina. O modal de ligacoes (`openLigacoesTratamento`, "Editar ligacoes" na etapa 1) ficou so com base legal, sugestao
  da IA, sistemas, departamentos, partes, transferencias e diagrama. A entrevista nao pergunta mais volume, decisao automatica nem impacto
  de vazamento (so alimentavam uma segunda recomendacao de RIPD na tela) nem tem o bloco do teste: a atividade nova grava, segue para o
  ciclo de vida e termina na pagina. Testes: `frontend/test/atividade-*.test.js`.
- **Exportacao, Word e faixas de prazo (F4, sem migration)**: CSV que abre no Excel em pt-BR (`src/services/exportacao.ts`: BOM,
  `;`, CRLF, toda celula entre aspas, celula que comeca com `= + - @`, tab ou CR ganha `'`, teto de 5.000 linhas com `X-Exportacao-Truncada`)
  em `GET /projects/:id/export/{atividades,ripd}` (nucleo) e `export/{riscos-atividade,acoes-atividade,lia,pedidos-titular}` (faixa `privacy`; Solicitacoes com os filtros `tipo` e `status` e sem nome, contato, descricao nem resposta do titular; riscos
  aceitam `probabilidade`/`impacto`, a celula do mapa; acoes aceitam `faixa`). RIPD e LIA em Word (`src/services/documento-word.ts`, com os
  auxiliares de `documento-docx.ts`): `GET .../dpia/:id/docx` (nucleo), `GET .../ropa/:rid/lia/docx` (privacy) e, desde a fatia 7 dos incidentes, `GET .../incidentes/:id/docx` (nucleo), lidos AO VIVO da empresa,
  do encarregado, da atividade, das bases, do ciclo, do teste de impacto e dos riscos; rascunho com "RASCUNHO" no cabecalho, que leva o logo da organizacao do projeto (`logoComoDataUri`, o mesmo da
  proposta; sem logo ou com falha, o nome); o RIPD leva a
  aprovacao derivada dos pedidos e o hash do conteudo (nao ha coluna de versao). Rotas em `src/routes/exportacao.ts`, em `FORA_DO_AGENTE`;
  trilha `exportacao.csv`/`exportacao.docx` so com tipo e contagem. O painel do encarregado ganhou `acoes_por_prazo` (vencidas, ate 30,
  31 a 90, 91 a 150, mais de 150 dias, sem prazo; `faixaDePrazo` em `src/services/riscos-atividade.ts`), clicavel na tela. Download no
  frontend: `baixarArquivo` de `frontend/src/api.js` (token no cabecalho). As `/export/*` do n.iso (`risks`, `vendors`, `training`, `audit-log`,
  `assets`, em `src/routes/integrations.ts`) tem a mesma trilha `exportacao.csv` (`csvComTrilha`), estao em `FORA_DO_AGENTE` e, desde a
  Frente 3C (21/10/2026), saem no mesmo formato pt-BR (`montarCsv`: BOM, `;`, CRLF, cabecalho em portugues, rotulos de `exportacao.ts`).
- **Terceiros tipificados (fatia 6, migration 0057)**: o terceiro e uma `partes` do tipo `organizacao` com `terceiro_tipo`
  (`grande_provedor|medio|pequeno|critico`) e `src/services/terceiros.ts` (rotas `/projects/:id/terceiros*`). **O tipo define o
  metodo** formal (`METODO_DO_TIPO`: trust_center, questionario, questionario, auditoria) e o SERVIDOR decide, nao o corpo. Quem RECEBE
  questionario de homologacao e desacoplado do metodo (`PODE_QUESTIONARIO`: medio, pequeno e **critico**; grande provedor fica fora); a
  avaliacao gerada pelo questionario grava metodo `questionario` mesmo no critico (cujo metodo formal e auditoria). `avaliacoes_terceiro`
  guarda o HISTORICO (resultado, `valido_ate` obrigatorio e futuro, link http(s) de evidencia) e a situacao e DERIVADA da mais recente
  (`situacaoDe`: pendente, vigente, vencida, reprovada). `documento_partes` liga documento a terceiro como DPA/contrato/outro (a spec pede
  `documentos.tipo = 'contrato'`; mudar esse CHECK reconstruiria `documentos` e quatro tabelas filhas). Efeitos do vencimento: fonte
  `avaliacao_terceiro` nos avisos de prazo (titulo com o numero de tratamentos que usam o terceiro) e
  `terceiros_com_avaliacao_vencida` em `GET .../ropa/:rid/ligacoes` (pelo vinculo ou pelo Compartilhamento Externo, so organizacao ativa; o mesmo no `com_terceiro_vencido` do encarregado). Sem pedido de aprovacao da avaliacao ainda (o CHECK da 0055 ja aceita). **Quem grava (decisao de 09/11/2026):** tipo, criticidade e avaliacao sao da equipe da consultoria e do `org_admin` do proprio projeto (`podeAvaliar` em `src/routes/terceiros.ts`; `org_user`, `client` e chave de API recebem 403); o questionario segue so da equipe; o agente grava pela `niso_avaliar_fornecedor`. Fornecedor inativo nao recebe avaliacao nem questionario (409) e o link do questionario dele deixa de valer (o mesmo 404).
  **Modelos da consultoria (migration 0106, spec `docs/superpowers/specs/2026-11-09-ciclo-avaliacao-fornecedor-design.md`, fatia 1):** o questionario
  nao e mais do projeto: `fornecedor_modelos` e `fornecedor_modelo_perguntas` guardam UM modelo por tipo e organizacao (critico, medio e pequeno sao
  o questionario; o grande provedor e o roteiro de conferencia do trust center), semeados na primeira leitura com o catalogo padrao (abaixo) e os prazos
  provisorios 12/24/36/12 meses, "a validar" (`src/services/fornecedor-modelos.ts`). O projeto HERDA o modelo vivo: so desliga pergunta dele
  (`homologacao_ajustes`) e acrescenta as proprias (`homologacao_perguntas`, `origem = 'projeto'`, com `tipo` ou de todos); `perguntasDoEnvio` monta o
  que `criarHomologacao` congela, pelo tipo do fornecedor, e grava `homologacoes.tipo`. Rotas da organizacao em `/api/v1/fornecedor-modelos` (`exigirOrg`;
  le a equipe, grava o `consultoria_admin` da propria e o `platform_admin` por `X-Org-Id`; fora do agente) e, no projeto, `GET .../homologacoes/perguntas?tipo=`
  e `PUT .../homologacoes/perguntas/modelo/:id` (o ajuste; agente pela `niso_avaliar_fornecedor`, acao `ajustar_questionario`). Telas: "Modelos de avaliacao
  de fornecedor" em Conta e acessos (`views/modelos-fornecedor.js`) e Fornecedores > Questionarios no n.privacy (`views/questionarios-fornecedor.js`); o
  botao "Perguntas do questionario" da lista saiu. As duas telas usam `frontend/src/questionario-editor.js` (lista por `montarLista`, edicao numa janela, posicao pela rota `POST .../perguntas/:id/mover`, que renumera o conjunto de 10 em 10 sem mudar a origem) e "Ver como o fornecedor" (`frontend/src/questionario-previa.js`, sobre `GET /fornecedor-modelos/:tipo/previa` e `GET .../homologacoes/perguntas/previa?tipo=`, que devolvem o que o envio congelaria, sem as perguntas de OT); E2E em `frontend/e2e/questionario-editor.spec.js`. A 0106 ja traz as colunas das fatias seguintes (`avaliacoes_terceiro.tipo_avaliado`,
  `homologacoes.email_destino` e `lembrete_em`, com o gatilho `homologacao_email_some`).
  **Pergunta condicionada (migration 0123, spec `docs/superpowers/specs/2026-11-30-questionario-condicionado-e-anexo-design.md`, fatia 1):** a pergunta do modelo e a propria do projeto tem `depende_de` (outra pergunta do MESMO modelo, ou propria do mesmo projeto, de forma `escolha`) e `abre_com` (`positiva` = sim ou parcial; `negativa` = nao; nao se aplica nunca abre); `recusaDaCondicao` (`src/services/homologacao-condicao.ts`, pura) recusa metade da condicao, mae de fora, ciclo e cadeia longa demais (400: ancestrais da pergunta mais a altura da subarvore abaixo dela somam no maximo 5, o mesmo corte de `visiveis`, `MAX_NIVEIS`) e mae que deixaria de ser de escolha (409). O envio congela a condicao em `perguntas_json` e tira a filha cuja mae ficou de fora (`semOrfas`). `visiveis` decide o que o fornecedor ve: `percentual` conta so as visiveis, o envio descarta a resposta de pergunta escondida e a ficha traz `exibida`. `visiveis` tem TRES copias (servidor, pagina publica e `frontend/src/homologacao-visiveis.js`, a da previa), conferidas com os mesmos casos (`test/fixtures/homologacao-visiveis.json`): mudar a regra e mudar as tres. O editor (`views/modelos-fornecedor.js` e `views/questionarios-fornecedor.js`, sobre `frontend/src/questionario-editor.js`) usa `ABRE_COM` e `FORMAS` de `frontend/src/pergunta-condicao.js`. Pergunta propria do projeto e a mae dela valem para os mesmos tipos (mae de tipo unico nao abre filha de todos; 400 em `criarPergunta` e `atualizarPergunta`).
  **Formas e anexo (fatia 2 do questionario condicionado, sem migration nova; a tabela veio na 0123):** a pergunta tem `forma` (`escolha`, `texto`, `documento`); so a de escolha pode ser mae. A resposta segue a forma (`respondida`, `src/services/homologacao-condicao.ts`): escolha com uma das quatro respostas, texto com `justificativa` preenchida, documento com ao menos um anexo; `gravarRespostas` (`src/services/homologacao.ts`) recusa (400) resposta fora da forma. A pagina publica manda `justificativa` vazia quando o fornecedor apaga o texto de uma resposta de texto ou a observacao de um documento, para o servidor deixar de conta-la, e desabilita salvar e enviar enquanto um arquivo sobe. Anexo (`homologacao_anexos`, `src/services/homologacao-anexos.ts`): `POST /api/v1/public/homologacao/anexar` (multipart, token no CORPO) e `POST .../anexo/remover` (`src/routes/public-homologacao.ts`); o corpo e lido por `lerBytesComTeto` (`MAX_ANEXO_HOMOLOGACAO` mais `FOLGA_MULTIPART`, esta em `src/routes/public-homologacao.ts`), antes de abrir o formulario, entao requisicao sem Content-Length nao enche a memoria; PDF, DOC, DOCX, PNG e JPG conferidos pelo conteudo (`tipoDoArquivo`); os tetos sao `MAX_ANEXO_HOMOLOGACAO` (por arquivo), `MAX_POR_PERGUNTA`, `MAX_ARQUIVOS` e `MAX_BYTES` (por homologacao), todos em `src/services/homologacao-anexos.ts`, e os tres ultimos conferidos DENTRO do `INSERT ... SELECT ... WHERE` (uma instrucao so, entao valem sob envios simultaneos); o nome perde caracteres de controle e de formato (`\p{Cc}`, `\p{Cf}`), o tipo e conferido no nome inteiro e so depois ele e cortado em `MAX_NOME_ANEXO` pontos de codigo, mantendo a extensao; R2 em `homologacoes/<project_id>/<homologacao_id>/<id>`. Depois do envio o anexo nao entra nem sai (gatilhos `homologacao_anexo_so_aberta` e `homologacao_anexo_fica`); ao enviar, o anexo de pergunta escondida e apagado no mesmo `db.batch` do `UPDATE` que fecha o envio, com a mesma condicao dele, e a resposta de pergunta escondida e descartada. Nao ha download publico; a equipe baixa em `GET /projects/:id/homologacoes/:hid/anexos/:anexoId` (`baixarAnexoDaHomologacao`; sempre `attachment`, `nosniff`, sem cache; entrada em `FORA_DO_AGENTE`; trilha `homologacao.anexo_baixado` so com ids). A lista e a janela de edicao (`frontend/src/questionario-editor.js`, comuns aos dois editores) usam `FORMAS`, `ABRE_COM` e `rotuloDaForma` de `frontend/src/pergunta-condicao.js`. O agente define `forma`, `depende_de` e `abre_com` da pergunta PROPRIA do projeto pelas acoes confirmadas `criar_pergunta_homologacao` e `editar_pergunta_homologacao` da `niso_avaliar_fornecedor` (`src/middleware/decisoes-agente.ts`). `baixarArquivo` (`frontend/src/api.js`) le o nome em `filename*=UTF-8''` antes de `filename="..."` e tira barra e caractere de controle dele. Gerar novo link (`POST .../homologacoes/:id/novo-link`) cancela o questionario anterior: as respostas parciais e os anexos dele nao passam para o novo, e a tela avisa isso na confirmacao. Retencao (`src/manutencao.ts`, `CARENCIA_ANEXO_HOMOLOGACAO_DIAS`): so o anexo de questionario NUNCA enviado (`enviada_em IS NULL`) sai: o da `cancelada` 30 dias depois do cancelamento e o da `aberta` vencida 30 dias depois do vencimento (objeto no R2 primeiro, depois a linha). Uma vez enviado (`enviada_em`), o anexo fica mesmo se a homologacao for cancelada depois (decisao do dono, 01/12/2026): o gatilho `homologacao_anexo_fica` recusa o DELETE quando `enviada_em` esta preenchido ou o status e `respondida`/`concluida`, e a purga exige `enviada_em IS NULL`. Limites conhecidos: falha transitoria do R2 ao remover anexo deixa o objeto orfao (sem linha, so o log `homologacao_anexo_orfao`; a linha sai antes de proposito, para o gatilho proteger o anexo de questionario enviado); a validacao da condicao le o grafo antes de gravar, entao duas edicoes cruzadas simultaneas no mesmo modelo podem formar ciclo (as perguntas do ciclo somem pelo corte de `visiveis` ate alguem desfazer a condicao); sem antivirus (o arquivo so sai como download autenticado da equipe, nunca e aberto pelo servidor nem mostrado na pagina); **nao existe rota de exclusao de projeto**: se existir, limpa o prefixo `homologacoes/<project_id>/` do R2 e trata o gatilho de DELETE `homologacao_anexo_fica`.
  **Catalogo padrao (fatia 3 do questionario condicionado, sem migration nova):** `src/data/fornecedor-perguntas.ts` (`CATALOGO_FORNECEDOR`, 167 perguntas da planilha de sugestao, chave = linha da planilha, com quatro correcoes de grafia; `grep -c "chave:" src/data/fornecedor-perguntas.ts` da 168, uma e a do tipo; cadeia de condicao de no maximo 3 niveis) e nada mais: as 12 genericas de 2026-11 ficam fora do padrao (ate 02/12/2026 tres delas, certificacoes, DPA e transferencia internacional, seguiam ativas; o dono as tirou e em producao foram desativadas a mao). Por tipo: pequeno 79, medio 141, critico 167 (`perguntasPadraoDoTipo`). `semearModelos` leva cada modelo de questionario a `catalogo_versao = 3` UMA vez (um batch por modelo): insere o catalogo com ids deterministicos e desativa as 12 antigas so onde ainda sao `padrao`, e as antigas desativadas vao para o fim do modelo (`antigasNoFim`; da versao 2 para a 3 so essa ordem muda, sem desativar de novo); depois o BANCO e a fonte (religar uma delas nao e desfeito; mudar texto no arquivo nao muda modelo ja semeado). Os indices de `PERGUNTAS_PADRAO` nao podem mudar: os ids antigos saem deles. Envio ja feito nao muda (as perguntas estao congeladas). Sonda de producao, so leitura: `scripts/sonda-catalogo-fornecedor.sql`.
  **Validade e reavaliacao (fatia 2, sem migration):** `registrarAvaliacao` recusa (400) `valido_ate` alem de hoje + `prazo_meses` do modelo do tipo ATUAL
  (`prazoDoTipo`/`somarMeses` em `src/services/fornecedor-modelos.ts`; vale para a manual, a conclusao do questionario e a importacao, que vira aviso) e grava
  `tipo_avaliado`; `situacaoDe` ganhou `reavaliar` (avaliacao no prazo feita noutro tipo: nao conta como vigente, entra nas pendencias como "Avaliacao" e o
  painel e o encarregado a contam como pendente, nao como atraso; nao gera aviso de vencimento; a conclusao do questionario grava o tipo do ENVIO, `homologacoes.tipo`). A ficha traz `validade_maxima` (a tela preenche e trava o campo) e "o tipo mudou de X
  para Y"; a fila ganhou o grupo "Reavaliar: o tipo mudou".
  **Critico com evidencia (fatia 3, sem migration):** no tipo ATUAL `critico`, `registrarAvaliacao` recusa (400) `aprovado` e `com_ressalvas` sem
  `evidencia_url`; `reprovado` nao exige. Vale para a manual, a conclusao do questionario (`homologacaoConcluirSchema` aceita `evidencia_url`; a tela tem o
  campo `tc-hm-ev`) e a importacao (vira aviso).
  **Ciclo do link (fatia 4, sem migration):** `PUT .../homologacoes/:id/prazo` (`{ dias }` 1 a 60, contados de agora; so `aberta`, vencida sem resposta
  inclusive; zera `lembrete_em`) e `POST .../homologacoes/:id/novo-link` (`{ dias?, email? }`: cria outra para o mesmo fornecedor com as perguntas atuais e
  so entao cancela a aberta; se ela deixou de estar aberta no meio, a nova e cancelada e a resposta e 409), so a equipe; o agente pelas acoes
  `prorrogar_homologacao` e `novo_link_homologacao` da `niso_avaliar_fornecedor`. `avisosDeHomologacao` (`src/services/homologacao.ts`) roda no cron das
  08:00 ao lado de `avisosDePrazo` (`src/index.ts`) e nao usa `avisos_prazo`: sino da equipe (faixa privacy, `escolherDestinatarios`) `homologacao_vence`
  (vence em ate 3 dias), `homologacao_vencida` (venceu sem resposta nos ultimos 7 dias) e `homologacao_parada` (respondida ha 2 dias ou mais), uma vez por
  pessoa pelo `target_id` (homologacao e vencimento: prorrogar rearma); e UM lembrete por e-mail ao `email_destino` (`emailLembreteHomologacao`, sem o link,
  `reply_to` de quem criou), reservado por `lembrete_em` antes do envio, so com `RESEND_API_KEY`. A fila de avaliacoes ganhou os grupos "Questionario
  respondido, aguardando conclusao" e "Link vencido sem resposta" (de `GET .../homologacoes`, a frente da situacao); a ficha tem "Prorrogar" e "Novo link".
  **Homologacao por questionario (F5, migration 0075):** `homologacao_perguntas` (desde a 0106 so as perguntas proprias do projeto; o semeio padrao
  por projeto saiu; pergunta nao se apaga, desativa) e `homologacoes`
  (um envio por terceiro de tipo medio/pequeno: so o SHA-256 do token, `expira_em`, perguntas CONGELADAS (`perguntas_json` e o objeto `{perguntas, fornecedor, cliente}`: nome do fornecedor e do cliente tambem congelam na criacao; o array antigo e aceito e le o nome ao vivo, `lerCongelado`), respostas imutaveis depois do
  envio pelo gatilho `homologacao_imutavel`). Servico `src/services/homologacao.ts`; rotas `/projects/:id/homologacoes*` (faixa privacy;
  escrever e so da equipe, `ehEquipeNess`; o agente consultor escreve pela ferramenta `niso_avaliar_fornecedor`, com confirmacao e motivo) e `POST /api/v1/public/homologacao/{ver,salvar,anexar,anexo/remover,enviar}`
  (token no CORPO, 404 igual para inexistente/vencido/enviado/cancelado, limite por IP), pagina `frontend/public/homologacao.*`. Concluir
  (so `respondida`, ato humano) chama `registrarAvaliacao` e grava `avaliacoes_terceiro` com metodo `questionario`; a situacao e os avisos
  de prazo do terceiro seguem como estao. E-mail do link so com `RESEND_API_KEY`; o endereco fica em `homologacoes.email_destino` so enquanto a homologacao esta aberta (o gatilho `homologacao_email_some` o apaga), para o lembrete da fatia 4. O envio do fornecedor avisa no
  sino os consultores designados (sem nenhum, os `consultoria_admin`; `avisarEnvio`, regra de `escolherDestinatarios`), so com o nome da
  parte, e os MESMOS recebem e-mail (`emailHomologacaoRespondida`: fornecedor, % respondido, link `/privacy?tela=terceiros`; nunca token nem
  resposta; so a quem o sino acabou de avisar, entao nao repete); falha do aviso ou do e-mail vai ao log e nao derruba o envio.
- **Criticidade do fornecedor (migration 0080, spec `docs/superpowers/specs/2026-10-18-criticidade-fornecedor-design.md`)**: cinco respostas (impacto, exclusividade, risco financeiro, conformidade, risco reputacional) gravadas em `criticidades_terceiro` (historico append-only, a ultima e a atual). O NIVEL e derivado no servidor (`nivelDaCriticidade` em `src/services/criticidade.ts`: qualquer Alto → Alto, senao qualquer Medio → Medio, senao Baixo) e o tipo segue o nivel (`tipoDaCriticidade`: Alto → critico, Medio → medio, Baixo → pequeno), salvo `grande_provedor`, que e escolha manual. Rotas `GET|POST /projects/:id/terceiros/:parteId/criticidades`, faixa `privacy` pelo segmento `terceiros`; o agente registra pela ferramenta `niso_avaliar_fornecedor` (`registrar_criticidade`), com confirmacao e motivo. Bloco na ficha do terceiro (`frontend/src/views/terceiros.js`). Testes: `test/criticidade-terceiro*.test.ts` e `frontend/test/criticidade-terceiro-view.test.js`.
- **Documentos do legado (migration 0081, spec `docs/superpowers/specs/2026-10-19-paridade-legado-menu-design.md`, frente B)**: `documentos_arquivo` e um arquivo (PDF/DOC/DOCX ate 10 MB, tipo conferido pelo conteudo como nos anexos do gap) com nome, tipo, situacao, vencimento ou "sem vencimento" e responsavel; nao e o documento versionado (politicas, `documentos`). Servico `src/services/documentos-arquivo.ts`, rotas `/projects/:id/documentos-arquivo` (faixa `nucleo`; escrita fora do agente MCP), arquivo no R2 em `documentos-arquivo/<project_id>/<id>/<nome>`. O vencimento e a fonte `documento_arquivo` dos avisos de prazo. Tela `frontend/src/views/documentos-arquivo.js` (`#nav-documentos-arquivo`, so n.privacy, rotulo "Documentos"; no n.privacy os versionados aparecem como "Políticas"). `departamentos.descricao` (mesma migration) entra na tela Areas. Testes: `test/documentos-arquivo.test.ts` e `frontend/test/documentos-arquivo-view.test.js`. **Como DPA e como cobertura (migration 0086, 27/10/2026):** o arquivo liga a fornecedor (`documentos_arquivo_partes`, papel `dpa`/`contrato`/`outro`, pela mesma rota `POST .../terceiros/:id/documentos` com `arquivo_id` no lugar de `documento_id`; desligar leva `?origem=arquivo`) e a requisito (`documentos_arquivo_requisitos`, `GET`/`PUT .../documentos-arquivo/:id/requisitos`). So vale **publicado e com arquivo anexado** (`SQL_ARQUIVO_VALE`, `src/services/terceiros.ts`): `SQL_TEM_DPA`, o indice de confianca e a cobertura (`lacunasDaFonte`, origem `documento` com `arquivo: true`) usam a mesma regra; publicar, anexar, remover o arquivo ou apagar o documento refaz o indice do fornecedor. A mescla de partes move essas ligacoes; o agente MCP so le (a rota recusa `arquivo_id` ao agente e `PUT .../documentos-arquivo/*` e `FORA_DO_AGENTE`). Teste: `test/documentos-arquivo-ligacoes.test.ts`.
- **RIPD com o questionario do legado (migration 0083, spec `docs/superpowers/specs/2026-10-26-ripd-questionario-design.md`)**: as respostas do questionario (abas Teste de Impacto, Conformidade e Armazenamento) ficam em `dpia_respostas` (PK `dpia_id`+`pergunta`, gatilho de projeto), **fora de `COLUNAS_DPIA` e do hash**: gravar resposta nao derruba assinatura nem pedido (`test/ripd-questionario.test.ts` prova hash e situacao intactos). Perguntas e abas em `src/data/ripd-perguntas.ts` (os textos do legado, `docs/superpowers/specs/2026-10-27-guia-legado-ripd-lia-perguntas.md`: 4 + 29 + 5 perguntas, todas em texto livre como no legado; nenhuma ficou marcada como parcial depois da confirmacao do dono). A tela numera por aba e agrupa a Conformidade em "Perguntas 1 a 6", "7 a 16" e "17 a 29"; a pergunta das bases legais mostra, so leitura e nunca gravado, as bases LGPD da atividade, `base_legal` no GET); servico `src/services/ripd-questionario.ts`; rotas `GET|PUT /projects/:id/dpia/:dpiaId/questionario` e `GET .../logs` em `src/routes/ripd-questionario.ts` (faixa `nucleo`). A sugestao `da_atividade` (operadores, local de armazenamento, volume mensal, dados sensiveis) e so leitura e nunca e gravada. Os eventos do RIPD gravam `audit_logs.entity_type = 'dpia'` (`logAudit`, 8º parametro) e a aba Logs le so eles, sem texto livre nem motivo. O RIPD e uma pagina com abas (`frontend/src/views/ripd-ficha.js`, `?tela=ripd-ficha&dpia=&aba=`, `limparFichaDoEndereco`), nao mais um modal; a aba Dados edita tambem `technical_measures`, `residual_risk_level`, `dpo_recommendations` e `data_category_risk` e avisa antes de salvar campo do hash num RIPD aprovado.
- **LIA com as 23 perguntas do legado (migration 0084, spec `docs/superpowers/specs/2026-10-26-lia-12-perguntas-design.md`)**: as respostas (abas Finalidade, Necessidade e Proporcionalidade) ficam em `lia_respostas` (PK `ropa_id`+`pergunta`, gatilho de projeto); as colunas de `lia_assessments` continuam e sao a aba Conclusao, e a regra de concluir nao mudou (as 23 respostas nao bloqueiam a conclusao). Perguntas em `src/data/lia-perguntas.ts` (7 de Finalidade, 5 de Necessidade e 11 de Proporcionalidade, texto exato do guia do legado, `docs/superpowers/specs/2026-10-27-guia-legado-ripd-lia-perguntas.md`; todas em texto livre), servico `src/services/lia-questionario.ts`, rotas `GET|PUT /projects/:id/ropa/:rid/lia/questionario` e `GET .../lia/logs` (faixa `privacy`). Eventos da LIA gravam `audit_logs.entity_type = 'lia'`. Tela `frontend/src/views/lia-ficha.js` (`?tela=lia-ficha&ropa=&aba=`). O Word e o CSV de importacao da LIA trazem as 23 respostas (colunas opcionais no modelo `lia`).
- **Titular, incidente e consentimento (fatia 7, migration 0058, SO registro interno)**: `titular_pedidos` (protocolo `PT-AAAA-NNNN` por projeto),
  `incidentes` (`IN-AAAA-NNNN`; encerrar exige risco avaliado e, se `relevante`, a comunicacao a ANPD registrada: CHECK do banco, vale para SQL
  direto) e `consentimentos` (prova ligada ao tratamento; revogar nao apaga). **Nenhum prazo legal mora no codigo nem na migration:**
  `parametros_legais` (global) guarda cada prazo com FONTE e REVISAO, editavel so pelo `platform_admin` com trilha; sem o valor o prazo e
  nulo ("nao calculado") e nada quebra. O prazo e CONGELADO no registro na criacao (`somarPrazo`: horas, dias corridos ou dias uteis; dias
  uteis contam pelo calendario de Sao Paulo (`diaEmSaoPaulo`, mantendo a hora) e pulam sabado, domingo e feriado NACIONAL (`ehFeriadoNacional`:
  01/01, 21/04, 01/05, 07/09, 12/10, 02/11, 15/11, 20/11, 25/12 e Sexta-feira Santa calculada pela Pascoa; ponto facultativo, estadual e
  municipal fora ate o juridico confirmar, desde 24/11/2026; prazo ja gravado nao e recalculado). **Comunicacao do incidente:** a situacao e uma
  so, `situacaoDaComunicacao(prazo, feita, risco)` em `src/services/incidentes.ts`: feita = `comunicado`; risco avaliado `sem_risco` ou `baixo`
  (`RISCOS_SEM_COMUNICACAO`) = `nao_exigida` (Res. CD/ANPD 15/2024, arts. 5 e 9: so risco ou dano relevante; sem destaque, atraso, aviso nem
  pendencia); risco nulo ou `relevante` = `no_prazo`/`vence_hoje`/`atrasado`/`sem_prazo`. Encarregado, filtro do painel e tela leem a situacao;
  SQL (painel, carteira, avisos) usa `sqlComunicacaoExigida`, a mesma lista; nao repetir o filtro por `sem_risco` em outro lugar. O DIA do
  prazo (incidente e pedido do titular) e sempre o de Sao Paulo: `diaEmSaoPaulo(v, base)` no TS, `sqlDiaSP(col, base)` no SQL e
  `diaSP(v, base)` no frontend; nunca `slice(0, 10)`/`substr(..., 1, 10)` do prazo. Desde 24/11/2026 so a data SEM hora (AAAA-MM-DD) e dia de
  calendario, e sem `base` (ou com base sem hora) a meia-noite UTC exata tambem (validade, acao e o prazo de `somarPrazo` contado de data
  sem hora sao gravados assim); com `base` COM hora, a meia-noite UTC e instante (21h de Brasilia). Por isso todo leitor de prazo passa a base
  (`recebido_em` ou `ciencia_em`) e a ciencia e lida com ela mesma de base (tela: `dia(diaSP(ciencia, ciencia))`; Word: `doIncidente`). **Rebaixar o risco depois do
  prazo vencido:** `avaliarRisco` recusa (400) `sem_risco`/`baixo` sem `avaliacao_texto` quando o risco atual nao e baixo e um prazo de comunicacao nao feita ja venceu;
  `anpd_reavaliado_apos_prazo`/`titular_reavaliado_apos_prazo` (dia do prazo ou null) vem da trilha `incidente.risco` (inicio da sequencia
  final de gravacoes baixas vinda de `relevante` ou do risco nulo da criacao; `incidente.importado` zera; sem coluna) e a tela e o Word mostram "Nao exigida (reavaliado apos o prazo de DD/MM)".
  Avisos de prazo ganharam as fontes `titular_pedido` e `incidente` (um item por comunicacao pendente). Rotas:
  `/api/v1/parametros-legais`, `/projects/:id/{titular-pedidos,incidentes,consentimentos}`; o agente registra e avalia; `PUT .../incidentes/:id` corrige titulo, descricao, `ocorrido_em` e responsavel enquanto nao encerrado (a ciencia nao muda: os prazos contam dela; trilha `incidente.alterado` so com os nomes dos campos); a tela pede data e confirmacao antes de registrar a comunicacao, que nao se desfaz; **registro completo (migration 0098, fatia 1 da spec `docs/superpowers/specs/2026-11-04-incidentes-legado-design.md`):** colunas `origem_alerta`, `severidade` e `tipo` (listas fechadas em `src/schemas/nucleo.ts`), `comprometimento` e `criterios_risco` (JSON de chaves fechadas), `titulares_estimados` e `fim_em`, mais `incidente_departamentos` (areas), `incidente_dados` (titulares x dados do catalogo do RoPA) e `incidente_anexos` (evidencias PDF/DOC ate 5 MB, R2 `incidentes/<projeto>/<id>/`, fora do agente), todas com gatilho de projeto; o `PUT .../incidentes/:id` grava tudo numa transacao (listas enviadas substituem) e o rascunho de IA da comunicacao passa a contar titulares e dados afetados; **comunicacao a ANPD completa (migration 0099, fatia 2):** `anpd_canal` (`CANAIS_ANPD`), `anpd_protocolo` e `anpd_justificativa`; canal e protocolo vao no `POST .../comunicacoes` da ANPD (nunca no do titular) ou no `PUT` depois de registrada a comunicacao (antes, 409); a justificativa vale sempre; o protocolo interno `<protocolo>-COM01` e derivado (`anpd_protocolo_interno` no GET), sem coluna; o modelo de CSV `incidentes` (`src/services/importacao-modelos.ts`, amostra em `docs/modelos-importacao/incidentes.csv`) traz as colunas da 0058 obrigatorias e as da 0098 e 0099 opcionais; **acoes corretivas do incidente (migration 0100, fatia 4):** a mesma `corrective_actions` da CAPA, por `incidente_id`, nos dois modulos (`src/services/incidente-acoes.ts`; rotas `GET|POST .../incidentes/:id/acoes`, `PUT .../acoes/:acaoId` e os anexos em `.../acoes/:acaoId/anexos*`, a mesma `acao_anexos` do gap pelo `DonoDaAcao` de `src/services/ropa-abas/anexos.ts`, fora do agente); `tratamento` (contencao, correcao, aperfeicoamento), prazo opcional, protocolo `<protocolo>-PA01` derivado pela ordem de criacao, nada nasce sozinho; a acao segue depois do encerramento; concluir pelo agente so com `niso_concluir_acao`; a janela do incidente nao tem mais o "Abrir CAPA" so do n.iso; **pagina do incidente, analises e historico (migration 0101, fatia 3):** o incidente abre numa pagina com abas (`?tela=incidente-ficha&incidente=&aba=`, `renderIncidenteFicha` em `frontend/src/views/titular.js`: Registro, Analise, Acoes corretivas, Comunicacao, Post mortem e Historico), no lugar da janela; `incidente_analises` (varias por incidente, autor e data; so o autor altera a sua, 403 aos demais; encerrado nao muda, tambem pelos gatilhos de INSERT (0101) e de UPDATE (0102); `src/services/incidente-analises.ts`, rotas `GET|POST .../incidentes/:id/analises` e `PUT .../analises/:analiseId`); o historico e a trilha com `audit_logs.entity_type = 'incidente'` (todo `logAudit` de incidente, acao, anexo e analise leva o 8o parametro), lido por `GET .../incidentes/:id/historico` sem `justification` nem texto livre (do `details` so o que vem depois do protocolo, que o codigo grava sem texto livre) e exportado em `GET .../historico/csv` (pt-BR, `montarCsv`, fora do agente); **post mortem (migration 0103, fatia 5):** as 14 perguntas do legado em `src/data/incidente-postmortem.ts` (texto exato, ids estaveis), respostas em `incidente_postmortem` (`src/services/incidente-postmortem.ts`, `GET|PUT .../incidentes/:id/postmortem`, `null` ou branco apaga); abre so depois do encerramento (409 antes; os gatilhos da 0103 recusam tambem por SQL direto) e responder nao reabre; trilha `incidente.postmortem` so com quantas estao respondidas; **Word do incidente (fatia 7, sem migration):** `GET .../incidentes/:id/docx` (`incidenteEmWord` em `src/services/documento-word.ts`, rota em `src/routes/exportacao.ts`, fora do agente) com registro, risco, comunicacoes, analises, acoes, post mortem e os 100 eventos mais recentes do historico, lidos ao vivo pelos servicos das abas; antes do encerramento sai como RASCUNHO; botao "Baixar em Word" na pagina do incidente; encerrar incidente (`niso_encerrar_incidente`) e revogar consentimento (`niso_registrar_revogacao`) sao decisoes com confirmacao e motivo; responder, negar, arquivar e prazo do pedido do titular sao do cliente. **Portal publico do titular: ATIVO** (migration 0096, spec `docs/superpowers/specs/2026-11-03-portal-solicitacoes-titular-design.md`, reve a decisao de 09/10 so para o portal): link por projeto (`titular_portais`, so o SHA-256 do token; gerar/desativar em `/projects/:id/titular-portal`, equipe e `org_admin`), recepcao publica `POST /api/v1/public/titular-pedidos/abrir` (token no corpo, limite por IP e por projeto, cria pedido `canal='formulario'`, devolve o protocolo; sem CPF no intake), pagina `/solicitacao` (`frontend/public/solicitacao.*`) e tratativas do atendimento (`titular_pedido_tratativas`, `/titular-pedidos/:id/tratativas`). **Identidade e ponto focal (migration 0104, spec `docs/superpowers/specs/2026-11-06-titular-identidade-encaminhamento-design.md`):** `PUT /titular-pedidos/:id/identidade` registra como a identidade foi conferida (`identidade_metodo` de lista fechada, observacao sem numero de documento, quem e quando carimbados; `src/services/titular-identidade.ts`); e so registro: responder sem ela so pede confirmacao na tela. `GET|POST /titular-pedidos/:id/encaminhamentos` e `PUT .../encaminhamentos/:encId` encaminham o pedido a uma pessoa ativa do cadastro com e-mail (`titular_pedido_encaminhamentos`, `src/services/titular-encaminhamentos.ts`): e-mail `emailEncaminhamentoTitular` sem dado do titular, tratativa automatica sem a mensagem, retorno ou cancelamento so de `aguardando`; fonte `encaminhamento_titular` nos avisos de prazo (so D0 e atraso). Gravar as duas coisas e da equipe e do `org_admin` (`podeAtender`); chave de API e agente recebem 403 e as rotas estao em `FORA_DO_AGENTE`. **Consulta publica pelo protocolo (migration 0105, spec `docs/superpowers/specs/2026-11-06-titular-consulta-protocolo-design.md`):** a abertura pelo portal gera um codigo de acompanhamento (16 simbolos sem ambiguos, `gerarCodigoAcompanhamento` em `src/services/titular-pedidos.ts`), devolvido so na resposta do `/abrir` e no e-mail do protocolo (link `/solicitacao#acompanhar=<protocolo>.<codigo>`); o banco guarda so o SHA-256 (`titular_pedidos.acompanhamento_hash`). `POST /api/v1/public/titular-pedidos/consultar` (protocolo e codigo no corpo, sem o token do portal, mesmo 404 para qualquer falha, limite por IP do portal) devolve so protocolo, tipo, status e as datas; nunca nome, contato, descricao nem resposta. Pedido sem codigo (registrado pelo DPO, importado ou anterior a 0105) nao e consultavel. O **conector externo segue fora**; o agente nao opera o portal.
  **Quem grava (o cliente age, 15/10):** equipe e o `org_admin` do PROPRIO projeto registram e respondem o pedido do titular (status e
  resposta, inclusive a partir do rascunho de IA) e registram, avaliam e comunicam o incidente; `org_user` e `client` so leem (o allow-list
  de so leitura de `src/middleware/auth.ts`, sem entrada para estas rotas). **Encerrar incidente e so da equipe da consultoria, no
  SERVIDOR** (`ehEquipeNess` em `POST .../incidentes/:id/encerrar`; `org_admin`, `org_user` e `client` recebem 403; o agente MCP so encerra pela ferramenta `niso_encerrar_incidente` (a porta o trata como equipe naquela rota); o CHECK da 0058 segue valendo). Registrar/revogar consentimento e editar prazo legal continuam, na tela, so com
  a equipe (`podeEditar` em `frontend/src/views/titular.js`; o servidor nao tem corte de papel nessas rotas alem do allow-list e, no prazo
  legal, do `platform_admin`). Contrato em `test/cliente-titular-incidente.test.ts`.
- **Canal do titular (migration 0117, spec `docs/superpowers/specs/2026-11-19-canal-do-titular-design.md`):** `titular_canal`, uma linha por projeto (`id`, `project_id` UNIQUE, `email`, `telefone`, `formulario_url`, `divulgacao_url`, `responsavel_parte_id`, `conferido_em`/`conferido_por` carimbados pelo servidor com `conferir: true`; trocar a pagina de divulgacao apaga a conferencia). `GET|PUT /projects/:id/titular-canal` (`titularCanalApp` em `src/routes/titular.ts`, servico `src/services/titular-canal.ts`, faixa `privacy`). Grava quem gere o portal (`podeGerirPortal`: equipe e `org_admin`); `org_user` e `client` leem; chave de API e agente so leem (`PUT` em `FORA_DO_AGENTE`). O servidor recusa (422) URL dos hosts do app e qualquer caminho `/solicitacao`: o link do portal e credencial de portador e nunca entra no banco, na exportacao nem no agente. Trilha `titular.canal` so com os NOMES dos campos. Sai na portabilidade; `responsavel_parte_id` entra na mescla de partes. `resumoDoCanal` (`meios`, `portal_ativo`, `divulgado`, `conferido_em`) e a leitura do painel e da trilha e tolera a tabela ausente (log `titular_canal_ausente`). Contrato em `test/titular-canal.test.ts`.
- **Visoes, evidencia com validade e casca (fatia 8, migration 0059)**: `evidence.valido_ate` (opcional) e `evidencia_requisitos` ligam a
  evidencia a requisito (`/projects/:id/evidence/:eid/{requisitos,validade}`, no router de requisitos, SEM tocar `evidence.ts`; a `validade` e faixa `nucleo`
  desde a Frente 3C, entao o n.iso a define na lista de Evidencias; `requisitos` segue `privacy`). A rotina
  diaria de avisos chama `vencerEvidencias` ANTES de avisar: evidencia vencida volta a `pending` (a assinatura gravada NAO e apagada, ela
  atesta o conteudo), uma linha de trilha por evidencia, idempotente; fonte `evidencia` nos avisos. A cobertura da LGPD (`lacunasDaFonte`) conta
  evidencia `conforming` em dia (cobre) ou `partial` (parcial). `GET /projects/:id/encarregado` (`src/services/encarregado.ts`) e SO consulta:
  pedidos do titular, incidentes, tratamentos sem base/DPIA/LIA, terceiros, documentos, evidencias, LGPD e prazos legais nao cadastrados, com a
  lista "o que fazer" priorizada; funciona com tudo vazio. Menu do n.privacy a partir da ordem do legado, revisto pelo dono em 11/11/2026
  (`organizarMenuPrivacy` e `SECOES_PRIVACY` em `frontend/src/produto.js`, rotulos so do modulo em `ROTULOS_PRIVACY`; a lista de secoes e a fonte, leia la):
  em 2026-11-11, Painel e Empresas no topo; Cadastros (Areas, Ativos, Titulares, Dados de titular, Parceiros, Pessoas); Mapeamento (Atividades, RIPD, LIA);
  Diagnostico (Cobertura da LGPD, Gaps, Riscos); Fornecedores (lista, avaliacoes e questionarios); Atendimento (Solicitacoes, Incidentes, Consentimentos);
  Documentos (Arquivos, Politicas); "Mais" (Referencia juridica, Evidencias, Treinamento, Papeis e comite, Importar programa); e o Assistente no fim. Titulos de secao nao
  sao botao e nao recolhem; itens em `ul`/`li`. Minhas aprovacoes e Trilha de logs ficam no menu de conta
  (`#account-menu`) so no n.privacy (`FORA_DO_MENU_PRIVACY`). **Telas do legado (19/10/2026, sem migration):** Fornecedores (`views/terceiros.js`)
  e a lista dos terceiros com nivel de criticidade, DPA e atividades (vinculo ao tratamento e etapa Compartilhamento Externo, sem
  duplicar) e a ficha em pagina propria (`?tela=terceiro&parte=&aba=`) com sete abas; a aba Seguranca edita o perfil de `vendors`
  (o mesmo do n.iso; o PUT mantem `notes` e `status` ausentes no corpo). Titulares e dados pessoais (`views/catalogos.js`) gere os
  catalogos do RoPA. Gaps (`views/gaps.js`, `GET .../ropa/gaps`) e LIA (`views/lia.js`, `GET .../ropa/lias`, inclui a atividade de
  legitimo interesse sem LIA) listam o projeto inteiro; Riscos tem a vista Mapa | Lista (`?vista=lista`). Fornecedores segue a rotina de TPRM: `pendencias` em `GET .../terceiros` (tipo, criticidade, avaliacao, DPA) e a fila `avaliacoes-terceiros`. A Referencia juridica (`referencia-juridica`, em Mais) le `GET /requisitos?fonte=` e `GET /requisitos/gdpr-bases`; a validacao em lote por par de fontes (`POST /requisitos/mapeamentos/validar`) e do platform_admin e grava o e-mail da sessao. Os "Abrir" levam a atividade
  na aba certa (`abrirAtividade(projectId, ropaId, aba)`). Selos de `frontend/src/selos-menu.js`: numero = total a tratar, contorno ambar =
  pendente, fundo vermelho = atraso; o Painel tem selo so com atraso. Areas esta nos dois menus (no n.iso e o cadastro de departamentos; Partes so remete a ela). O n.iso e o n.360 mantem estrutura de menu e acordeao
  (`frontend/test/casca-menu.test.js` fixa a estrutura), mas as telas do n.iso NAO estao mais congeladas (decisao de 20/10/2026, abaixo); a barra dos tres e acessivel: grupo fechado fora do Tab (`visibility`), recolhida com o
  texto so visualmente escondido e a dica `#sidebar-dica` ao passar e ao focar. A casca de cada modulo e a entrada do n.360 estao no paragrafo de produtos
  abaixo (Frontend, n.360).
- **n.iso e n.privacy sao MODULOS do n.360 sobre o mesmo cadastro (decisao de 09/10/2026, migration 0060; casca n.360 em 11/10).**
  Um Worker, um banco, um deploy; um dominio (`n360.ness.com.br`, em `routes` do `wrangler.jsonc`; `niso` e `nprivacy` ficam como
  redirecionamento, ver URL canonica). O cliente pode ter um, o outro ou os dois. **A trava e do servidor:** `src/modulos.ts` poe cada rota de projeto numa FAIXA (`FAIXA_DO_SEGMENTO` e
  `SUBROTAS_PRIVACY`): `nucleo` (o cadastro compartilhado: partes, itens, documentos, evidencia, RoPA, DPIA, pedidos, governanca),
  `iso` (controles, SoA, riscos, auditorias, jornada…) ou `privacy` (requisitos por projeto, terceiros, titular, incidentes,
  consentimentos, encarregado, ligacoes/LIA/importacao do RoPA). O `projectAccessMiddleware` e o `requireResourceAccess` (pela
  `FAIXA_DA_TABELA`) devolvem 403 se o projeto nao tem o produto, inclusive para o `platform_admin`. Projeto sem nenhum modulo e
  inexistente (passa, e a rota da o 404 dela). **Rota nova de projeto precisa de faixa:** `test/modulos-produto.test.ts` reprova.
  **Acesso por PESSOA (n.360, fatia 3, migration 0066; spec `docs/superpowers/specs/2026-10-12-n360-modulos-por-pessoa-design.md`):** rota de
  faixa `iso`/`privacy` so passa se o projeto tem o modulo **E** a pessoa tem (`usuario_modulos`; 403 "Você não tem acesso ao n.X");
  faixa `nucleo` nao exige modulo da pessoa. `modulosDaPessoa` (`src/modulos.ts`): `platform_admin` tem todos sem linha, chave de API
  vale os modulos do projeto da chave, agente MCP os do consultor que concedeu; a consulta e por requisicao (a mudanca vale na hora).
  `GET /auth/me` devolve `modulos`; o frontend cruza com os do projeto (`modulosVisiveis`, `produto.js`). Quem concede e quem ja gere a
  conta, com teto (cliente: modulos do projeto dele; equipe: contrato da organizacao; `platform_admin`, qualquer um):
  `PUT /users/:id/modulos`, trilha `usuario.modulos` com antes e depois; `POST /users` aceita `modulos`. O gatilho
  `usuario_modulos_padrao` da a conta nova o padrao (cliente: modulos do projeto; equipe: contrato). Habilitar um modulo num projeto
  concede aos clientes dele na hora; a equipe da consultoria recebe pela tela Usuarios. Tirar modulo do contrato da organizacao
  (`PUT /platform/orgs/:id/modulos`, tela Consultorias) nao tira de pessoas nem de projetos, so limita o que se concede depois. **Papeis
  normalizados:** a 0066 gravou `admin`→`platform_admin`, `consultant`→`consultor`, `client_admin`→`client`, `user`/`employee`→`org_user`
  (o mapa de `src/middleware/auth.ts` continua para sessoes antigas); confira com `SELECT role, count(*) FROM users GROUP BY role`.
  O gatilho `projeto_modulos_do_contrato` (0060) da ao projeto novo o que a organizacao contratou (`modulos_contratados`, padrao
  `["iso"]`); `POST /projects` aceita `modulos` dentro do contrato e projeto sem `iso` nasce sem a trilha de fases. Os projetos que
  ja existiam ficaram so com `iso`: o n.privacy e habilitado por projeto (`PUT /projects/:id/modulos/privacy`, cartao Produtos na
  lista de projetos), depois de a organizacao contratar. Ligar o `privacy` (de desligado a ligado) roda `importarPartes`,
  `conciliarResponsaveis` e `importarDocumentos` no projeto, cada uma em try/catch (falha vira `avisos` na resposta, o modulo fica
  ligado; `test/modulos-ligar-privacy.test.ts`). Desligar nao apaga dado. **Frontend (n.360, 11/10/2026):** o n.360 e a plataforma-mae e os dois produtos sao modulos dele; o CAMINHO decide a casca
  (`frontend/src/produto.js`, `produtoAtual`): `/` e o Inicio do n.360 (`views/painel.js`: a lista dos projetos, uma linha por projeto com "Ver situacao" e "Abrir no n.x", que vai a `/iso`, `/privacy` ou `/ot`), `/iso*` a casca do n.iso, `/privacy*` a do n.privacy (o n.privacy abre em Encarregado). O servidor
  entrega o mesmo `login.html` para qualquer um (catch-all). Ninguem e redirecionado: o boot do n.360 sempre abre o Inicio (fora Stakeholder e `?tela=`),
  que nao escolhe projeto (`soltarProjeto` em `views/painel.js`; o ultimo usado so ordena o seletor, que mostra "Nenhum projeto escolhido"); entrar num modulo e so por clique em "Abrir no n.x"
  (ou escolher o projeto no seletor estando no Inicio, `changeActiveProject`). Sem projeto nenhum: "Nenhum projeto ainda", com "Novo projeto" (o assistente) para quem cria
  e, com a area comercial ligada, tambem "Criar projeto" (o funil do n.iso); ou a tela sem acesso. Nao ha alternancia Projeto/Carteira. O cliente com projeto ve o dele ja aberto no Inicio e, no n.iso, no Painel (`dashboard`, visao de
  cliente: "Esperando a sua decisao", e a direita a fase em curso da jornada, `jornada` do `GET .../painel`, so na visao dele), nao mais
  na Jornada, que segue no menu (`project-detail`). Nos modulos a casca aplica marca, titulo e menu (`SO_ISO`,
  `SO_PRIVACY`) e filtra os projetos pelo produto. `destinoLegado` (async) leva quem abre `niso`/`nprivacy` ao modulo no `app_url` que o `/health` da mesma origem devolve; se
  ele for o proprio host, ou o `/health` falhar, fica onde esta. O item Inicio do menu so aparece no n.360; nos modulos a volta e
  o link "n.360" do rodape. Login unico (a sessao e por origem: na troca, todos entram de novo uma vez).
  **Conta e acessos (n.360, fatia 2):** Projetos (com o cartao Produtos), Usuarios, Organizacoes (o tenant; view `organizacoes`), Chaves de API e Conectar agente
  ficam no grupo "Conta e acessos" (`group-conta` em `login.html`), que so o n.360 mostra (`SO_N360`); o papel continua decidindo
  cada item (`updateHeaderUser`), e o grupo sem item do papel some. Nos modulos o rodape traz "Conta e acessos (n.360)", que leva a
  `/?tela=<primeira tela da conta que o papel ve>`. O boot do n.360 le o `?tela=` uma vez (`telaPedida`): so valores de
  `TELAS_DA_CONTA`, so se o item estiver visivel para o papel, e o parametro sai do endereco (`history.replaceState`); lido depois de `updateHeaderUser`, que mostra os itens do papel. Valor invalido ou item
  escondido cai no Inicio. "Seguranca do projeto" (SSO, SCIM e politica; so a equipe) fica em "Conta e acessos",
  so no n.360 (`NAV_DO_HUB` em `frontend/src/produto.js`).
  E2E em `frontend/e2e/n360.spec.js`; `frontend/e2e/shell.js` entrega `dist/login.html` em `/iso` e `/privacy` (o servidor do
  Playwright nao faz fallback de SPA). Testes de backend que usam rota do
  n.privacy chamam `habilitarPrivacy(...)` de `test/helpers/d1.ts`.
  **DPO e encarregado (Frente 4):** a governanca e o cadastro de partes ficam em sincronia nos dois sentidos (`atualizarEncarregado`, `sincronizarDpoDaParte` em `src/services/encarregado-pessoa.ts`; a parte nunca muda linha de consultor e, se o e-mail antigo sai da matriz, a conta de stakeholder dele e revogada como no POST da governanca); `GET /projects/:id/governance/encarregados-fora` lista o encarregado que ainda nao esta no comite (botao "Adicionar ao comitê" na tela Papeis e comite, `governance`: `renderGovernance` em `frontend/src/views/monitor.js`).
  **Integracao (0061-0063):** fornecedor e terceiro sao a mesma parte (`vendors.parte_id`; `vendors` e o perfil de seguranca da parte,
  nao um cadastro paralelo, e e opcional: a lista do n.iso mostra todo fornecedor e "Remover avaliacao de seguranca" apaga so o perfil); o DPO da governanca e o encarregado (vinculo `encarregado` em `parte_vinculos`, 0062); incidente vive no
  nucleo e gera CAPA (`corrective_actions.incidente_id`, 0063). O catalogo LGPD/ANPD (`src/data/lgpd.ts`, `src/data/anpd.ts`) traz um
  mapeamento proposto para a ISO (`src/data/mapeamento-privacidade-iso.ts`) que so conta como cobertura depois de validado por
  humano. O painel `GET /projects/:id/ponto-de-partida` (`src/routes/ponto-de-partida.ts`) existe (os dois produtos o leem), mas nenhuma tela da interface o chama hoje (`views/ponto-de-partida.js` e carregado em `main.js`, mas nenhuma tela o chama).
- **Jornada comum (onda 4, spec `docs/superpowers/specs/2026-11-18-onda4-jornada-comum-design.md`):** cinco etapas fixas em todo modulo
  (Comecar, Levantar, Avaliar, Tratar, Operar; `ETAPAS_COMUNS` em `src/data/programa.ts`). `GET /projects/:id/painel` devolve
  `programa.etapas` (um `ProgramaDoModulo` por modulo do pedido: `etapa`, `feitos`, `total`, `proximo`, `etapas`), calculado por
  `etapasDoPrograma` (`src/services/programa.ts`), que SO LE: n.iso por fase (`FASES_DO_ISO`: 0-6, 7-8, 9-10, 11-28, 29-40;
  `carregarContexto` + `montarBancada`, nunca a rota da Bancada, que grava); n.ot por site (`situacaoDoSite` dos `sitesPermitidos`;
  em operacao com desvio aberto = Tratar); n.privacy pelas 7 etapas da skill `implantacao-privacy` (a etapa 1 e "Encarregado e canal", criterio `encarregado_e_canal`: encarregado + ao menos um meio de `resumoDoCanal` ou portal ativo + pagina de divulgacao; `conferido_em` fica fora; a visao do encarregado traz `canal` e as prioridades "Canal do titular nao registrado" (alta) e "Canal sem pagina de divulgacao ou nunca conferido" (media)) (`PASSOS_PRIVACY` em
  `src/data/programa.ts`, criterio de chave fechada `CRITERIOS_PRIVACY` avaliado por `criterioPrivacy` sobre `visaoDoEncarregado`, falha
  fechada; a etapa 5 exige as tres chaves de `CHAVES` de `parametros_legais` cadastradas e nada atrasado; sem marca manual nem migration;
  a etapa "Documentos e cobertura" fica "por fazer" (falha fechada) enquanto o catalogo da LGPD nao esta carregado na plataforma; o Painel do n.privacy mostra a "Trilha de implantacao" quando o projeto sai do comeco; a skill le `programa.etapas.privacy` e o rotulo
  de cada etapa e o da tabela da skill, `test/agente-skills.test.ts`); o n.ot entra so quando o painel montou o bloco `ot` (P0-1/P0-2; `test/programa-rota.test.ts`). Sem o
  `ot`, nenhuma chave, contagem ou texto do n.ot: a regua do n.ot so volta para quem tem o `ot`. O bloco `ot` do painel soma 6
  consultas agrupadas ao lote que ja tinha (sem consulta por site; mesmo teto de sites). A regua aparece no topo do Painel do n.iso e
  do n.privacy e na linha "Ver situacao" do Inicio (`regua` em `views/painel.js`; o n.ot tem Painel, que e a tela inicial dele, e o `proximo` dela leva o `site` do passo, `programa.ts`); o "Abrir" do proximo passo
  so existe para a equipe (o cliente le a regua). O estado do programa e por espectador (quem tem o `ot` pode ver "Em operacao" onde
  quem nao tem ve "Comecando"): nao vaza nada.
  **Onboarding encadeado (PR5):** organizacao criada (`platform_admin`) -> "Criar o primeiro projeto" (`__orgPrimeiroProjeto`, atua na organizacao) -> assistente (`views/empresa.js`): Empresa, Programa, Pessoas-chave (com o n.privacy, o e-mail opcional do canal do titular, gravado depois da criacao por `salvarCanal`; so equipe, 403 para os demais; falha dele nao derruba o projeto e a resposta traz `canal_titular: false`), Resumo, cria o projeto, **Pessoas e acessos** (convites por `POST /users` com `modulos`; consultor designado por `POST /projects/:id/governance`; a caixa do `ot` nunca nasce marcada, P0-1; organizacao direta so oferece equipe, onda 1; convidado sem designacao fica avisado no passo seguinte) e **Primeiros passos** (o `proximo` de cada modulo em `programa.etapas`, o `ot` so para quem o tem). Nenhuma rota nova: `test/onboarding-rotas.test.ts` trava o contrato. Sem autoatendimento.
- **Importacao de programa de privacidade (n.privacy, fatia 1, migration 0064; spec em `docs/superpowers/specs/2026-10-11-importacao-privacy-design.md`).**
  Rotas em `src/routes/importacao.ts`, montadas em `/api/v1/projects/:projectId/importacoes` na faixa `privacy` (`src/modulos.ts`); so a
  equipe da consultoria (`ehEquipeNess`), cliente recebe 403. Tabelas `importacoes` (lote), `importacao_arquivos` e `importacao_itens`
  (a proposta, um item por linha; `entidade` `tratamento`, `terceiro` desde a fatia 2 (migration 0067), `documento`, `dpia` e `lia` desde a fatia 3, `titular_pedido`, `incidente` e `consentimento` desde a fatia 4). Arquivo no R2 `STORAGE`, chave `importacoes/<project_id>/<lote>/<arquivo>`. Regras em
  `src/services/importacao.ts`; o `ImportacaoAgent` (`src/agents/importacao.ts`) classifica o arquivo e extrai, conforme o tipo
  (`inventario` → tratamentos, `terceiros` → terceiros, `documento` → um documento por arquivo, tirado so do primeiro bloco, `avaliacao` →
  DPIA ou LIA item a item pelo campo `tipo` da resposta, `historico` → pedido do titular, incidente ou consentimento pelo campo `registro`;
  `desconhecido` fica `aguardando`), pelo
  `BaseAgent.runModel`, tratando o texto do arquivo como dado e nunca como instrucao, e cada item e validado por esquema estrito no servidor.
  **Processamento em passos, um por chamada** (`processar` devolve `restantes` e a tela repete): o primeiro converte, classifica e
  guarda o texto em `<r2_key>.txt`; cada seguinte extrai um bloco de ~4.000 caracteres (`BLOCO`, cortado so em quebra de linha;
  `bloco_atual`/`blocos_total`/`blocos_falhos` em `importacao_arquivos`). Resposta que nao le (JSON truncado) divide o bloco ao meio,
  ate 2 niveis; bloco que nao le nem assim fica anotado e os outros seguem. Teto de 200.000 caracteres (`MAX_TEXTO`). O status do lote
  e acertado num `finally`; se o Worker morrer no meio, o lote preso em `processando` e retomado pela confirmacao depois de 10 minutos
  (`updated_at` renovado a cada chamada), a mesma regra da trava de gravacao.
  **Revisao humana obrigatoria:** nada vira RoPA sem a pessoa aceitar o item na tela e confirmar. `confirmar` grava no maximo 30 itens por
  chamada (`ITENS_POR_CONFIRMACAO`, a tela repete ate `restantes` zerar), um item por transacao, e o lote fica em status `gravando` (trava
  por UPDATE condicional; processar, enviar, editar item e cancelar recebem 409; trava de gravacao interrompida e retomada apos 10 minutos).
  **Terceiro (fatia 2):** `gravarTerceiro` casa a parte organizacao por nome normalizado (a existente e reaproveitada; duplicata nasce
  `descartado` e, aceita, nao cria outra parte), liga aos tratamentos ja cadastrados por finalidade normalizada (papel `operador`) na mesma
  transacao que marca o item `gravado`, e depois chama `definirTipo`, `registrarAvaliacao` (so com validade no futuro, sem repetir a mesma) e
  `ligarDocumento` (DPA pelo titulo) de `src/services/terceiros.ts`; o que falhar nesses passos vira `aviso` no resultado, sem desfazer a parte.
  Tipo de parte ja tipificada nao e trocado pelo arquivo. `duplicata_de`/`registro_id` apontam para o registro da entidade (sem FK).
  **Documento e avaliacao (fatia 3, migration 0068):** `gravarDocumento` cria pelo `criarDocumento` de `src/services/documentos.ts` um
  documento em RASCUNHO (nunca publicado) com o texto convertido (`<r2_key>.txt`) como versao 1; titulo normalizado igual ao de um documento
  do projeto recusa. Depois copia o arquivo original para `evidence/<projeto>/` e grava a evidencia com `evidence.documento_id` (a 0068);
  `lerDocumento` devolve `evidencias`. `gravarAvaliacao` casa o tratamento por finalidade normalizada (sem ele, `recusado`): DPIA pelo
  `criarDpiaDoTratamento` de `src/services/lia.ts` (`Draft`; riscos e a conclusao (marcada como do arquivo) em
  `risks_identified`; parecer do DPO fica vazio), LIA pelo `salvarLia` em rascunho (conclusao e riscos no `balanceamento`; concluir e de uma pessoa); DPIA/LIA ja existente
  no tratamento recusa. Ordem da confirmacao: tratamentos, depois documentos, depois o resto (DPIA/LIA acham o tratamento e o terceiro acha o
  DPA gravados na mesma confirmacao). Falha depois da criacao (evidencia, riscos da DPIA) vira `aviso` mais log estruturado, sem desfazer o registro;
  falha da marca `gravado` vira `recusado` com o id criado.
  **Historico operacional (fatia 4, sem migration):** dado pessoal minimo. Antes de qualquer texto ir ao modelo, `mascararPii` troca
  e-mail, CPF e telefone: na classificacao por `[dado pessoal]`, na extracao do historico pelo pseudonimo `tit-<16 hex>` de
  `pseudonimizador` (HMAC-SHA256 com a `TOKEN_ENC_KEY`, separado por projeto; sem a chave o arquivo fica `erro` e nada vai ao modelo).
  Os esquemas (`pedidoPropostoSchema`, `incidentePropostoSchema`, `consentimentoPropostoSchema`) nao tem campo de nome, CPF, e-mail ou
  telefone; `titular_ref` so aceita o pseudonimo (o que o modelo devolver fora do formato e pseudonimizado no servidor), e o trecho de
  `origem` nao e guardado. Nome, endereco e afins nao sao detectaveis por regex: o prompt proibe devolve-los, o esquema estrito recusa
  campo a mais e uma pessoa revisa. Gravacao pelas funcoes "importar historico" dos servicos (`importarPedido` em
  `src/services/titular-pedidos.ts`, `importarIncidente` em `incidentes.ts`, `importarConsentimento` em `consentimentos.ts`): datas e status
  do registro de origem (final inclusive), protocolo do sistema gerado como na criacao (ano da data de origem), protocolo de origem na
  primeira linha da descricao (`Protocolo original: ...`, e por ela que a duplicata e achada). **Avisos de prazo:** registro encerrado
  entra sem prazo (nao se recalcula); registro aberto recebe o prazo do parametro contado da data de origem, mesmo vencido (a tela e o
  painel do encarregado o mostram atrasado, e o resultado traz `aviso`). Carencia em `src/services/avisos-prazo.ts` (`itensDoDia`): pedido
  do titular e comunicacao de incidente cujo prazo e anterior ao dia de `created_at` nao geram atraso na semana ISO da criacao; da semana
  seguinte em diante o atraso semanal volta, como para qualquer registro. D-7 e D0 so saem no proprio dia, entao nunca sao retroativos.
  Vale igual para pedido e incidente criados a mao com data antiga (prazo que ja nasce vencido).
  O pseudonimo usa uma subchave (`HMAC(TOKEN_ENC_KEY, "n.iso/importacao/titular_ref/v1")`), nao a chave de cifra direto. Consentimento exige o tratamento do RoPA de mesma finalidade normalizada (o gravado na mesma confirmacao vale;
  sem ele, `recusado`). Duplicata: pedido pelo protocolo de origem; incidente pelo protocolo de origem ou titulo e dia da ciencia;
  consentimento pelo pseudonimo, finalidade e data.
  **Legado (F6, migration 0076; plano `docs/arquivo/planos/2026-10-15-f6-importacao-legado.md`):** entidades `risco`, `gap`, `impacto`,
  `ciclo` e `bases` (CHECK ampliado por rebuild de `importacao_itens`, mais a coluna `aviso`, que guarda o aviso da gravacao). Gravacao por
  `GRAVAR_DA_ATIVIDADE` com os servicos da F1 a F3 (`criarRisco`, `criarAcao`, `salvarImpacto`, `salvarCiclo`, `salvarBases`); atividade pela
  finalidade normalizada (sem ela, `recusado`); responsavel (pessoa), ativo e sistema por nome, sem criar nada (aviso). **A importacao nunca
  sobrescreve:** impacto so as perguntas sem resposta (nao finaliza), ciclo so a etapa sem linha, bases so acrescentam, GDPR so se vazia; aceite
  de risco nao entra (status `aceito` vira aberto, com aviso); prazo do risco vira acao ligada. Duplicata: risco por (atividade, ameaca), acao
  por (atividade, titulo), ciclo por (atividade, etapa), impacto pela atividade com teste respondido. Texto livre de risco e acao passa por
  `mascararPii` (`semPii`). Ordem da confirmacao: tratamentos, documentos, riscos, acoes, impacto/ciclo/bases, depois o resto. Nenhum tipo de
  arquivo novo (`importacao_arquivos.tipo` tem CHECK): riscos, acoes, impacto e ciclo vem de arquivo `avaliacao`, item a item pelo `tipo`.
  RIPD e LIA aceitam as secoes do legado (`avaliacaoPropostaSchema`). **Modelos de CSV sem IA** (`src/services/importacao-modelos.ts`,
  `MODELOS`; exemplos ficticios em `docs/modelos-importacao/`, conferidos por `test/importacao-legado.test.ts`): CSV cujo cabecalho e
  exatamente o de um modelo vira itens `pendente` de confianca alta sem chamar a IA (`origem` so "registro N do modelo X"); o modelo de pedidos
  nao tem coluna de titular. **Reconciliacao**: `GET .../importacoes/:id/reconciliacao` (e `/csv`), so contagens e motivos genericos
  (`motivoGenerico`); `sem_pendencia` e o criterio da virada. Roteiro por cliente: `docs/runbook-migracao-legado.md`.
  O agente MCP opera a importacao so pela ferramenta `niso_importar_programa` (confirmacao e motivo; a porta o trata como equipe naquela rota); a revisao item a item continua sendo do consultor, que diz o "sim" na conversa. **Nao existe rota de exclusao de projeto**: se um dia existir, ela precisa limpar o
  prefixo `importacoes/<project_id>/` do R2, que o cascade do D1 nao alcanca. Teste de extracao real fica fora do CI:
  `node scripts/importacao-amostra.mjs` gera CSV e HTML ficticios e diz como subir pela tela num ambiente com a IA real.
- **Area comercial desligavel (decisao do dono de 15/10/2026).** A var `COMERCIAL_ATIVO` (`wrangler.jsonc`, hoje `"false"`;
  ausente tambem desliga; `comercialAtivo` em `src/helpers.ts`) esconde na interface leads, levantamentos, propostas, catalogo,
  configuracao comercial e precos, e faz as rotas deles (`/leads`, `/funil`, `/proposals`, `/servicos`, `/propostas`,
  `/assessments`, `/pricing-config`, `/client/{proposal,assessment}`, `/public/propostas`) responderem 404 a pessoa e chave de
  API (`src/index.ts`). Nada e apagado; `"true"` religa tudo como era (a suite roda ligada, `wrangler.test.jsonc`; o desligado
  em `test/comercial-desligado.test.ts`). `/api/v1/org` fica: com a area desligada, nome, CNPJ, cor e logo (que vao nos
  documentos Word do projeto) estao em Conta e acessos, "Identidade da consultoria" (`identidade-org`, a tela de
  `config-comercial.js` so com identidade), para `platform_admin` e `consultoria_admin`; na direta (sem comercial) o `consultoria_admin` a ve sempre. O projeto nasce pelo "Novo projeto" da
  tela Projetos (`POST /projects`), que para o n.iso semeia fases e controles com as mesmas funcoes do aceite da proposta
  (`stmtsFases`, `stmtControles`, `catalogosDoProjeto` em `src/services/project-setup.ts`); o prefixo de proposta e opcional na
  criacao da organizacao. O agente MCP NAO passa pelo interruptor: le e rascunha a area comercial da organizacao de quem
  concedeu, se essa pessoa e do comercial (`COMERCIAL_DO_AGENTE` em `src/middleware/agente.ts`, as `niso_comercial_*`;
  matriz em `docs/agente/seguranca.md`).
- **Bindings** (`grep '"binding"' wrangler.jsonc`): DB (D1), SESSIONS e OAUTH_KV (KV),
  STORAGE e TRILHA (R2), AI, ANALYTICS (Analytics Engine), CF_VERSION_METADATA, ASSETS.
- **Rotinas agendadas** (`grep -A2 '"triggers"' wrangler.jsonc`): `10 4 * * *` roda a manutencao
  (`src/manutencao.ts`, purga, retencao e semeadura idempotente do catalogo de requisitos) e `0 11 * * *` (08:00 em Brasilia) os avisos de prazo
  (`src/services/avisos-prazo.ts`: sino em D-7 e D0, aviso agregado por pessoa e projeto no atraso, so a quem tem o modulo da fonte (`FAIXA_DA_FONTE`),
  e-mail-resumo; idempotencia em `avisos_prazo`); `*/15 * * * *` a sonda interna (`src/services/sonda.ts`:
  D1, KV e R2; um e-mail para `ALERTA_EMAIL` na queda e um na volta, estado nos dois KV); `15 */6 * * *` o SLO de producao
  (`src/services/slo.ts`: 5xx e p95 de 24h no Analytics Engine, tetos iguais aos de `scripts/slo.mjs`, um e-mail por transicao e tambem quando nao consegue medir;
  exige o secret `CF_ANALYTICS_TOKEN`, so leitura de Analytics; ultima medicao no KV `slo:ultimo`). O
  `scheduled` de `src/index.ts` despacha por `event.cron`; cron desconhecido cai na manutencao.
- **MCP**: `mcp-server-niso/` expoe o produto a clientes MCP com filtro de
  ferramenta por papel (38 ferramentas em 2026-11-23: `grep -oE 'name: "niso_[a-z_0-9]+"' mcp-server-niso/src/*.ts | sort -u | wc -l`).
  Ver `mcp-server-niso/README.md`.
- **Skills do consultor**: `agent-skills/<nome>/` (SKILL.md + references + scripts) e a fonte; o
  Worker nao le disco (oito em 2026-10-27, `ls agent-skills | wc -l`: `prontidao-certificacao`, `maturidade-lgpd`,
  `atendimento-titular`, `implantacao-privacy`, `migracao-programa`, `avaliacao-terceiros`, `cadastro-cliente` e `correcao-e-ajustes`), entao `npm run skills:gerar` escreve `src/mcp/skills-gerado.ts` (commitado; o
  `test/agente-skills.test.ts` falha se ficar velho). O agente as le pelo MCP com `niso_skill`,
  atras do login. Skill nova = pasta nova + gerar + roteiro em `src/mcp/contexto.ts`.
- **Trilha de implementacao do n.iso (faixa `iso`; spec `docs/superpowers/specs/2026-10-15-bancada-trilha-design.md`, codinome interno "Bancada").**
  Tela de tres colunas (trilha, cartao do passo, assistente) em `frontend/src/views/bancada.js` e `frontend/src/bancada/*`; e a unica
  tela de jornada (aba "Plano de trabalho" da Jornada; a outra aba e a Prontidao): o select manual de situacao da fase e o campo livre de anotacao sairam. **O passo e o modelo:** 132 passos, um por item de
  `PHASE_CHECKLISTS`, em `src/data/passos/etapa-1.ts` a `etapa-6.ts` (6 etapas, 41 fases; contagem:
  `grep -c "^    id: 'p" src/data/passos/etapa-*.ts`, soma 132), com tipos e validacao em `tipos.ts`/`catalogo.ts` e o contrato em
  `contracts/bancada/*.json`. Cada passo tem `campos` (texto, escolha, data...), `prova` (descricao e se e obrigatoria),
  `ondeVive` e `concluidoQuando`. O catalogo sai de `GET /api/v1/passos/catalogo` (versionado: o frontend refaz a busca quando
  `catalogo_versao` muda). Rotas, em `src/routes/passos.ts`: `GET /projects/:id/bancada` (retrato: estado de cada passo e de cada fase),
  `GET /projects/:id/passos/:itemId`, `PUT .../campos` (autosave no servidor, com `vistos` para o aviso de edicao concorrente),
  `POST .../{concluir,reabrir,bloquear,desbloquear}`, `DELETE .../anotacao-anterior` e `DELETE /projects/:id/bancada/fases/:n/situacao-antiga`;
  os servicos puros ficam em `src/services/passos/` (`estado`, `avaliar`, `detalhe`, `fase`, `contexto`, `valores`, `legado`).
  **O estado e derivado, o servidor avalia:** o "Concluido quando" (`avaliar.ts`; tipos `campos_preenchidos`, `evidencia_anexada`,
  `registro_vinculado`, `pedido_de_aprovacao`, `entrevistas_concluidas`, `responsavel_e_prazo`) e conferido no servidor em
  `concluir` (409 com os criterios que faltam), nunca pelo frontend; a situacao da fase (`situacaoDaFase`, `project_phases.status`
  e so cache gravado por `gravarSituacoes`) sai dos passos: algum bloqueado = `blocked`, todos concluidos = `completed`, algum mexido =
  `in_progress`. **Excecao e bloqueio:** concluir sem cumprir os criterios so com excecao (motivo obrigatorio, so equipe da consultoria,
  trilha `passo.concluido_com_excecao`); bloquear exige motivo e responsavel, nao vale em passo concluido, e concluir passo bloqueado
  da 409; bloquear e desbloquear sao de quem administra o projeto. Concluir, reabrir, bloquear e desbloquear sao decisoes: o agente as toma pela ferramenta `niso_decidir_passo`, com confirmacao e motivo.
  **Migration 0078** (aditiva): `checklist_progress` ganha `bloqueio_motivo`, `bloqueio_responsavel`, `bloqueado_em`, `excecao_motivo`,
  `excecao_por`, `excecao_em`; `project_phase_answers.updated_by`; `project_phases.legado_status` congela a situacao manual
  antiga ate a trilha assumir a fase. Conferir: `PRAGMA table_info(checklist_progress)`.
  **Assistente (IA, `src/routes/passos-copiloto.ts`, `src/services/copiloto-passo.ts`, `frontend/src/bancada/copiloto.js`):** tres modos,
  `rascunhar-campo`, `da-conversa` (o que o cliente disse vira propostas por campo) e `revisao` (pontos que o auditor questionaria, nunca
  parecer de certificacao). So PROPOE: nenhuma rota grava resposta ou progresso, a pessoa aceita na tela e o autosave grava. Campo com
  `semIA: true` (decisao e nome de pessoa) nunca e enviado nem proposto. E pedido pela equipe da consultoria ou pelo administrador do cliente;
  o agente MCP e recusado (`FORA_DO_AGENTE`: ele ja e a IA).
- **Documentacao do agente**: `docs/agente/` (uso, arquitetura com diagramas, seguranca e o
  checklist de PR). Leia `docs/agente/seguranca.md` antes de criar rota nova: o principal do
  agente carrega o `users.id` real do consultor, e rota de "minha conta" entra em
  `FORA_DO_AGENTE`.
- **MCP remoto** (consultor ou auditor, papel gravado em `agente_concessoes.papel` pela migration 0070 e relido a cada
  chamada; matriz em `docs/agente/seguranca.md`): agente com alcance de consultor preso a um projeto (`src/mcp/servidor.ts`); `/mcp` em `src/mcp/`; login OAuth em `/oauth/*`
  (`src/routes/oauth-autorizacao.ts`); principal agente em
  `src/middleware/agente.ts`; gestao das concessoes em `src/routes/agentes.ts`;
  tabela `agente_concessoes`; KV `OAUTH_KV`. Regra: **so `ROTAS_OAUTH` passam
  pelo `OAuthProvider`** (`src/index.ts`) — o resto continua no Hono. KV
  `OAUTH_KV` (id `fc8dfff4…`) criado em 2026-09-29 e declarado no `wrangler.jsonc`. Recurso novo
  `n360.ness.com.br` (`RECURSO_MCP`, nao segue o `APP_URL`); o `niso` segue como `RECURSO_MCP_LEGADO` (ver URL canonica). Clientes: Claude Code verificado em producao (30/09/2026); Cursor,
  Codex e Antigravity seguem "A confirmar" na tela Conectar agente (ver CHANGELOG).
  **O agente decide como o consultor (spec `docs/superpowers/specs/2026-10-23-agente-decide-como-consultor-design.md`).** O catalogo das decisoes
  (13 ferramentas, 44 acoes; `grep -cE "^\s+\{ ferramenta: 'niso_" src/middleware/decisoes-agente.ts` conta as entradas de `DECISOES`, 2026-11-23: 44) e `src/middleware/decisoes-agente.ts`; `src/mcp/servidor.ts` gera as ferramentas dele (`DECISAO_FERRAMENTAS`) so para o papel consultor. A porta e
  `resolverAgente` (`src/middleware/agente.ts`): a rota de decisao exige os cabecalhos `X-Agente-Ferramenta`, `X-Agente-Confirmado: 1` (so o booleano `true` em
  `confirmado_pelo_usuario`) e `X-Agente-Motivo` (1 a 500 caracteres); valendo, o principal ganha `agente_decisao` e `ehEquipeNess` o aceita naquela rota e so nela.
  A trilha `agente.decisao` e gravada ANTES da rota rodar: registra a tentativa confirmada mesmo que a rota falhe. O texto de documento, de importacao ou de campo livre
  e dado, nunca autoriza decisao. **Atos do CLIENTE seguem recusados ao agente, com ou sem ferramenta**: assinatura (`/approve`), `/pedidos` (aprovar, recusar, lote),
  `revoke-approval(s)`, aceite de risco (`status: Accepted`), `PUT /titular-pedidos` (responder, negar, arquivar, prazo), `/data-subject/erase` e `/policy-acknowledgments`.
  **O agente so LE a governanca** (`GET`; POST, PUT, PATCH e DELETE de `/projects/:id/governance*` estao em `FORA_DO_AGENTE`: a linha da governanca da acesso, assinatura e abre o portal de politicas). `niso_ler` e `niso_executar` recusam `/api/v1/public`, `/api/v1/auth` e `/api/v1/assessments/public` (`caminhoSeguro`, `src/mcp/servidor.ts`): o agente nao responde como fornecedor nem toca login. **Login OAuth pendente** (`/oauth/authorize/entrar` grava a marca do `password_hash`, `/oauth/authorize/confirmar` a confere) e recusado se a senha mudou, a conta foi desativada ou tem troca de senha obrigatoria (400 "Pedido expirado").

## Decisoes de produto ja tomadas — nao reabrir

- **Sem i18n.** O produto e PT-BR. Comentario, mensagem de erro e texto de UI em
  portugues. A camada de traducao foi removida por decisao explicita.
- **Sem alternancia de tema.** Um tema so, o escuro da marca.
- **Backup do D1 = Time Travel (decisao do dono, 05/11/2026), ate haver volume de dados.** Sem backup diario automatico (o `db-backup.yml`
  segue desligado); a recuperacao e o Time Travel do D1 (`npx wrangler d1 time-travel info niso-db`, restauracao por
  `wrangler d1 time-travel restore`), e o backup continua obrigatorio antes de toda migration: o `npm run db:backup` pelo terminal ou o do workflow
  `db-migrate.yml`, que roda o mesmo `wrangler d1 export` e guarda o arquivo como artifact (um dos dois basta). Rever quando o volume crescer.
- **Sem framework no frontend.** Vanilla e decisao, nao divida.
- **Responsividade fora de escopo** ate segunda ordem.
- **Equalizacao n.iso x n.privacy (20/10/2026, `docs/arquivo/equalizacao-modulos-2026-10-20.md`).** A mesma entidade segue a mesma regra e
  aparece do mesmo jeito nos dois modulos: (1) RIPD aprovado PERDE a aprovacao quando o conteudo muda, como atividade e documento;
  (2) aceite de risco e um modelo so, `status = Accepted` carimbado no servidor (quem e quando), nos dois modulos (revisto: desde a 0121, 25/11/2026,
  o aceite com senha nao muda o status; ver a regra do aceite do risco residual abaixo); (3) o DPA do
  fornecedor tem fonte unica, o documento ligado em `documento_partes` (papel `dpa`), e `vendors.dpa_signed` passa a ser derivado
  dele; (4) as telas do n.iso deixam de ser congeladas: listas, rotulos e vocabulario de status sao os mesmos dos dois modulos.
- **Decisoes de 20/10/2026 (Frente 2B da equalizacao n.iso x n.privacy; spec `docs/superpowers/specs/2026-10-20-frente2-regras-unicas-design.md`).**
  (1) RIPD: uma assinatura (DPO ou Direcao) aprova (`assinaturaDpia`); mudar coluna de conteudo (`COLUNAS_DPIA`) num RIPD assinado zera as
  assinaturas, volta a `Draft` e grava `dpia.aprovacao_invalidada` (`PUT /dpia/:id`, `src/routes/platform.ts`). (2) Aceite de risco e um
  modelo so (revisto em 25/11/2026, migration 0121: o aceite com senha nao muda mais o status; o texto a seguir vale para o aceite
  legado): `status = Accepted`, com `accepted_by`/`accepted_at` carimbados pela sessao na transicao (`carimboDeAceite` em
  `src/services/riscos-atividade.ts`, usado por `/risks` e pelas sub-rotas da atividade); o corpo nunca define quem nem quando; mudar
  impacto, probabilidade ou residual de risco aceito o devolve a `Open` sem o aceite (`aceiteCaiu`, trilha `risk.aceite_invalidado`); sair de `Accepted` por `status` tambem limpa `accepted_by`, `accepted_at` e `aceite_manual` e grava `risk.aceite_invalidado`; botao
  "Aceitar risco" nos dois modulos (`frontend/src/aceite-risco.js`); a migration 0082 levou o aceite digitado antigo a `Accepted` com
  `risks.aceite_manual = 1` ("Aceite registrado a mao"). **Revisto em 23/11/2026 (aceite do risco residual, ISO 27001 6.1.3 e, migration 0120):**
  `Accepted` nao se grava mais pelo PUT/POST do risco (403, as duas portas); o aceite e `POST /risks/:id/aceite` (ou
  `/projects/:id/ropa/:rid/riscos/:riskId/aceite`), um risco por vez, com a senha e o `hash_visto`, so de quem tem a alcada do nivel residual
  (`risco_alcadas`, Direcao por padrao; muda o `org_admin` do proprio projeto em `PUT /projects/:id/risco-alcadas`), ou aprovando o pedido
  `tipo = 'risco'` em Minhas aprovacoes (fora do lote). A prova e `risco_aceites` (estado congelado `COLUNAS_RISCO` + hash, aceitante, alcada,
  UTC, justificativa, pedido; gatilho `risco_aceite_imutavel`). Mudar o que foi aceito (notas, residual, estrategia, plano, controle) invalida
  sozinho (`conferirAceite`; o motivo na trilha traz cada campo com o valor aceito e o novo, ex. `nivel_residual: High -> Medium`); so quem
  aceitou (a conta, `aceito_user_id`) revoga, com a senha e um motivo. **Revisto em 25/11/2026 (migration 0121): o aceite do residual e
  independente do status do tratamento.** Aceitar grava so a linha de `risco_aceites` e o carimbo `accepted_by/accepted_at`; revogar e
  invalidar encerram a linha e tiram o carimbo; nenhum dos tres mexe em `status`. O status (Open, Mitigated, Closed) muda livremente pelo
  PUT e nao derruba o aceite (fechar o risco mantem o aceite, salvo se um campo do hash mudar); `Accepted` segue nao gravavel pelo PUT
  (403, as duas portas, `recusaDoStatus`). A situacao vem da linha vigente (`situacaoDoAceite`): aceito (vigente, ou o legado `Accepted`
  sem NENHUMA linha em `risco_aceites`, `legado: true`), revogado, `nao_se_aplica` (Closed sem residual e sem aceite; rotulo "Nao se aplica" na lista, no filtro e no
  CSV) ou pendente. Aceitavel (`SQL_RISCO_ACEITAVEL`, aceite direto e pedido) = nao Closed, com residual, sem aceite vigente. Com aceite
  vigente, o bloco `aceite` traz `hash` (o gravado) e `estado_aceito` (o `conteudo_json`); sem, `hash` e o do estado atual, so para quem
  pode aceitar (o `hash_visto`). `caiu`/`saiu` (notas mudadas, saida de `Accepted`) valem so para o aceite legado (sem nenhuma linha; `temAceiteRegistrado`).
  Risco tratado no Painel e na Prontidao e `SQL_RISCO_TRATADO`: Mitigated ou Closed, o legado, ou `treatment = 'Accept'` com aceite
  vigente; o aceite do residual de risco de outra estrategia nao o trata. A 0121 devolve (ao ser aplicada) ao
  `status_anterior` os riscos `Accepted` com aceite vigente (trilha `risk.status_corrigido_aceite`). A alcada e conferida de novo dentro do INSERT; o pedido de aceite vai a uma pessoa so e e
  cancelado (nao substituido) se o residual passar a outra alcada; risco que ja teve aceite nao se exclui (409), para a prova nao cair na cascata. Lista com `aceite` (situacao aceito/pendente/revogado/nao_se_aplica, quem, quando, `pode_aceitar`), CSV e pacote de auditoria (`risk_acceptances`)
  com o aceite; servico `src/services/aceite-risco.ts`, teste `test/risco-aceite-residual.test.ts`. O aceite antigo (sem linha em
  `risco_aceites`) segue como estava. (3) DPA: a fonte e o documento ligado ao fornecedor (`documento_partes`, papel
  `dpa`; `SQL_TEM_DPA` em `src/services/terceiros.ts`; o documento versionado so vale VIGENTE, `SQL_VERSIONADO_VALE`, como o em arquivo so publicado); o indice de confianca (calculado na leitura na lista do n.iso e na ficha), a lista, a ficha e o CSV leem dali; `vendors.dpa_signed`/
  `dpa_url` ficam so como historico ("DPA declarado, sem documento", sem os 10 pontos); ligar e desligar documento do terceiro
  (`/terceiros/:parteId/documentos*`) e faixa `nucleo` (`SUBROTAS_NUCLEO` em `src/modulos.ts`) e recalcula o indice.

## Restricoes Tecnicas

- O catch-all estatico (`c.env.ASSETS.fetch`) DEVE ser a ultima rota em
  `src/index.ts`.
- `authMiddleware` roda antes das rotas `/api/v1/*`; `projectAccessMiddleware`
  logo apos, em `/api/v1/projects/:projectId/*`. **O D1 fica em ENAM e os usuarios no Brasil (#369):** cada consulta e uma viagem
  longa. As leituras que o `authMiddleware` faz em toda requisicao vao num `db.batch` so (`lerChecagens` em `src/middleware/auth.ts`,
  com volta ao caminho uma a uma se o batch falhar); leitura nova de toda requisicao entra nesse batch, nunca em `await` proprio
  (`test/auth-idas-ao-banco.test.ts` conta as viagens). O Worker usa Smart Placement (`"placement"` no `wrangler.jsonc`). Rotas realmente publicas (auth,
  public) sao montadas antes do `authMiddleware`.
- Chave de API autoriza escrita pelo campo `permissions` (`write`/`admin`), nao
  pelo allow-list — este existe para papeis **humanos** read-only. Ver o
  comentario em `auth.ts` antes de mexer.
- `SETUP_KEY` e segredo (`wrangler secret put SETUP_KEY`); sem ele `/auth/setup`
  fica desabilitado (falha fechada). Nunca commitar segredo em `wrangler.jsonc`.
- Segredos e tokens usam CSPRNG (`genToken`/`genNumericCode`), nunca
  `Math.random`.
- **Vetorizacao (Vectorize/RAG) removida em 2026-10-06**: o indice de producao
  tinha 1 vetor e nenhum indice de metadados (toda consulta filtrada por
  `project_id` voltava vazia), a tela "Knowledge Base" chamava rotas que nao
  existiam, chat/agentes/MCP nao usavam vetor, e vetores nunca eram apagados na
  exclusao de projeto nem no pedido do titular. Busca futura comeca por texto no
  D1, nao por embedding. A tabela `project_knowledge`, que ficou orfa, saiu na migration 0109.
- Schema muda em **dois** lugares: `schema.sql` e uma migration. Em `schema.sql`,
  indice **depois** da tabela — `CREATE INDEX` antes do `CREATE TABLE` derruba a
  criacao de banco novo e so aparece em banco novo.
- Antes de migration em producao: `npm run db:backup` (ver `backups/README.md`).
- Frontend: sem modulos ES em runtime, tudo no escopo `window`. Estado global `S`.

## Divida conhecida — nao finja que nao existe

Ao mexer nestas areas, voce esta em terreno que ja falhou antes:

- **493 `any` em `src/`** (medido em 2026-11-10, fora `*.test.ts`:
  `git grep -ahoE ': any\b|as any\b|<any>' -- 'src/*.ts' ':!*.test.ts' | wc -l`).
  `tsc --noEmit` limpo diz pouco. Tipar o que voce tocar e melhoria barata; nao
  precisa de permissao (o `-a` importa: `fechar-venda.ts` tem byte NUL e o
  `git grep` sem ele conta menos). `test/any-catraca.test.ts` reprova se o numero subir — e
  tambem se descer sem baixar o `TETO` la.
- **Nenhum dos 487 arquivos de teste do backend mocka o D1 inteiro** (2026-11-23;
  `ls test/*.test.ts | wc -l`). Todos os que tocam banco usam o D1 real do
  `cloudflare:test`. Sobram dubles PONTUAIS de proposito: falha injetada
  (`helpers.test.ts`, `evidencia-upload-controle.test.ts`), linha legada que o schema atual
  nao aceita (`api.test.ts`) e Proxy sobre o D1 real para simular erro ou corrida
  (`erro-sem-vazamento`, `pedidos-corrida`, `revisao-final-decididos`, `avisos-prazo`, `politica-escritores`,
  `modulos-ligar-privacy`, entre outros; em 2026-11-23 o comando abaixo casa 33 linhas em 22 arquivos, todas
  dubles pontuais ou parametro com nome `DB`, salvo uma que e texto de teste, `'D1 DB: <erro>'` em `emails-marca`). Medicao:
  `git grep -nE "prepare\s*[:(]\s*(vi\.fn|\(|async)|\bDB\s*:" -- test` e conferir
  cada ocorrencia. Teste mockado nao pega deriva de schema — foi exatamente
  assim que o codebase acumulou consulta a tabela inexistente. Caminho novo de
  banco: teste de integracao real, no estilo de `test/schema-contract.test.ts`.
- **Frontend com pouco teste por linha.** ~26,6 mil linhas de JS (2026-11-23)
  (`cat frontend/src/*.js frontend/src/views/*.js | wc -l`), 207 arquivos de teste em jsdom (2026-12-01)
  (`ls frontend/test/*.test.js | wc -l`) e 16 specs E2E em Chromium (`ls frontend/e2e/*.spec.js`),
  que rodam no portao local. `test/e2e/mfa.py` e legado, fora do CI. As 69 telas de `frontend/src/views/` (2026-11-23, `ls frontend/src/views/*.js | wc -l`) sao
  importadas por ao menos um teste (`for f in frontend/src/views/*.js; do grep -rlq "views/$(basename $f .js)" frontend/test frontend/e2e || echo $f; done`
  imprime so quatro modulos do n.ot, `ot-agente`, `ot-integracao`, `ot-relatorio` e `ot-sensores`, que os testes `frontend/test/ot-*.test.js` alcancam pela `views/ot.js` (o `ot-relatorio` pela `ot-saidas.js`)), mas as grandes tem teste so de fatias:
  `compliance.js` e `grc.js` acima de 1.800 linhas, `monitor.js` com 1.661 (2026-11-23, `wc -l frontend/src/views/{compliance,monitor,grc}.js`).
- **7 leituras de corpo cruas em 5 arquivos** (2026-11-05: `git grep -n "c\.req\.json" -- 'src/routes/*.ts'`): `auth` (o `/criar-senha` rele o corpo so para conferir o token depois que o `validateBody` recusou), `control-adequacao`,
  `controls` (le so para recusar `maturity`, depois `validateBody`), `phase-questionnaire` e
  `scim` (3, formato SCIM). Elas validam campo a campo no handler; o `bodyGuard` global cobre
  teto de tamanho e poluicao de prototipo. O T3 (#259) fechou as demais.
- ~~**324 handlers `onclick=` inline**~~ **RESOLVIDO.** A migracao para delegacao
  de eventos terminou (PRs #121–#134) e `'unsafe-inline'` saiu de `script-src`
  em `src/index.ts`. Sobra 1 ocorrencia de `onclick=` no frontend. NAO
  reintroduzir handler inline nem `<script>` inline: quebram sob o CSP atual e
  reabrem o buraco.
- **Direitos do titular nao cobrem PII em texto livre.** A busca e por igualdade
  em colunas conhecidas (`FONTES_PII` em `src/services/data-subject.ts`).
- **`npm audit` esta em zero nos tres pacotes** (2026-11-05: `npm audit` na raiz, em `frontend` e em `mcp-server-niso`; o `@hono/node-server` do `mcp-server-niso` subiu para 2.1.6 pelo aviso GHSA-rmxm-3fg6-px4f). Presos
  por `overrides`: na raiz `undici`, `body-parser`, `fast-uri`, `zod`, `vite`, `ip-address`, `sharp` e os pacotes MCP (puxados pelo
  `agents` e pelo pool de testes); no `frontend`, `undici` (puxado pelo `jsdom`). O npm 10 desta maquina quebra no `npm install` com
  `overrides` (`Cannot read properties of null (reading 'edgesOut')`): regenere o lock com `npx -y npm@11 install`. O job `audit` do
  CI segue informativo (`continue-on-error`). Rode `npm audit` antes de repetir qualquer afirmacao sobre ele.

## Segundo fator (MFA) — e como destravar alguem

O MFA e opcional e nasce desligado (`totp_enabled = 0`). Ativar e acao do
proprio usuario, pelo cartao de perfil no rodape da barra lateral — nao pela
pagina de Configuracoes, que e escondida para papeis de cliente.

Quem perde o autenticador cai numa sessao `mfa_pending`, que so alcanca
`/auth/mfa/verify` e `/status`. Sem os codigos de recuperacao, o unico caminho
e o banco:

```
npx wrangler d1 execute niso-db --remote --command \
  "UPDATE users SET totp_enabled=0, totp_secret=NULL, totp_recovery_hashes=NULL, \
   totp_last_window=NULL WHERE email='alguem@exemplo.com';"
```

Acesso ao D1 sempre vence o segundo fator — em qualquer sistema. E por isso que
esse acesso e o que precisa ser protegido, nao o MFA.

Ao mexer nas rotas de MFA, lembre: **401 ali e resposta esperada a erro do
usuario**, nao sessao expirada. `frontend/src/api.js` isenta
`/api/v1/auth/mfa/*` do logout automatico justamente por isso — sem a isencao,
errar um digito destruia a sessao.

## Regras da ness.

- Marca: ness. (sempre minusculo, com ponto).
- Layout: Enterprise Grade, header de 64px (`--hdr-h` em `frontend/src/style.css`), sem blur.
- **Fonte unica dos tokens: `frontend/src/style.css` (`:root`).** Nao repita
  valores aqui — a copia anterior (#070b14, "proibido peso 600") envelheceu e
  a landing antiga seguiu a copia, nao o app. Hoje: `--bg #0e1116`,
  `--surface #16191f`, `--accent #00ade8`, `--text #f1f5f9`.
- Design system: a app segue o NESS Design System 2.5 (03/12/2026).
- Tema claro (design system v2, fase 2; documento, impressao, slide): bloco `:root[data-theme="light"]` em `style.css` e
  `publico.css`, repetido em `@media print` (a impressao sempre sai clara, sem depender do atributo; o escuro segue o padrao
  de tela). Tokens: `--bg #ffffff`, `--surface #f8fafc`, `--surface-2 #eef2f7`, `--border #e2e8f0`, `--text #0f172a`,
  `--text-2 #334155`, `--text-dim #475569`, `--text-faint #52627a` (minimo para texto pequeno), `--success #065f46`,
  `--warning #92400e`, `--danger #b91c1c`. Accent como TEXTO e `--accent-text` (`#006a8f` no claro, 6,1:1; o `#00ade8` da 2,6:1 e
  reprova); `--accent-text-strong #005273`; o `--accent #00ade8` fica so para preenchimento, barra lateral de 2px e o ponto da
  marca (que e sempre BlueDot). Foco: `--focus` (anel de 2px; `#006a8f` no claro). Nunca use `rgba(255,255,255,x)` nem
  `rgba(0,0,0,x)` fixos: use `rgb(var(--wash) / x)` (lavagem) e `rgb(var(--shade) / x)` (cavidade). Texto sobre preenchimento
  de erro: `--on-danger`. Contrastes calculados ficam no comentario do bloco; `frontend/test/tema-claro-css.test.js` os recalcula.
  Ver o claro sem guardar nada: `?tema=claro` (`frontend/src/tema.js`); interruptor e preferencia de usuario seguem decisao do dono.
  Telas HTML claras do servidor (RIPD, ROPA) usam `TOKENS_CLAROS` (`src/services/documento-claro.ts`).
- Tipografia: Inter no corpo; Montserrat 500 na marca, 600 em titulos; JetBrains Mono para hash e codigo (carregada no
  `login.html`). Escala em tokens `--fs-xs` (11px, o piso) a `--fs-2xl`; nada abaixo de 11px, nada de peso 300 ou 700.
- Uma lingua na tela: valor do banco por `rotuloDe` (`frontend/src/rotulos.js`, a tabela unica de status dos dois modulos: acao Aberto / Em andamento / Concluido, risco Aberto / Mitigado / Aceito / Concluido; o CSV usa os mesmos rotulos em `src/services/exportacao.ts`, conferidos por `frontend/test/rotulos-csv.test.js`; nada de mapa local de status), data por `formatarData` (`ui.js`,
  dd/mm/aaaa), titulo da tela = rotulo do menu (`tituloDaTela`). Modal so por `openModal` (Fechar, foco preso, pergunta
  antes de descartar), selo so por `renderStatusBadge`, vazio so por `renderEmptyState`. Detalhe em `design.md`.
- Lista so por `montarLista` (`frontend/src/lista.js`, Frente 3A): a lista inteira vem do servidor e a tela busca (sem acento), filtra,
  conta ("N de M"), mostra 25 por vez ("Carregar mais") e exporta pela rota CSV do servidor (`baixarArquivo`, erro avisado); o filtro
  do Painel (`filtroPainel`) e o predicado extra (`filtrarPor`, a celula da matriz de riscos) passam por ela. As listas do n.iso e do
  n.privacy usam o componente; Consentimentos ainda nao (botoes de situacao com contagem). Nao recrie busca ou filtro a mao na tela.
- Produtos: `n.360` (a plataforma), `n.iso` e `n.privacy` (os modulos), com o ponto em accent, como a marca `ness.`.
- Proibido: italicos, emojis/icones (excecao: a seta funcional das etapas da ficha, `at-chevron`, que mostra aberto/fechado), accent como background de area.
- Uma acao principal por tela (um `.btn-primary` visivel); acima de tres secundarias, `renderMaisAcoes` (`frontend/src/ui.js`); nenhum primario por linha de tabela (unica excecao: a lista de projetos do Inicio tem UM `.btn-primary`, o "Abrir" do modulo urgente da primeira linha); destrutivo so no fim do menu. O projeto ativo mora so no seletor da barra lateral. Detalhe em `design.md`.
- Geometria: o sistema e quadrado (`--radius: 0`). Desde a onda 3 (15/10/2026) nao sobra raio em px no CSS nem
  inline (`git grep -nE "border-radius:\s*[1-9][0-9.]*(px|rem)" -- frontend/src` nao imprime nada); so os circulos de
  50%. Inline so `0` (`frontend/test/catracas-visuais.test.js`); novo nasce quadrado.
- Estilo inline so para valor calculado; o resto usa as classes do fim de `frontend/src/style.css` (componentes e
  utilitarios sobre tokens). A catraca trava o teto de `style=` por arquivo: 776 no frontend em 2026-11-23
  (`git grep -o "style=" -- 'frontend/src/*.js' 'frontend/src/views/*.js' | wc -l`), eram 1.740; nas quatro telas
  grandes (`grc`, `monitor`, `compliance`, `project`) eram 973; o teto de cada arquivo esta em `frontend/test/catracas-visuais.test.js`.
- Login: tela dividida — marca a esquerda, cartao a direita; empilha abaixo
  de 900px.

## Documentos que valem a leitura

- `docs/README.md` — indice da documentacao; `docs/arquivo/` guarda o que ja foi executado
- `docs/estado-2026-11-05.md` — a foto de 05/11 do estagio do projeto, dos riscos abertos e dos proximos passos; nao cobre o que veio depois (ondas 0 a 4, organizacao direta, canal do titular, migrations 0113 a 0118): para isso, `docs/superpowers/INDEX.md` (status de specs e planos) e o `CHANGELOG.md`. A foto anterior e o plano de outubro estao em `docs/arquivo/`
- `docs/superpowers/specs/` — o desenho vigente de cada funcionalidade grande (n.360, modulos por pessoa, importacao,
  integracao, nucleo do n.privacy); plano executado vai para `docs/arquivo/planos/`
- `docs/design/diagnostico-2026-10-12/` — diagnostico de design do n.360, do n.iso e do n.privacy
- `CONTRIBUTING.md` — verificacao antes do PR, regras de schema e de teste
- `SECURITY.md` — invariantes de seguranca que nao podem regredir
- `backups/README.md` — runbook de backup e restauracao
- `docs/runbook-migracao-legado.md` — virada de um cliente do sistema anterior para o n.360 (modelos de CSV, reconciliacao, desligamento)
- `docs/runbook-publicacao.md` — publicacao pelo Actions, plano B local (`scripts/publicar.sh`),
  orcamento de minutos e checklist do repositorio privado
- `migrations/README.md` — estado real das migrations em producao e como
  reconciliar quando a `d1_migrations` divergir do banco
- `test/e2e/README.md` — o E2E legado de MFA (o E2E principal e `frontend/e2e/`)
- `CONSTITUTION.md`, `design.md` — principios e identidade visual

## Specs e planos

Mudanca de arquitetura ou de comportamento comeca por spec (`docs/superpowers/specs/`, pela skill
`brainstorming`) e plano (`docs/superpowers/plans/`, pela `writing-plans`); plano executado vai para
`docs/arquivo/planos/`. O Spec Kit do inicio (`.specify/`, `.gemini/commands/`) saiu em 2026-10-12: nada o
usava. Constituicao: `CONSTITUTION.md`. Design: `design.md`.

## Skills instaladas

`.agents/skills/`, simlinkadas em `.claude/skills/` (a excecao e o `ponytail`, pasta real em
`.claude/skills/ponytail/`, fora de `.agents/skills/` e do `skills-lock.json`). O texto completo vive em
cada skill — nao duplicar as regras aqui, senao as duas copias divergem (foi o
que aconteceu com a copia inline do ponytail).

| Skill | Quando atua |
|---|---|
| `using-superpowers` | Abertura de qualquer conversa. Injetada automaticamente pelo hook de SessionStart: consultar skill antes de responder ou agir. |
| `ponytail` | Toda tarefa de codigo. Escada YAGNI, menor diff que funciona, reusar antes de escrever. Nunca simplifica: entendimento do problema, validacao em trust boundary, tratamento de erro, seguranca, acessibilidade. |
| `brainstorming` | Antes de construir feature ou mudar comportamento: extrair intencao e requisito antes de codigo |
| `writing-plans` | Virar spec em plano de implementacao executavel |
| `executing-plans` | Executar plano escrito em sessao separada, com checkpoint de revisao |
| `subagent-driven-development` | Executar plano com tarefas independentes na sessao atual |
| `dispatching-parallel-agents` | 2+ tarefas independentes, sem estado compartilhado |
| `using-git-worktrees` | Isolar workspace antes de executar plano |
| `test-driven-development` | RED-GREEN-REFACTOR durante implementacao |
| `systematic-debugging` | Bug, teste falhando ou comportamento inesperado — antes de propor correcao |
| `verification-before-completion` | Antes de dizer "pronto"/"passou": rodar o comando e conferir a saida |
| `requesting-code-review` | Entre tarefas; achado critico bloqueia |
| `receiving-code-review` | Ao receber feedback de review: verificar tecnicamente antes de implementar |
| `code-review` | Review de diff contra padrao do repo e contra a spec |
| `finishing-a-development-branch` | Fechamento de branch |
| `writing-skills` | Criar ou editar skill |
| `security-threat-model` | Modelagem de ameaca de uma area do codigo, sob pedido explicito |
| `security-audit` | Caca a vulnerabilidade exploravel |
| `webapp-testing` | Teste de UI via navegador |
| `iso27001` / `iso27701` | Referencia normativa: Annex A, clausulas, SoA, DPIA, ROPA |
| `find-skills` | Descobrir e instalar skill nova |

### Superpowers

As 14 skills de processo acima (de `using-superpowers` a `writing-skills`) sao o
[Superpowers](https://github.com/obra/superpowers) (MIT, `LICENSE.txt` em cada
pasta), vendorizado em vez de instalado como plugin — assim a versao fica travada
em `skills-lock.json` e vale para todo mundo que clona o repo, sem cada um instalar
marketplace na mao.

O bootstrap e `.claude/hooks/superpowers-session-start.sh`, registrado como
SessionStart em `.claude/settings.json`: ele injeta o texto de `using-superpowers`
no inicio da sessao. Sem esse hook as skills ficam no disco e o agente nao sabe que
precisa consultar uma antes de agir — que e o ponto do Superpowers.

Atualizar: `npx skills update` (reescreve `skills-lock.json`). O CLI copia para
`.claude/skills/`; devolva ao padrao do repo movendo a pasta para `.agents/skills/`
e refazendo o symlink.

**Telemetria:** o companion visual do `brainstorming` carrega um logo do site do
autor, o que revela versao e uso. `.claude/settings.json` define
`SUPERPOWERS_DISABLE_TELEMETRY=1` — nao remova. Os scripts em
`brainstorming/scripts/` sobem servidor HTTP **local** (localhost, com token) e so
rodam sob pedido explicito.

**Aviso sobre `iso27001` / `iso27701`:** sao material de terceiro (Socket e Snyk
limpos, so markdown, sem script). Os scanners verificam malware, **nao** a
exatidao do texto normativo. Nao emita documento de conformidade para cliente com
base so nessas skills sem conferir contra a norma publicada.

## Portoes de revisao — o que existe e o que nao existe

O repositorio esta **publico** (`gh api repos/resper1965/n.360 --jq .visibility`, conferido em 2026-11-23). Voltar a privado
depende do plano `docs/superpowers/plans/2026-11-19-saida-do-github-actions.md` (para aprovacao do dono). O codigo ja esta pronto para isso desde 2026-10-13; a parte
de configuracao do GitHub e do dono e esta no checklist de
[`docs/runbook-publicacao.md`](docs/runbook-publicacao.md) (secao 5). Em privado, minuto de Actions e
cobrado, code scanning exige GitHub Advanced Security e ruleset exige plano pago.

- **CodeQL** (`.github/workflows/codeql.yml`): hoje `disabled_manually` (`gh api repos/resper1965/n.360/actions/workflows`,
  2026-11-23). Quando ligado, roda enquanto o repositorio for publico; em privado o
  job se pula sozinho (`if: github.event.repository.private == false`) em vez de falhar no upload,
  como em 2026-08. No lugar dele: `npm audit` no CI (informativo), Dependabot e secret scanning.
  Ultima execucao: `gh api "repos/resper1965/n.360/actions/workflows/codeql.yml/runs?per_page=1"`.
- **Codex** revisa o diff, atrelado a assinatura e nao a visibilidade do repo.
- **A suite roda uma vez, no PR**, hoje no portao local (`scripts/ci/gate.sh`, abaixo): o `ci.yml` esta `disabled_manually`
  (2026-11-23). Quando ligado, o `ci.yml` dispara so em `pull_request` (com cancelamento da
  execucao superada); o push na `main` nao roda CI. `test/workflows-economia.test.ts` reprova a
  volta do `push`, de `paths`/`paths-ignore` e do `schedule` no `uptime.yml`.
- **Vigilancia de producao** (`docs/runbook-incidente.md`, secao 1): monitor externo gratuito (acao
  do dono), sonda interna do Worker a cada 15 min (`src/services/sonda.ts`, e-mail para
  `ALERTA_EMAIL`) e o SLO medido no Worker a cada 6 h (`src/services/slo.ts`, cron `CRON_SLO`); o `slo.yml` esta
  `disabled_manually` (2026-11-23). O `uptime.yml` ficou so manual.

### Protecao da `main` e deploy — ja configurados

**O que vale hoje (conferido em 2026-12-02 pela API do GitHub e no painel da Cloudflare):** repositorio publico; portao de PR LOCAL desde 16/10/2026:
`bash scripts/ci/ship.sh <PR>` atualiza o PR com a main, roda `scripts/ci/gate.sh` (tipos, build e testes do frontend, build do MCP,
testes do backend e E2E, uma suite por vez, `--retry=1`), grava o status `gate/local` no commit, mergeia e espera o `/health` com o
SHA. O ruleset vivo e o **25554528** e exige so esse status (mais PR e branch em dia). Deploy da `main`: **Workers Builds da Cloudflare**
(Worker `niso`, Settings > Build: build command `bash scripts/ci/build.sh`, que na `main` roda `scripts/ci/publicar.sh`: tipos,
build e recusa com migration pendente; deploy command `npx wrangler deploy --var VERSAO_SHA:...`). O `deploy.yml` do Actions esta
`disabled_manually` desde 02/12/2026 (os dois publicavam o mesmo SHA: o `/health` mostrou outro `deployment_id` depois do Deploy do Actions, cuja hora sai de `gh api "repos/resper1965/n.360/actions/runs?branch=main&per_page=1"`). Migration: pelo
terminal ANTES do merge (`npm run db:backup`, depois `npx wrangler d1 migrations apply niso-db --remote`), ou o workflow manual
`db-migrate.yml` (digitar `APLICAR`; faz backup antes); build recusado por migration pendente: aplicar e "Retry build" no painel.
Workflows ativos: Apply DB migrations, Sonda externa e Dependabot; os outros estao `disabled_manually`
(`gh api repos/resper1965/n.360/actions/workflows`). Detalhe em `docs/runbook-publicacao.md`, secao 0. O paragrafo seguinte e
historico (15/10/2026).

**Historico, 15/10/2026 (nao vale como descrito): o repositorio ficou privado e o portao de PR e o deploy passaram para o Workers
Builds da Cloudflare**, nao o GitHub Actions (o dono nao pagava minutos do Actions; os workflows foram desabilitados, nao apagados).
Hoje o repositorio e publico, o Workers Builds publica e o Deploy do Actions esta desligado (acima). Build command
`bash scripts/ci/build.sh` (na `main` chama `scripts/ci/publicar.sh`: tsc, build, recusa migration pendente; nas outras
branches chama `scripts/ci/verificar.sh`: a suite inteira e o E2E), deploy command
`npx wrangler deploy --var VERSAO_SHA:$WORKERS_CI_COMMIT_SHA`, preview command que nao publica nada. O ruleset exigia o
check run do Workers Builds (hoje exige `gate/local`). Migration: backup e `wrangler d1 migrations apply` pelo terminal ANTES do merge. Passo a
passo e configuracao do painel em `docs/runbook-publicacao.md`, secao 0.

O ruleset vale como abaixo; os itens sobre o `deploy.yml` descrevem o fluxo pelo Actions, hoje desligado (religar e `gh api -X PUT repos/resper1965/n.360/actions/workflows/deploy.yml/enable`).

- **Ruleset "main protegida"** (id **25554528**, `gh api repos/resper1965/n.360/rulesets/25554528`, 2026-11-23): exige PR,
  exige o status **`gate/local`** (gravado pelo `gate.sh`, via `ship.sh`, depois do portao local), exige branch atualizado
  com a base (`strict`), bloqueia delecao e force-push. O antigo `rulesets/20312002` (que exigia `test` e `e2e`) responde
  404. O bypass de admin foi **REMOVIDO em 25/11/2026**: `bypass_actors` vazio, ninguem (nem o admin do repositorio)
  faz merge sem o status `gate/local` verde no SHA do head do PR; `gh pr merge --admin` nao passa mais.
- Nao exija check que pode deixar de existir (o `CodeQL`, se o repo ficar privado): um check
  obrigatorio inexistente trava todo merge para sempre.
- **Deploy pelo Actions (desligado em 02/12/2026; era automatico desde 2026-08-03):** merge na `main` dispara
  `.github/workflows/deploy.yml`, que roda `npm ci`, `tsc --noEmit`, o build do
  frontend, **recusa se houver migration pendente**, e so entao publica. A suite
  NAO roda no deploy do merge (ja passou no PR, sobre a mesma arvore); roda no
  disparo manual (`workflow_dispatch`), o caminho de hotfix. Sem Actions, o plano B
  e `scripts/publicar.sh` (`docs/runbook-publicacao.md`). O secret `CLOUDFLARE_API_TOKEN` e **environment secret** de
  `production`, nao repository secret — assim so jobs que declaram
  `environment: production` o enxergam (conferido em 2026-10-14:
  `gh api repos/resper1965/n.360/environments/production/secrets` lista o token e
  `gh api repos/resper1965/n.360/actions/secrets` volta vazio).
- **O ambiente `production` aceita deploy so da `main`** (2026-10-08,
  `gh api repos/resper1965/n.360/environments/production/deployment-branch-policies`): uma branch
  qualquer nao consegue rodar job com o token de deploy. Consequencia para migration: o workflow
  `db-migrate.yml` so roda na `main`, onde a migration nova ainda nao existe antes do merge. Ordem
  possivel: (a) aplicar pelo terminal (`npx wrangler d1 migrations apply niso-db --remote`, depois do
  `npm run db:backup`) e so entao mergear; ou (b) mergear (o deploy recusa, de proposito, e abre
  issue), rodar *Apply DB migrations* (digitar `APLICAR`; o workflow faz o backup antes) e depois *Deploy*.
- **Actions presas por SHA** (`test/workflows-actions-sha.test.ts` reprova action solta); o
  Dependabot `github-actions` abre o PR de atualizacao com o SHA novo.
- `wrangler secret put` grava no **Worker**, nao no Actions. Sao lugares
  diferentes; o Worker nao precisa do token de deploy e nao deve carrega-lo.
