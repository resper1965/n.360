# Auditoria UX/UI, Fase B: n.privacy (base 8231825)

Método: critérios de design-critique, accessibility-review (WCAG 2.1 AA) e ux-validate aplicados à mão sobre as imagens reais (`ux/shots2/privacy/`) e sobre `resultados-v2.json`, mais leitura de código em `frontend/src/`. Persona-guia: encarregado/DPO (e consultor que opera por ele). JTBD: (1) mapear tratamentos (RoPA, RIPD, LIA); (2) atender o titular no prazo; (3) comunicar incidente à ANPD em 3 dias úteis; (4) provar a conformidade (fornecedores, evidências, treinamento).
Referência de imagens abaixo: `<tela>__<papel>__<tema>__<largura>.png`.

## Limites da evidência (leia antes)
- **Imagem "normal" do consultor está perdida.** Para o consultor, os modos `normal` e `vazio` gravam no MESMO arquivo (`ropa__consultor__escuro__1280.png` mostra o projeto vazio, apesar de `texto_inicio` do normal dizer "ATIVIDADES 4"). Usei orgadmin e padmin para ver as telas com dados. As telas com projeto vazio foram vistas pelo consultor.
- Imagens "carregando" mostram o conteúdo da tela anterior (texto_inicio de `incidente-ficha~carregando` é a lista de parceiros): o estado de carregamento NÃO foi avaliado.
- `titular`, `incidentes-privacy` e `consentimentos` são abas da mesma tela (`views/titular.js`); a aba "Pedidos do titular" e "Prazos legais" não têm imagem própria (a imagem `titular__*` mostra Consentimentos). Avaliadas por código (marcado "código").
- Fichas sem id (`terceiro`, `ripd-ficha`, `lia-ficha`, `incidente-ficha`, `ropa-atividade`, `ropa-atividade-url`) só existem como "Nenhum … aberto". A ficha real está em `*-ficha-url` (exceto RoPA modo guiado: ver PRV-ropa-atividade).
- `<input type=date>` com `mm/dd/yyyy` e "Choose File / No file chosen" vêm do locale do navegador do robô; não contam como defeito (pergunta P-3).
- Contraste: muitos "reprovados" por captura são o ponto laranja/azul da marca "." e o overlay de login oculto (2,46:1 no claro). Só os do conteúdo foram contados como achado.

## Telas cobertas
Todas as 40 do produto `privacy` ou compartilhadas e presentes em `shots2/privacy/`: painel do encarregado (`encarregado`), `titular`, `incidentes-privacy`, `consentimentos`, `ropa`, `ropa-atividade`, `ropa-atividade-url`, `dpia`, `ripd-ficha`, `ripd-ficha-url`, `lia`, `lia-ficha`, `lia-ficha-url`, `incidente-ficha`, `incidente-ficha-url`, `terceiros`, `terceiro`, `terceiro-ficha`, `avaliacoes-terceiros`, `questionarios-fornecedor`, `parceiros`, `empresas`, `sistemas`, `titulares`, `dados-titular`, `documentos-arquivo`, `referencia-juridica`, `requisitos`, `mapa-de-risco`, `gaps`, `importacao`, e as compartilhadas `governance`, `partes`, `areas`, `documentos`, `training`, `evidence`, `ai`, `politica`, `organizar-politicas`.
**Ignoradas:** nenhuma por falta de imagem. Sub-telas dentro de abas (aba Pedidos, Prazos legais, abas Criticidade/Avaliações/Segurança/Documentos/Suboperadores do fornecedor, abas Teste de Impacto/Conformidade/Armazenamento/Logs do RIPD, abas Análise/Ações/Comunicação/Post mortem/Histórico do incidente, etapas 1 a 5 da atividade RoPA) não têm imagem; só leitura parcial de código, sem achado numerado, salvo indicado.

---

## A. Transversais da área

**PRV-TRV-01 (alta, P0 de celular) Menu em trilha de 72 px e conteúdo cortado a 375 px.** Evidência: `ropa__padmin__claro__375.png` (cartões e tabela cortados à esquerda sob a trilha), `titular__padmin__escuro__375.png`, `incidentes-privacy__padmin__claro__375.png` (colunas Protocolo e Incidente invisíveis); achado automático: itens `div#nav-*` 71x28 px, `button#toggle-sidebar` 24x24 px, `texto_cortado` 12 elementos por captura; código `style.css:2333-2338` (`body{padding-left:var(--side-w-rail)}`, `.sidebar` fixo) com `body{overflow:hidden;height:100vh}` em `style.css:189`. O conteúdo não rola dentro de um contêiner próprio. Correção: no breakpoint ≤640 px, menu como gaveta com botão de abrir de 44x44 px no cabeçalho e conteúdo com `min-width:0; overflow-x:auto` por tabela (`.table-wrap`); conferir por que o conteúdo começa sob a trilha. Esforço M.

**PRV-TRV-02 (alta) 401 em `/requisitos*` expulsa cliente, leitor e técnico para o login.** Evidência: `referencia-juridica__cliente__escuro__1280.png` e `__claro__` (a imagem é a tela de login); achado: `requisicoes_com_falha` 401 em `/api/v1/requisitos?fonte=lgpd`, `/requisitos/gdpr-bases`, `/requisitos/fontes` para cliente, leitor, técnico (e orgadmin a 375); código `frontend/src/api.js:99` (`401 → sessaoTerminada`). O item "Referência jurídica" e "Requisitos" aparece no menu desses papéis (inventário: `cliente`, `leitor`, `tecnico`), mas a rota `src/routes/requisitos.ts:30-35` responde 401. Efeito: um clique no menu derruba a sessão. Correção: liberar GET de `requisitos` para esses papéis na lista de rotas permitidas (`src/routes/auth.ts`, allow-list de `org_user`) OU esconder o item para eles; e em `api.js` não tratar 401 de recurso como fim de sessão sem checar `/auth/me`. Esforço P a M. (A causa exata do 401, não 403, não foi confirmada: ver P-1.)

**PRV-TRV-03 (alta) Números do menu contradizem os das abas.** Evidência: `incidentes-privacy__padmin__escuro__1280.png` (menu "Incidentes 4", aba "Incidentes (3 · 1 atrasado)"), mesma imagem "Solicitações 1" contra "Pedidos do titular (4 · 1 atrasado)"; `ropa__orgadmin__escuro__1280.png` (Painel 4, Fornecedores 2). Código `views/titular.js:88-91` (contagem da aba) contra os selos do menu (`selos-menu.js`). O DPO não sabe se são 3 ou 4 incidentes. Correção: um só critério (total a tratar) com tooltip/`aria-label` "4 a tratar, 1 atrasado" e a mesma frase na aba; ou mostrar só o atrasado no selo. Esforço P.

**PRV-TRV-04 (média) Contador órfão sem rótulo.** Evidência: número solto "4" ao lado dos filtros (`ropa__orgadmin__escuro__1280.png`), "3" sobre a tabela de incidentes (`incidentes-privacy__padmin__escuro__1280.png`), "2" no RIPD (`dpia__orgadmin__escuro__1280.png`), "3" em Fornecedores (`terceiros__padmin__claro__1280.png`), "0" na lista vazia de atividades (`ropa__consultor__escuro__1280.png`). Correção: "4 atividades" (texto) com `aria-live="polite"`, e não renderizar quando a lista está vazia. Esforço P.

**PRV-TRV-05 (média) Anel de foco do menu cortado em duas linhas.** Evidência: `ropa__orgadmin__escuro__1280.png` (traço azul acima e abaixo de "Consentimentos"), `terceiros__padmin__claro__1280.png` ("Áreas"), `dpia__orgadmin__escuro__1280.png`. O outline de 2 px é cortado nas laterais pelo contêiner do menu e parece uma régua solta, que se confunde com o marcador de item ativo (barra à esquerda). Código `style.css:~1322` (`:focus-visible` com `outline-offset:2px`) contra `.sidebar{overflow}`; no escuro `razao_min` 6,5:1 (anel-v2.json) e no claro 2,7:1 em `login-email` (anel de cinza). Correção: `outline-offset:-2px` nos itens do menu e anel integral; no campo claro usar `--focus` e não o cinza da borda. Esforço P.

**PRV-TRV-06 (média) Alvos de toque e de clique pequenos.** Evidência: checkbox 13x13 (`input#cat-inativos` em `titulares`/`dados-titular`, 12 `input#qf-usar-fp-*` em `questionarios-fornecedor`), `summary` de 15 px de altura ("Ver como tabela", "Calculado às 19:45…" em `encarregado__padmin__escuro__1280.png`), botão-link 127x20 na tabela de consentimentos ("Cadastro de clientes"), itens do menu 28 px (compacto, `style.css:1737`). WCAG 2.1 AA não fixa tamanho (2.5.5 é AAA; WCAG 2.2 2.5.8 pede 24 px); a meta do produto é 44 px a 375 px. Correção: `label` clicável com área mínima de 24 px no desktop e 44 px no celular. Esforço P.

**PRV-TRV-07 (média) Estrutura de títulos.** Achado: duas `h1` em todas as telas (o `h1` do overlay de login fica no DOM) e saltos h1→h3 nos estados vazios (`renderEmptyState` emite `<h3>`, `ui.js:380`; `renderErrorState` também, `ui.js:399`) em `sistemas`, `titulares`, `dados-titular`, `mapa-de-risco`, `lia`, `gaps`, `importacao`, `avaliacoes-terceiros` ("Vencidas (1)"), `ripd-ficha-url` ("Assinaturas do RIPD"). Leitor de tela navega por títulos: o programa fica sem estrutura. Correção: `inert`/`hidden` no overlay de login depois do login; `<h2>` nos estados. Esforço P.

**PRV-TRV-08 (média) Console com 403 desnecessário nas fichas.** Achado: `GET /api/v1/assessments` 403 em `terceiro-ficha`, `ripd-ficha-url`, `lia-ficha-url`, `incidente-ficha-url`, `ropa-atividade-url` (papéis sem acesso ao n.iso). O produto n.privacy chama API do n.iso. Correção: só chamar se o papel/módulo permitir (`produto.js`). Esforço P.

**PRV-TRV-09 (média) Enumeração em inglês no RIPD.** Evidência: `dpia__orgadmin__escuro__1280.png` (coluna Risco residual: "Medium", "Low"); código `views/privacy.js:437` (`escapeHTML(dp.residual_risk_level || '—')`) enquanto `mapa-de-risco.js:18` já tem `NIVEIS`. Correção: `NIVEIS[dp.residual_risk_level]`. Esforço P (quick win).

**PRV-TRV-10 (baixa) Contraste da marca no tema claro.** Achado: o ponto "." (#00ADE8) a 2,46:1 sobre #F8FAFC em `span#sidebar-logo-mark`, `h3 > span.pn-ponto` (painel). Logotipo é isento, mas `pn-ponto` é decoração em título. Esforço P.

**PRV-TRV-11 (média) Datas e prazos sem a data-limite na lista.** Ver PRV-incidentes-privacy-02 (aplica-se também a pedidos).

## B. Por tela

### `encarregado` (Painel do encarregado) — imagem: `encarregado__padmin__escuro__1280.png`; orgadmin cai na mesma tela com layout quebrado
**Primeira impressão (2 s):** "O que está atrasado?" responde em 1 s: faixa vermelha "1 pedido do titular atrasado" e o botão primário "Responder os pedidos". É a melhor tela da área.
**Problemas**
- **PRV-encarregado-01 (alta) Orgadmin vê o painel cortado.** `encarregado__orgadmin__escuro__1280.png`: conteúdo deslocado para trás do menu ("plo" em vez de "Cliente Exemplo", "eram a sua decisão", gráfico sem início). Achado `layout.texto_cortado` em `h2#pn-saude-t` (scrollW 258, clientW 1). Correção: conferir `.pn-*` com `min-width:0`/margem negativa; testar orgadmin. Esforço M.
- **PRV-encarregado-02 (média) "Mapa de risco" e "Pedidos recebidos" ocupam espaço sem acionar.** Evidência: cartão "Mapa de risco: Nenhum risco registrado" sem botão. Correção: botão "Registrar o primeiro risco" que leva a Atividades. Esforço P.
- **PRV-encarregado-03 (média) 18 alvos pequenos e dependência de cor/forma.** Achado alvos: `svg.pn-lt-trk` 292x22 e `svg.pn-cob-b` 59x10 (são gráficos informativos com `aria-label`, ok) e `summary` 15 px. Barras de cobertura sem rótulo numérico visível além de "1 de 3". Correção: ok no gráfico; aumentar `summary`. Esforço P.
- **PRV-encarregado-04 (média) "Próximo: Encarregado e canal [Abrir]" repete a ação.** Evidência: "Nenhum encarregado indicado" (Exigido) aparece em "Nesta semana" e de novo na Trilha 2 ("Registrar o canal"). O art. 41 é obrigação básica, mas está na faixa "semana", abaixo de pedidos atrasados. Pergunta P-4.
- **PRV-encarregado-05 (baixa) Texto de apoio longo.** Ex.: "Canal sem página de divulgação ou nunca conferido…" 5 linhas, no meio da lista. Resumir e mandar o resto para a ação.
**Funciona:** ordenação Atrasado/Nesta semana/Para planejar, verbo na ação ("Responder", "Comunicar"), "Calculado às 19:45", tabela alternativa nos gráficos ("Ver como tabela"), cartão "Cobertura do programa" com escala comum. Estado de erro (`encarregado~erro`) mantém o conteúdo (`status ok`): bom.
**Perguntas:** P-4, P-5.

### `titular` (aba Pedidos do titular) — código `views/titular.js:88-145`; imagem só da aba Consentimentos
**Primeira impressão:** abas com contagem e "atrasado" em texto vermelho: correto.
- **PRV-titular-01 (alta) Falta a data-limite e o "quantos dias" na lista de pedidos.** Código `titular.js:25` mostra só selo (`No prazo`, `Vence hoje`, `Atrasado`). O JTBD "atender no prazo" exige "vence em 3 dias" / "venceu há 2 dias". Correção: coluna "Prazo" com data e delta ("em 3 dias", "há 2 dias"). Esforço P.
- **PRV-titular-02 (média) Registro do pedido exige o titular real?** (verificar pelo servidor) O campo "referência do titular" é pseudônimo: bom (`consentimentos`), mas o pedido precisa de canal de identificação; ver P-6.
- **PRV-titular-03 (média) Botão-link na tabela com 20 px de altura** ("Cadastro de clientes", `titular__padmin__escuro__1280.png`); ver PRV-TRV-06.
- **PRV-titular-04 (baixa) Abas sem `aria-selected`/`tabpanel` confirmados.** Não foi lido o marcado; conferir `role="tablist"`. Esforço P.
**Funciona:** ação única no cabeçalho conforme a aba ("+ Registrar consentimento"), "Responder primeiro" quando há atrasado (`titular.js:121-124`).

### `incidentes-privacy` (aba Incidentes) — `incidentes-privacy__padmin__escuro__1280.png`, `~modal`
**Primeira impressão:** tabela limpa, chips de prazo claros. Aviso amarelo no topo compete com a tabela.
- **PRV-incidentes-privacy-01 (alta) Aviso "Prazos legais não cadastrados: novos incidentes ficarão sem prazo" convive com incidentes que mostram "No prazo" e "Atrasado".** A mensagem é sobre o futuro, mas parece contradizer a tabela; o texto manda "Fale com o administrador" sem canal e o link "Ver prazos legais" está à direita, pequeno. Correção: "Cadastre os prazos antes do próximo incidente" com botão primário para quem pode e texto sem ação para quem não pode. Esforço P.
- **PRV-incidentes-privacy-02 (alta) A lista não mostra a data-limite da ANPD e do titular** (só chips). Em um incidente o relógio é 3 dias úteis: precisa "ANPD até 23/11 (há 7 dias)". Correção: coluna "Prazo ANPD" com data e delta; ordenar por prazo. Esforço P.
- **PRV-incidentes-privacy-03 (média) Risco "Não avaliado" no incidente em curso não é sinalizado na lista**, embora o painel o peça ("1 incidente sem avaliação de risco"). Chip âmbar "Avaliar risco". Esforço P.
- **PRV-incidentes-privacy-04 (média) Modal "Registrar incidente" pede só título, descrição e duas datas** (`incidentes-privacy~modal__consultor__escuro__1280.png`): sem tipo, severidade, titulares estimados, dados envolvidos; o registro pede depois em "Editar registro". Em uma crise, abrir já com "Ciência em = agora" e botão "Registrar e abrir". Esforço P.
- **PRV-incidentes-privacy-05 (baixa) Modal:** rótulo "Título" encosta no título do diálogo (sem espaço), botão "Fechar" na linha do título (`~modal` imagens, também em consentimento). Esforço P.
**Funciona:** a tabela diz o status (Aberto/Avaliado/Encerrado), "Não exigida" para incidente sem risco, protocolo estável INC-AAAA-NNN.

### `incidente-ficha` e `incidente-ficha-url` — `incidente-ficha-url__consultor__escuro__1280.png`
**Primeira impressão:** faixa vermelha "Comunicação à ANPD atrasada: o prazo era 23/11." Forte e certa.
- **PRV-incidente-ficha-01 (alta) A faixa de atraso não traz ação.** Falta botão "Registrar comunicação à ANPD" (leva à aba Comunicação). Código `titular.js:565`. Esforço P.
- **PRV-incidente-ficha-02 (média) Aba Registro é uma lista de 13 linhas "rótulo: valor" em negrito sem grade, com "não informado" repetido** (Origem, Comprometimento, Fim, Áreas, Critérios do risco). Correção: grupos (Quando / O que foi / Quem foi afetado) com `<dl>`, e os "não informado" obrigatórios com marcador "preencher". Esforço M.
- **PRV-incidente-ficha-03 (média) Evidência: `<input type=file>` nativo cru (em inglês "Choose File")** em linha de 40 px, sem arrastar nem lista. Esforço P.
- **PRV-incidente-ficha-04 (média) Campo sem rótulo:** `textarea#in-aval` (placeholder "Justificativa") sem `<label>` (achado `campos_sem_label`). Esforço P.
- **PRV-incidente-ficha-05 (baixa) Data "o prazo era 23/11" sem ano** e sem "dias úteis"/"corridos". Ver P-2.
**Funciona:** abas na ordem do ciclo (Registro, Análise, Ações, Comunicação, Post mortem, Histórico), "Baixar em Word", chips de prazo no corpo.
(`incidente-ficha` sem id: "Nenhum incidente aberto" + voltar: ok; h3 sem h2 (PRV-TRV-07).)

### `consentimentos` — `titular__padmin__escuro__1280.png`, `consentimentos__consultor__escuro__1280.png` (vazio), `titular~modal__consultor__escuro__1280.png`
**Primeira impressão:** a melhor lista da área: 4 métricas com frase ("Vigentes sem canal: todos com o canal registrado").
- **PRV-consentimentos-01 (média) Filtro em abas-botão (Todos/Vigentes/Revogados) sem `aria-pressed` visível** e foco do primeiro botão como "ativo" (cor de foco). Correção: `aria-pressed`. Esforço P.
- **PRV-consentimentos-02 (baixa) Modal "Registrar consentimento": Finalidade e Canal são texto livre** (sem lista de finalidades do RoPA). Pergunta P-7.
- **PRV-consentimentos-03 (média) Vazio com três ações no mesmo peso** ("Registrar", "Ver os tratamentos", "Importar o histórico"): ok, mas as duas últimas são links azuis de 12 px. Esforço P.
**Funciona:** explica pseudônimo; revogar não apaga; texto de vazio ensina.

### `ropa` (Atividades) — `ropa__orgadmin__escuro__1280.png`, `ropa__consultor__escuro__1280.png` (vazio), `ropa~modal`
**Primeira impressão:** cinco cartões grandes de métrica antes da lista; a lista (o trabalho) começa em 40% da altura.
- **PRV-ropa-01 (média) Cartões de métrica ocupam ~260 px e o 5º ("Legítimo interesse sem LIA: 0") ocupa linha inteira.** Em 1280x800 a primeira atividade fica perto da dobra. Correção: faixa única de 5 chips, ou 2x3 compacto. Esforço P.
- **PRV-ropa-02 (média) Coluna Área "—" em todas as linhas e Situação "Rascunho" para todas** (4 de 4) sem "o que falta". A lista não diz qual etapa (1 a 5) está pendente. Correção: coluna "Etapa/Falta" ("falta base legal"). Esforço M.
- **PRV-ropa-03 (média) "Mais ações" esconde Importar planilha/Exportar** (cabeçalho). No vazio a ação "Importar planilha" aparece; com dados, não. Esforço P.
- **PRV-ropa-04 (média) Contador órfão** (PRV-TRV-04) e cartão "Com transferência internacional: 1 / 1 sem salvaguarda" em laranja sem clique. Os cartões deveriam filtrar a lista. Esforço P.
- Item de menu "Atividades": rotulado "Tratamentos (RoPA)" no inventário, "Atividades" no menu, "Atividades de tratamento" no texto; a ficha diz "Voltar aos tratamentos". Pergunta P-8 (vocabulário).
**Funciona:** vazio explica o art. 37 e oferece criar/importar; filtros rotulados; erro mantém "Nada foi apagado".

### `ropa-atividade` e `ropa-atividade-url` (modo guiado, trilha de 5 etapas) — `ropa-atividade-url__consultor__escuro__1280.png`
- **PRV-ropa-atividade-01 (alta, evidência incompleta) A ficha "modo guiado" abre vazia ("Nenhuma atividade aberta") mesmo pela URL.** Pode ser falha da captura (id não passado); o estado de atividade real (5 etapas, trilha, "próximo passo") NÃO foi visto. Não foi possível avaliar a tela central do RoPA. Pedir recaptura com id real (P-9). Código para a leitura: `style.css:1675-1720` (`.at-trilha` 5 colunas, `grid` 1 coluna ≤900 px), `views/…/atividade/*`.
- **PRV-ropa-atividade-02 (baixa) Estado vazio sem lista:** "Abra uma atividade pela lista" e um botão; poderia listar as últimas. Esforço P.
**Funciona (código):** estado de cada etapa em texto, não só cor (`.at-etapa[data-estado]`), próximo passo como única ação primária.

### `dpia` (RIPD, lista) — `dpia__orgadmin__escuro__1280.png`
- **PRV-dpia-01 (média) "Medium/Low"** (PRV-TRV-09).
- **PRV-dpia-02 (média) Ações "Abrir / PDF / Word" empilhadas em 3 linhas** de ~26 px cada, links de 12 px. Correção: "Abrir" como botão e "Exportar ▾". Esforço P.
- **PRV-dpia-03 (baixa) "Programa jovem aprendizado: Sistema 'Cadastro de menores', Titulares N/A, Categorias N/A" como Aprovado.** RIPD de menores aprovado sem titulares nem categorias: ou dado de teste ou falta de validação de completude antes de aprovar. Pergunta P-10.
**Funciona:** cartões de status, busca, "Exportar CSV".

### `ripd-ficha` e `ripd-ficha-url` — `ripd-ficha-url__consultor__escuro__1280.png` (altura 2199 px)
**Primeira impressão:** formulário longo de coluna única, 12 campos na aba Dados, sem destaque do que é obrigatório.
- **PRV-ripd-ficha-01 (alta) Falta indicação de conclusão e do que falta para pedir aprovação.** Campos vazios (Risco por categoria, Necessidade e proporcionalidade, Medidas técnicas, Recomendações) iguais aos preenchidos; o botão "Pedir aprovação" fica abaixo das assinaturas, sem dizer o que bloqueia. Correção: barra "7 de 12 campos; faltam 4 para pedir aprovação" e `required` visível. Esforço M.
- **PRV-ripd-ficha-02 (média) Ações destrutivas e primárias lado a lado:** "Salvar" e "Excluir" (vermelho) a 8 px; Exportar RIPD (PDF) e Baixar Word no fim da página rolável. Excluir deveria pedir confirmação com nome. Esforço P.
- **PRV-ripd-ficha-03 (média) "Situação" editável como select (Rascunho/…) ao lado das assinaturas.** Duas formas de aprovar (select e assinatura) são ambíguas: texto diz "uma assinatura aprova". Esforço M, pergunta P-11.
- **PRV-ripd-ficha-04 (média) Campos de 2 linhas com resize e sem contador; "Tipos de titulares", "Categorias" texto livre** em vez de seleção dos titulares/dados cadastrados em `titulares`/`dados-titular`. Esforço G.
- **PRV-ripd-ficha-05 (baixa) 403 em `/assessments`** (PRV-TRV-08) e `h3` "Assinaturas do RIPD" sem h2.
**Funciona:** vínculo com a atividade ("Atividade: Prontuário…"), exportar PDF e Word, abas por assunto (Dados, Teste de Impacto, Conformidade, Armazenamento, Logs).

### `lia`, `lia-ficha`, `lia-ficha-url`
- **PRV-lia-01 (média) Vazio explica "exigida nas atividades com base no legítimo interesse; feita na aba Base Jurídica"** mas sem link para a atividade (texto só). `lia__consultor__escuro__1280.png` (vazio). Correção: botão "Ver atividades com legítimo interesse". Esforço P.
- **PRV-lia-ficha-01 (média) `lia-ficha-url` mostra "LIA não encontrada: a atividade pode ter sido excluída ou não pede mais a LIA"** no projeto completo (texto_inicio). Não há LIA no seed: não foi possível avaliar o formulário da LIA. Pergunta P-9.
**Funciona:** estado vazio com motivo legal.

### `terceiros` (Fornecedores) e `terceiro-ficha` — `terceiros__padmin__claro__1280.png`, `terceiro-ficha__padmin__escuro__1280.png`
- **PRV-terceiros-01 (alta) Tabela com 11 colunas** (Fornecedor, CNPJ, Criticidade, Tipo, Avaliação, Vale até, Data de envio, % do questionário, DPA, Situação do TPRM, Atividades, Ações) e "—" em 4 delas para os 3 fornecedores; cabeçalhos quebrados em 3 linhas ("DATA DE ENVIO"). Correção: reduzir para Fornecedor, Criticidade, Avaliação (selo + vale até), O que falta, Ação; o resto no detalhe. Esforço M.
- **PRV-terceiros-02 (média) Contradição de estado:** "Vigente" (verde) convive com "Falta: Criticidade, DPA" e Criticidade "Não avaliada" em fornecedor de tipo "Crítico" (também em `terceiro-ficha`). O selo verde passa segurança que o TPRM nega. Correção: selo único composto ("Vigente, incompleto"). Esforço P.
- **PRV-terceiros-03 (média) Aviso "1 fornecedor com avaliação vencida" sem ação nem filtro** (texto vermelho solto acima dos filtros, colado ao rótulo "Buscar"). Correção: link "Ver vencidas" que aplica o filtro. Esforço P.
- **PRV-terceiro-ficha-01 (média) "Nenhum responsável definido" com select já preenchido em "Ana Souza (DPO)"** (primeira opção): risco de atribuir sem querer; use "Escolher…" vazio. Esforço P.
- **PRV-terceiro-ficha-02 (baixa) Sete abas** (Cadastro…Suboperadores) com "Cadastro" tendo três formulários empilhados e links de 12 px ("Editar nome, e-mail e CNPJ", "Adicionar responsável"). Esforço M.
- 4 alvos <24: ok. `terceiro` (sem id): vazio simples.
**Funciona:** "Situação do TPRM: Falta: …" diz o que falta; selo Vencida em vermelho com texto.

### `avaliacoes-terceiros`, `questionarios-fornecedor`
- **PRV-avaliacoes-terceiros-01 (média) Lista "Vencidas (1)" abre com h3 e coluna "Dias" sem unidade** (texto_inicio). Esforço P. Imagem consultada só por texto: `avaliacoes-terceiros__consultor__escuro__1280.png`, não aberta em detalhe.
- **PRV-questionarios-fornecedor-01 (média) 12 checkboxes de 13x13 px** `input#qf-usar-fp-*` (achado, 12 de 55 alvos <24); rótulo nativo sem área clicável. Esforço P.
- **PRV-questionarios-fornecedor-02 (baixa) Texto de abertura "O tipo do fornecedor escolhe o questionário. As perguntas do modelo vêm da consultoria e mudam para todos os clientes…"** é aviso para a consultoria exibido ao cliente também (conferir papel). Pergunta P-12.
Vazio (`avaliacoes-terceiros`): "Nenhum fornecedor para avaliar. O tipo define o método…": bom.

### `parceiros`, `partes`, `empresas`, `areas`, `sistemas`, `titulares`, `dados-titular`, `documentos-arquivo`
Cadastros de base. Vazios com explicação e origem do dado ("também nascem pelo '+' dentro da atividade").
- **PRV-cadastros-01 (média) Vazio sem botão de criação em `sistemas`, `titulares`, `dados-titular`, `areas`:** o texto manda criar "pelo + dentro da atividade", mas não há "Cadastrar" na tela (texto_inicio, imagens `sistemas__consultor__escuro__1280.png` vazio). Quem monta o inventário por cadastro prévio fica sem rota. Esforço P.
- **PRV-cadastros-02 (baixa) `empresas`: uma linha com CNPJ e Cidade "—" e ação "Ver/Editar"**: oferecer "Completar o cadastro". Esforço P.
- **PRV-cadastros-03 (baixa) `partes` (Pessoas e parceiros): "Ana Souza (DPO)" mistura papel no nome.** Pergunta P-5.
- `titulares`/`dados-titular`: checkbox "Mostrar inativos" 13 px (PRV-TRV-06).
**Funciona:** vocabulário LGPD correto, busca e filtros rotulados.

### `referencia-juridica`, `requisitos` — `referencia-juridica__padmin__escuro__1280.png`
- **PRV-referencia-juridica-01 (alta)** 401 para cliente/leitor/técnico: PRV-TRV-02.
- **PRV-referencia-juridica-02 (média) Admin vê "Catálogo ainda não carregado… em Cobertura da LGPD" com botão "Validar mapeamentos propostos" ativo** sobre catálogo vazio, e sem link. Correção: link para a Cobertura e esconder o botão sem catálogo. Esforço P.
- **PRV-requisitos-01 (média) `requisitos` mostra "Fonte ONS RO-CB.BR.01 (25)" (n.ot) dentro do n.privacy** com "REFERÊNCIA / TÍTULO / PAPEL / AÇÕES". O norte do DPO é LGPD (art. 7 e 11). Pergunta P-13.
- Rótulo "Buscar" colado à aba (sem espaço), `referencia-juridica` 1280.
**Funciona (código):** `<caption class="sr-only">`, `th scope`, busca sem refazer chamada, "Validado juridicamente" em texto.

### `mapa-de-risco`, `gaps`, `importacao`
- **PRV-mapa-de-risco-01 (média) Vazio "Registre os riscos de cada atividade nas Ligações do tratamento, na tela de Tr…"** (texto cortado na análise, e mostra nome de aba antiga "Ligações do tratamento"); sem link. Esforço P.
- **PRV-gaps-01 (baixa) Vazio com "Abrir os tratamentos"** (bom) mas o menu diz "Atividades" (P-8).
- **PRV-importacao-01 (média) Fluxo em etapas (Recebendo arquivos, Reconciliação, Arquivos, Enviar, Processar)** no modo normal mostra tudo de uma vez: "Nenhum arquivo enviado ainda" e botões de etapa 2 e 3 visíveis. Esforço M. (modal `importacao~modal` = `sem_modal`.)
- `mapa-de-risco~erro`: título "Não foi possível montar o mapa de risco / Tente de novo em instantes." sem o "Nada foi apagado" das outras telas e sem botão (texto_inicio). **PRV-mapa-de-risco-02 (baixa)**: padronizar com `renderErrorState` (`ui.js:399`).

### `governance` (Papéis e comitê), `documentos` (Políticas e normas), `organizar-politicas`, `politica`, `training`, `evidence`, `ai`
- **PRV-governance-01 (média) Para cliente/leitor sem projeto: "Sem projeto ativo. Selecione um projeto" e h1→h3** (texto_inicio das capturas `cliente`). Para o papel cliente o projeto deveria estar aberto (AGENTS.md: "o cliente vê o projeto dele já aberto"); em n.privacy o estado vazio aparece em `governance`, `politica`. Esforço M, pergunta P-14.
- **PRV-documentos-01 (alta?) "0 de 145 controles aplicáveis cobertos por política vigente; 145 sem política vigente" em um projeto n.privacy.** O número 145 vem do n.iso (controles ISO 27001), não de LGPD; o mesmo texto em `organizar-politicas`. No projeto vazio é "0 de 93". Um DPO lê 145 controles não-LGPD como "falta tudo". Classifico **média**: separar a régua por módulo. Esforço M, pergunta P-15.
- **PRV-training-01 (média) "COBERTURA DE TREINAMENTO 33.3% Meta ISO 27001" dentro do n.privacy**: meta ISO em produto LGPD; "Treinamento" não tem meta de privacidade. Mesmo padrão em `evidence` ("REVISADAS (LÍDER SGSI)", "ASSINADAS CEO"). Vocabulário de ISO no módulo LGPD. Esforço M.
- **PRV-organizar-politicas-01 (baixa) Só a equipe da consultoria organiza** (texto "Só a equipe da consultoria organiza polí…") com h3; cliente vê tela de recusa em vez de não ver o item. Esforço P.
- **PRV-ai-01 (baixa) Assistente: 1 texto cortado em 1280 (achado `texto_cortado` 1)**; sugestões iniciais "Qual base legal cabe para este tratamento?" boas. Esforço P.
- **PRV-politica-01 (baixa) "Sem projeto ativo"** para papéis sem projeto: ok mas sem botão em foco.
**Funciona:** `training` e `evidence` têm erro e vazio padrão.

---

## C. Perguntas de produto (não são defeitos comprovados)
- P-1. Por que `/requisitos*` responde 401 e não 403 ao cliente? Intencional (catálogo só para a equipe)? Se sim, o menu não deveria mostrar o item.
- P-2. O prazo ANPD do incidente é em dias úteis (calendário de São Paulo, `parametros-legais.ts:69`) ou corridos? A ficha mostra "o prazo era 23/11" para ciência em 20/11 (sexta, feriado nacional de 20/11): confirmar a unidade cadastrada e o feriado.
- P-3. Para o encarregado brasileiro, forçar `dd/mm/aaaa` e textos de arquivo em português (`lang="pt-BR"` ajuda; o seletor de arquivo nativo continua em inglês no navegador do usuário).
- P-4. Indicar o encarregado (art. 41) é "Exigido, nesta semana" ou deveria ser o 1º passo antes dos pedidos atrasados?
- P-5. "Ana Souza (DPO)" e "Pessoa/Parceiro" em Pessoas e parceiros: o papel de DPO deveria ser campo próprio?
- P-6. Um pedido do titular precisa de verificação de identidade registrada (prazo só corre depois)?
- P-7. Finalidade do consentimento deveria vir da lista do RoPA?
- P-8. Uma só palavra para "atividade de tratamento": Atividades, Tratamentos (RoPA), Atividade de tratamento.
- P-9. Recapturar RoPA guiado e LIA com id real; sem isso a tela mais importante do JTBD 1 não foi avaliada.
- P-10. RIPD pode ser aprovado com Titulares e Categorias "N/A"?
- P-11. "Situação" no RIPD: o select e as assinaturas são duas vias de aprovar?
- P-12. `questionarios-fornecedor`: o aviso "mudam para todos os clientes" é visível ao cliente?
- P-13. `requisitos` mostra ONS RO-CB.BR.01: pertence ao n.privacy?
- P-14. Cliente sem projeto ativo em `governance`/`politica`: caso real ou artefato da captura?
- P-15. A régua "145 controles" de Políticas deve existir no n.privacy?
- P-16. Telemetria a instrumentar (ux-validate): tempo do pedido do titular do registro à resposta; % pedidos respondidos no prazo; tempo entre ciência e comunicação ANPD; % atividades RoPA com as 5 etapas; abandono do formulário de RIPD (campo em que parou); cliques no selo do menu; ocorrência de 401 por papel.

## D. Lacunas da jornada (ux-validate)
1. Mapear (RoPA): sem a ficha guiada avaliada; a lista não mostra a etapa pendente. 2. Titular: sem data-limite visível na lista (PRV-titular-01). 3. Incidente: relógio e ação "comunicar" fora da lista e da faixa (PRV-incidentes-privacy-02, PRV-incidente-ficha-01). 4. Prova: números de cobertura misturam ISO e LGPD (PRV-documentos-01). 5. Cliente (papel restrito): menu leva a sessão encerrada (PRV-TRV-02); leitor sem projeto aberto (P-14). 6. Mobile: inutilizável para triagem de incidente em campo (PRV-TRV-01).

## E. Top 15
1. PRV-TRV-02 (alta) 401 derruba cliente/leitor/técnico em Referência jurídica e Requisitos.
2. PRV-TRV-01 (alta) 375 px: trilha de ícones e conteúdo cortado.
3. PRV-incidentes-privacy-02 (alta) lista de incidentes sem data-limite.
4. PRV-incidente-ficha-01 (alta) faixa de atraso sem ação "Registrar comunicação".
5. PRV-titular-01 (alta) lista de pedidos sem data-limite e delta.
6. PRV-TRV-03 (alta) selo do menu contradiz as abas.
7. PRV-ripd-ficha-01 (alta) formulário sem progresso nem bloqueio explícito.
8. PRV-encarregado-01 (alta) painel do orgadmin cortado.
9. PRV-terceiros-01 (alta) tabela de 11 colunas com muitos "—".
10. PRV-ropa-atividade-01 (alta, evidência incompleta) ficha guiada não avaliada.
11. PRV-incidentes-privacy-01 (alta) aviso de prazos contraditório.
12. PRV-TRV-09 (média) "Medium/Low" no RIPD.
13. PRV-terceiros-02 (média) "Vigente" com "Falta: …".
14. PRV-TRV-07 (média) 2 h1 e saltos h1→h3.
15. PRV-documentos-01 (média) 145 controles ISO no módulo LGPD.

## F. Quick wins (<1 h)
- `frontend/src/views/privacy.js:437`: `escapeHTML(NIVEIS[dp.residual_risk_level] || dp.residual_risk_level || '—')` (importar `NIVEIS` de `mapa-de-risco.js:18`): corrige PRV-TRV-09.
- `frontend/src/ui.js:380` e `:399`: `<h3>` → `<h2>` nos estados vazio e de erro (PRV-TRV-07).
- `frontend/src/views/titular.js:565`: acrescentar botão "Registrar comunicação" na faixa (PRV-incidente-ficha-01).
- `frontend/src/views/titular.js:25`/linha da tabela de pedidos e incidentes: acrescentar data e delta ("há 7 dias") ao selo (PRV-titular-01, PRV-incidentes-privacy-02).
- `frontend/src/views/titular.js:88-91`: rótulo da aba e `aria-label` do selo do menu com o mesmo critério (PRV-TRV-03).
- Contador órfão: renderizar "N atividades/incidentes/RIPDs" em `privacy.js` (listas ropa, dpia, terceiros) e `titular.js` (PRV-TRV-04).
- `frontend/src/views/referencia-juridica.js:~56`: no vazio do admin, link para "Cobertura da LGPD" e esconder "Validar mapeamentos" sem catálogo (PRV-referencia-juridica-02).
- `frontend/src/views/terceiros.js` (ficha, select de responsável): primeira opção "Escolher pessoa…" vazia (PRV-terceiro-ficha-01).
- `frontend/src/style.css:1322-1326` e itens do menu (`.sidebar-nav`, linha 319): `outline-offset:-2px` para o anel completo (PRV-TRV-05).
- `frontend/src/views/questionarios-fornecedor.js`: `label` com `padding` ao redor dos checkboxes (PRV-questionarios-fornecedor-01).

## G. Contagem por severidade (IDs numerados `PRV-…`)
Crítica 0 · Alta 12 (TRV-01, TRV-02, TRV-03, encarregado-01, titular-01, incidentes-privacy-01, incidentes-privacy-02, incidente-ficha-01, ripd-ficha-01, terceiros-01, ropa-atividade-01, referencia-juridica-01 que é a TRV-02 repetida) · Média ~36 · Baixa ~17. (Contagem aproximada; PRV-documentos-01 foi rebaixado para média por escolha.) Nenhum achado "crítico": nenhuma perda de dado nem bloqueio total comprovado, exceto a expulsão do login (TRV-02), mantida como alta por afetar três papéis e não perder dados.
