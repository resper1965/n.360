# Auditoria UX/UI, Fase B: n.ot (base 8231825, tema v2)

Método: imagens da Fase A (`ux/shots2/ot/`, 751 PNG), achados automáticos (`resultados-v2.json`, 593 capturas ot normais), leitura de `frontend/src/views/ot*.js`, `ui.js`, `style.css`, `painel.js`. Critérios de design-critique, accessibility-review (WCAG 2.1 AA) e ux-validate aplicados à mão (não invoquei as skills). Somente leitura.

Legenda de evidência: IMG = arquivo em `shots2/ot/` (sufixo `__papel__tema__largura`); AUTO = achado automático; COD = arquivo:linha. Esforço P (<2 h), M (meio dia a 2 dias), G (>2 dias).

## 0. Limites da evidência (leia antes)

- Capturas com papel cliente e leitor das telas do n.ot, e várias de orgadmin em 375 e consultor em 375 nas abas do site, caíram na tela de login ou ficaram em branco (AUTO: h1=2, 9 alvos, `vazio`). Não consigo dizer se é defeito do produto (deep link sem sessão/projeto) ou do robô. Tratei como pergunta de verificação (OT-GER-07), não como defeito provado, salvo onde há outra evidência.
- O menu do leitor (Painel, Assessment, Relatórios) não foi capturado com dados. Auditado só por código (`ot.js:85`).
- Dados de seed: o nome dos sites contém a fase, ex. "SE Leste (Operação)", "SE Sul (Implantação 3: revisar)". Não critico isso; é artefato do seed.
- Contraste de texto: nenhum reprovado no conteúdo do n.ot em ambos os temas (AUTO contraste; só a marca "." accent no logo e no login, 2,46 a 2,58:1, fora do n.ot). Não abro item de contraste de texto.

## 1. Telas cobertas e ignoradas

Cobertas (31 do inventário + estados): Painel (normal, vazio "Projeto Vazio", carregando, erro, projeto só n.ot), Sites (+modal Novo site, vazio, erro), Site: cabeçalho e abas Implantação (1 Cadastrar, 2 Levantar, 3 Revisar, 4 Aprovar a base), Obra (s7), Operação (Desvios, Saúde da coleta, Inventário, Mudanças, Revalidação), Desvios (+modal Criar ação corretiva, erro), desvio por link, Assessment, Relatórios, Sites em implantação, Acessos de técnicos, Sondas, Agente de coleta, Integração ness.OS, Fornecedores de OT, estados carregando/erro, 375 e claro.

Ignoradas ou só por código:
- Relatório de conformidade impresso (`ot-relatorio.js`): sem captura (o botão "Relatório de conformidade" abre sub-tela que o robô não visitou). Analisado só por código; o defeito relatado (coluna "Justificativa" estreita, cabeçalho cortado) está explicado em OT-REL-04, sem imagem.
- Levantamento aberto (perguntas do roteiro, achados), formulário de achado, coleta/lote aberto, modal "Rascunho por IA": só as listas foram capturadas; `ot-levantamento.js` (686 linhas) e `ot-coleta.js` lidos por amostragem.
- Telas de leitor e cliente (ver limites). `organizar-politicas`, `politica`, `titular` aparecem na pasta `ot/` mas não são do n.ot: ignoradas.
- Tela de Acessos com dados (nenhum técnico concedido na seed) e Sondas/Agente/Integração com dados reais: só vazio.

## 2. Por tela

### 2.1 Painel (`ot-painel`)

Primeira impressão: boa hierarquia no 1280 escuro e claro (frase de situação, régua, "O que fazer agora", coluna de números). No projeto vazio o produto diz com franqueza "o programa ainda não começou". Mas a leitura das cinco etapas e o selo verde podem enganar, e no celular a régua colide.

Problemas:
- **OT-PAINEL-01 (alta)** Selo "Em dia / Nada vencido nem vencendo nos próximos 7 dias" verde enquanto há 2 desvios abertos, 1 requisito "Não atende" e 18 itens do assessment sem preencher. IMG painel__padmin__escuro__1280 (usuário padmin, sem `ver_sondas`) versus painel~carregando__consultor__escuro__1280, mesmo projeto, que diz "Atrasado: 1 sonda parada". Quem não vê sondas recebe tranquilização falsa. COD `src/services/painel.ts:76-79`. Correção: "Em dia" só se não houver desvio aberto nem pendência exigida; para quem não vê sondas, frase "Saúde das sondas não visível para o seu papel". Esforço M.
- **OT-PAINEL-02 (média)** Vocabulário herdado do n.iso: régua "Começar / Levantar / Avaliar / Tratar / Operar" com "5 de 7, 3 de 7…" (COD `painel.js:144`, rótulos vêm do servidor, `et.rotulo`). No n.ot "Levantar" colide com a etapa "2. Levantar" do site e "Tratar" com o botão "Tratar" do desvio; "7" não diz 7 de quê. Correção: rotular por módulo (ex. n.ot: Cadastrar, Levantar, Revisar, Aprovar a base, Operar, os mesmos nomes do site) e trocar "5 de 7" por "5 de 7 sites". Esforço M (servidor + painel.js).
- **OT-PAINEL-03 (média)** 375: os cinco títulos da régua se sobrepõem ("ComeçaLevantar", "Avaliar Tratar Operar" sem espaço). IMG ot-painel__tecnico__escuro__375. Correção: rolagem horizontal da régua ou lista vertical abaixo de 480 px. Esforço P.
- **OT-PAINEL-04 (média)** "Por site": nome do site espremido em 4 linhas ("COS Central (Implantação 4: aprovar a base)"), "Abrir" empilhado sob o nome, coluna "Obra até" encostada na borda ("20/12/2026" cortado). IMG painel__padmin__escuro__1280. Correção: nome com largura mínima 18ch, "Abrir" na última coluna, `table-layout` com larguras. Esforço P.
- **OT-PAINEL-05 (média)** Alvos pequenos e entrelinha 1,2. AUTO: 19 de 55 alvos <24 px no consultor 1280 (resumo "Como esta frase é montada" 15 px de altura, "Ver como tabela" 15 px, barras SVG de 10 a 22 px com título); entrelinha mediana 1,2 (11 de 12 amostras <1,4). WCAG 1.4.12 e alvo mínimo. Correção: summary com `min-height:24px; padding`, `line-height:1.4` no corpo do painel (`.pn-*` em style.css). Esforço P.
- **OT-PAINEL-06 (baixa)** Bloco "Conformidade" com texto de 11 a 12 px: "1 a confirmar pelo Gestor ARCiber; 0 a revisar. Item técnico vem do inventário, que nunca afirma 'atende'." Linguagem interna, difícil para o leitor. Correção: duas frases separadas; "a confirmar" vira "aguardando o Gestor". Esforço P.
- **OT-PAINEL-07 (baixa)** Barras de "Próximos vencimentos" em preto no escuro, trilho quase invisível quando tudo é "nenhum" (IMG padmin 1280, fim da página). Sem dado, mostrar uma linha de texto em vez de 4 trilhos vazios. Esforço P.

O que funciona: frase de situação com "Como esta frase é montada" (transparência); "Próximo: … Abrir" ligado à ação; "Ver como tabela" para os gráficos; ação primária única por card.

Perguntas de produto: o técnico no celular vê "Em dia" e "Meu trabalho: nenhuma pendência" (IMG tecnico 375). Deveria ver "seu próximo site" e rascunhos a enviar? O consultor, que enxerga a sonda parada, recebe o alarme; o gestor/padmin deveria receber o mesmo sem ter `ver_sondas`?

### 2.2 Implantação / Sites em implantação (`ot-implantacao`)

Primeira impressão: é o ponto de partida do projeto novo e parece uma lista crua; falta noção de progresso.

- **OT-IMPL-01 (média)** Lista de 9 passos como `<ol>` solta: título em negrito, "Falta" em cinza pequeno, detalhe, botão "Abrir" de larguras diferentes, sem "0 de 9". Só o passo 1 é primário, mesmo quando o usuário já fez os 3 primeiros (COD `ot-configuracao.js:56-62`, `primeiro` só entre os `primario`). IMG ot-implantacao__consultor__escuro__1280. Correção: grade de três colunas (estado, passo, ação), contador "0 de 9 feitos", primário no primeiro passo pendente. Esforço M.
- **OT-IMPL-02 (baixa)** Texto "Falta 0 pessoas com o n.ot", "Falta Sem Gestor ARCiber no comitê" (selo "Falta" + detalhe também começa com "Sem"). Redundante e frio (COD `src/services/ot-implantacao.ts:38`). Correção: detalhe sem repetir o estado: "Nenhuma pessoa com o n.ot ainda". Esforço P.
- **OT-IMPL-03 (baixa)** Dois nomes para a mesma coisa: item de menu "Sites em implantação", título "Implantação", grupo "Implantação", e "Sites" também lista os sites em implantação (IMG ot-sites 375 mostra "UHE Rio Claro (Implantação 2: levantar)" na lista geral). Ver OT-GER-12.

O que funciona: aria-label único por "Abrir: <passo>"; vazio explicativo ("um site novo começa aqui").

### 2.3 Sites (lista) e modal Novo site (`ot-sites`)

- **OT-SITES-01 (média)** A lista não mostra Área nem etapa ("Implantação 2", "Operação", "Obra até…"): o consultor tem de abrir cada site, enquanto o Painel já calcula isso. COD `ot-site.js:41` (colunas Site, Tipo, Criticidade, Localização, Ações). Correção: coluna "Situação" com `rotuloDaArea` (já existe em `ot-configuracao.js:70`). Esforço P.
- **OT-SITES-02 (média)** 375: a tabela corta Criticidade e some com Abrir/Editar (IMG ot-sites__tecnico__escuro__375). Ver OT-GER-03.
- **OT-SITES-03 (baixa)** Modal "Novo site": "Faixas internas com IP público (opcional)" em CIDR aparece junto dos campos básicos; Tipo vem "Outro" pré-selecionado. IMG ot-sites~modal. Correção: campo avançado dentro de `<details>`; sem pré-seleção de "Outro". Esforço P.
- **OT-SITES-04 (baixa)** Três controles por linha: Abrir, Editar, Mais ações; o rótulo do "Mais ações" tem o nome do site só no aria (bom), mas "Remover" fica a dois cliques de "Abrir" no mesmo grupo de alvos 29 a 33 px. Aceitável; só observar em campo.

O que funciona: vazio com ação clara ("Cadastrar o primeiro site"); modal com foco no primeiro campo, Esc, rótulos e dica.

### 2.4 Tela do site: cabeçalho, régua e abas (`ot-site-*`)

Primeira impressão: o cartão "Para avançar" com um único botão azul é o melhor momento do módulo; fraqueza: duas réguas, texto redundante na Operação.

- **OT-SITE-01 (média)** Duas réguas de etapa juntas: a do cartão (negrito = etapa atual do servidor) e a barra de abas (etapa aberta). Em ot-site-s2-levantar o cartão diz "3. Revisar" em negrito e a aba aberta é "2. Levantar"; em s1 as abas "(ainda não)" repetem o que o cartão já mostra. Quem olha vê duas respostas para "onde estou". COD `ot-base.js:56-62` (régua) e `ot-site.js:abasDoAssistente`. Correção: manter só as abas, com a etapa atual marcada (ponto/numeral) e o cartão só com "Para avançar". Esforço M.
- **OT-SITE-02 (média)** Na Operação o cartão não informa nada: "Operação desde 15/10/2026 / Operação / Acompanhe a operação do site" (IMG s5-desvios, s5-saude, s5-inventario). O espaço poderia mostrar base aprovada em, "Revalidar até", desvios abertos, sonda (parada/ok). COD `ot-base.js:51,56`, `proximoPasso` 'em_operacao'. Esforço M.
- **OT-SITE-03 (média)** O nome do site aparece três vezes: título da barra, `<h2>` e coluna "Site" de cada tabela do site (Zonas, Ativos, Levantamentos, Lotes, Desvios) mesmo com site fixo. COD `ot.js:142,195`, `ot-levantamento.js`, `ot-revisao.js`. Correção: omitir a coluna Site quando `siteFixo`. Esforço P.
- **OT-SITE-04 (média)** 375: a barra de abas rola na horizontal e corta "Inventário", "Mudanças", "Revalidação" sem indício (IMG ot-site-s5-desvios__tecnico__escuro__375; `.abas{overflow-x:auto}` style.css:1293). Correção: gradiente/seta de rolagem e `scrollIntoView` da aba ativa, ou lista de seleção abaixo de 480 px. Esforço P.
- **OT-SITE-05 (baixa)** "Há 1 achado(s)", "Há 1 lote(s)": plural entre parênteses (IMG s2-levantar, s3-revisar; COD `src/services/ot-fase.ts`, `falta`). Esforço P.
- **OT-SITE-06 (baixa)** Título da barra volta a "Site" enquanto a aba carrega e em Mudanças/Obra (IMG ot-site-s5-mudancas__consultor, s7-cadastrar) porque `h.textContent` só vira o nome depois de `montarSite` terminar (`ot.js:94-99`). Leitor de tela anuncia "Site" e depois o nome. Correção: escrever o nome assim que o `h2` existir, ou antes de montar a aba. Esforço P.
- **OT-SITE-07 (baixa)** Obra: selo "Obra até 20/12" ao lado de um item de lista com marcador solto na mesma linha ("• Faltam zonas…"), IMG s7-cadastrar. `ot-base.js:66` põe `obra`, `corpo` e `acao` no mesmo `d-flex`. Esforço P.

Perguntas de produto: na Obra o site volta a "1. Cadastrar" com o texto "Faltam zonas nos níveis Purdue 2, 3 e 4" mesmo já tendo operação; é só a trava de zona, ou o consultor deveria ver "Obra: você pode mudar zonas até 20/12"? Quem é o público do cartão "Aguardando o Gestor aprovar a base" quando quem lê é o próprio Gestor (ver OT-BASE-01)?

O que funciona: aba de etapas futuras `aria-disabled` com título que explica; aviso quando o link pede etapa que ainda não chegou; ordem das abas da Operação com Desvios primeiro; botão primário único.

### 2.5 Aba Desvios (site e lista geral) (`ot-site-s5-desvios`, `ot-desvios`, `ot-desvio-link`)

Primeira impressão: é o coração da Operação e a tela mais pesada de ação. A linha tem até cinco botões e o texto de instrução disputa com eles.

- **OT-DESVIOS-01 (alta)** Até cinco botões por linha (Tratar, Criar ação corretiva, Aceitar temporariamente, Regularizar, Ver achado), cada um 100 a 190 px; "Criar ação corretiva" quebra em 3 linhas (IMG ot-site-s5-desvios__consultor__escuro__1280). Viola a regra do DESIGN ("acima de três secundárias vão para Mais ações", `ui.js:renderMaisAcoes`). COD `ot-desvios.js:linha` (acoes). Correção: um botão visível (o mais provável por papel: Tratar) e o resto em "Mais ações". Esforço P.
- **OT-DESVIOS-02 (alta)** Falha de carga sem saída: só uma linha cinza "Falha simulada pelo robô de auditoria", sem título nem "Tentar de novo". IMG ot-desvios~erro__consultor__escuro__1280. COD `ot-desvios.js:35` (`<p class="org-dica">`), enquanto o resto do módulo usa `falhaDeCarga` com botão. Correção: `falhaDeCarga(c, null, 'Não foi possível carregar os desvios do n.ot.', e)`. Esforço P (quick win).
- **OT-DESVIOS-03 (alta)** Em campo o desvio do tipo "Ativo" não diz qual ativo: Origem e Destino aparecem "—" (IMG s5-desvios, 2 linhas). COD `ot-desvios.js:linha`: para ativo só `ponta(d.origem)`; se a API não manda `origem` (máscara/P0-6), a linha fica sem identidade. Quem trata não sabe o que tratar. Verificar com a API; se for por política de privacidade, mostrar tipo de dispositivo, fabricante e zona (que não são PII). Esforço M.
- **OT-DESVIOS-04 (média)** Quatro verbos para encerrar um desvio (Tratar, Regularizar, Aceitar temporariamente, Criar ação corretiva) sem texto que diga a diferença; "Sem achado ligado: registre num levantamento pontual" é beco sem saída (texto em 4 linhas, sem botão). Correção: no lugar do texto, botão "Registrar achado" (leva a `otNovoLevantamento`); tooltip/ajuda de uma linha por verbo. Esforço M.
- **OT-DESVIOS-05 (média)** 375: filtros cortados (o select Situação mostra só "A", Tipo some) e a tabela mostra só Tipo e Site; "Ações" fica fora da tela. IMG ot-desvios__padmin__escuro__375. Também a linha "Organização" do padmin come altura. Ver OT-GER-03. Esforço M.
- **OT-DESVIOS-06 (média)** Ao mudar um filtro a página inteira é redesenhada e o foco volta ao corpo (AUTO tabulação desvios: `foco_perdido_no_corpo: 2`). COD `window.otFiltrarDesvios` chama `window.render()`; o mesmo vale para `otFiltrarSite` e `otFiltrarZona` (`ot.js:134-135`). WCAG 2.4.3. Correção: redesenhar só a tabela ou restaurar o foco no select por id. Esforço M.
- **OT-DESVIOS-07 (baixa)** Modal "Criar ação corretiva": botões "Fechar" (topo) e "Cancelar" (rodapé) duplicados; data `mm/dd/yyyy` do navegador em produto em português (IMG ot-desvios~modal). Prazo como `type=date` é aceitável; o formato é do SO. Esforço P.
- **OT-DESVIOS-08 (baixa)** Vazio de Desvios na lista geral usa a mesma frase para "sem sondas" e "sem desvios" quando o site não é fixo (COD `ot-desvios.js:41`, só diferencia com `siteFixo`). Esforço P.

O que funciona: nota "Não use IP, e-mail nem o nome de ativos" na hora certa; 409 tratado com mensagem "Este desvio já não está aberto"; `aria-label` único por linha ("Tratar Ativo em SE Leste"); vazio que leva a "Cadastrar sonda".

Desvio por link (`ot-desvio-link`): técnico e padmin abrem e destacam a linha (`aria-current`); consultor claro 1280 ficou com área central em branco e menu de três itens (IMG ot-desvio-link__consultor__claro__1280). Ver OT-GER-07.

### 2.6 Saúde da coleta (`ot-site-s5-saude`)

- **OT-SAUDE-01 (média)** "0 de 1 · Último resumo nunca" não diz o que está errado nem o que fazer; a linha da sonda mostra "Parada", "Nunca", "—", "Sem credencial ativa" e o caminho natural (gerar credencial, instalar a sonda) é um botão igual ao destrutivo "Revogar sonda". IMG ot-site-s5-saude__consultor__escuro__1280. Correção: frase única "Nenhuma sonda enviou dados; gere a credencial e instale a sonda" com o botão primário certo; "Revogar" em "Mais ações". Esforço M.
- **OT-SAUDE-02 (baixa)** Cartão estreito ("Saúde da coleta") seguido de grande vazio e outro cartão com o mesmo tema ("Sondas por site"); dois títulos para a mesma informação. Esforço P.

O que funciona: confirmação com texto sobre credenciais; credencial exibida uma vez (roteiro 11.16).

### 2.7 Inventário (site em Operação e etapa 4) (`ot-site-s5-inventario`, `ot-site-s4-base`)

- **OT-INV-01 (média)** Tabela de ativos com 9 colunas, colunas Site e Zona redundantes, dois selos amarelos por ativo ("Falta IP", "Falta MAC") mais "não verificado (4.3.1)" que quebra em 2 linhas; o amarelo repetido deixa de sinalizar o que é prioridade. IMG ot-site-s5-inventario, s4-base. COD `ot.js:195-201`. Correção: IP/MAC como uma só coluna "Identificação" com um selo "Falta IP ou MAC" só quando faltam os dois (a decisão do dono diz que um basta); "4.3.1" sai do selo e vai para o tooltip. Esforço M.
- **OT-INV-02 (média)** O texto "Para mudar ou tirar um ativo… use Propor alteração" aparece em 12 px acima de tudo, e o filtro de Zona vem antes da tabela de Zonas; a ordem faz o leitor rolar 600 px para ver o primeiro ativo. Correção: ativos primeiro, zonas depois (ou zonas recolhidas). Esforço P.
- **OT-INV-03 (baixa)** "Propor alteração" + "Mais ações" (que só tem "Propor remoção"): dois controles para duas variantes da mesma ação. Esforço P.

### 2.8 Mudanças e Revalidação (`ot-site-s5-mudancas`, `ot-site-s5-revalidacao`)

- **OT-MUD-01 (média)** Seis seções, quatro delas vazias empilhadas em caixas tracejadas (Abertas, Em andamento, Concluídas, Recusadas), mais "Achados em rascunho" e "Levantamentos". IMG ot-site-s5-mudancas. Correção: seções vazias viram uma linha de texto cinza; abrir só as que têm itens. Esforço P.
- **OT-MUD-02 (baixa)** "Registrar mudança" encostado no parágrafo acima, sem respiro (IMG mudancas e revalidacao: botão colado ao `<strong>`). COD `ot-site.js` (montarMudancas/montarRevalidacao usam `<p>`). Esforço P.
- **OT-REV-01 (média)** Estado contraditório: "Sem prazo de revalidação: nenhum ativo do ARCiber foi verificado ainda" e, abaixo, "Nenhum ativo do ARCiber vence nos próximos 60 dias" (IMG s5-revalidacao). A segunda frase afirma tranquilidade que a primeira nega. COD `ot-site.js:montarRevalidacao`. Correção: quando não há prazo, esconder a lista e oferecer "Nova visita de revalidação" como ação. Esforço P.

### 2.9 Etapas 1 a 4 da Implantação e a base (`ot-site-s1…s4`)

Primeira impressão: etapas curtas e claras, com o botão certo no cartão.

- **OT-BASE-01 (alta, persona gestor que aprova a base)** O Gestor vê o botão "Aprovar a base" no cartão, mas a tela abaixo é a base inteira (zonas, 4+ ativos, fluxos) com botões "Propor alteração" que não são dele, e o modal só pergunta "Confirmo que este inventário representa o site." sem resumo do que está sendo atestado (quantas zonas, ativos, quantos "não verificados", fluxos externos sem VPN). IMG ot-site-s4-base__consultor; COD `ot-base.js:aprovar`. Aprovação cega enfraquece o único controle de segregação de funções. Correção: resumo de uma linha no cartão e no modal ("2 zonas, 4 ativos (4 não verificados), 0 fluxos externos sem VPN, lote aprovado por X em dd/mm") e, para quem aprova, mudar "Propor…" para leitura. Esforço M.
- **OT-BASE-02 (média)** O Gestor vê "Aguardando o Gestor aprovar a base" no próprio cartão, na terceira pessoa (`ot-base.js:aguardar_base`). Correção: ao próprio Gestor, "Sua decisão: aprovar a base" (e quando ele pediu, o aviso "peça a outra pessoa" em destaque). Esforço P.
- **OT-BASE-03 (média)** Etapa 3: "Achados para revisar: Nenhum achado" + "Novo levantamento" e, logo abaixo, "Lotes para decidir" com parágrafo de 3 linhas e outro título "Lotes" grudado (IMG ot-site-s3-revisar). Dois títulos seguidos e o texto com 24 palavras. Correção: um título, parágrafo curto ("Outra pessoa revisa cada lote; lote não concluído expira em 7 dias"), "Trazer dados" no cabeçalho. Esforço P.
- **OT-BASE-04 (baixa)** Etapa 1: "Dados do site" como tabela de uma linha com "Editar"; nome do site ausente do bloco. Usar lista de definição. Esforço P.
- **OT-BASE-05 (baixa)** Etapa 2: lista de levantamentos com coluna Site redundante; "Operador · turno Dia" ok (privacidade). Ver OT-SITE-03.

O que funciona: recusa e devolução com motivo visível; só um primário; régua "(ainda não)" com título; separação de funções (quem criou não decide) comunicada na tela.

### 2.10 Assessment RO-CB.BR.01 (`ot-assessment`)

- **OT-ASS-01 (alta, técnico em campo)** Os dois filtros são `<input type=checkbox>` nativos de 13×13 px com rótulo de 13 px, sem estilo do design system ("Só o que espera por mim", "Só o que precisa de revisão"). AUTO alvos: `input#ass-meus` 13×13 e `input#ass-revisar` 13×13. Luva e sol: impossível acertar. COD `ot-assessment.js:47`. Correção: alvo de 44 px (label clicável com padding) ou segmentado (`.pn-alterna`) como o Painel. Esforço P.
- **OT-ASS-02 (média)** Sete tabelas separadas, cada uma com larguras diferentes (as colunas Situação, Prazo ONS, Responsável saltam de uma para outra) e títulos de grupo colados à tabela de cima, sem margem (IMG ot-assessment__consultor__escuro__1280). Correção: `table-layout:fixed` com `colgroup` único, `margin-top` nos `h3`. Esforço P.
- **OT-ASS-03 (média)** Ordem de títulos h1→h3 (AUTO: "h1→h3 Arquitetura tecnológica…"); trocar `h3` por `h2`. Esforço P.
- **OT-ASS-04 (média)** 375: Responsável, Próxima revisão e "Abrir" ficam fora da tela (IMG ot-assessment__tecnico__escuro__375); o técnico não consegue abrir um requisito. Ver OT-GER-03. Esforço M.
- **OT-ASS-05 (baixa)** Contadores ("Atende: 0 · Parcial: 0 …") em 11 px sem ênfase; a barra de resumo é a primeira coisa que o gestor lê. Esforço P.
- **OT-ASS-06 (baixa)** "Aguardando base aprovada" repetido 5 vezes em cinza, indistinto de "Não avaliado" (ambos neutros): estados diferentes com o mesmo peso visual. Esforço P.

O que funciona: honestidade ("Itens técnicos vêm do inventário"); link "abrir governança" ao fim; prazos ONS por item.

### 2.11 Relatórios (`ot-relatorios`) e relatório impresso (sem captura)

- **OT-REL-01 (média)** 26 linhas amarelas "Sem evidência" idênticas e "Fora do que o inventário registra" 17 vezes (IMG ot-relatorios__consultor__escuro__1280, página de 2260 px). Quando todo item tem o mesmo estado, o selo perde sentido. Correção: agrupar por tema (como no Assessment) e mostrar "17 itens fora do que o inventário registra" numa linha. Esforço M.
- **OT-REL-02 (média)** "Vencido há 1148 dia(s)" em todos os itens de um projeto sem nenhum dado, em texto normal, sem tom de severidade: nem alarma nem informa. COD `ot-saidas.js` (coluna "Situação do prazo"). Correção: "dia(s)" para singular/plural certo; tom `danger` só quando o projeto já começou. Esforço P.
- **OT-REL-03 (baixa)** Cartões com "—", "0 de 0" em azul accent: zero em destaque lê-se como boa notícia. Esforço P.
- **OT-REL-04 (alta, só por código)** Relatório de conformidade impresso (`ot-relatorio.js:23-37`). Nove colunas numa só `renderDataTable`: Código, Requisito, Situação, Prazo ONS, "Justificativa ou inventário", Evidências, Responsável, "Confirmado por", Próxima revisão. A tabela usa estilo inline `padding:12px 10px` e largura automática; em A4 retrato sobram ~60 px para a justificativa (texto livre longo), o título da coluna quebra e corta ("Confirmado por", "Justificativa ou inventário") e não há `thead` repetido nem `break-inside`. Além disso a técnica `body * {visibility:hidden}` mantém o espaço da aplicação e pode gerar páginas em branco antes do relatório; o `<style>` é reinjetado a cada desenho. Correção: `@page { size: A4 landscape }`, `table-layout:fixed` com `colgroup` (Código 6%, Requisito 16%, Situação 9%, Prazo 8%, Justificativa 25%, Evidências 14%, Responsável 8%, Confirmado 9%, Revisão 5%), `thead{display:table-header-group}`, `tr{break-inside:avoid}`, `display:none` nos demais blocos em vez de `visibility`, e mover o CSS para `style.css` (já há bloco print em style.css:2350). Esforço M. Validar imprimindo; não foi capturado.

### 2.12 Acessos de técnicos (`ot-acessos`)

- **OT-ACE-01 (média)** Concessão um par (site, técnico) por vez; com 5 sites e 10 técnicos são 50 modais. Sem visão por técnico ("em quais sites ele coleta"). COD `ot.js:408-437`. Correção: tela por técnico com caixas por site e "Salvar", ou modal com seleção múltipla. Esforço M.
- **OT-ACE-02 (baixa)** Técnico aparece só pelo e-mail; o modal sem técnicos manda ao n.360 Usuários (saída da casca, sem volta). Mostrar nome e, no vazio, botão que abre em nova aba. Esforço P.
- **OT-ACE-03 (baixa)** O vazio explica bem ("Cadastre um site…") mas o texto de abertura fica colado à caixa tracejada (IMG ot-acessos). Esforço P.

### 2.13 Sondas, Agente de coleta, Integração ness.OS, Fornecedores de OT

- **OT-FORN-01 (alta)** Estado vazio quebrado: "Nenhum fornecedor de OT Vincule um fornecedor do cadastro de terceiros a um site ou fluxo." (título e texto corridos, sem ponto, ambos em cinza de baixo contraste) e, mesmo sem terceiro cadastrado, o formulário aparece com 4 selects de 980 px empilhados, "Fornecedor" em branco e "Vincular" ativo. IMG ot-fornecedores__consultor__escuro__1280. COD `ot-fornecedores.js:45` (`renderEmptyState compacto`) e o formulário abaixo. Correção: `compacto` com título em bloco; só mostrar o formulário se `terceiros.length`; selects em grade de 2 colunas; se não há terceiros, botão "Cadastrar terceiro" para o n.iso/n.privacy. Esforço P.
- **OT-AG-01 (média)** O aviso crítico de privacidade ("Os arquivos passam pelo modelo do agente antes de chegar ao n.ot, sem a máscara do n.ot") está em negrito no meio de um parágrafo. É a informação que o Gestor precisa para ligar o agente (decisão de consentimento), e aparece para o consultor que não pode ligá-lo. IMG ot-agente__consultor__escuro__1280. Correção: caixa de aviso separada junto do interruptor, e confirmação explícita ao ligar (já deve existir, não vi). Nomes de produto ("Claude Code, Cursor") fixos no texto: trocar por "ferramenta de IA no seu computador". Esforço P.
- **OT-AG-02 / OT-INT-01 (média)** Beco sem saída para quem não é Gestor: "Desligado. Só o Gestor ARCiber liga ou desliga." e "O Gestor ARCiber cadastra o webhook." sem botão "Pedir ao Gestor" nem indicação de quem é o Gestor (IMG ot-agente, ot-integracao). Correção: mostrar o nome do Gestor (do comitê) ou link para a governança. Esforço P.
- **OT-SON-01 (baixa)** Sondas vazio coerente ("Cadastre um site…"); tela de Sondas e a seção "Sondas por site" da aba Saúde repetem conteúdo. Ver OT-SAUDE-02.

## 3. Estados transversais por tela

- Carregando: spinner centrado, sem esqueleto; o título da barra mostra o nome provisório (OT-SITE-06). Painel carregando captura já mostra os dados (rápido).
- Erro: `renderErrorState` correto na maioria; exceção OT-DESVIOS-02. O erro simulado mostra o texto cru do servidor ("Falha simulada…"), sem título.
- Vazio: bom em Sites, Acessos, Sondas, Desvios; ruim em Fornecedores (OT-FORN-01) e Mudanças (OT-MUD-01).
- Escuro e claro: sem diferença de leiaute; o claro mantém contraste (AUTO sem reprovação de texto); selos amarelos/vermelhos legíveis. Observação: sino com contador vermelho `#B91C1C`-like no claro e salmão no escuro: coerente.

## 4. (a) Problemas transversais

- **OT-GER-01 (alta)** Celular 375: a lateral vira trilho fixo de 72 px que rouba 19% da largura, o logo "n.ot" é cortado para "|" (AUTO: `span#sidebar-logo-mark` scrollW 33, clientW 3; 191 capturas) e os rótulos do menu têm 1 px de largura (`.sidebar.collapsed .sidebar-nav-text` clip). Os itens são ícones de 71×32 px (AUTO: 131 capturas por item); o botão de recolher tem 24×24 e o sino 29×29. O técnico, que trabalha com luvas no celular, não identifica "Sites" ou "Desvios" só pelo ícone e erra o toque. IMG ot-painel__tecnico__escuro__375, ot-sites__tecnico__escuro__375. COD `style.css:279-291`. Correção: abaixo de 640 px, menu em gaveta aberta por botão de 44×44 (menu "hambúrguer" com rótulo) ou barra inferior com 4 destinos de 48 px com rótulo; `min-height:44px` nos itens. Esforço M.
- **OT-GER-02 (média)** Barra superior no 375: o sino cai para uma segunda linha abaixo do título, as pílulas n.iso/n.privacy/n.ot têm 30 px de altura e a linha "Organização" do padmin ocupa outra faixa (IMG ot-desvios__padmin__escuro__375, ot-site-s5-inventario__padmin__claro__375). Esforço M.
- **OT-GER-03 (alta)** Tabelas cortadas no 375 sem aviso de rolagem: o scroll é interno ao `.table-container` (`ui.js:448-512`, estilos inline) e a coluna "Ações" fica fora da tela em Desvios, Assessment, Sites, Inventário e Revalidação (IMGs 375 citadas). Não há rolagem horizontal da página (AUTO `rolagem_horizontal: false` em todas), por isso a ferramenta não acusa: o conteúdo some em silêncio. Correção: abaixo de 640 px, cada linha vira cartão (rótulo: valor, ação ao fim), ou primeira coluna sticky mais gradiente/indício de rolagem; ação principal sempre na primeira coluna. Esforço G (afeta todas as tabelas).
- **OT-GER-04 (média)** Redesenho total em mudança de filtro derruba o foco (OT-DESVIOS-06); também `otSiteAba` e `otTela` (`ot-site.js:window.otSiteAba`) recarregam a tela sem mover o foco para o conteúdo novo. WCAG 2.4.3. Esforço M.
- **OT-GER-05 (média)** Anel de foco do `select#sidebar-project-select` mede 2,07:1 contra o fundo (AUTO tabulação, `anel_abaixo_3`), abaixo de 3:1 (WCAG 1.4.11); o `.skip-link:focus` tem anel 1:1 contra o próprio fundo accent. Campos `.form-input` têm `outline:none` e só trocam a cor da borda (`style.css:447-448`). Correção: `outline:2px solid var(--focus)` nos selects da lateral e nos `.form-input:focus-visible`. Esforço P.
- **OT-GER-06 (baixa)** Título provisório "Site" e `<h1>` da barra mais `<h2>` do mesmo nome (OT-SITE-06, `ot.js:94-99`). Esforço P.
- **OT-GER-07 (verificar; alta se confirmado)** Deep link sem projeto ou sem sessão: orgadmin 1280 mostra "Nenhum projeto escolhido" e conteúdo inteiramente em branco, sem mensagem (IMG ot-site-s4-base__orgadmin__escuro__1280; `renderSemProjeto` existe em `ot.js:38` mas a captura mostra área vazia); consultor claro 1280 em `ot-desvio-link` fica em branco com menu de três itens (IMG ot-desvio-link__consultor__claro__1280); leitor e cliente caem no login em todas as abas de site (IMGs `*__leitor__*`, AUTO `vazio`). Pode ser artefato do robô; confirmar com os papéis reais abrindo `/ot?ot=site&site=…` em janela nova.
- **OT-GER-08 (média)** Vocabulário: "Operação" é o grupo do menu, a área do site e o título do cartão; "Implantação" é grupo, tela e título; "Sites em implantação" repete a lista que "Sites" já mostra (OT-IMPL-03). A régua do Painel reusa os verbos do n.iso (OT-PAINEL-02). Sugestão: Menu "Dia a dia" (Painel, Sites, Desvios, Assessment, Relatórios), "Implantar" (Sites em implantação), "Configurar". Esforço M (texto + e2e `ot.spec.js` trava os rótulos).
- **OT-GER-09 (média)** Sem telemetria de produto no front (grep: nenhum envio de evento). Não há como saber quanto tempo o técnico leva do aviso do desvio ao tratamento, onde a lista de verificação trava ou quantas bases são devolvidas. Eventos mínimos: `implantacao_passo_aberto`, `base_pedida`, `base_aprovada`/`devolvida` (com tempo desde o pedido), `desvio_tratado` (com tempo desde `primeira_vez`), `levantamento_enviado`, `erro_carga`. Sem IP/MAC/nomes (regra P0-6). Esforço M.
- **OT-GER-10 (baixa)** Modais têm "Fechar" no topo e "Cancelar" no rodapé (IMG ot-sites~modal, ot-desvios~modal). Esforço P.
- **OT-GER-11 (baixa)** Datas dos campos `type=date` seguem o idioma do navegador (`mm/dd/yyyy` nas capturas). Texto de apoio "De dd/mm a dd/mm" ajuda; exibir o formato esperado. Esforço P.
- **OT-GER-12 (média)** Tabelas com estilo inline (`ui.js:470-493`): 13 px e `padding:12px 10px` fixos, cabeçalho em mono 11 px; sem classe para ajustar por tela, o que impede corrigir OT-GER-03 e OT-REL-04 sem mexer em todas. Esforço M.

## 5. Validação por persona (ux-validate, resumo)

- Técnico de campo (celular, luva, sol): chega ao Painel que diz "Em dia" e "Meu trabalho: nenhuma pendência" (útil só se houver rascunhos); o menu é de ícones (GER-01); Desvios e Assessment não mostram a coluna de ação no 375 (GER-03); filtros do Assessment têm 13 px (ASS-01). Lacuna de jornada: não há "cheguei ao site", captura de foto/evidência pela câmera nem trabalho sem sinal (no código só `type=file` na importação, `ot-levantamento.js:572`; notas autosalvas com atraso, `ESPERA_NOTAS`, mas sem indicação "salvo/sem conexão"). Pergunta de produto abaixo.
- Consultor: bom fluxo de implantação (cartão "Para avançar"); atrito em Desvios (cinco botões), Fornecedores e Mudanças vazias.
- Gestor que aprova a base: decide sem resumo (BASE-01) e com texto na terceira pessoa (BASE-02); Painel pode dizer "Em dia" sem ver sondas (PAINEL-01).
- Leitor restrito: menu correto no código (três itens); não verificado visualmente (limites).
- JTBD do ciclo: "quando um desvio chega, quero saber o que é e quem trata" falha em DESVIOS-03/04; "quando termino o levantamento, quero a base aprovada" falha em BASE-01.
- Telemetria: ver GER-09.

## 6. Perguntas de produto (separadas dos defeitos)

1. O Painel de quem não vê sondas deve avisar "não vejo as sondas" em vez de "Em dia"? (PAINEL-01)
2. O desvio de "Ativo" deve identificar o ativo por tipo, fabricante e zona, sem IP/MAC? (DESVIOS-03)
3. Qual a diferença oficial entre Tratar, Regularizar, Aceitar temporariamente e Criar ação corretiva, e todos precisam estar na linha? (DESVIOS-04)
4. O técnico precisa de "Sites do dia", foto de evidência e funcionamento sem sinal? Hoje a jornada de campo termina em formulários de texto.
5. A Obra deve reabrir o assistente de 4 etapas inteiro, ou só a edição de zona? (SITE-07 e pergunta de 2.4)
6. O prazo ONS vencido (2023) deve aparecer como "Vencido há 1148 dias" em projeto que acabou de começar? (REL-02)
7. O Gestor deve poder aprovar a base com itens "não verificado (4.3.1)" ou o aviso deve bloquear? (BASE-01)
8. O consultor deve ver o botão do agente e a integração desligados, ou só o Gestor? (AG-02)
9. "Sites" e "Sites em implantação": uma lista com filtro de área ou duas? (GER-08)
10. Ligar 'Revogar sonda' a uma confirmação por digitação do nome? Hoje há `confirmar` simples.

## 7. (b) Top 15 por impacto

1. OT-GER-01 trilho de 72 px com ícones sem texto no 375 (alta, M)
2. OT-GER-03 tabelas cortadas com ações invisíveis no 375 (alta, G)
3. OT-PAINEL-01 "Em dia" enganoso (alta, M)
4. OT-BASE-01 gestor aprova a base sem resumo (alta, M)
5. OT-DESVIOS-01 cinco botões por linha (alta, P)
6. OT-DESVIOS-03 desvio de ativo sem identidade (alta, M)
7. OT-REL-04 relatório impresso com 9 colunas (alta, M)
8. OT-ASS-01 caixas de 13 px no Assessment (alta, P)
9. OT-DESVIOS-02 erro sem "Tentar de novo" (alta, P)
10. OT-FORN-01 vazio quebrado e formulário vazio (alta, P)
11. OT-GER-07 deep link em branco ou no login (verificar, M)
12. OT-DESVIOS-06 / OT-GER-04 foco perdido no redesenho (média, M)
13. OT-SITE-01 duas réguas de etapa (média, M)
14. OT-PAINEL-02 / OT-GER-08 vocabulário do n.iso e nomes repetidos (média, M)
15. OT-GER-09 sem telemetria (média, M)

## 8. (c) Quick wins (<1 h)

- `frontend/src/views/ot-desvios.js:35`: trocar o `<p class="org-dica">` por `falhaDeCarga(c, a, 'Não foi possível carregar os desvios do n.ot.', e)` (OT-DESVIOS-02).
- `frontend/src/views/ot-fornecedores.js:45`: título e texto em blocos separados e esconder o formulário sem terceiros (OT-FORN-01).
- `frontend/src/views/ot-assessment.js:47`: caixas com alvo de 44 px (label com `padding:12px`) (OT-ASS-01); e `h3` para `h2` (OT-ASS-03).
- `frontend/src/views/ot-desvios.js` função `linha`: só "Tratar" visível, resto em `renderMaisAcoes` (OT-DESVIOS-01).
- `frontend/src/views/ot.js:142` e `:195`, `ot-levantamento.js` e `ot-revisao.js` (colunas Site): omitir a coluna quando `siteTravado`/`siteFixo` (OT-SITE-03).
- `frontend/src/views/ot-site.js:montarRevalidacao`: esconder "Nenhum ativo … vence nos próximos 60 dias" quando `!sit.revalidar_em` (OT-REV-01).
- `frontend/src/views/ot.js:94-99`: gravar o nome do site no título antes de montar a aba (OT-SITE-06).
- `frontend/src/views/ot-saidas.js` (coluna "Situação do prazo"): "dia(s)" por singular/plural certo (OT-REL-02).
- `frontend/src/style.css:447-448`: `.form-input:focus-visible { outline: 2px solid var(--focus); outline-offset: 1px }` e `#sidebar-project-select:focus-visible` já com anel; subir contraste do anel do select (OT-GER-05).
- `frontend/src/style.css` perto de `.pn-regua` (painel): `flex-wrap`/`overflow-x:auto` abaixo de 480 px (OT-PAINEL-03).
- `src/services/ot-fase.ts` (`falta`): "Há 1 achado(s)" para plural correto (OT-SITE-05).
- `frontend/src/views/ot-base.js:aguardar_base` (gestor): texto "Sua decisão: aprovar a base" (OT-BASE-02).

## 9. Contagens

Alta: 10 (mais OT-GER-07, alta se confirmado). Média: 35. Baixa: 25. Crítica: 0. Total: 71 linhas de problema (OT-AG-02 e OT-INT-01 estão juntas numa linha), mais 10 perguntas de produto.
