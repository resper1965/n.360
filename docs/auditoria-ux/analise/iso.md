# Auditoria de UX/UI, Fase B: área n.iso

Base: `resper1965/n.360` em `8231825`, capturas da Fase A (v2). Somente leitura. Escopo: 36 telas do inventário com produto `iso` ou `compartilhado(iso+privacy)`.
Lentes: design-critique, accessibility-review (WCAG 2.1 AA) e ux-validate (aplicadas como critério; sem docs/ux-discovery no repositório, então persona, JTBD e telemetria foram avaliados contra o que o código e as telas mostram).
Convenção de evidência: `img:` = arquivo em `ux/shots2/iso/`; `auto:` = achado de `resultados-v2.json`; `cod:` = arquivo:linha em `/home/user/n.360/frontend/src/`. Esforço: P (menos de 1 dia), M (1 a 3 dias), G (mais).
"Defeito" só quando há evidência visível ou medida. O que depende de decisão de produto fica em **Perguntas**.

## 0. Limites da evidência (leia primeiro)

1. **Cliente e leitor nunca viram o produto.** Em todas as 34 telas x 2 temas x 2 larguras de `cliente` e de `leitor` o PNG é a tela de login (verifiquei por amostragem de pixels e abrindo `dashboard__leitor__escuro__1280.png`, `soa__cliente__claro__1280.png`, `dashboard__cliente__escuro__375.png`). O texto capturado diz "Sem projeto ativo", e `/api/v1/projects` deu 401 em 4 capturas (`project` cliente/leitor, `auto:` requisicoes_com_falha). Em várias telas compartilhadas (`documentos`, `partes`, `evidence`, `ropa`, `dpia`...) não existe PNG de cliente nem de leitor. Logo, **a persona que responde e aprova (cliente) e a leitora/auditora não foram avaliadas visualmente**. Como papel restrito usei `orgadmin` (Gestor do cliente), `comercial` (só telas comerciais) e `dirigente` (só 5 telas). Não sei se é sessão do robô expirada ou defeito real; ver Pergunta P-01.
2. **Estado "carregando" não é confiável.** Nas capturas `~carregando` de `assets`, `risks`, `vendors`, `audits`, `capa`, `areas`, `partes`, `training`, `evidence`, `dpia`, `acknowledgments`, `mgmt` o quadro mostra conteúdo de outra tela (Contexto, Partes, Áreas, Risco, Ciência) ou o menu do n.privacy/n.ot, não um carregamento. Só `project`, `soa`, `governance`, `assessment-detail` mostram spinner/esqueleto próprio. Não afirmo nada sobre carregamento nas demais.
3. **Estado "erro" do Painel** (`dashboard~erro`) mostra o painel normal: o erro simulado não apareceu. Não avaliado.
4. **Telas que dependem de id e vieram vazias**: `politica` (todas as capturas = "Sem projeto ativo" ou título de outra tela, ex. "Métricas" e "Fornecedores de OT") e `audit-execution` (só "Selecione uma auditoria no calendário"). **Ignoradas** (a primeira integralmente; a segunda só no que aparece, ver seção própria).
5. Contraste automático: no conteúdo do n.iso só reprova o ponto do logotipo `.` (#00ADE8 sobre #F8FAFC, 2,46:1) no tema claro, item decorativo de marca (exceção do 1.4.3). Nada mais reprovado nas amostras; isso é bom, mas o robô só reporta os piores 5 por captura.
6. Telemetria: `grep -rn "analytics|telemetr|track(|posthog" frontend/src` não encontra nada. O front não emite evento algum.

## 1. Problemas transversais da área (ISO-TRANSV)

**ISO-TRANSV-01 | alta | Toast de erro desenhado como informação.**
Evidência: `cod: ui.js:221` monta `class="toast toast-${type}"` e há 232 chamadas `showToast(..., 'error')`, mas `style.css:622-625` só define `.toast-danger`, `.toast-warning`, `.toast-success`. Resultado: toda falha ("Erro ao salvar justificativa", "Controle N/A não pode ficar sem justificativa", compliance.js:1540-1550) herda a borda ciano de acento, igual a uma mensagem neutra. Sem cor, sem ícone, e o usuário não distingue falha de sucesso a olho.
Correção: em `ui.js:222` mapear `type === 'error' ? 'danger' : type`, ou adicionar `.toast-error` em `style.css:623`; incluir texto "Erro:" no balão. Esforço P.

**ISO-TRANSV-02 | alta | Tabelas largas ficam cortadas, sem rolagem.**
Evidência: `cod: style.css:645` `.table-container { overflow: visible }`. `img: evidence__orgadmin__escuro__1280.png` mostra a coluna Ações cortada em "Assinar" e "Revisar" (a ação de aprovação é a razão de ser da tela); `img: catalogo__padmin__escuro__375.png` perde Preço, Situação e Ações; `img: proposals__padmin__escuro__375.png` perde Projeto, Mensalidade e Ações; `img: titular__consultor__escuro__375.png` perde 4 colunas do incidente. Nenhum indício de que há mais coluna.
Correção: `.table-container { overflow-x: auto }` com borda/gradiente de dica e cabeçalho fixo da primeira coluna; em 375, converter linhas em cartões nas telas com ação (Evidências, Propostas, Incidentes). Esforço P (CSS) a M (cartões).

**ISO-TRANSV-03 | alta | Em 375 px o menu vira trilho de ícones sem rótulo e come ~72 px de 375.**
Evidência: todas as `*__375.png` (ex. `soa__consultor__escuro__375.png`, `controls__consultor__escuro__375.png`). Sobram ~300 px; os itens só ganham nome em tooltip (que não existe em toque). Há 28 ícones sem texto, alguns com "?" ou número. Efeito em cascata: régua de fases sobreposta (ISO-DASH-01), formulário de levantamento cortado (ISO-ASSESSMENT-DETAIL-01), título de controle em coluna de 100 px (ISO-CONTROLS-03).
Correção: abaixo de 640 px, menu fora da tela com botão de abrir (hambúrguer de 44 px), rótulos visíveis, conteúdo em largura total. Esforço M.
Pergunta de produto relacionada: P-02 (quem usa em celular).

**ISO-TRANSV-04 | média | Seletor de organização do padmin gera rolagem horizontal em 375.**
Evidência: `auto:` `rolagem_horizontal` com culpado `main.main > header.header > div.header-right > div#org-seletor > select#org-sel` em `proposals` (scrollWidth 694), `catalogo` (600), `project` (413); `img: leads__padmin__escuro__375.png` e `proposals__padmin__escuro__375.png` mostram texto deslocado à esquerda ("um", "os do", "ento é"). `catalogo` e `project` repetem com comercial/consultor (scrollWidth 600/413).
Correção: `style.css:1426-1431` `.org-seletor` com `flex-wrap`/`width:100%` abaixo de 640 px e `.org-sel { min-width:0; max-width:100% }`. Esforço P.

**ISO-TRANSV-05 | média | Contador de lista sem rótulo ("0", "93").**
Evidência: `cod: lista.js:57,93` escreve só `${total}` em `<span role="status">`. `img: areas__consultor__escuro__1280.png` (um "0" solto acima da lista), `partes__...`, `dpia__...`, `ropa__...`, `documentos__...`, `incidentes__...`, `capa__...`. Leitor de tela anuncia "zero". Em `organizar-politicas` há dois contadores iguais sem dizer a que lista pertencem.
Correção: `lista.js:58` -> `${n} de ${total} itens` (ou "{n} registros"), e esconder quando 0 e o vazio já diz. Esforço P.

**ISO-TRANSV-06 | média | O item ativo do menu fica fora da área visível.**
Evidência: `img: assets__consultor__escuro__1280.png` e `context__consultor__escuro__1280.png` (lista começa em "Riscos", "Ativos"/"Contexto" não aparece, nenhum item destacado); `capa`, `incidentes`, `mgmt`, `audits`, `evidence` mostram o ativo colado no limite inferior com uma linha ciano atravessando a sidebar. O usuário perde o "onde estou".
Correção: ao navegar, `document.querySelector('.sidebar-nav .active')?.scrollIntoView({block:'nearest'})`. Esforço P.

**ISO-TRANSV-07 | média | Botão "Fechar" do modal fica sticky com margem negativa e cobre o conteúdo.**
Evidência: `cod: style.css:471` (`position:sticky; margin:-1rem -1rem 0.5rem 1rem; float:right`). `img: vendors~modal__consultor__escuro__1280.png`: com o modal rolado, "Fechar" paira sobre o campo Nome e o título "Novo fornecedor" sumiu da vista; `img: incidentes~modal__consultor__escuro__1280.png`: o rótulo "Título" encosta no título do modal. Foco inicial vai para o `.modal` (`ui.js:45`), sem título lido primeiro quando há `autofocus` ausente.
Correção: cabeçalho de modal sticky de verdade (título + Fechar em uma linha, fundo opaco), conteúdo rolando por baixo. Esforço M.

**ISO-TRANSV-08 | média | Texto de interface sem acentuação.**
Evidência: `cod: compliance.js:1769,1793` ("Declare ciencia de forma eletronica sob as diretrizes vigentes das politicas", "Registrar ciencia eletronica"); `cod: data/assessment.js:4` e demais blocos ("Qualificacao e Perfil", "Escopo e Abrangencia", "Ambiente Tecnologico", "Documentacao e Politicas"); `img: acknowledgments__consultor__escuro__1280.png`, `assessment-detail__consultor__escuro__1280.png`. Quebra a regra "português correto" do sistema e é visível para o cliente.
Correção: grep por palavras sem acento nesses arquivos (`ciencia`, `eletronica`, `politicas`, `Qualificacao`, `Abrangencia`, `Tecnologico`, `Documentacao`, `Governanca`, `Volumetria`). Esforço P.

**ISO-TRANSV-09 | média | Estados vazios com três padrões diferentes.**
Evidência: padrão bom (título + por que importa + norma + CTA) em `assets`, `vendors`, `capa`, `evidence`, `audits`, `training`, `mgmt`; padrão fraco (uma frase em 18 px negrito, sem título, sem CTA próprio) em `documentos__consultor__escuro__1280.png`, `partes__...`, `organizar-politicas__...`; `areas` e `incidentes` ficam no meio. Em `partes` o texto manda "Use 'Importar do projeto'" mas a ação está dentro de "Mais ações" (`cod: partes.js:43,77`), sem botão no vazio.
Correção: usar `renderEmptyState` com `acao` em todas; no vazio de `partes` trazer o botão "Importar do projeto". Esforço P.

**ISO-TRANSV-10 | média | Menu exibe itens que o papel não consegue usar.**
Evidência: `auto:` `menus_visiveis` (iso): nas execuções em estado "sem projeto" (cliente, leitor, técnico, consultor, orgadmin) aparecem Comercial, Leads, Propostas e **Preços e margens**; `auto:` `leads` consultor 375: GET `/api/v1/leads` 403 "Área comercial restrita ao comercial da ness." e a tela mostra "O seu acesso não alcança estes dados neste projeto" (texto de projeto para uma área que não é de projeto). O cliente vê no menu "Preços e margens".
Correção: ocultar o grupo Comercial para quem não é `comercial`/`padmin`, mesmo sem projeto; mensagem 403 específica ("Área restrita ao comercial da ness."). Esforço P. Ver P-03 (se é só estado sem projeto ou também com projeto).

**ISO-TRANSV-11 | baixa | Alvos de toque/clique abaixo de 44 px.**
Evidência: `auto:` `alvos` em 36 telas: itens do menu 71x32, `button#toggle-sidebar` 24x24, `div#notif-badge` 29x29, `button#sidebar-user-card` 47x30, botões `.btn` 33 px (ex. "Selecionar projeto" 145x33, "Abrir" 69x33), "Gerenciar" 78x27. WCAG 2.1 AA não exige 44 px (2.5.5 é AAA); o 2.2 AA exige 24 px (2.5.8): o único abaixo de 24 em altura é o `summary` "Ver como tabela" (ISO-DASH-05). Para celular, 44 px é a meta de usabilidade. Correção: `min-height:44px` em `@media (pointer:coarse)`. Esforço P.

**ISO-TRANSV-12 | baixa | Salto de título h1 para h3.**
Evidência: `auto:` `saltos_de_titulo` em 412+ capturas ("Sem projeto ativo", "Políticas por controle", "Nenhuma métrica registrada"...). `cod: ui.js:380` `renderEmptyState` e `ui.js:399` `renderErrorState` emitem `<h3>` logo depois do `<h1>`. Não é reprovação AA estrita (1.3.1 é técnica advisória), mas atrapalha navegação por títulos. Correção: `<h2>`. Esforço P (checar CSS `.empty-state h3`).

**ISO-TRANSV-13 | baixa | Rótulos em Title Case e anglicismos misturados.**
Evidência: "Salvar Alterações", "Nova Reunião de Análise Crítica", "Executar Auditoria Interna", "Nova Métrica", "Novo Ativo" (botão) contra "Nova parte", "Nova área", "Registrar incidente" (frase); "Strengths/Weaknesses/Opportunities/Threats", "Root Cause", "Charter de Escopo", "KPIs", "Critical (Tier 4)", "Foundation (Tier 1)", "C-Level / Sponsor", "Meta (Alvo)". O design system pede vocabulário em português e frase em minúscula.
Correção: passar para "Nova métrica", "Salvar alterações" etc. Esforço P.

**ISO-TRANSV-14 | baixa | Tooltips de ícone ficam presos sobre o conteúdo em 375.**
Evidência: `img: settings__comercial__escuro__375.png` ("Levantamentos" sobre o campo), `controls__consultor__escuro__375.png` ("Jornada" sobre a lista), `assessment-detail__consultor__escuro__375.png` ("Políticas e normas"). Provável efeito do foco por teclado do robô, mas o tooltip precisa fechar com Esc e não cobrir conteúdo (WCAG 1.4.13). Correção: tooltip dispensável por Esc e posicionado fora da área de conteúdo. Esforço P.

**ISO-TRANSV-15 | baixa | Datas e números com formato do navegador (en-US).**
Evidência: `mm/dd/yyyy` em `project`, `audits~modal`, `capa~modal`, `incidentes~modal`; "11/30/2026" em `metrics~modal`; "33.3%" em `training` (orgadmin); placeholder "99.5". Os `<input type=date>` seguem o idioma do navegador do robô; o "33.3%" não (é texto montado). Correção só do texto: `cod: grc.js:940` formatar com `toLocaleString('pt-BR')`. Esforço P.

## 2. Telas (id do inventário)

### dashboard (Painel)
**Primeira impressão (2 s):** projeto cheio: a frase "2 ações corretivas passaram do prazo" com a ação "Ver as ações" diz o que fazer; hierarquia clara (cliente, frase, régua, fila). Projeto vazio: "O programa ainda não começou: falta o cadastro mínimo" e 3 passos; honesto e bem escrito. (`img: dashboard__consultor__escuro__1280.png`, `dashboard~projeto-so-iso__consultor__escuro__1280.png`, `...claro__1280.png`).
**Problemas**
- **ISO-DASH-01 | média | Régua de fases sobreposta e quebrada em 375.** `img: dashboard__consultor__escuro__375.png` (recorte em torno de y=520): "Começar", "Levantar", "Avaliar" se sobrepõem e "0 de 7" quebra em duas linhas. `cod: style.css:2310` grade fixa de 5 colunas. Correção: abaixo de 640 px, rolagem horizontal da régua ou lista vertical de 5 linhas. P.
- **ISO-DASH-02 | média | Números que se contradizem.** Faixa diz "Em operação desde novembro de 2026" e Cobertura mostra "8 de 34 controles", mas a régua mostra "Começar 0 de 7 / Levantar 0 de 2 / Avaliar 0 de 2 / Tratar 0 de 18 / Operar 0 de 12" (`img: dashboard~erro__consultor__escuro__1280.png`). A Jornada diz que são "passos do plano de trabalho, não da conformidade" (`project__consultor__escuro__1280.png`), mas o Painel não diz. Correção: rotular "passos do plano" na régua, ou mostrar "passos concluídos" separado de "controles". P.
- **ISO-DASH-03 | média | "Passo 2: Feito" num programa que "ainda não começou".** `dashboard__consultor__escuro__1280.png` (projeto vazio): o passo "Responder o diagnóstico inicial" está "Feito" enquanto a fase "Começar" marca 0 de 7. Correção: alinhar a regra do "feito" com a contagem. P. (Pode ser dado semeado; confirmar com P-04.)
- **ISO-DASH-04 | baixa | Legenda "mesma escala em todos os temas".** `cod: painel.js:321`. "Temas" aqui são categorias, mas o produto também tem tema claro/escuro; ambíguo. Trocar por "mesma escala em todas as categorias". P.
- **ISO-DASH-05 | média | "Ver como tabela" com 15 px de altura.** `auto:` `alvos` 343x15 em 16 capturas (`summary` em `section.pn-quadro > details.pn-equiv`); `cod: style.css:1882`. Abaixo de 24 px (WCAG 2.2 AA, 2.5.8). Correção: `padding:6px 0; min-height:24px`. P.
- **ISO-DASH-06 | baixa | O estado de erro do painel não pôde ser avaliado** (a captura mostra o painel normal). Registrar como lacuna, não como defeito.
**O que funciona:** fila "O que fazer agora" ordenada por urgência com data ("Venceu em 30/10", "Em 10 dias") e botão com verbo; frase calculada com "Como esta frase é montada"; gráficos com equivalente em tabela e rótulo escrito de estado; cobertura "mesma escala"; selo numérico no Painel.
**Perguntas:** P-04 (régua x cobertura), P-05 (painel para o dirigente: o que ele precisa ver em 10 s).

### project (Jornada)
**Primeira impressão:** a tela de maior densidade do produto: três colunas (fases, passo, assistente) com 132 passos. Boa estrutura de trabalho de implantador; a coluna central é longa (2.237 px), com muito texto em maiúsculas. (`img: project__consultor__escuro__1280.png`).
**Problemas**
- **ISO-PROJECT-01 | média | Rótulos de pergunta em caixa-alta, longos e em até 3 linhas.** "QUE AUTORIDADE ELA TEM SOBRE O ORÇAMENTO DE SEGURANÇA DA INFORMAÇÃO? (OBRIGATÓRIO)". Texto longo em maiúsculas lê pior (legibilidade) e esconde o "obrigatório". Correção: rótulo em frase, "(obrigatório)" como texto normal ou asterisco com legenda. P.
- **ISO-PROJECT-02 | média | Ações de governança do passo são links soltos sem hierarquia.** No fim da coluna: botão "Salvar e ir ao próximo passo" e quatro links sublinhados ("Pular para o próximo sem concluir", "Bloquear este passo", "Concluir com exceção…") com o mesmo peso. "Concluir com exceção" altera a trilha de auditoria. Correção: agrupar em "Mais ações" com confirmação para exceção; manter só o primário. P. (Se a exceção é legítima: P-06.)
- **ISO-PROJECT-03 | baixa | Cabeçalho do passo: "Fases por etapa" parece título e é controle.** `project__consultor__escuro__1280.png` canto superior direito (`<details>` em fonte grande ao lado de "Mais ações"). P.
- **ISO-PROJECT-04 | baixa | O campo "CAMPO" do Assistente mostra texto cortado** ("Que autoridade ela tem sobre o orçame") e "Rascunhar este campo"/"Escrever a partir da conversa" são dois botões pequenos próximos sem hierarquia. P.
- **ISO-PROJECT-05 | média | Em 375 a Jornada só mostra título e spinner.** `img: project__consultor__escuro__375.png` (carregando) não deixa avaliar; o desenho de 3 colunas não tem versão móvel visível. Lacuna; ver P-02.
- Leitor e cliente: `auto:` 401 em `/api/v1/projects` e tela "Não foi possível carregar os projetos" (sem imagem; ver seção 0).
**O que funciona:** "O que o auditor vai pedir" (explica o porquê do passo), "Prova esperada", "Concluído quando" com FALTA/FEITO, erro da jornada com "Nada foi apagado nem alterado" e "Tentar de novo".
**Perguntas:** P-06 (exceção), P-07 (o Assistente grava o que no campo: é sempre proposta?).

### soa (SoA)
**Primeira impressão:** painel de 3 totais + tabela densa de 93 a 153 linhas; atalhos de teclado visíveis (j/k, x, a, ⌘K): bom para consultor, ruído para quem lê.
**Problemas**
- **ISO-SOA-01 | média | "100% de cobertura" com todos os controles "Pendente" e 0/37 implementados.** `img: soa__consultor__escuro__1280.png`: o card "Controles aplicáveis 93 / 93 · 100% de cobertura" mede aplicabilidade, não implementação; um auditor ou diretor lê "100% coberto". Correção: renomear ("100% definidos como aplicáveis") ou trocar a métrica. P. (Definição: P-08.)
- **ISO-SOA-02 | média | Campo de busca sem anel de foco.** `auto:` `anel-v2.json` ("sem_anel": `soa: input#soa-search`, nos dois temas); `cod: compliance.js:838` `outline:none` inline. WCAG 2.4.7. Correção: remover o `outline:none` e usar o `:focus-visible` global. P.
- **ISO-SOA-03 | média | "R: 0 E: 0" sem explicação.** Coluna "Rastreabilidade" mostra chips "R:" e "E:" (`cod: compliance.js:952` R = riscos). Sem legenda nem título. Correção: "Riscos 0 · Evidências 0" ou `title`/legenda na coluna. P.
- **ISO-SOA-04 | baixa | Em 375 os três cartões ocupam duas telas antes da tabela e a linha de atalhos de teclado aparece em celular.** `soa__consultor__escuro__375.png`. Esconder atalhos em `pointer:coarse`. P.
- **ISO-SOA-05 | baixa | Cabeçalho tem "Diagnóstico de prontidão" e "Migrar 27701" lado a lado sem primário.** P.
**O que funciona:** aviso vermelho "8 controles N/A estão sem justificativa… Ver controles" com ação (`soa__orgadmin__escuro__1280.png`); filtros Todos/Aplicáveis/Não aplicáveis/Gaps/Aprovados; estado de erro com código de referência e "Copiar código" (`soa~erro__...`); carregamento com esqueleto e texto.
**Perguntas:** P-08.

### governance (Papéis e comitê)
**Primeira impressão:** organograma por área, explicação curta e dois avisos importantes ("ninguém poderá assinar como Direção"). Os avisos são o conteúdo mais crítico e o menos visível (`img: governance__consultor__escuro__1280.png`).
**Problemas**
- **ISO-GOVERNANCE-01 | média | Os dois bloqueios de assinatura aparecem como texto cinza pequeno, sem moldura nem ícone.** "Nenhum membro tem cargo de Direção…: ninguém poderá assinar como Direção" e o equivalente para Líder SGSI estão em `--text-dim` 13 px; quem não tiver cargo não consegue aprovar nada. Correção: bloco de alerta com borda de aviso e botão "Gerenciar governança" ao lado. P.
- **ISO-GOVERNANCE-02 | baixa | Três nomes para a mesma coisa:** título "Papéis e comitê", botão "Gerenciar governança", aviso "Direção". Alinhar o vocabulário. P.
- **ISO-GOVERNANCE-03 | baixa | No carregamento a captura mostra o menu do n.privacy** (`governance~carregando__consultor__escuro__1280.png`). Pode ser artefato (seção 0, item 2); confirmar. P.
- Leitor/cliente: sem imagem (login).
**O que funciona:** cartão tracejado "Líder do SGSI não designado" explica a regra ("A autoridade vem do cargo, não de marcação"); bloco "Agentes com acesso" explica o que revogar faz; erro padronizado.
**Perguntas:** P-09 (quem designa a Direção: a consultoria ou o cliente).

### stakeholders (Partes interessadas)
**Primeira impressão:** quatro cartões com "0" e um vazio tracejado que explica o requisito 4.2 e mostra 3 itens que a norma pede. Claro e orientado. (`img: stakeholders__consultor__escuro__1280.png`).
**Problemas**
- **ISO-STAKEHOLDERS-01 | baixa | Quatro cartões "0" repetem o mesmo vazio.** Em projeto sem dados, esconder os KPIs e mostrar só o vazio. P.
- **ISO-STAKEHOLDERS-02 | baixa | "Excluir" em vermelho ao lado de "Editar" na linha, texto de ~11 px** (`stakeholders__orgadmin__escuro__1280.png`): alvo pequeno e perto do outro. Confirmar que há confirmação. P.
**O que funciona:** vazio com base normativa e CTA duplo; modal com campos curtos (Nome, Tipo, Categoria, Influência).
**Perguntas:** nenhuma específica.

### context (Contexto)
**Primeira impressão:** matriz SWOT em quatro quadrantes + requisitos legais e contratuais; fácil de entender e preencher. (`img: context__consultor__escuro__1280.png`).
**Problemas**
- **ISO-CONTEXT-01 | média | "Salvar Alterações" sempre ativo e sem estado salvo/alterado.** `cod: monitor.js:695`. Quem preenche o SWOT não sabe se salvou; ao sair da tela perde texto? Correção: desabilitado sem alteração, "Salvo às hh:mm" depois, aviso ao sair com alteração. P.
- **ISO-CONTEXT-02 | baixa | Mistura de idiomas e exemplos de nuvem.** "(Strengths)", "(Weaknesses)", "Charter de Escopo & Fronteiras", placeholders "AES-256 no S3", "GuardDuty", "VPC": enviesa para AWS. P.
- **ISO-CONTEXT-03 | baixa | Foco visível no seletor de projeto na captura** (anel ciano): correto, só confirma que o foco inicial cai fora do conteúdo. Sem ação.
**O que funciona:** contadores por categoria; aba para o escopo (4.3); campos grandes.
**Perguntas:** P-10 (o escopo 4.3 pertence a Contexto ou à Jornada fase 3?).

### assets (Ativos)
**Primeira impressão:** KPIs + filtros + vazio com referência A.5.9/A.5.12. Bom. (`img: assets__consultor__escuro__1280.png`).
**Problemas**
- **ISO-ASSETS-01 | baixa | Quatro filtros quebram em duas linhas, com "Criticidade" órfão e o contador "0" sem rótulo** (mesma grade em `risks`, `vendors`, `capa`, `audits`). Alinhar em uma linha ou grade 2x2; ver ISO-TRANSV-05. P.
- **ISO-ASSETS-02 | média | Carregamento sem texto próprio.** `cod: monitor.js:1450-1470` espera a API sem spinner; a captura `assets~carregando__...` mostra "Carregando análise de contexto…" (texto de Contexto, `monitor.js:696`). Se a tela ficar em branco/estranha enquanto carrega, o consultor acha que travou. Correção: `<div class="skeleton">` com "Carregando ativos…". P.
- **ISO-ASSETS-03 | baixa | Item ativo do menu fora da vista** (ISO-TRANSV-06).
**O que funciona:** modal curto (Nome, Categoria, Classificação, Responsável, Localização) com classificação explicada ("Confidencial (só a alta liderança)").
**Perguntas:** P-11 (importar planilha de ativos: existe no fluxo? O vazio do Painel promete "Ou importar uma planilha").

### risks (Riscos)
**Primeira impressão:** matriz 5x5 em cor + distribuição + lista; visual forte e padrão de mercado (`img: risks__consultor__escuro__1280.png`).
**Problemas**
- **ISO-RISKS-01 | média | Modal "Novo risco" longo e sem escala explicada.** `img: risks~modal__consultor__escuro__1280.png`: Impacto (1-5) e Probabilidade (1-5) como número livre, sem definição dos níveis; ativo é um select e depois "Nome do Ativo" de novo; o botão de gravar fica abaixo da dobra (modal com `max-height:85vh`, `style.css:465`). Correção: select com descrição ("1 Insignificante … 5 Catastrófico") e rodapé de modal fixo. M.
- **ISO-RISKS-02 | baixa | Distribuição colore o "0" em cor de severidade** (laranja, amarelo, verde) mesmo vazio (`risks__consultor__escuro__1280.png`). Zero deve ser neutro. P.
- **ISO-RISKS-03 | baixa | Lista e filtros aparecem com 0 riscos**, empurrando o vazio para baixo; o vazio da lista nem aparece na primeira tela. P.
**O que funciona:** células com contagem em círculo (`risks__orgadmin__escuro__1280.png`), legenda com faixa de nota, pontuação média, botão "Exportar riscos".
**Perguntas:** P-12 (a célula da matriz é clicável para filtrar a lista?), P-13 (a aceitação de risco é do cliente: onde ela acontece nesta tela?).

### vendors (Fornecedores)
**Primeira impressão:** KPIs, filtros, vazio com A.5.19 a A.5.22; tabela para o orgadmin com "Índice de confiança", DPA e "Avaliar". (`img: vendors__consultor__escuro__1280.png`, `vendors__orgadmin__escuro__1280.png`).
**Problemas**
- **ISO-VENDORS-01 | média | "Índice de confiança estimado 0 / 100" em vermelho antes de preencher.** `img: vendors~modal__consultor__escuro__1280.png`; `cod: grc.js:781,847`. Alarma sem dado; em cor de erro. Correção: neutro e "—" até haver resposta. P.
- **ISO-VENDORS-02 | baixa | Caixas de seleção de ~13 px** (Certificações e Postura de segurança) em `vendors~modal`. Aumentar para 20 px com rótulo clicável. P.
- **ISO-VENDORS-03 | média | Três fornecedores sem avaliação mostram "Não" em vermelho no DPA e "Sem avaliação de segurança" por linha** (`vendors__orgadmin__escuro__1280.png`); 3 de 3 em vermelho não prioriza nada. Correção: um único selo "Sem avaliação" e ordenar por prazo. P.
**O que funciona:** o menu tem selo "2" de pendências; "Avaliar" por linha; erro padronizado.
**Perguntas:** P-14 (quem preenche a postura de segurança: o consultor ou o fornecedor via questionário?).

### partes (Pessoas e parceiros)
**Primeira impressão:** título "Pessoas e parceiros", subtítulo "Partes", botão "+ Nova parte". Três nomes para a mesma lista. (`img: partes__consultor__escuro__1280.png`).
**Problemas**
- **ISO-PARTES-01 | média | O vazio manda usar "Importar do projeto", que está escondido em "Mais ações".** `cod: partes.js:43,77`. Ver ISO-TRANSV-09. P.
- **ISO-PARTES-02 | baixa | Vocabulário:** menu "Pessoas e parceiros", título interno "Partes", botão "Nova parte", ao lado de "Partes interessadas" (outra tela). Padronizar "Pessoas e parceiros" / "Nova pessoa ou parceiro". P.
- **ISO-PARTES-03 | baixa | Botão "Áreas" duplica o item de menu "Áreas".** P.
- **ISO-PARTES-04 | baixa | Contador órfão "0"** (ISO-TRANSV-05).
**O que funciona:** busca sem acento, filtros, modal com 4 campos (Tipo, Nome, E-mail opcional, CNPJ opcional) e botão único "Cadastrar".
**Perguntas:** P-15 (pessoas do cliente aqui e "Papéis e comitê": a mesma pessoa é cadastrada duas vezes?).

### areas (Áreas)
**Primeira impressão:** tela quase vazia: um "0" solto e um vazio. (`img: areas__consultor__escuro__1280.png`).
**Problemas**
- **ISO-AREAS-01 | baixa | "0" solto no topo, sem filtro ao lado.** ISO-TRANSV-05. P.
- **ISO-AREAS-02 | baixa | Texto "no Compartilhamento Interno"** sem definir (jargão). P.
**O que funciona:** modal de 2 campos com "Limpar" e "Cadastrar"; busca por "Área ou descrição".
**Perguntas:** nenhuma.

### documentos (Políticas e normas)
**Primeira impressão:** a frase "0 de 93 controles aplicáveis cobertos por política vigente" liga documento a controle; muito bom. Cabeçalho com 4 botões (`img: documentos__consultor__escuro__1280.png`).
**Problemas**
- **ISO-DOCUMENTOS-01 | alta | Resultado da importação some em 4 s.** `img: documentos~modal__consultor__escuro__1280.png` mostra o toast "Importação: 0 criados, 0 já existiam, 0 versões, 12 ignorados." (4.200 ms, `ui.js:201`); 12 documentos ignorados sem dizer quais nem por quê. O consultor não consegue agir. Correção: painel de resultado persistente com lista de ignorados e motivo, exportável. M.
- **ISO-DOCUMENTOS-02 | média | Dois botões de criação com nomes quase iguais:** "+ Novo documento" e "Nova política" (primário). Qual cria o quê? Correção: "Nova política" primário e "Outro documento" no menu "Mais ações". P.
- **ISO-DOCUMENTOS-03 | média | Estado vazio de frase única** (ISO-TRANSV-09). P.
- **ISO-DOCUMENTOS-04 | baixa | Tabela:** colunas "Dono" e "Aprovação" com "—" em todas as linhas do orgadmin; a ação "Abrir" é o único caminho. P.
**O que funciona:** "▶ 93 sem política vigente" abre a lista de controles sem cobertura; selos Rascunho/Vigente/Obsoleto/"Revisão vencida".
**Perguntas:** P-16 (o cliente aprova políticas aqui ou em "Minhas aprovações"?).

### training (Treinamento)
**Primeira impressão:** três KPIs e um vazio que cita 7.2/7.3/A.6.3. Claro. (`img: training__consultor__escuro__1280.png`).
**Problemas**
- **ISO-TRAINING-01 | baixa | "33.3%" com ponto** (`img: training__orgadmin__escuro__1280.png`; `cod: grc.js:940`). Usar vírgula. P.
- **ISO-TRAINING-02 | baixa | "Importar JSON" como link no cabeçalho.** `cod: grc.js:923`. Formato técnico para consultor, estilo diferente dos outros botões e sem modelo à vista. Rótulo "Importar registros (JSON)" e link para modelo. P.
- **ISO-TRAINING-03 | baixa | "Pendentes / Expirados 0" em branco e "Concluíram —"**: "—" e "0" misturados no mesmo vazio. P.
- **ISO-TRAINING-04 | baixa | Coluna Evidência "Ausente" em todas as linhas sem ação direta de anexar** (`training__orgadmin__escuro__1280.png`). P.
**O que funciona:** cobertura com semântica de cor (laranja abaixo de 80%), Exportar CSV, modal com Upload de evidência.
**Perguntas:** P-17 (o colaborador comprova o treinamento por si ou o consultor lança?).

### acknowledgments (Ciência de políticas)
**Primeira impressão:** duas colunas de formulário parecidas ("Minha declaração" e "Registrar ciência de colaborador") e a ação real da consultoria ("Nova ciência por link") no rodapé. (`img: acknowledgments__consultor__escuro__1280.png`).
**Problemas**
- **ISO-ACKNOWLEDGMENTS-01 | média | Texto sem acento e jargão.** "Declare ciencia de forma eletronica…", "Registrar ciencia eletronica…" (`cod: compliance.js:1769,1793`); "Copiar Link do Portal Explícito (OTP)". ISO-TRANSV-08. P.
- **ISO-ACKNOWLEDGMENTS-02 | média | Validação por toast em vez de erro no campo.** `img: acknowledgments~modal__consultor__escuro__1280.png`: "Preencha o nome e o e-mail do colaborador." aparece num balão de 4 s no canto inferior esquerdo, longe dos campos. WCAG 3.3.1 e 3.3.3. Correção: mensagem ligada ao campo (`aria-describedby`), foco no primeiro inválido. P.
- **ISO-ACKNOWLEDGMENTS-03 | baixa | Botão primário em "Assinar Ciência Eletrônica" (a pessoa logada) e secundário em "Registrar Aceite".** Para o consultor a ação principal é registrar/pedir ciência de terceiros. (Hierarquia: P-18.)
**O que funciona:** nome e e-mail do usuário já preenchidos; tabela de pedidos com "Abertos/Concluídos/Pendentes/Não abriram" (`acknowledgments__orgadmin__escuro__1280.png`).
**Perguntas:** P-18.

### audits (Auditorias)
**Primeira impressão:** KPIs, filtros, vazio e, abaixo, "Acesso do auditor externo" com link por prazo. A segunda seção é uma tela dentro da tela. (`img: audits__consultor__escuro__1280.png`).
**Problemas**
- **ISO-AUDITS-01 | média | Escala tipográfica quebrada na seção do auditor externo.** "Acesso do auditor externo" e o parágrafo têm ~22 px e ~18 px em branco, maiores que o título da página (22 px) e que o título do vazio (15 px). Correção: usar a mesma classe de seção (`h2` 16 px) e texto auxiliar `--text-dim`. P.
- **ISO-AUDITS-02 | média | A ação mais sensível (gerar link de leitura para o auditor) está abaixo do vazio, fora da dobra.** Sem confirmação visível do que o link expõe (SoA e evidências) além do parágrafo. Correção: mover para "Mais ações" no cabeçalho, com modal que lista o que será exposto. M.
- **ISO-AUDITS-03 | baixa | Modal "Nova Auditoria":** "Auditor" é texto livre (e a 9.2 pede independência); data mm/dd/yyyy (ISO-TRANSV-15). P.
**O que funciona:** a justificativa normativa do vazio (9.2, estágio 1); "Executar" por linha para auditoria planejada (`audits__orgadmin__escuro__1280.png`); "Validade em dias (1 a 365)" com padrão 30.
**Perguntas:** P-19 (quem pode ser auditor: a ness. audita o que implementa?).

### capa (Ações corretivas)
**Primeira impressão:** KPIs, filtros e vazio com 10.2. Consistente. (`img: capa__consultor__escuro__1280.png`).
**Problemas**
- **ISO-CAPA-01 | baixa | "TOTAL AÇÕES CAPA", "Causa Raiz (Root Cause)":** sigla/inglês onde o título já diz "Ações corretivas". P.
- **ISO-CAPA-02 | baixa | Quatro filtros quebram em duas linhas** (ISO-ASSETS-01). P.
- **ISO-CAPA-03 | média | A lista não sinaliza atraso e diverge do Painel.** `capa__orgadmin__escuro__1280.png` lista "Revisar acessos privilegiados" (prazo 30/10/2026) como "Concluído", enquanto o Painel (`dashboard__consultor__escuro__1280.png`) diz "2 ações corretivas passaram do prazo… A mais antiga: Revisar acessos privilegiados". Nenhuma linha da lista tem selo de atraso. Um dos dois está errado ou usam regras diferentes. Correção: mesma regra nos dois, selo "Atrasada" e ordenação por prazo. P. (Pode ser dado semeado: P-20.)
**O que funciona:** modal com Título, Descrição, Causa raiz, Plano, Severidade, Prazo, Responsável (de Partes); selo "3" no menu.
**Perguntas:** P-20 (verificação de eficácia: onde registra, a 10.2 pede).

### incidentes (Incidentes) e titular
(`titular` no n.iso é a mesma lista de incidentes, aberta por outra rota; avaliados juntos.)
**Primeira impressão:** uma única aba "Incidentes (3 · 1 atrasado)" sobre a tabela; prazos ANPD/titular na linha. Forte para quem entende LGPD. (`img: incidentes__orgadmin__escuro__1280.png`).
**Problemas**
- **ISO-INCIDENTES-01 | baixa | Uma "aba" só.** `incidentes__consultor__escuro__1280.png`: o componente de abas serve para um único item; parece navegação e não é. Trocar por título de seção. P.
- **ISO-INCIDENTES-02 | baixa | Modal "Registrar incidente": o rótulo "Título" encosta no cabeçalho** (ISO-TRANSV-07). P.
- **ISO-INCIDENTES-03 | média | Tabela cortada em 375** (ISO-TRANSV-02): só Protocolo, Incidente e Ciência; prazos ANPD e do titular, que são o que importa, ficam fora (`img: titular__consultor__escuro__375.png`). Cartão por incidente com prazo em destaque. M.
- **ISO-INCIDENTES-04 | baixa | Contador órfão "0" abaixo da aba.** ISO-TRANSV-05. P.
**O que funciona:** a mensagem de erro avisa "os prazos continuam correndo" (`incidentes~erro__consultor__escuro__1280.png`): exemplo a copiar nas demais telas; selos "No prazo"/"Atrasado"/"Não exigida".
**Perguntas:** P-21 (o formulário não pede tipo, gravidade nem ativo afetado: é intencional? A.5.25 pede classificação).

### mgmt (Análise crítica)
**Primeira impressão:** vazio mais completo do produto: lista as 6 entradas obrigatórias da 9.3.2 e leva ao CTA. Bom conteúdo, ainda é um bloco de texto. (`img: mgmt__consultor__escuro__1280.png`).
**Problemas**
- **ISO-MGMT-01 | baixa | As 6 entradas da 9.3.2 são texto morto.** Poderiam ser links com o estado atual ("0 auditorias", "3 ações corretivas"), que é o que o consultor precisa para montar a pauta. P a M.
- **ISO-MGMT-02 | baixa | "Abrir Pauta / Editar" é um link só com duas ações** (`mgmt__orgadmin__escuro__1280.png`); e "Participantes (C-Level / Sponsor)" em inglês. P.
**O que funciona:** KPI "Análise crítica (Cl. 9.3) 05/11/2026"; modal enxuto (data + participantes).
**Perguntas:** P-22 (a ata e as decisões entram onde? Só aparece "Pauta").

### evidence (Evidências)
**Primeira impressão:** KPIs de revisão (Líder SGSI, CEO), tabela rica por controle com selos de avaliação e validade. A tela mais útil para auditoria. (`img: evidence__orgadmin__escuro__1280.png`).
**Problemas**
- **ISO-EVIDENCE-01 | alta | Coluna "Ações" cortada ("Assinar", "Revisar").** ISO-TRANSV-02. A ação de assinatura do cliente é a mais importante do papel e só se vê parcialmente. P.
- **ISO-EVIDENCE-02 | média | Coluna "Hash (SHA-256)" ocupa ~140 px mostrando `0000000000000000...`.** Valor técnico, truncado, sem copiar, que empurra as ações para fora. Mover para o detalhe e dar espaço a Ações. P.
- **ISO-EVIDENCE-03 | baixa | Papéis fixos no texto: "Assinadas CEO", "Assinatura CEO", "Revisão Líder SGSI".** Empresas sem CEO (diretor, sócio). P (usar "Direção").
- **ISO-EVIDENCE-04 | média | Em 375 a captura do orgadmin é uma tela de erro** com selos "?" no menu (`evidence__orgadmin__escuro__375.png`): a página do papel principal do cliente em celular não foi vista. Lacuna.
**O que funciona:** selos com texto e cor (Conforme/Parcial/Não conforme/Vencida), controle e nome em duas linhas, "Exportar CSV".
**Perguntas:** P-23 (o cliente assina evidência por esta tela ou por "Minhas aprovações"?).

### ropa (Tratamentos (RoPA)) e dpia (RIPD)
**Primeira impressão:** itens de LGPD dentro do n.iso. KPIs, vazio explicado com art. 37 da LGPD; o RoPA oferece "Nova atividade" e "Importar planilha". (`img: ropa__consultor__escuro__1280.png`, `dpia__consultor__escuro__1280.png`).
**Problemas**
- **ISO-DPIA-01 | média | "Risco residual" em inglês e sem selo ("Medium", "Low").** `img: dpia__orgadmin__escuro__1280.png`; `cod: privacy.js:437` imprime `dp.residual_risk_level` cru enquanto o status tem selo. Correção: `traduzStatus`/`rotuloDe` + selo (já existem em `rotulos.js`). P.
- **ISO-DPIA-02 | baixa | Coluna Ações empilha "Abrir / PDF / Word" em 3 linhas** e triplica a altura da linha. P.
- **ISO-DPIA-03 | baixa | "RIPD" sem expandir no título** (Relatório de Impacto à Proteção de Dados). P.
- **ISO-ROPA-01 | baixa | Cinco cartões "0"** (inclui "Legítimo interesse sem LIA: Faça na etapa 3 da atividade") antes do vazio; "LIA" sem definição. P.
- **ISO-ROPA-02 | média | Contador órfão "0" entre cartões e vazio** (ISO-TRANSV-05). P.
**O que funciona:** modal do RoPA "Como quer preencher? Entrevista guiada / Direto nas abas" (escolha clara); RIPD vazio com ação para o RoPA.
**Perguntas:** P-24 (RoPA e RIPD aparecem em projeto só ISO 27001, `ropa__consultor__escuro__1280.png`, projeto "ISO 27001": é por design (27701) ou deveria depender do módulo?).

### ai (Assistente)
**Primeira impressão:** chat vazio com 4 perguntas sugeridas e aviso "A resposta é sugestão, não parecer jurídico. A conversa não fica salva." (`img: ai__consultor__escuro__1280.png`).
**Problemas**
- **ISO-AI-01 | baixa | Placeholder cortado em 375** ("Ex.: que evidência atende") e botão "Enviar" ocupa 1/3. `img: ai__consultor__escuro__375.png`. P.
- **ISO-AI-02 | baixa | Metade da tela vazia** entre sugestões e caixa de texto. Sem problema funcional; sugestões poderiam ser contextuais ao projeto (controles pendentes). Opinião: P-25.
**O que funciona:** perguntas de partida pertinentes à ISO, aviso honesto, campo grande, erro padronizado (`ai~erro__...`).
**Perguntas:** P-25 (conversa não fica salva: aceitável para um consultor?).

### settings (Preços e margens)
**Primeira impressão:** formulário de números por faixa, tributos e parâmetros; limpo. (`img: settings__padmin__escuro__1280.png`, `__375`).
**Problemas**
- **ISO-SETTINGS-01 | média | O item aparece no menu "Sistema" para comercial e (sem projeto) para outros papéis** e mostra "Custo interno por PD (salário + benefícios)". Exposição de custo interno ao comercial é decisão de negócio (P-26); o item no menu para papéis do cliente é o defeito (ISO-TRANSV-10).
- **ISO-SETTINGS-02 | baixa | "Critical (Tier 4)" com R$ 0/PD** e "Foundation (Tier 1)" em inglês. Valor zero silencioso numa tabela de preço. P.
**O que funciona:** unidade ao lado do campo ("R$/PD", "%"), texto explicativo de cada bloco.
**Perguntas:** P-26.

### metrics (Métricas e KPIs do SGSI)
**Primeira impressão:** vazio com as 5 exigências da 9.1 e CTA. Muito texto para uma tela vazia. (`img: metrics__consultor__escuro__1280.png`).
**Problemas**
- **ISO-METRICS-01 | baixa | Título "Métricas & KPIs do SGSI"** (`cod: monitor.js:46`): "&" e sigla inglesa. "Métricas do SGSI". P.
- **ISO-METRICS-02 | baixa | Modal:** "Responsável" é texto livre ("Ex: CTO") enquanto em Ações corretivas é seleção de Partes; "Meta (Alvo)" com "99.5" (`metrics~modal`). Padronizar. P.
- **ISO-METRICS-03 | baixa | Em 375 o vazio ocupa a tela inteira em fonte grande** (`metrics__consultor__escuro__375.png`). P.
**O que funciona:** mostra o que a 9.1 exige, não só "sem dados".
**Perguntas:** P-27 (métricas medem o quê, de onde vêm: manual ou ligado a Evidências/Controles?).

### organizar-politicas
**Primeira impressão:** duas listas ("Políticas por controle" vazia, "Controles sem política" com 93 linhas) e a mesma mensagem em todas as linhas. (`img: organizar-politicas__consultor__escuro__1280.png`).
**Problemas**
- **ISO-ORGANIZAR-POLITICAS-01 | média | 93 linhas repetem "Controle fora do catálogo de requisitos." + "Criar política do tema sugerido".** Texto negativo idêntico em cada linha e nenhuma ação em lote, embora o modal "Nova política" já sugira POL-PSI (4 controles), POL-IAM (7), POL-AST (7) (`organizar-politicas~modal__...`). Correção: agrupar por tema sugerido e oferecer "Criar as 3 políticas sugeridas". M.
- **ISO-ORGANIZAR-POLITICAS-02 | baixa | Dois campos "Buscar" sem texto de apoio e contadores "0" e "93" sem rótulo.** P.
- **ISO-ORGANIZAR-POLITICAS-03 | baixa | Para o cliente a tela é só "Só a equipe da consultoria organiza políticas."** (`organizar-politicas__orgadmin__escuro__1280.png`): beco sem saída; incluir link para "Políticas e normas". P.
**O que funciona:** a frase de cobertura no topo; a lógica de cobrir vários controles por uma política.
**Perguntas:** nenhuma.

### controls
**Primeira impressão:** lista sem fim de controles sem busca, filtro ou ordem; na captura do consultor vem na ordem A.8.8, A.7.3, A.7.9, A.5.18, A.6.1, A.5.35... (`img: controls__consultor__escuro__1280.png`).
**Problemas**
- **ISO-CONTROLS-01 | alta | Lista de 93 a 145 controles sem busca, filtros nem ordem por identificador.** O consultor não acha "A.8.2" sem rolar 6.000 px (`controls__consultor__escuro__1280.png` mede 6.005 px). A SoA tem busca e filtros; esta lista não. Correção: ordenar por ID natural e reutilizar `lista.js` (busca + filtro por situação/maturidade/política). P a M.
- **ISO-CONTROLS-02 | baixa | Estado só em texto à direita ("Pendente"), sem selo,** diferente da SoA; e o ID aparece duas vezes na linha ("A.8.8" em ciano e "A.8.8 — Gestão..."). P.
- **ISO-CONTROLS-03 | média | Em 375 o título do controle fica numa coluna de ~100 px** (cinco linhas por controle; `controls__consultor__escuro__375.png`). ISO-TRANSV-03. P.
- **ISO-CONTROLS-04 | baixa | Tela sem item de menu:** ao abrir por "Ver controles" nenhum item da sidebar fica ativo (`controls__consultor__escuro__1280.png`). Marcar "SoA" como ativo. P.
**O que funciona:** "Diagnóstico de prontidão" no cabeçalho, maturidade 3/5, "Sem política".
**Perguntas:** P-28 (o clique no controle abre o detalhe com evidências e política? Não consegui ver).

### assessment-detail (Levantamento)
**Primeira impressão:** questionário de 10 blocos com navegação lateral; limpo, campos grandes. (`img: assessment-detail__consultor__escuro__1280.png`).
**Problemas**
- **ISO-ASSESSMENT-DETAIL-01 | alta | Em 375 o formulário fica cortado.** `img: assessment-detail__consultor__escuro__375.png`: a lista de blocos (220 px) e o formulário lado a lado; sobram ~90 px de campo ("Qual", "Sel", "Bras"). Inutilizável em celular. Correção: abaixo de 768 px, blocos viram "Bloco 1 de 10" com seletor no topo e formulário em largura total. M.
- **ISO-ASSESSMENT-DETAIL-02 | média | Texto sem acento** ("Qualificacao e Perfil", "Ambiente Tecnologico", "Documentacao e Politicas"; `cod: data/assessment.js:4`). ISO-TRANSV-08. P.
- **ISO-ASSESSMENT-DETAIL-03 | baixa | Sem progresso por bloco nem indicação de salvamento:** só um ponto cinza antes de cada bloco. P.
- **ISO-ASSESSMENT-DETAIL-04 | baixa | Vinte e tantos selects idênticos "Selecione uma opção"** sem agrupar por seção/obrigatório. P.
**O que funciona:** para o orgadmin, mensagem de acesso clara: "O seu acesso não alcança estes dados… fale com quem administra o projeto" (`assessment-detail__orgadmin__escuro__1280.png`).
**Perguntas:** P-29 (o cliente preenche este levantamento ou só o comercial/consultor?).

### audit-execution (parcial)
**O que se viu:** só "Selecione uma auditoria no calendário" com botão "Voltar ao Calendário" (`img: audit-execution__consultor__escuro__1280.png`). O fluxo real de execução (checklist, achados, evidências) **não foi capturado**; não avalio.
**Problemas**
- **ISO-AUDIT-EXECUTION-01 | média | Fala em "calendário" que não existe.** `cod: grc.js:1758-1759` ("Voltar ao Calendário", "Selecione uma auditoria no calendário"); a origem é a lista "Auditorias". Texto também em Title Case ("Executar Auditoria Interna"). Correção: "Voltar às auditorias" e link na mensagem. P.
- Sem estados vazio/erro distintos (todas as capturas são iguais).
**Perguntas:** P-30 (a tela de execução para o consultor ou para o auditor interno? Quem implementa não audita, 9.2).

### comercial, leads, assessments, proposals, catalogo, config
Escopo: papéis `comercial`, `padmin` (e `consultor` para `assessments`).
**Primeira impressão:** conjunto coerente (KPIs, tabela, ação primária "Novo lead", "Nova proposta", "Novo serviço"). Bom em 1280 nos dois temas (`img: leads__padmin__escuro__1280.png`, `proposals__padmin__claro__1280.png`).
**Problemas**
- **ISO-COMERCIAL-01 | média | Seletor "Organização" empurra o título e o botão primário em 375** (ISO-TRANSV-04): `img: comercial__padmin__escuro__375.png`, `leads__padmin__escuro__375.png` ("Novo Lead" em 3 linhas, KPIs deslocados). Para o papel `comercial` (sem seletor) o 375 fica correto. P.
- **ISO-COMERCIAL-02 | baixa | "Levantamentos recentes" e "Projetos ativos" em tabelas de 3 colunas cortadas em 375** (ISO-TRANSV-02). P.
- **ISO-LEADS-01 | média | O menu mostra Leads a papéis sem permissão; GET `/api/v1/leads` devolve 403 e a tela fala de "projeto".** ISO-TRANSV-10. P.
- **ISO-PROPOSALS-01 | alta | Em 375 faltam as ações da proposta.** `img: proposals__padmin__escuro__375.png`: só Cliente e Status aparecem; Projeto, Mensalidade, "Abrir" e "Mais ações" ficam fora e o texto de abertura aparece cortado à esquerda ("um", "os do"). Fluxo comercial inutilizável em celular. ISO-TRANSV-02/04. M.
- **ISO-PROPOSALS-02 | baixa | Selo de status em caixa-alta mono e cores diferentes** (AGUARDANDO APROVAÇÃO laranja, ACEITA verde, EXPIRADA cinza): texto + cor, ok; apenas "VISUALIZADA" fica cortado em 375. P.
- **ISO-CATALOGO-01 | média | Preço, situação e ações fora da vista em 375** (`catalogo__padmin__escuro__375.png`: só Nome, Norma e Tipo) e "Mostrar arquivados" sem 24 px. ISO-TRANSV-02. P.
- **ISO-CONFIG-01 | baixa | Controle nativo "Choose File / No file chosen" em inglês** (`config__padmin__escuro__1280.png`); estilizar com texto próprio ("Escolher arquivo"). P.
- **ISO-CONFIG-02 | baixa | `GET /api/v1/org/logo` devolve 404 na carga** (`auto:` requisicoes_com_falha; console_erros): é o caso "sem logo", mas aparece como erro no console. Responder 204. P.
- **ISO-CONFIG-03 | baixa | Papel `comercial` vê "Somente leitura: quem altera a configuração é o administrador da consultoria"** em texto simples no meio da tela; bom, mas poderia desabilitar os campos visualmente (parecem editáveis). P.
**O que funciona:** "Proposta nasce de um lead, com os serviços do catálogo. O documento é congelado ao gerar" (regra explicada na tela); pré-visualização do número ("NESS-2026-001"); unidade ao lado do campo.
**Perguntas:** P-31 (o comercial trabalha em celular? define se 375 é obrigatório aqui).

### politica (ignorada)
Ignorada: todas as capturas mostram "Sem projeto ativo" ou o título de outra tela, a rota exige id de política que o robô não passou. Sem imagem utilizável para escuro/claro/375. Recomendo recapturar com id real antes de avaliar (inclui `~modal` e `~erro`).

## 3. Perguntas de produto (não são defeitos comprovados)

- **P-01** Cliente e leitor: a tela de login em todas as capturas é sessão expirada do robô ou o `GET /api/v1/projects` realmente devolve 401 para esses papéis? (Se real, a persona que aprova não entra: seria crítica.) Recapturar com sessão válida.
- **P-02** Quem usa o n.iso em celular: consultor, cliente que aprova, auditor? Define se 375 é meta de design ou "funciona".
- **P-03** O menu mostrar Comercial/Leads/Propostas/Preços para consultor e cliente ocorre só sem projeto ativo ou também com projeto?
- **P-04** A régua de fases do Painel mede passos do plano ou conformidade? Hoje ela diz "0 de 7" com programa "Em operação".
- **P-05** O dirigente (`dirigente`: Painel, Jornada, SoA, Papéis, Assistente) precisa de um resumo executivo em 10 s? Hoje vê o mesmo painel do consultor.
- **P-06** "Concluir com exceção" é decisão do consultor ou precisa de aprovação do cliente? Onde fica registrada?
- **P-07** O Assistente da Jornada sempre propõe e nunca grava (o texto diz "Nada é salvo"). A revisão do consultor é medida (taxa de aceite)?
- **P-08** Definição de "cobertura" na SoA: aplicabilidade, implementação ou evidência?
- **P-09** Quem designa a Direção: a consultoria ou o cliente? Ver "consultores são designados pelo administrador do cliente ou da consultoria".
- **P-10** Contexto e escopo (4.3) devem viver em Contexto ou na fase 3 da Jornada ("Definição do escopo")?
- **P-11** Importação de ativos por planilha existe nesta tela? O Painel vazio promete "Ou importar uma planilha".
- **P-12** Clicar numa célula da matriz de riscos filtra a lista?
- **P-13** A aceitação de risco (que é do cliente) tem lugar visível em Riscos ou só em "Minhas aprovações"?
- **P-14** Postura de segurança do fornecedor: preenchida pelo consultor ou pelo fornecedor por questionário?
- **P-15** Pessoa cadastrada em "Pessoas e parceiros" e em "Papéis e comitê": são o mesmo registro?
- **P-16** O cliente aprova política em "Políticas e normas" ou só em "Minhas aprovações"? Qual o caminho de 3 cliques?
- **P-17** Treinamento: quem lança o registro, o colaborador (portal) ou o consultor?
- **P-18** Ciência de políticas: o consultor precisa assinar "a sua" ciência? A ação principal deveria ser "Nova ciência por link"?
- **P-19** Auditor interno: a ness. audita o que implementa (9.2 diz que não)? Quem pode ser "Auditor" no modal?
- **P-20** Onde se registra a verificação de eficácia da ação corretiva (10.2)?
- **P-21** O formulário de incidente não tem tipo, gravidade e ativo: é intencional (versão mínima) ou falta?
- **P-22** Análise crítica: ata e decisões ficam onde? Só "Pauta" aparece.
- **P-23** Evidência: o cliente assina aqui ou em "Minhas aprovações"? O papel "CEO" é fixo?
- **P-24** RoPA e RIPD no n.iso para projeto só 27001: por design (27701) ou escopo de módulo?
- **P-25** Assistente: conversa não salva é decisão ou limitação? Consultor reabre o raciocínio?
- **P-26** O comercial deve ver "Custo interno por PD" e margem alvo?
- **P-27** Métricas do SGSI: entrada manual ou derivada de Controles/Evidências/Incidentes?
- **P-28** Linha de controle em `controls` abre detalhe? (Não visível nas capturas.)
- **P-29** Levantamento: preenchido pelo cliente? Em que papel?
- **P-30** Tela de execução da auditoria: para quem e com que fluxo?
- **P-31** Comercial em celular: uso real?

## 4. Lacunas da jornada e telemetria (ux-validate)

Personas e JTBD aplicados ao que está visível:
- **Consultor que implanta 27001/27701:** "montar o SGSI e provar ao auditor". Bem servido: Jornada, SoA com justificativa obrigatória, Evidências com status, documentos ligados a controles. Lacunas: busca/ordem em Controles (ISO-CONTROLS-01), resultado de importação perdido (ISO-DOCUMENTOS-01), pauta da análise crítica sem dados vivos (ISO-MGMT-01), organizar políticas em lote (ISO-ORGANIZAR-POLITICAS-01), nenhum "retomar de onde parei" fora da Jornada.
- **Cliente que responde e aprova:** "saber o que aprovar, aprovar e ver o efeito". **Não verificável** (seção 0). O que se vê para o `orgadmin`: tabela de Evidências com Ações cortada (ISO-EVIDENCE-01), mensagem de acesso clara, e a tela de organizar políticas é um beco sem saída (ISO-ORGANIZAR-POLITICAS-03).
- **Leitor/auditor:** link de leitura gerado em Auditorias (ISO-AUDITS-02); a visão do auditor não foi capturada.

Jornada: Painel -> "Ver as ações" -> Ações corretivas funciona (fila de urgência no topo). Quebra: Painel -> "Revisar a SoA" leva a uma tabela de 93 linhas sem filtro "sem justificativa" pré-aplicado (verificar; não vi o filtro aplicado nas capturas). Onde falta atalho: de Controles para a evidência; de uma política para os controles que ela cobre (o contrário existe).

**Telemetria ausente** (verificado: nenhum `track`, `analytics`, `telemetr` em `frontend/src`). Eventos mínimos para medir a jornada do consultor: `jornada_passo_concluido`, `jornada_passo_pulado`, `jornada_excecao`, `soa_justificativa_salva`, `soa_filtro_usado`, `politica_importacao_resultado` (criados/ignorados), `assistente_proposta_aceita/rejeitada`, `evidencia_assinada`, `aprovacao_tempo_ate_decisao`, `erro_carga` (status, tela), `toast_erro` (tela), `tabela_rolagem_horizontal` (para ISO-TRANSV-02), `viewport_estreito_uso` (para P-02). Sem isso não dá para saber se 375 é usado.

## 5. (a) Problemas transversais (resumo)

ISO-TRANSV-01 (toast de erro sem estilo), 02 (tabelas cortadas), 03 (375 com trilho), 04 (seletor de organização), 05 (contador sem rótulo), 06 (item ativo oculto), 07 (modal Fechar), 08 (sem acento), 09 (vazios), 10 (menu x permissão), 11 (alvos), 12 (h3 após h1), 13 (Title Case/anglicismos), 14 (tooltips presos), 15 (formatos). Mais: ausência de telemetria e a lacuna de evidência de cliente/leitor.

## 6. (b) Top 15 priorizado

1. ISO-TRANSV-02 / ISO-EVIDENCE-01: tabela cortada esconde "Assinar/Revisar" (alta, P).
2. ISO-TRANSV-01: toast de erro sem estilo (alta, P).
3. P-01 (bloqueio de evidência): recapturar cliente/leitor; se for real, vira crítica.
4. ISO-CONTROLS-01: lista de controles sem busca/ordem (alta, P-M).
5. ISO-DOCUMENTOS-01: resultado de importação some em 4 s (alta, M).
6. ISO-ASSESSMENT-DETAIL-01: levantamento cortado em 375 (alta, M).
7. ISO-PROPOSALS-01 / ISO-TRANSV-04: proposta sem ações em 375 e rolagem horizontal do padmin (alta, M).
8. ISO-TRANSV-03: menu de 375 sem rótulos (alta, M).
9. ISO-SOA-01: "100% de cobertura" enganoso (média, P).
10. ISO-TRANSV-10 / ISO-LEADS-01: menu mostra Comercial/Preços a quem não pode (média, P).
11. ISO-GOVERNANCE-01: bloqueios de assinatura invisíveis (média, P).
12. ISO-ORGANIZAR-POLITICAS-01: 93 linhas iguais, sem ação em lote (média, M).
13. ISO-ACKNOWLEDGMENTS-02: validação por toast (média, P).
14. ISO-SOA-02: busca da SoA sem anel de foco (média, P).
15. ISO-TRANSV-08: textos sem acento em telas voltadas ao cliente (média, P).

## 7. (c) Quick wins (menos de 1 h cada)

| # | Arquivo:linha | Mudança |
|---|---|---|
| 1 | `frontend/src/style.css:623` (ou `ui.js:222`) | `.toast-error { border-left-color: var(--danger); }` ou mapear `error` para `danger` |
| 2 | `frontend/src/style.css:645` | `.table-container { overflow-x: auto }` |
| 3 | `frontend/src/views/compliance.js:838` | remover `outline:none` do `#soa-search` |
| 4 | `frontend/src/views/compliance.js:1769,1793` | acentuar "ciência", "eletrônica", "políticas" |
| 5 | `frontend/src/data/assessment.js:4` e blocos | acentuar títulos e textos dos 10 blocos |
| 6 | `frontend/src/lista.js:58,93` | contagem com unidade ("n itens") |
| 7 | `frontend/src/views/privacy.js:437` | traduzir e dar selo a `residual_risk_level` |
| 8 | `frontend/src/views/grc.js:940` | `toLocaleString('pt-BR')` no percentual |
| 9 | `frontend/src/views/grc.js:1758-1759` | "Voltar às auditorias" e texto da mensagem |
| 10 | `frontend/src/views/partes.js:77` | vazio com botão "Importar do projeto" |
| 11 | `frontend/src/style.css:1426-1431` | `.org-seletor` com `flex-wrap` e `min-width:0` abaixo de 640 px |
| 12 | `frontend/src/style.css:2310` | régua em 1 coluna abaixo de 640 px |
| 13 | `frontend/src/style.css:1882` | `.pn-equiv summary { padding: 6px 0; min-height: 24px }` |
| 14 | `frontend/src/ui.js:380,399` | `<h3>` -> `<h2>` no vazio e no erro |
| 15 | `frontend/src/views/grc.js:781,847` | índice de confiança neutro e "—" até haver dado |
| 16 | `frontend/src/views/monitor.js:46,695` | "Métricas do SGSI"; "Salvar alterações" |
| 17 | rolagem do menu | `scrollIntoView({block:'nearest'})` no item ativo após `navigate` (ISO-TRANSV-06) |

## 8. Cobertura (36 telas do inventário)

Avaliadas com imagem: dashboard, comercial, leads, assessments, proposals, catalogo, config, project, soa, governance, stakeholders, context, assets, risks, vendors, partes, areas, documentos, training, acknowledgments, audits, capa, incidentes, mgmt, evidence, ropa, dpia, ai, settings, metrics, organizar-politicas, titular (via incidentes), controls, assessment-detail.
Parcial: audit-execution (só estado "selecione").
Ignorada: politica (captura inválida).
Papéis vistos: consultor, orgadmin, padmin, comercial, dirigente (só telas dele). Cliente e leitor: só tela de login (limitação).
Estados: normal, vazio, erro, modal vistos; carregando só em 4 telas (seção 0).
