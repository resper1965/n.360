# Auditoria de UX/UI, Fase B2: cliente e leitor

Base: `origin/main` 8231825, ambiente local fictício (wrangler na 8799, aberto por `http://127.0.0.2:8799`). Nada do produto foi editado.
Papéis auditados (nomes do produto):

| Nome nesta auditoria | Papel no produto | Rótulo na tela | Observação |
|---|---|---|---|
| cliente | `org_user` | "Colaborador do Cliente" | o que responde, anexa evidência, aprova |
| leitor | `client` | "Cliente" (no SSO: "Cliente (leitura)") | o que só lê |

Os dois têm projeto fixo (`client_project_id`) e, nesta rodada, os três módulos (iso, privacy, ot). Evidências ficam em `ux/shots3/<produto>/<tela>__<estado>__<papel>__<tema>__<largura>.png`; verificações de teclado e de 375 px em `ux/shots3/verif/` e `ux/data/verif3*.json`; cenas abertas em `ux/data/cenas3-*.json`; públicas em `ux/data/pub3-*.json`.

## 0. Por que as capturas anteriores caíram no login (causa)

1. Os arquivos `auth-<papel>.json` sobreviveram de uma rodada anterior e guardavam sessões que já não existiam no banco novo (`preparar-login.js` pula quem "já tem" arquivo). Toda captura de cliente/leitor começava em 401 e o app mostrava o login. Não era o limite de 20 logins por 5 min: 8 logins (um por papel) bastaram; o limite só atrasou o login do robô quando o `seed` consumiu a cota.
2. Um segundo motivo, do ambiente e não do produto: depois de milhares de requisições o runtime local do wrangler passou a responder 500 (`Maximum call stack size exceeded` em `lerChecagens`, `src/middleware/auth.ts`). O `/health` seguia 200 (o vigia não o via), o app tomava 500/401, chamava `POST /auth/logout` e a sessão era apagada: cliente e leitor "caíam no login" no meio da corrida. A v3 reinicia o wrangler entre corridas e confere cada captura (`status: LOGIN` se o `#login-overlay` aparecer; zero nas corridas válidas).
3. Mudanças de dados feitas só no ambiente local: `usuario_modulos` de cliente e leitor com iso+privacy+ot; catálogo de requisitos semeado (`POST /requisitos/semear`, estava vazio: "Cobertura da LGPD" abria em branco); cliente com acesso aos sites s2 e s5 do n.ot (como o técnico) e dois pedidos de aprovação para ele; proposta real gerada com termos configurados.

## 1. Cobertura entregue

1.603 PNG em `ux/shots3/` (cliente 792, leitor 710, públicas 76), zero capturas na tela de login (`status: LOGIN` = 0 em 1.953 registros). Detalhe na seção 9.

## 2. Resumo

Contagem por severidade (34 achados): **Alta 5, Média 12, Baixa 17**. Perguntas de produto: 9.

O que mais pesa:
- O leitor (`client`) vê botões de escrita que o servidor recusa: a interface só esconde para `org_user` (CL-glob-02).
- O cliente que aprova decide em um modal em que os botões Aprovar/Recusar ficam abaixo da dobra e o foco cai no campo de senha (CL-ped-01).
- A 375 px o menu vira trilha de 72 px: funciona como gaveta, mas só dois ícones úteis aparecem, o sino abre um popover cortado e as tabelas só chegam à coluna Ações por rolagem horizontal da área de conteúdo, sem indício (CL-mob-01, CL-notif-02, CL-mob-02).

## 3. Verificações em navegador real (4a a 4d)

### 4a. Ordem de Tab em `leads` e `project`: a "armadilha de foco" é falso positivo?

**Sim, falso positivo.** Teclado real (Chromium, 60 a 70 Tab).
- `leads` (comercial): ordem coerente (link "Pular para o conteúdo", recolher menu, seletor de projeto, grupos e itens do menu, conta, "+ Novo Lead", cinco "Ver Detalhes", filtros de data, "Aplicar", sai da página e volta ao início). Cada `input type=date` consome **4 Tab** no mesmo elemento (dia, mês, ano, botão do calendário do Chromium); o robô conta "o mesmo elemento duas vezes seguidas" e marca armadilha. O foco sai do campo no quarto Tab.
- `project` (Jornada, na verdade `navigate('project-detail')`): mesma causa: `input[date]#bancada-prazo` aparece 4 vezes seguidas (`ux/data/verif3d.json`). Sem repetição fora dos campos de data; passa pelo corpo da página e recomeça. Reproduzido com cliente e consultor em 1280 e cliente em 375.
- Nota: na rodada anterior `project` era aberto como `navigate('project')`, que para o cliente é o Painel; a Jornada é `project-detail` (inventário `abrir.args`). Corrigir no robô: tratar `input[type=date]` como até 4 paradas.
- Evidências: `shots3/verif/4a-leads-comercial.png`, `4a-jornada-cliente-1280.png`, `4a-jornada-cliente-375.png`.
- Ressalva real que apareceu no teste: a ordem de Tab passa por **14 paradas do menu** antes do conteúdo (há "Pular para o conteúdo", que ameniza) e os itens do menu são `div role="link"` com `tabindex`, não `a`/`button`.

### 4b. `/requisitos*` responde 401 para cliente, leitor e técnico? É intencional? O `api.js:99` mostra login por isso?

**Não responde 401.** Com sessão válida: `GET /api/v1/requisitos?fonte=lgpd`, `/requisitos/fontes` e `/projects/:id/requisitos-situacao` dão **200** para cliente, leitor e técnico (o catálogo é global, "todos leem": `src/routes/requisitos.ts`). `/requisitos/mapeamentos/resumo` dá 403 (só administrador da plataforma). O 401 só ocorre **sem token** ou com sessão que não existe mais.
Era o mesmo defeito de ambiente da seção 0: sessões mortas. E `api.js:99` (`if (r.status === 401 && p !== '/api/v1/auth/login' && !autoatendimentoMfa) throw sessaoTerminada(...)`) está certo: **qualquer** 401 numa chamada comum é tratado como sessão terminada e leva ao login; por isso uma sessão apagada parecia "login em tudo".
Observação de produto (não é defeito): como todo 401 derruba a sessão, um 401 inesperado vindo de uma rota (bug de middleware) desloga o usuário sem mensagem. Vale distinguir "sessão expirada" de "401 de rota" no log.

### 4c. 375 px: menu em trilha de 72 px com « / » funciona como gaveta? Alvos? A página é utilizável?

**Funciona como gaveta, com ressalvas.** (`verif3.json` e `verif3b.json`; `shots3/verif/4c-*.png`)
- Nasce recolhido (`#sidebar.collapsed`, largura 72, `body` com `padding-left: 72px`). Botão « / »: **24×24 px** (`aria-label` troca entre "Expandir navegação" e "Recolher navegação", `aria-expanded` correto).
- Abre a 232 px **por cima** do conteúdo (o conteúdo não se move: começa em x=72). Fecha com Esc (foco volta ao botão), com clique fora e ao escolher um item (testado: "Jornada" leva à tela e recolhe). Sem fundo escurecido (scrim): o conteúdo continua visível e legível atrás da gaveta, o que confunde.
- Trilha fechada: dos 23 itens só 2 aparecem como ícones (os grupos Implementação, Operacional, Privacidade, Inteligência começam recolhidos e seu conteúdo some na trilha). Para chegar a "Riscos" é preciso abrir a gaveta e abrir o grupo: dois toques. Ícones sem rótulo; o logotipo "n.iso" e o seletor de projeto ficam cortados ("I", "PR").
- Alvos: itens da trilha 71×32; toggle 24×24 (passa o mínimo 24 do WCAG 2.2 AA, falha o 44 recomendado); sino 29×29. Das 47 áreas interativas no Painel, 45 estão abaixo de 44 px e 2 abaixo de 24 px (`entry-more` 105×22).
- Conteúdo útil: 302 px (375 − 72). Sem rolagem horizontal da página na maioria das telas; **Jornada** tem 413 px (CL-jor-01).

### 4d. Tabelas no 375: a coluna Ações é alcançável por rolagem interna?

**Não há rolagem interna da tabela; a rolagem é da área de conteúdo inteira.** `.table-container` tem `overflow: visible` (`ui.js:renderDataTable`), sem `role="region"`, `tabindex` ou sombra; o `#content` (`overflow-x: auto`) é quem rola. Medido (cliente): Riscos 828 px de tabela para 302 de conteúdo, Evidências 1114 (leitor 1187), Documentos 794, Fornecedores 586, Auditorias 621, Atividades (RoPA) 525, Fornecedores LGPD 950, Ações corretivas 600, Sites do n.ot 485, Desvios 705. Rolando `#content` até o fim a última coluna (Ações) **fica visível** em todas (largura do botão 52 a 92 px, alturas 27 a 33 px), mas:
1. a rolagem leva junto o título, os filtros e o cabeçalho da página (tudo some à esquerda);
2. nada indica que há mais colunas à direita (sem sombra, sem seta);
3. em teclado, só chega à coluna Ações quem tabula até lá (o foco rola sozinho).
Correção: envolver a tabela em um contêiner `overflow-x:auto` com `role="region"`, `aria-label` e `tabindex="0"`, com sombra de borda, e fixar a primeira coluna; ou, a 375 px, mostrar cada linha como cartão com a ação visível.

## 4. Quadro "o que cliente e leitor veem de menu, por módulo"

Fonte: `__menu_visivel__` das corridas (itens visíveis na barra) e cenas `menu-*` (`shots3/<módulo>/menu-<módulo>__completo__...`).

| Módulo | Cliente (org_user) vê | Leitor (client) vê | Não veem (corretamente) | Deveria sumir (devolve 403 ou só serve a quem edita) | Falta |
|---|---|---|---|---|---|
| n.360 (hub) | Início, Minhas aprovações | igual | Projetos, Usuários, Organizações, Identidade, Segurança do projeto, Modelos de fornecedor, Chaves de API, Conectar agente, Trilha | nada | "Trilha da minha sessão" só no menu de conta (ok); falta atalho a "Meu projeto" quando o Início não tem projeto escolhido |
| n.iso | Minhas aprovações, Painel, Jornada, SoA, Papéis e comitê, Partes interessadas, Contexto, Ativos, Riscos, Fornecedores, Pessoas e parceiros, Áreas, Políticas e normas, Treinamento, Ciência de políticas, Auditorias, Ações corretivas, Incidentes, Análise crítica, Evidências, Tratamentos (RoPA), RIPD, Assistente (22) | os mesmos 22 | Comercial, Leads, Levantamentos, Propostas, Catálogo, Configuração, Configurações | **Leitor**: itens cujas telas trazem botões de escrita (Riscos, Evidências, SoA, Análise crítica: CL-glob-02). Papéis e comitê e SoA disparam `PUT /controls/:id` e `GET /projects/:id/agentes` (403) | uma marca de "somente leitura" no cabeçalho do leitor; indicador do que mudou desde a última visita |
| n.privacy | Painel, Empresas, Áreas, Ativos, Titulares, Dados de titular, Parceiros, Pessoas, Atividades, RIPD, LIA, Cobertura da LGPD, Gaps, Riscos, Fornecedores, Avaliações, Questionários, Solicitações, Incidentes, Consentimentos, Arquivos, Políticas e normas, Referência jurídica, Assistente etc. (27) | os mesmos 27 | Importação, Configurações | "Dados de titular" (a rota `/data-subject` aceita só platform_admin, consultor e org_admin: perguntar se cliente e leitor devem ver o item), "Empresas" e "Parceiros" para quem só tem um projeto | exibição do que o titular pediu para cliente que só lê |
| n.ot | Painel, Sites, Desvios, Assessment RO-CB.BR.01, Relatórios, Sites em implantação (6) | **só Painel, Assessment e Relatórios** (3) (o servidor diz: "o seu papel lê o Painel, o Assessment e os Relatórios") | Acessos, Sondas, Agente, Integração, Fornecedores | para o cliente, Sites e Implantação aparecem mesmo sem site atribuído (lista vazia) | nenhum atalho de exportação (a Exportação do inventário só aparece a quem edita; ver P-6) |

O n.ot do leitor está correto no menu; o n.iso e o n.privacy do leitor não: o filtro por papel existe para o n.ot e não para o resto.

## 5. Achados por tela

Severidade: Alta (impede ou engana a tarefa principal), Média (atrito claro ou falha de acessibilidade com contorno), Baixa (polimento). Esforço: P (horas), M (1 a 2 dias), G (mais).

### 5.1 Global: casca, menu, sino, seletor

**CL-glob-01. Média. 403 em toda carga.** `window.loadAssessments` (`frontend/src/globals.js:1373`) pede `GET /api/v1/assessments` a todo papel com `comercial_ativo`; cliente e leitor levam 403 em cada carga de página (`loadAll`), e 403 de `/assessments/:id` e `/answers` ao abrir `assessment-detail`. Evidência: `requisicoes_com_falha` em `res3-escuro-*-normal.json`; console com 5 a 25 erros 403 por corrida. Correção: guardar como `loadLeads` (`ehEquipeNess()`), não por `comercialAtivo()`. Esforço P.

**CL-glob-02. Alta. O leitor vê botões que o servidor recusa.** Só `org_user` é tratado como somente leitura no front (`grc.js:32-33,99`, `monitor.js:1140-1141,1178,1267,1303`, `compliance.js:1597-1637`); `client` não. Efeito medido no leitor (cenas `botoes-*`, `evidence-botoes`, `risks-botoes`): "+ Novo Risco" (Riscos), "Assinar CEO", "Revisar (Líder SGSI)", "Avaliar com IA", "Ligar a controles", "Requisitos e validade" (Evidências), "Editar Ata" (Análise crítica), justificativas editáveis na SoA. Todos terminam em 403 "Read-only role cannot perform write operations" (`src/middleware/auth.ts:398-428`, a lista de escritas permitidas é a mesma para os dois papéis). Para o leitor ("só lê") isso é a pior quebra de expectativa: o botão existe, o clique falha. Evidência: `shots3/iso/evidence__normal__leitor__escuro__1280.png`, `shots3/iso/risks__normal__leitor__escuro__1280.png`, `ux/data/cenas3-leitor-escuro-1280.json`. Correção: um único `somenteLeitura(user)` (`['org_user','client'].includes(role)`) usado em todas as telas, e teste que varre as views por `S.user.role === 'org_user'`. Esforço M.

**CL-glob-03. Média. A SoA grava ao sair do campo mesmo sem mudança e mostra erro a quem não pode editar.** `compliance.js:968` liga `data-action-blur="__saveSoAJustification"` em cada justificativa; sair do campo (inclusive por Tab) dispara `PUT /controls/:id` e, para cliente e leitor, o toast "Erro ao salvar justificativa" (visível por cima do cartão do usuário em `shots3/iso/risks__normal__cliente__escuro__1280.png`: o toast vazou da tela anterior). O leitor teve 6 PUT 403 só ao percorrer a SoA com Tab; o cliente, 2. Correção: gravar só se o valor mudou; campo `readonly` com texto explicando para papéis sem edição. Esforço P.

**CL-glob-04. Baixa. "Completar o cadastro" para quem não pode.** É o primeiro botão do Painel (`painel.js:82`) e abre "Dados da empresa" em modo "Somente leitura: quem edita é a equipe da consultoria e o administrador do cliente" (`cenas3-cliente-claro-1280.json`, cena `empresa-modal`, campos todos `ro`). O verbo promete ação que o papel não tem e compete com "Ler e aprovar". Correção: "Ver dados da empresa" para quem lê, e sem destaque. Esforço P.

**CL-glob-05. Baixa. Menu de conta e papel truncados.** "Trilha da minha sess…" e "Encerrar s…" cortados no menu de 191 px; o papel "COLABORADOR DO C…" cortado no cartão (`#sidebar-user-role` 174 px em 135). Evidência: `shots3/iso/menu-usuario__aberto__cliente__escuro__1280.png`. Correção: alargar o menu a 240 px ou permitir quebra; título do papel por extenso no `title`. Esforço P.

**CL-glob-06. Baixa. Seletor de projeto desabilitado sem explicação.** O cliente tem `#sidebar-project-select` `disabled` e, no n.360, ele diz "Nenhum projeto escolhido" / "Selecione um projeto..." (`cenas3-cliente-escuro-1280.json`, `seletor-projeto`). Um select desabilitado que pede escolha passa a ideia de erro. Correção: mostrar o nome do projeto do cliente como texto, sem controle. Esforço P.

**CL-glob-08. Baixa. O rótulo do papel não diz "somente leitura".** O leitor aparece como "Usuário leitor / CLIENTE" (`shots3/ot/menu-ot__completo__leitor__escuro__1280.png`) e o Painel do n.ot lhe diz "Um pedido espera a sua decisão" com "Ler e aprovar". Correção: "Leitor" ou "Cliente (leitura)" no cartão, como no SSO. Esforço P.

**CL-tema-01. Baixa. Tema claro: ciano sobre claro a 2,46:1.** O ponto do logotipo ("n.360") e o marcador `.pn-ponto` do Painel usam `rgb(0,173,232)` sobre `rgb(248,250,252)`: 2,46:1 (mínimo 4,5, ou 3 para texto grande). O logotipo é isento (WCAG 1.4.3), o marcador não. Fora isso, 1280 em claro não reprovou contraste de texto em nenhuma das 104 telas do cliente (`res3-claro-cliente-1280-normal.json`; as 300 a 400 reprovações a 375 são o rótulo de seção transparente da trilha, falso positivo). Esforço P.

**CL-glob-07. Baixa. Alvos pequenos.** Sino 29×29, toggle do menu 24×24, itens da trilha 71×32, "Abrir"/"Baixar" 52×27 (a 1280: 44 áreas abaixo de 24 px por corrida; verificação do robô `alvos.abaixo24`, mas muitas são o próprio texto-link). Esforço M.

### 5.2 Sino (notificações)

**CL-notif-01. Média. Popover do sino sem estado exposto.** `#notif-badge` é um `div role="button" aria-haspopup="true"` sem `aria-expanded` (lido `null` depois de abrir) e o painel vazio diz só "Sem notificações" (1280: `shots3/iso/notificacoes__aberto__cliente__escuro__1280.png`); o painel cobre o botão "Completar o cadastro" sem moldura de popover. WCAG 4.1.2. Correção: `button` com `aria-expanded`, foco no primeiro item, Esc fecha, texto "Você está em dia" com link para Minhas aprovações. Esforço P.

**CL-notif-02. Alta (375 px). Popover do sino cortado.** A 375 o painel abre com cerca de 58 px de largura, à esquerda do sino, mostrando uma faixa vazia (o texto "Sem notificações" não aparece): `shots3/iso/notificacoes__aberto__cliente__escuro__375.png`. O sino é o único caminho para avisos (prazo vencido, pedido novo). Correção: popover com `max-width: calc(100vw - 24px)` e `right: 12px`. Esforço P.

### 5.3 Início e Painel

Funciona e é a melhor tela do cliente: "Sua vez: 2 pedidos esperam a sua decisão", lista "Esperando a sua decisão" com **Ler e aprovar** em destaque (`shots3/iso/menu-usuario__aberto__cliente__escuro__1280.png`, `...menu-iso__completo__cliente__claro__1280.png`).

**CL-painel-01. Baixa. Contadores do menu sem rótulo.** "Painel 5", "Fornecedores 2", "Ações corretivas 3", "Evidências 4": o número é do que está atrasado ou do que é do cliente? Ninguém diz; o leitor de tela lê "Painel 5". Correção: `aria-label` ("5 itens pedem atenção") e legenda no `title`. Esforço P.

### 5.4 Minhas aprovações e decisão (cliente aprova, aceita risco)

**CL-ped-01. Alta. No modal de decisão os botões ficam abaixo da dobra e o foco cai na senha.** Modal do pedido (1280×800): título, tabela de campos com rolagem própria (`ESTRATÉGIA DE TRATAMENTO` cortada), hash e, só depois, "Sua senha", "Motivo" e **Fechar / Recusar / Aprovar** (`shots3/n360/pedido-aprovar-modal-1__modal__cliente__claro__1280.png`: o botão Aprovar não está visível). O foco inicial vai para o campo de senha (borda azul), pulando o conteúdo que a pessoa vai aprovar; no 375 o modal ocupa a tela e as ações ficam no fim de uma rolagem dupla (`...pedido-aprovar-modal-0__modal__cliente__claro__375.png`). Aprovar risco residual é uma decisão com efeito jurídico: a leitura deve vir antes do campo e as ações devem ficar fixas no rodapé. Correção: rodapé fixo do modal, foco no título (ou no primeiro campo do resumo), região de conteúdo com rolagem única. Esforço M.

**CL-ped-02. Média. Inglês e valor cru no aceite de risco.** O resumo mostra "Nível do risco: Critical", "Nível residual: Low", "Estratégia: Mitigate" (`cenas3-cliente-claro-1280.json`, `pedido-modal`; o modal de aceite do risco usa `rotuloDe`, o modal do pedido não). O cliente aprova um risco "Critical" que virou "Low" sem a escala do produto (1 a 25). Correção: mesma função de rótulos. Esforço P.

**CL-ped-03. Baixa. A lista mostra "Aguardando você" para um pedido que, ao abrir, está "Substituído".** Primeira rodada: o item "Aceite do risco: Servidor de arquivos" abre com "situação: Substituído. O documento mudou depois deste pedido. Um pedido novo está em Minhas aprovações" e sem botões. A substituição só é conferida ao abrir (`conferirVigencia`). Em dado real isso acontece quando a consultoria edita o risco depois de pedir. Correção: conferir ao listar; ou o aviso trazer o botão "Abrir o pedido novo". Esforço M.

**CL-ped-04. Baixa. Texto ambíguo no lote.** Cada item tem uma caixa desabilitada com "Abra o pedido para marcar" e, no topo, "Aprovar selecionados (0)" mais "Aceite de risco: um por vez, fora do lote" em texto corrido (`shots3/n360/meus-pedidos-com-itens__normal__cliente__claro__1280.png`). Correção: esconder a caixa quando o tipo não vai em lote. Esforço P.

### 5.5 Evidências (cliente anexa)

Funciona: "+ Enviar evidência" abre modal com foco dentro (cenas `evidence-modal`: campos "Controle ISO (opcional)" e "Arquivo", formatos aceitos listados) e é permitido a cliente e leitor (`/evidence/upload` está na lista). Pontos:

**CL-evid-01. Baixa. Coluna "Hash (SHA-256)" ocupa largura útil.** `0000000000000000...` truncado no meio de uma tabela de 9 colunas (`shots3/iso/evidence__normal__cliente__escuro__1280.png`); para o cliente a tarefa é "o que falta e quando vence". Sugestão: esconder o hash atrás de "Detalhes". "Mais ações" guarda "Ver avaliação" e "Requisitos e validade". Esforço P.

### 5.6 Atividade de tratamento (RoPA) com id real

Abre pelo estado da página (`abrirAtividade` / `abrirRopaEntrevista`), nunca por `?ropa=`: o inventário anterior tinha um endereço que não existe (`ropa-atividade-url` caía em "Nenhuma atividade aberta"). Capturas: `shots3/privacy/ropa-ficha-guiada__guiado__...`, `ropa-ficha-abas__normal__...`, `ropa-ficha-aba0..8-*` (as 9 abas), `ropa-ficha-editar-tentativa__erro__...`.

**CL-ropa-01. Média. A ficha não tem endereço.** Atualizar a página (F5), colar o link ou voltar do navegador leva ao Painel do n.privacy, e o progresso da "Entrevista guiada" (27 perguntas) perde o lugar (`cenas3-*`, cena `ropa-ficha-recarga`: o endereço fica `/privacy`, o texto volta a "Cliente Exemplo / CNPJ / Encarregado"; só `?modo=guiado&aba=escopo` sobrevive). Para quem responde em vários dias é a tela mais frágil. Correção: `?ropa=<id>` na URL e leitura na casca. Esforço M.

**CL-ropa-02. Média. Mistura de leitura e edição.** Para o cliente os campos aparecem desabilitados (cinza no tema claro, `...ropa-ficha-editar-tentativa__erro__cliente__claro__1280.png`: a tentativa de digitar não mudou o valor), mas a ficha traz "Editar nome", "Editar" (Responsável, Áreas), "Ações", e a coluna lateral "Entrevista guiada: Pergunta 1 de 27 em aberto" convida a responder. O servidor recusa escrita no RoPA a `org_user` e `client` (`PUT/POST /projects/:id/ropa/...` → 403, testado por API). Ver P-2: quem responde a entrevista guiada? Esforço M.

### 5.7 Jornada

**CL-jor-01. Média (375). Rolagem horizontal da página.** `scrollWidth` 413 em 375: o botão "Mais ações" (`#mais-acoes-1-botao`) termina em x=448; o texto "38 de 145 controles..." fica numa coluna de ~90 px (`shots3/verif/4a-jornada-cliente-375.png`). Correção: quebrar o cabeçalho da Jornada em coluna a 375 px. Esforço P.

### 5.8 Telas de listas (Riscos, Evidências, Documentos, Atividades, Requisitos)

**CL-a11y-01. Média. "Abrir" repetido como nome de botão.** 7 em Riscos, 4 em Documentos e RoPA, **25 em Cobertura da LGPD** (`cenas3-*`, `botoes-*`); sem contexto o leitor de tela anuncia 25 "Abrir". WCAG 2.4.4 e 2.5.3. Correção: `aria-label="Abrir <título>"`. Esforço P.

**CL-a11y-02. Média. 49 campos sem rótulo na SoA.** Busca e, em cada linha, justificativa e seletor de maturidade só têm `placeholder` ("Buscar por ID...", "Notas do consultor..."); o robô contou 58 campos sem rótulo por corrida (`verificacoes.a11y.campos_sem_label`). WCAG 1.3.1, 3.3.2, 4.1.2. Esforço P.

**CL-a11y-03. Baixa. Salto de título h1→h3.** 39 telas no 1280 (estados vazios usam `h3` direto, ex.: "Nenhum pedido por enquanto"). Esforço P.

**CL-a11y-04. Baixa. Anel de foco sobre fundo ciano.** O robô mediu razão 1:1 no `skip-link` e no botão "Plano de trabalho" da Jornada a 375 (contorno `rgb(0,173,232)` sobre o próprio fundo ciano). O anel existe (2 px, mesma cor em todos os controles testados no 4a) mas some nos botões primários. Esforço P.

### 5.9 n.ot (cliente e leitor)

Capturas: `shots3/ot/ot-relatorios-tela__normal__...`, `ot-relatorio-conformidade-tela__normal__...`, `ot-relatorio-impresso__impressao__...` (+ PDF de 3 páginas A4).

**CL-ot-01. Baixa. Relatório de conformidade impresso.** Funciona: "Imprimir / Salvar PDF", o `@media print` esconde o shell e o resultado em A4 tem 3 páginas legíveis (`ot-relatorio-impresso__impressao__cliente__escuro__1280.pdf`, claro por desenho). Pontos: tabela de 9 colunas em A4 deixa "Justificativa ou inventário" estreita (palavras quebradas por sílaba) e quatro colunas inteiras de "—" (Evidências, Responsável, Confirmado por, Próxima revisão); na tela a tabela tem 981 px sem contêiner rolável. Esforço P.

**CL-ot-02. Baixa. Ruído de 404 e 403 nas telas de site.** Cliente: `GET /ot/sites/:id/situacao` 404 e `/sensores` 403 ao abrir um site em que não foi atribuído. O vazio de "Sites" para quem não tem site mostra lista vazia (ver P-5). Esforço P.

**CL-ot-03. Baixa. Dois indicadores de etapa discordam.** Na tela de um site o passo em destaque é "3. Revisar" (régua "Para avançar") enquanto a aba aberta é "2. Levantar" (`shots3/ot/ot-site-s2-levantar__normal__cliente__escuro__1280.png`). Esforço P.

Cliente com sites atribuídos (s2 e s5): "Sites" lista os dois com "Abrir" (`ot-sites__normal__cliente__escuro__1280.png`), funciona.

### 5.10 Páginas públicas com link válido

**Proposta** (`/proposta#token`, link gerado de verdade; três propostas: aceitar, pedir ajuste, recusar): `shots3/publica/pub-proposta-valida__normal__publico__*`, `...aceitar-aberto`, `...aceitar-validacao`, `...aceitar-preenchido`, `...aceitar-sucesso`, `...revisitar-aceita`, `...ajuste-*`, `...recusar-*`. Funciona bem: validação mostra as quatro mensagens e leva o foco ao primeiro campo; recusa em duas etapas move o foco para a pergunta de confirmação; os avisos de sucesso saem em `role="status"`.

**CL-pub-prop-01. Média. Depois de aceitar, o documento some.** O estado "Proposta aceita em 30/11/2026 por Maria..." substitui a página inteira (`...aceitar-sucesso__sucesso__publico__escuro__375.png`) e ao voltar ao mesmo link só se vê o aviso. Quem aceitou não tem como guardar o documento que aceitou (o hash está no servidor, a pessoa não tem a cópia). Correção: manter o documento e oferecer "Baixar/Imprimir cópia" no estado aceito. Esforço M.

**CL-pub-prop-02. Baixa. Marca duplicada no cabeçalho.** "n.360 ness." e "ness." empilhados a 375 (`...aceitar-sucesso__sucesso__publico__escuro__375.png`). Esforço P.

**Políticas** (`/politicas#token`, pedido real de ciência por link; o código do e-mail foi injetado no KV local porque o ambiente não entrega e-mail): `pub-politicas-valida`, `...codigo-enviado`, `...codigo-errado`, `...confirmada`.

**CL-pub-pol-01. Média. Texto do documento aparece em Markdown cru.** "# Procedimento de Backup", "## Escopo" no corpo (`shots3/publica/pub-politicas-valida__normal__publico__escuro__1280.png`); `politicas.js:111,115,315` aplicam `escapeHTML(texto)` e o `marked.min.js` já está em `public/` mas não é usado aqui. O título aparece três vezes (h1 da página, h2 do documento e "#" do texto). Esforço P.

Funciona: botão "Confirmar a leitura" desabilitado até haver código e aceite; código errado → "Código incorreto ou expirado. Peça um novo código."; sucesso "Leitura confirmada... Não há mais nada a fazer".

**Auditor** (`/auditor#token`, leitor externo): abre com "Acesso válido até 30/12/2026 ... Acesso somente leitura, preparado pela consultoria" (`pub-auditor-valida__normal__publico__*`); inclui o aviso certo.

**Documento da proposta (servidor)** (`/api/v1/propostas/:id/documento`, id real, comercial): `shots3/servidor/srv-proposta-documento-comercial__normal__...`; para cliente e leitor responde 403, correto.

**CL-srv-01. Baixa.** A resposta 403 é JSON cru (`{"error":"Forbidden: Área comercial restrita ao comercial da ness."}`) quando alguém abre o endereço no navegador (`srv-proposta-documento-cliente__erro__...`). Esforço P.

### 5.11 Casca a 375 px

**CL-mob-01. Alta. Menu em trilha: só dois ícones úteis.** Ver 4c. Sem rótulo, logotipo cortado, gaveta sem fundo escurecido. Evidência: `shots3/verif/4c-trilha-cliente.png`, `4c-gaveta-aberta-cliente.png`, `menu-iso-trilha__fechado__cliente__escuro__375.png`. Correção: mostrar os grupos expandidos na trilha ou trocar a trilha por barra superior com botão "Menu" de 44 px e gaveta com scrim. Esforço M.

**CL-mob-02. Alta. Tabelas só pela rolagem horizontal da página de conteúdo.** Ver 4d. Esforço M.

**CL-mob-03. Média. Cabeçalho e régua do Painel apertados.** Título "Painel", abas n.iso/n.privacy/n.ot e o sino ocupam 86 px e quebram em duas linhas; a régua "Começar / Levantar / Avaliar / Tratar / Operar" tem rótulos cortados ("Começa|r", "Levanta|r": `shots3/verif/4c-trilha-cliente.png`). Esforço P.

## 6. O que funciona

- "Sua vez" no Painel e em Início: o cliente vê o que espera por ele sem procurar (`n360/inicio`, `iso/dashboard`).
- Pedido de aprovação exige senha e mostra o hash da versão; recusa tem campo de motivo.
- Modal de evidência, de pedido e de aceite: foco entra no modal, Esc fecha, foco volta (cenas `evidence-modal`, `pedido-modal`: `foco_no_modal: true`).
- Gaveta no celular: abre, fecha por Esc/clique fora/escolha, foco volta ao botão (4c).
- Menu do n.ot do leitor reduzido a Painel, Assessment e Relatórios, igual ao que o servidor permite.
- Relatório do n.ot imprime em A4 sem o shell; relatórios RoPA e RIPD do servidor abrem para o cliente (200).
- Proposta pública: validação, foco e confirmação de recusa; políticas por link com código; contraste: nenhuma reprovação de contraste de texto medida a 1280 (83 elementos examinados no Painel; `contraste.reprovados: 0` em todas as corridas de 1280; a 375 as 300 "reprovações" são o rótulo transparente de seção do menu em trilha, falso positivo).
- Nenhuma rolagem horizontal da página no 1280 e nenhum `pageerror` nas telas do cliente em 1280.

## 7. Perguntas de produto

- **P-1.** `client` ("Cliente (leitura)") e `org_user` ("Colaborador") compartilham a mesma lista de escritas permitidas (`auth.ts:398`): ambos sobem evidência e documento, dão ciência, usam o Assistente, aceitam risco e decidem pedidos. O leitor deveria poder isso? Se "leitor" é só leitura, a lista precisa de papel próprio.
- **P-2.** Quem responde a Entrevista guiada do RoPA? Hoje só consultoria e `org_admin` gravam; o colaborador (`org_user`) vê a entrevista, mas não consegue gravar.
- **P-3.** O Assistente (chat) é liberado ao leitor? Ele manda texto à IA com contexto do projeto.
- **P-4.** O leitor pode ler "Dados de titular" (PII)? O item de menu aparece; a rota `/data-subject` é de platform_admin, consultor e org_admin.
- **P-5.** Cliente sem sites atribuídos no n.ot: a tela "Sites" deveria explicar "nenhum site foi atribuído a você, peça ao administrador" em vez de lista vazia? (na v2 estava vazia: o cliente de teste não tinha acesso a site algum)
- **P-6.** "Exporta com aviso de MFA": no n.ot a Exportação do inventário (com justificativa e MFA) só aparece a quem edita; o leitor não exporta nada ali, mas em n.iso e n.privacy "Exportar riscos/CSV" não passam por MFA nem justificativa, e `GET /projects/:id/export` (portabilidade, 312 linhas) responde 200 ao leitor. Qual é a regra?
- **P-7.** Depois do aceite, a proposta deve ficar visível ao signatário (cópia)? E o e-mail de confirmação leva o documento?
- **P-8.** O seletor de projeto é desabilitado para cliente com um só projeto: haverá cliente com mais de um? A UI de "trocar de projeto" some para sempre?
- **P-9.** Todo 401 derruba a sessão (`api.js:99`): é desejado também para 401 de uma rota que não seja `/auth/me`?

## 8. Pendências desta rodada

- Fluxo de aceite de risco (alçada exige CEO/CISO): o cliente de teste não tem a alçada, então o botão "Aprovar" não foi disparado; foi capturado o modal e a validação sem senha.
- Telas do n.ot por site para o leitor (403) e `ot-site-*` do cliente atribuído a s2 e s5 só foram capturadas nas corridas normais do cliente.
- Verificação de leitor de tela real (NVDA/VoiceOver) não foi feita; o nome acessível vem do DOM.

## 9. Cobertura

| Eixo | Feito |
|---|---|
| Papéis | cliente e leitor, um login por papel (token reaproveitado), projeto "Projeto Completo" com iso+privacy+ot |
| Temas e larguras | escuro e claro, 1280 e 375, em "normal" para os dois papéis (4 corridas por papel, ~100 telas cada) |
| Estados | normal 966 arquivos; vazio 155 (1280 escuro, os dois papéis); erro simulado 190 (idem); carregando 64 (só cliente, 1280 escuro); modal 35 |
| Abertos | menu do usuário, sino, seletor de projeto, painel de contexto, menu completo de iso/privacy/ot (1280 e 375; gaveta no 375), nos dois papéis e nos dois temas |
| Fichas e relatórios | RoPA guiada e em abas com id real (9 abas), relatório do n.ot na tela, impresso e em PDF, relatórios RoPA/RIPD do servidor |
| Públicas com link válido | proposta (aceitar, pedir ajuste, recusar, revisitar), políticas (código errado, confirmada), auditor; documento da proposta com id real |
| Lacunas | estado "carregando" do leitor; vazio e modais em claro e a 375; fluxo de aprovar com alçada; leitor de tela real |

Os 29 arquivos de `ux/shots3/verif/` documentam 4a a 4d.
