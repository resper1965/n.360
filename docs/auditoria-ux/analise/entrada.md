# Fluxo de entrada do n.360: da URL ao módulo certo

Base: `resper1965/n.360` em `078cd0c` (código lido em `/home/user/n.360`), capturas `ux/shots2` e `ux/shots3`, inventário v2, plano `ux/PLANO-UX-UI.md`. Somente leitura: nada foi editado nem executado. IDs `UX-T*`, `N360-*`, `CL-*`, `PRV-*`, `PR-*`, `D-*` são do plano e só são referenciados, não repetidos.

Legenda de tipo: **[D]** defeito comprovado (código ou imagem); **[O]** opinião de design; **[I]** inferência a confirmar (não medido).

---

## 0. Como a entrada realmente funciona (fatos do código)

1. **Três cascas por CAMINHO, um só HTML.** O servidor entrega o mesmo `frontend/login.html` em `/`, `/iso`, `/privacy` e `/ot`. `produtoAtual()` (`produto.js:53`) lê o caminho e `aplicarCasca()` (`produto.js:310`) troca marca, título, texto de abertura e esconde itens de menu por `data-foraDoProduto`.
2. **Trocar de módulo é navegar de página.** `irPara()` (`produto.js:92`) faz `location.assign`. Tudo reinicia: bundle, `/auth/me`, `loadAll` (6 chamadas paralelas, `globals.js:1397`), poll de notificações. O que sobrevive à troca é só `localStorage.niso_activeProject` e dois `sessionStorage` (aviso e filtro).
3. **O hub (`/`) não é um módulo**: lista projetos (`GET /carteira`) e cada linha tem "Abrir no n.x" (`painel.js:354`). Sem projeto ativo no hub (`globals.js:1628`, `painel.js:46`).
4. **Telas de módulo pedidas no hub** vão ao módulo por `?tela=` (`router.js:50-55`, `produto.js:185-235`), e o módulo consome o parâmetro no boot.
5. **Pós-login** (`initApp`, `globals.js:1584-1690`): `/` → Início; `/privacy` e `/ot` → Painel do módulo; `/iso` → Painel; `?tela=`/aviso/Bancada → tela pedida; sem projeto → `semAcesso`.
6. **Troca de módulo dentro do módulo**: abas `n.iso | n.privacy | n.ot` ao lado do título, **só quando a tela é o Painel** (`produto.js:496`, decisão do dono de 19/10/2026 no comentário) e o link de rodapé "Abrir este projeto no n.x", que oferece **um** módulo só (`produto.js:452`: `outro = produto === 'iso' ? 'privacy' : 'iso'`).
7. **Sessão**: inatividade (30 min cliente, 8 h equipe, `auth.ts:296-303`) → tela "Sessão expirada" com senha (bom); teto absoluto de 24 h e qualquer 401 de rota → `doLogout()` sem mensagem.

---

## 1. Mapa atual por persona (jornada por fase)

Duração: **[I]** estimada pelo número de telas e carga local medida (0,8 a 1,1 s até estável, 13 requisições, `data/LEIAME.md`); não foi medida em aparelho real nem em produção.

### 1.1 Consultor da ness. (vários clientes)

| Fase | Ação | Ponto de contato | O que pensa | O que sente | Dor | Duração |
|---|---|---|---|---|---|---|
| Abrir endereço | digita `n360.ness.com.br` ou usa favorito de `/iso` | login (imagem `shots2/publica/login__publico__escuro__1280.png`) | "Qual app é este?" | neutro | texto cita só n.iso e n.privacy (n.ot não existe na apresentação) ENT-01 | 1-2 s |
| Login | e-mail, senha, Enter (3 ações); MFA 6 dígitos se ativo (auto-envia) | `standard-login-box`, `mfa-login-box` | "É rápido" | confiante | MFA opcional, sem convite a ativar (pergunta Q4) | 5-15 s |
| Início (hub) | lê a lista "Projetos por urgência" | `shots2/n360/inicio__consultor__escuro__1280.png` | "Qual deles primeiro?" | pressionado ("4 precisam de você hoje") | mesmo nome de empresa em linhas seguidas; coluna "Entrar" sem cabeçalho útil (N360-inicio-01); seletor lateral diz "Nenhum projeto escolhido" | 5-10 s |
| Entrar no módulo | clica "Abrir no n.iso" (1) | botão da linha | "Vai abrir o projeto certo?" | ok | **recarga completa**, tela em branco por ~1 s; o clique entra no projeto E no módulo (dois conceitos num botão) ENT-02 | 1-3 s |
| Trabalhar | Painel do projeto | `shots2/iso/dashboard__consultor__escuro__1280.png` | "Onde estou?" | ok | título "Painel" igual nos 3 módulos; marca só no logo; sem caminho "cliente › projeto › módulo" ENT-03 | contínuo |
| Trocar de módulo | clica aba no Painel (1) ou, fora do Painel, link de rodapé | abas `#modulo-seletor`, rodapé | "Como vou ao n.privacy?" | hesita | fora do Painel só o rodapé e só **um** outro módulo; do n.ot não se chega ao n.privacy ENT-02 | 3-10 s |
| Trocar de cliente | seletor nativo lateral (2 toques) | `#sidebar-project-select` | "Meu outro cliente" | ok | lista sem busca; nos módulos muda o projeto mas fica na mesma tela (`project.js:117-127`) | 3-5 s |
| Sessão morre | 24 h ou revogada | login sem explicação | "Perdi o trabalho?" | irritado | ENT-05 | - |

Toques até a primeira ação útil: **5 a 6** (3 login + 1 "Abrir no" + 1 do item mais urgente), **2 cargas de página**. Perde-se: favorito `/iso` após sessão morta (cai no **primeiro** projeto da lista, ENT-04) e na troca de módulo fora do Painel.

### 1.2 Dirigente de organização direta, primeiro acesso por convite

| Fase | Ação | Ponto de contato | Pensa | Sente | Dor | Duração |
|---|---|---|---|---|---|---|
| E-mail | clica "Criar minha senha" (1) | `services/emails.ts:18-32`, link `/#convite=` | "Do que se trata?" | curioso | convite vai a `/` (hub), sem dizer qual módulo foi contratado | 5 s |
| Criar senha | 2 campos + "Criar senha e entrar" (3) | `auth-convite-criar-senha__publico__escuro__1280.png` | "Preciso decorar uma senha de 8+" | ok | não mostra quem convidou nem a organização; sem mostrar/ocultar senha (N360-auth-08) | 20-40 s |
| Termos | 2 caixas + "Aceitar e entrar" (3), se houver pendência | `auth-aceite-legal__publico__escuro__375.png` | "Tenho que ler tudo?" | atrito | botão desabilitado parecido com o habilitado (N360-auth-06) | 15-60 s |
| Início | vê "Nenhum projeto ainda" | `shots2/n360/inicio__dirigente__escuro__1280.png` | "Que funil? Eu não vendo nada" | confuso | texto de funil comercial que a org direta não tem (N360-inicio-02) ENT-06 | 10 s |
| Criar projeto | "Novo projeto" (1) + assistente de 6 passos | `empresa.js:258-296` | "Quanto falta?" | cansado | sem promessa do que vem depois; nome "projeto" vs "programa" | 3-8 min |
| Entrar no módulo | "Abrir no n.iso" (1) | fim do assistente (`empresa.js:258`) | "Agora sim" | alívio | **segunda recarga**; Painel com "Primeiros passos" | 3 s |

Toques até a primeira ação útil ("Definir o escopo"): **cerca de 15 interações em 7 telas**, 2 cargas. Perde-se no Início vazio e no assistente.

### 1.3 Cliente que só vai aprovar

| Fase | Ação | Ponto de contato | Pensa | Sente | Dor | Duração |
|---|---|---|---|---|---|---|
| E-mail de pedido | clica link (1) | e-mail com `/?tela=meus-pedidos` (`produto.js:511-525`) | "Preciso decidir" | pressionado | a tela de login não diz que o link o levará à aprovação | 3 s |
| Login | 3 ações (+MFA) | login | "De novo?" | neutro | sessão do cliente expira em 30 min: reautentica no lugar (bom, `auth-reautenticacao__publico__escuro__1280.png`) | 10 s |
| Minhas aprovações | abre o pedido (1) | `meus-pedidos` direto (`telaPedida`) | "É esse?" | ok | caminho bom: o `?tela=` sobrevive ao login | 5 s |
| Decidir | senha + decisão (2-3) | modal do pedido | "Vale mesmo?" | ok | - | 20 s |
| Se abrir o endereço "nu" | Início do projeto dele | `shots3/n360/inicio__normal__cliente__escuro__1280.png` | "Onde aprovo?" | ok | "Esperando a sua decisão" vem primeiro (bom); depois 3 módulos com régua; seletor diz "Nenhum projeto escolhido" com projeto aberto (CL-glob-06) | 10 s |

Toques: **7 a 9** pelo e-mail, **1 carga**. Caminho mais limpo do produto. Perde-se se o link venceu ou se a sessão cai (ENT-05).

### 1.4 Técnico de campo no celular (375 px)

| Fase | Ação | Ponto de contato | Pensa | Sente | Dor | Duração |
|---|---|---|---|---|---|---|
| Abrir | favorito `/ot` ou `/` | login em 375 (`login__publico__escuro__375.png`) | "Onde digito?" | impaciente | formulário só começa a ~420 px, logotipo duas vezes (N360-auth-03) | 5 s |
| Login | e-mail, senha, Entrar (3) | teclado do celular | "Sol na tela" | ok | alvos de 15 px nos links (N360-auth-01) | 15 s |
| Início (se entrou por `/`) | vê "Nada esperando a sua decisão" e a linha do n.ot | `shots2/n360/inicio__tecnico__escuro__375.png` | "Só quero meu site" | irritado | degrau inútil (1 projeto, 1 módulo); **texto sobreposto** na linha do módulo e régua cortada; trilha de 72 px fixa (UX-T03) ENT-07 | 5 s |
| Entrar no n.ot | "Abrir no n.ot" (1) | botão | "Vai?" | espera | recarga com 1,4 MB em rede móvel (ENT-11) | 2-6 s [I] |
| Trabalhar | "Meu trabalho" | `ot-painel__tecnico__escuro__375.png` | "Cadê meu site?" | ok | "Nenhuma pendência calculada…" sem próximo passo | contínuo |

Toques até a primeira ação útil: **7 a 8** pelo hub, **5** pelo favorito `/ot`; 2 cargas (1 pelo favorito). Perde-se no Início de 375 e se a trilha esconder o rótulo.

### 1.5 Comercial

| Fase | Ação | Ponto de contato | Pensa | Sente | Dor | Duração |
|---|---|---|---|---|---|---|
| Login | 3 ações | login `/` | "Quero meus leads" | neutro | cai no hub, que não é dele | 10 s |
| Início | vê "Nenhum projeto ainda" e menu só com "Agentes" | `shots2/n360/sem-acesso-produto__comercial__escuro__1280.png` | "Onde está o Comercial?" | perdido | `globals.js:1059-1066` esconde `nav-inicio`; itens do funil são `SO_ISO` e somem no hub; tela Agentes diz "Esta conta não conecta agente" (e o item aparece para ele) ENT-09 | 10-30 s |
| Achar o funil | botão "Criar projeto" do vazio (1), que leva a `/iso?tela=leads` | `produto.js:382` | "Eu não crio projeto" | desconfiado | o rótulo promete outra coisa; recarga | 3 s |
| Trabalhar | funil no n.iso | `leads` | "Agora sim" | ok | - | contínuo |

Toques: **5**, 2 cargas, **alto risco de desistir** na tela 2.

### 1.6 O que muda por papel (aterrissagem e escolha)

| Papel | Pousa em | Escolha de projeto | Menu do hub | Observação |
|---|---|---|---|---|
| consultor | Início (carteira) | lista + "Abrir no" | Início, Minhas aprovações, Conta (Projetos, Usuários, Segurança, Modelos, Agentes) | multi-cliente |
| consultoria_admin / dirigente | Início (carteira ou vazio) | idem; cria projeto | + Identidade (direta: só ele) | org direta sem funil (N360-inicio-02) |
| org_admin | Início com o projeto dele já aberto | fixo (`client_project_id`) | Início, Minhas aprovações, Gestão de Equipe | não vê lista de projetos (`router.js:41`) |
| cliente colaborador (`org_user`) / técnico | idem, projeto fixo | fixo | Início, Minhas aprovações | técnico = `org_user` com sites em `ot_site_acessos` |
| leitor (`client`) | idem, projeto fixo | fixo | idem | vê os 3 módulos mesmo sem uso (CL-glob-02, UX-T09) |
| comercial | Início vazio | nenhuma | só Agentes (ENT-09) | trabalha em `/iso?tela=leads` |
| platform_admin | Início (todas as organizações) | + seletor de organização "Atuando em" (`organizacoes.js:54-85`) | + Organizações, API Keys | **quarto nível de contexto** (organização) sobre projeto e módulo |
| stakeholder | `meus-pedidos` (`globals.js:1659`) | nenhuma | só Minhas aprovações | |

---

## 2. Respostas explícitas

### (1) O que o usuário precisa entender e onde o produto não diz

Modelo mental real: **organização (consultoria ou empresa direta) → cliente → projeto → módulos (n.iso, n.privacy, n.ot) → telas**, com **um cadastro único** que serve aos módulos (`AGENTS.md`, "Um cadastro só").

Onde o produto **não** diz **[D]**:
- A abertura do `/` fala de "módulos n.iso (…) e n.privacy (LGPD)" e **omite o n.ot** (`produto.js:328`, texto da casca `n360`; imagem do login). O terceiro app só aparece no Início, num botão.
- O Início diz "Ver situação mostra cada módulo… Abrir no entra nele" (`painel.js` `telaDaLista`, `pn-apoio`), mas nunca define "projeto", "módulo" nem a relação entre eles.
- O que cada módulo é aparece em `DESCRICAO_DO_MODULO` (`produto.js:462`), mas só na visão do cliente (linha de módulo), não na lista do consultor.
- "Cliente Exemplo" repetido em 5 linhas (um projeto por módulo no seed) **[O]**: a lista é por projeto, mas lê-se como por cliente.
- O vocabulário alterna "projeto / programa / cliente / empresa" (D-11).

### (2) Como cada módulo "carrega"

Resposta curta: **não é um shell único com menu filtrado nem hub-e-raio de iframe: são três páginas do mesmo bundle, escolhidas pelo caminho, e cada troca é uma recarga completa.** O hub (`/`) é a quarta casca, com menu curto. O que muda ao trocar: texto da marca (`n.iso`/`n.privacy`/`n.ot`), título da aba, conjunto de itens do menu e o texto de abertura do login. **Não muda**: cor de destaque (só um ciano; `style.css` não tem tema por `data-produto`, só alturas do menu do n.privacy, `style.css:1737-1739`), estrutura do cabeçalho, nem o título da tela inicial: é "Painel" nos três (`painel.js:585`, `ROTULOS_PRIVACY` `produto.js:152`).

O usuário **sabe em qual módulo está?** Parcialmente **[D]**: logo "n.iso" no canto (um `span`, **não é link** ao Início, `login.html:277`), título da aba e, só no Painel, as abas de módulo. Fora do Painel não há indicação além do menu. Em 375 o logotipo vira "|" na trilha (`inicio__tecnico__escuro__375.png`).

### (3) 1 projeto vs vários; 1 módulo vs 3; sem projeto

| Caso | Hoje | Evidência | Problema |
|---|---|---|---|
| Vários projetos (equipe) | Início = lista; escolha explícita | `painel.js:370-390` | bom; sem busca no seletor lateral (nativo) |
| 1 projeto, cliente | Início já traz o projeto dele aberto, mas o seletor lateral diz "Nenhum projeto escolhido" | `shots3/n360/seletor-projeto__focado__leitor__escuro__1280.png` | CL-glob-06 |
| 1 projeto × 1 módulo (técnico) | Início continua sendo degrau | `shots2/n360/inicio__tecnico__escuro__1280.png` | ENT-07 |
| 3 módulos | botões por módulo na linha; régua por módulo | `inicio__consultor` e `inicio__normal__cliente` | bom, mas ENT-01 |
| Módulo sem projeto ativo | pega `S.projects[0]` em silêncio | `globals.js:1670-1681`, `painel.js:37-41` | ENT-04 |
| Sem projeto nenhum | "Nenhum projeto ainda" (equipe) ou "Você ainda não tem acesso a um projeto" (cliente) | `produto.js:368-388` | texto de funil errado p/ direta (N360-inicio-02); sem a quem pedir por nome |
| Sem módulo | "Você não tem acesso ao n.x" + "Abrir o n.360" | `produto.js:391-410` | não oferece "pedir acesso" |
| Módulo do projeto mas não da pessoa | linha "Sem acesso" com explicação | `painel.js:166-176` | ok |

### (4) Erros e becos

| Caso | Comportamento | Veredito |
|---|---|---|
| Sessão por inatividade | tela "Sessão expirada" com senha, rascunho preservado | **bom** |
| 401 de rota ou teto de 24 h | `doLogout()` → login em branco; apaga `niso_activeProject`; mensagem "Sua sessão terminou" é criada (`api.js:24,52`) e **nunca exibida na entrada** (`doLogout` não chama `mostraErroLogin`) | **[D]** ENT-05 |
| Poll de 60 s derruba sessão ociosa em outra aba | cada ciclo toma 401 e desloga sem aviso | **[D]** (consequência do anterior, `globals.js:1108,1687`) |
| Link profundo `?tela=` ou `/ot?desvio=` sem sessão | sobrevive ao login | **bom** |
| Link profundo com sessão morta no meio do uso | o estado (tela, projeto) é de memória; volta ao Painel | **[D]** ENT-05 |
| Link de e-mail para outro projeto que o ativo | **não verificado** (`abrirAviso`) | **[I]** Q8 |
| MFA | código auto-envia no 6º dígito, contador de 30 s, recuperação (bom). Sessão pendente fica no `localStorage`; recarregar no passo volta ao login sem aviso | **[D]** menor |
| Convite vencido | tela de erro com orientação (`auth-convite-erro`) | **bom** |
| SSO | só lado ness. visto; não há tela de SSO por projeto (LEIAME) | **[I]** |
| Aceite de termos | barra a entrada; "Recusar e sair" | **bom**; N360-auth-06 |

### (5) Tempo e ruído de carga

- **Medido** (LEIAME v2): JS 1.396 kB (368 kB gzip), CSS 125 kB, 13 requisições, 9 chamadas de API na carga, 0,8 a 1,1 s até estável em máquina local, Painel 71 ms (piso do robô).
- **Comprovado no código [D]**: `vite.config.js` tem entrada única `login.html` e nenhum `import()` dinâmico (`grep` = 0): o hub carrega as telas dos três módulos, `loadAll` pede leads, levantamentos, controles e estatísticas mesmo no Início e para o técnico (`globals.js:1397`; CL-glob-01 já cobre o `assessment` do cliente).
- **Recarga por módulo [D]**: cada "Abrir no" repete tudo (o navegador guarda o JS em cache, mas reanalisa 1,4 MB e refaz as chamadas).
- **Flash de identidade [D]**: `login.html:6,32-35` traz "n.iso | ness. Agentic GRC" e o título "Conformidade ISO conduzida…" fixos; `aplicarCasca` só corrige depois do bundle. Em `/` e `/ot` o usuário vê um instante a marca errada em conexão lenta **[I: duração]**.
- **Fonte externa** em `<link>` do Google Fonts bloqueia a primeira pintura **[I]**.
- Efeito percebido em celular 4G: **não medido**; é hipótese e deve ser medida (Lighthouse/WebPageTest em aparelho médio) antes de priorizar o corte do bundle.

---

## 3. Problemas (ENT-NN)

Esforço: P < 0,5 dia, M 0,5-2 dias, G > 2 dias.

| ID | Sev. | Tipo | Problema | Evidência | Correção | Esf. |
|---|---|---|---|---|---|---|
| ENT-01 | Alta | D (texto) + O | O produto não ensina "organização → projeto → módulos". A abertura do `/` omite o n.ot; o Início não define projeto nem módulo | `produto.js` `aplicarCasca` (ramo `n360`); `login.html:34`; `painel.js` `pn-apoio`; imagem login 1280 | Abertura cita os 3 módulos, só os do contrato quando já logado. Uma frase fixa no Início: "Cada projeto é um programa de um cliente. Ele pode ter n.iso, n.privacy e n.ot; abra pelo módulo que você vai trabalhar." Glossário D-11. | P |
| ENT-02 | Alta | D | Trocar de módulo é recarga e a rota só existe no Painel; o rodapé oferece **um** módulo (do n.privacy não se chega ao n.ot; do n.ot só ao n.iso) | `produto.js:452` (`outro`), `:496`; `irPara` `produto.js:92`; decisão do dono 19/10/2026 citada no comentário | Seletor de módulo permanente no topo da barra lateral (não ao lado do título, que foi o motivo do dono), com os módulos da pessoa no projeto; troca preserva a tela equivalente (`aliasDaTela`). Depende de D-02 fase 2 | M |
| ENT-03 | Alta | D + O | "Onde estou?" fraco: título "Painel" igual nos 3 módulos, mesma cor, logo não é link, sem caminho cliente › projeto › módulo | `painel.js:585`, `ROTULOS_PRIVACY`, `login.html:277`, `style.css` sem `data-produto` de cor | Cabeçalho com "Cliente › Projeto" e um selo do módulo; logo vira `<a>` ao Início; título "Painel do n.iso"; borda superior do módulo em tom próprio (token novo) | M |
| ENT-04 | Alta | D (código) / I (frequência) | Módulo sem projeto ativo escolhe **o primeiro da lista** em silêncio (após sessão morta, outro navegador, favorito). Risco de agir no cliente errado | `globals.js:1670-1681`, `painel.js:37-41`, `doLogout` limpa `niso_activeProject` (`globals.js:633`) | Com >1 projeto e nenhum lembrado: tela "Escolha o projeto" (lista com busca); com lembrado: usar e mostrar faixa "Você está em X. Trocar". Nunca `projects[0]` | M |
| ENT-05 | Alta | D | Sessão morta sem aviso e sem retorno: login em branco, projeto esquecido, tela perdida; poll de 60 s derruba aba ociosa. Estende PRV-TRV-02/D-32/PR-20 | `globals.js:616-633`, `api.js:24,46-52`, `globals.js:1687`; teto 24 h `helpers.ts:886`, `auth.ts:296-303` | `doLogout(motivo)` mostra "Sua sessão terminou. Entre de novo." na entrada; guarda `niso_activeProject` e a rota (`?tela=`/`?ot=`) para a volta; no teto de 24 h usar a mesma reautenticação por senha em vez de logout | P (aviso) + M (retorno) |
| ENT-06 | Média | D | Primeiro acesso do dirigente da org direta: Início vazio fala de funil comercial e "Novo projeto" não promete nada; convite não mostra organização nem módulos contratados | `produto.js:368-388`; `emails.ts:18`; `auth-convite-criar-senha__publico__escuro__1280.png`; N360-inicio-02 (referência) | Trilho de 1 passo (D-29): "Bem-vindo, {nome}. Seu contrato: n.iso + n.privacy. Crie o primeiro projeto (empresa, programa, pessoas)". Texto por `org_tipo`. Convite: "Convidado por {nome} para {organização}" (o token já resolve o e-mail) | P-M |
| ENT-07 | Média | D (imagem) + O | Início é degrau obrigatório para 1 projeto × 1 módulo (técnico, leitor); em 375 a linha do módulo tem **texto sobreposto** | `globals.js:1664`; `inicio__tecnico__escuro__375.png`; N360-inicio-03/UX-T03 (referência) | "Entrada direta": 1 projeto e 1 módulo → `irPara` ao módulo, com "n.360" no rodapé para voltar. Corrigir o CSS da linha `pn-m` em ≤640 px | M |
| ENT-08 | Média | D | Seletor de projeto muda de significado: no hub vira "navegação" (abre o primeiro módulo e recarrega); mostra "Nenhum projeto escolhido" com projeto aberto; nativo, sem busca; anel de foco da face não aparece na captura focada **[I: confirmar]** | `project.js:116`; `globals.js:728-733`; `shots3/n360/seletor-projeto__focado__leitor__escuro__1280.png`; CL-glob-06 | No hub, esconder o seletor (D-02: "seletor só em módulo") e deixar a lista escolher. Nos módulos, combobox com busca quando >7 projetos, nome do projeto como texto para quem tem 1 | M |
| ENT-09 | Média | D | Comercial sem caminho no hub: sem Início nem Comercial no menu; só "Agentes", que diz "Esta conta não conecta agente"; o funil só aparece no botão "Criar projeto" do vazio | `globals.js:1059-1066`; `produto.js:382` (`SO_ISO` some no hub); imagem `sem-acesso-produto__comercial__escuro__1280.png` | `initApp`: papel `comercial` em `/` → `irPara('/iso?tela=comercial')`. Em D-03 virar seção "Comercial" do hub. Esconder "Agentes" para quem não conecta (já no plano UX-T09) | P |
| ENT-10 | Média | D + O | Becos de acesso: "Você não tem acesso ao n.ot / a um projeto" manda "pedir a quem administra" sem dizer quem nem dar ação | `produto.js:368-410` | Mostrar o administrador do projeto (nome e e-mail, dado que a API já tem em Usuários) ou botão "Pedir acesso" que envia aviso a ele (P0-1 mantido: nunca concede sozinho) | M |
| ENT-11 | Média | D (código) / I (efeito) | Um bundle de 1,4 MB para os 4 cascos, recarregado a cada troca; `loadAll` pede dados que o hub e o técnico não usam; marca "n.iso" estática antes do JS | `vite.config.js`; `globals.js:1397`; `login.html:6,32-35`; LEIAME (medidas) | (a) script externo de mesma origem (`<script src>`, dentro do CSP), de 3 linhas, que aplica marca e título pelo caminho; (b) `loadAll` por produto e papel; (c) `manualChunks` por módulo com `import()` por `produtoAtual()`. Medir antes e depois | P (a) / M (b) / G (c) |
| ENT-12 | Média | D | Celular: formulário abaixo de ~420 px, trilha de 72 px permanente, popover de conta truncado ("Encerrar s…") e sem Início visível no módulo | `login__publico__escuro__375.png`; `menu-usuario-gaveta__aberto__cliente__escuro__375.png`; UX-T03, N360-auth-03, CL-glob-05, D-01 (referência) | Já planejado em PR-04/PR-20; acrescentar apenas "n.360 / Início" visível na gaveta e no rail | P (extra) |

O que **não** é problema (para não cortar o que funciona): link profundo `?tela=` e `#convite=` sobrevivem ao login; reautenticação por inatividade preserva rascunho; MFA auto-envia; as três casca respeitam a trava do servidor (`modulos.ts`).

---

## 4. Fluxo desejado

Reaproveita **D-02** (hub com seções por papel, seletor só em módulo, 2 fases), **D-29** (Início por papel; dirigente com trilho de 1 passo; técnico sem item vazio), **D-32** (401 com aviso) e **D-03** (comercial no hub). Muda só o que o plano ainda não cobre: entrada direta, seletor de módulo permanente, projeto nunca silencioso.

### 4.1 Passo a passo

1. **Endereço.** Abertura cita os módulos do contrato (ENT-01); marca certa desde o primeiro quadro (ENT-11a).
2. **Login.** Senha (+MFA) ou SSO; convite mostra "Convidado por X para a organização Y".
3. **Barreiras antes de tudo**: termos e troca de senha, uma vez.
4. **Decisão de aterrissagem** (no cliente, em `initApp`):
   - `?tela=`/aviso/link profundo → tela pedida;
   - comercial → funil;
   - stakeholder → Minhas aprovações;
   - 1 projeto × 1 módulo → módulo direto;
   - demais → Início.
5. **Início por papel (D-29).** Consultor: carteira "o que vence hoje"; dirigente sem projeto: trilho de 1 passo; cliente: "Esperando a sua decisão" e o projeto.
6. **Entrar.** Um botão por linha: "Abrir" → o módulo mais urgente em destaque, os outros num menu.
7. **Em módulo**: cabeçalho "Cliente › Projeto" + selo do módulo; seletor de módulo e de projeto na parte de cima da barra; título "Painel do n.iso".
8. **Trocar módulo**: mesma tela equivalente, mesmo projeto, sem perguntar.
9. **Trocar projeto**: combobox com busca; vale para o módulo atual (só os que o têm).
10. **Voltar ao Início**: logo é link e há item "Início" no topo do menu de módulo.
11. **Sessão**: inatividade e 24 h → reautenticar no lugar; 401 inesperado → login com "Sua sessão terminou" e retorno à tela e ao projeto.

### 4.2 Diagrama

```mermaid
flowchart TD
  A[Endereço n360, /iso, /privacy, /ot ou link de e-mail] --> B{Sessão válida?}
  B -- não --> L[Login: senha ou SSO, MFA, convite]
  L --> T{Termos ou troca de senha?}
  T -- sim --> T2[Aceite uma vez]
  T -- não --> D
  T2 --> D
  B -- sim --> D{Destino}
  D -- link profundo ou aviso --> M[Tela pedida no módulo certo]
  D -- comercial --> C[Funil no n.iso]
  D -- stakeholder --> P[Minhas aprovações]
  D -- 1 projeto e 1 módulo --> M
  D -- demais --> I[Início por papel D-29]
  I -- sem projeto, dirigente --> N[Trilho: criar o primeiro projeto]
  I -- lista --> E[Abrir projeto no módulo]
  N --> E
  E --> M
  M --> S[Cliente › Projeto › Módulo + seletor de módulo e de projeto]
  S -- trocar módulo --> M
  S -- trocar projeto --> M
  S -- Início --> I
  M -- 401 ou 24 h --> R[Reautenticar no lugar ou login com aviso e retorno]
  R --> M
```

---

## 5. Wireframes (ASCII)

### 5.1 Pós-login / Início (consultor)

```
┌───────────────┬───────────────────────────────────────────────────────────────┐
│ n.360         │  Início                                              [sino 1] │
│───────────────│───────────────────────────────────────────────────────────────│
│ ▸ Início      │  Como funciona: cada projeto é o programa de um cliente.      │
│   Aprovações  │  Ele pode ter n.iso, n.privacy e n.ot. Abra pelo módulo.      │
│ CONTA         │                                                               │
│   Projetos    │  ■ Atenção hoje   5 projetos · 4 precisam de você             │
│   Usuários    │  [ buscar cliente ou situação                    ]  [só atrasados]│
│   Segurança   │  ┌──────────────────────────────────────────────────────────┐ │
│   Agentes     │  │ Acme S.A.  · Projeto ISO+LGPD     ■ 2 prazos vencidos    │ │
│ SISTEMA ▸     │  │ n.iso  n.privacy                  2 ações vencidas       │ │
│               │  │                       [ Abrir n.iso ▾ ]  Ver situação    │ │
│               │  ├──────────────────────────────────────────────────────────┤ │
│               │  │ Usina Beta · Projeto OT           ■ 1 sonda parada       │ │
│               │  │ n.ot                              2 desvios abertos      │ │
│               │  │                       [ Abrir n.ot  ]    Ver situação    │ │
│               │  └──────────────────────────────────────────────────────────┘ │
│ U Consultor ▲ │  (sem seletor de projeto aqui: a lista é a escolha, D-02)     │
└───────────────┴───────────────────────────────────────────────────────────────┘
Menu "Abrir n.iso ▾": n.privacy · Só ver situação.   Técnico (1×1): esta tela não aparece.
```

### 5.2 Seletor de projeto e de módulo (dentro de um módulo)

```
┌──────────────────────┐
│ n.360 ‹ Início       │   ← logo/“Início” sempre link
│ MÓDULO               │
│ [n.iso][privacy][ot] │   ← só os do projeto E da pessoa; o atual marcado
│ PROJETO              │
│ ┌──────────────────┐ │
│ │ Acme S.A.      ▾ │ │   ← combobox; com >7 itens abre busca
│ └──────────────────┘ │
│   ┌─ buscar… ──────┐ │
│   │ Acme S.A.   ✓  │ │   ← só projetos com este módulo
│   │ Beta Energia   │ │
│   │ Gama Saúde     │ │
│   └────────────────┘ │
│ ...menu do módulo... │
└──────────────────────┘
Sem projeto ativo e >1 projeto: tela cheia "Escolha o projeto" (nunca o primeiro em silêncio).
Com 1 projeto: nome como texto, sem caret.
```

### 5.3 Indicação de módulo atual (cabeçalho)

```
┌───────────────────────────────────────────────────────────────────────────┐
│▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔ borda de 3 px no tom do módulo ▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔│
│ Acme S.A. › Projeto ISO+LGPD › [ n.iso ]           [ + ação da tela ]  🔔 │
│ Painel do n.iso                                                           │
└───────────────────────────────────────────────────────────────────────────┘
Celular (375): "[ n.iso ] Acme S.A. ▾" numa linha só; o menu abre pelo selo.
```

---

## 6. Perguntas de produto (separadas)

1. **Q1** Aterrissagem: sempre o hub, ou o último módulo e projeto usados (como o favorito `/iso` já faz)? Impacta ENT-07.
2. **Q2** Quem pode pular o Início (1 projeto × 1 módulo)? Só técnico e leitor, ou todos?
3. **Q3** Os três módulos devem parecer **apps** (tom próprio, cabeçalho próprio) ou **frentes** de uma casca só? Define a ambição de ENT-03.
4. **Q4** MFA obrigatório para equipe da ness. e para dirigente? Hoje é opcional (nenhuma política em `auth-policy.ts`).
5. **Q5** O dono decidiu em 19/10/2026 que as abas de módulo ficam só no Painel. Reabrir, com o seletor na barra lateral em vez do cabeçalho?
6. **Q6** Teto de 24 h absoluto: manter com reautenticação no lugar, ou sessão deslizante?
7. **Q7** "Projeto" é o nome certo para o cliente final, ou "programa"? (D-11)
8. **Q8** Link de e-mail de aviso para projeto diferente do ativo: trocar de projeto sozinho ou perguntar?
9. **Q9** Pedido de acesso a módulo (ENT-10): quem recebe, e vale para o n.ot, que é concedido pessoa a pessoa (P0-1)?
10. **Q10** Comercial deve ter seção própria no hub (D-03) ou aterrissar direto no n.iso?

---

## 7. Mini-plano de PRs (≤4)

| PR | Escopo | Arquivos | Critério de aceite | Ordem/risco |
|---|---|---|---|---|
| **E-1 Sessão e retorno** | ENT-05, parte de ENT-04 | `globals.js` (`doLogout`, `initApp`), `api.js`, `login.html` | U: 401 → entrada mostra "Sua sessão terminou" (`role=alert`); E2E: após reautenticar, volta à mesma tela e ao mesmo projeto; nenhum login deixa `niso_activeProject` de outra pessoa (`loadProjects` já limpa, `globals.js:1383`). Conjunto com PR-20 e D-32 | baixo; primeiro |
| **E-2 Modelo mental e aterrissagem** | ENT-01, 06, 07, 09, parte de 12 | `produto.js`, `globals.js:1620-1690`, `painel.js`, `style.css` (≤640) | U: abertura cita os 3 módulos; `initApp` por papel (comercial → `/iso?tela=comercial`; 1×1 → módulo); dirigente da direta vê trilho sem "funil"; E2E nos 5 personas com **≤ o número de toques da seção 1** menos 1; sem texto sobreposto em `inicio__tecnico__375` | médio; depende de D-29, D-03 |
| **E-3 Onde estou** | ENT-02, 03, 04 (restante), 08, 10 | `login.html`, `produto.js` (`atualizarSeletorDeModulo`, `atualizarLinkCruzado`), `project.js`, `globals.js` | seletor de módulo visível em **toda** tela de módulo, com todos os módulos da pessoa (incl. n.ot a partir do n.privacy); logo é link; seletor de projeto some no hub e nunca escolhe `projects[0]` em silêncio; acessibilidade: `aria-current`, foco visível, 44 px. Depende de PR-17 (menu fase 1) e D-02 fase 2 | maior; toca o menu inteiro e `e2e/ot.spec.js` (rótulos travados, UX-T20) |
| **E-4 Carga** | ENT-11 | `frontend/public/marca.js` carregado por `<script src>` no `login.html` (mesma origem, dentro do CSP), `globals.js` (`loadAll` por produto), `vite.config.js` | (a) marca e título certos no primeiro quadro; (b) hub e técnico sem chamadas a leads/levantamentos/controles/estatísticas (teste de rede por papel); (c) chunk inicial do hub ≤ 40% do atual (**meta a calibrar** após medir em aparelho real); medir antes e depois | (a) e (b) baratos; (c) isolado, por último |

Ordem sugerida: E-1 → E-2 → E-3 → E-4(a,b) → E-4(c).

---

## 8. Crítica de design e acessibilidade nos pontos de decisão (resumo)

- **Login**: hierarquia clara no desktop; em 375 o formulário abaixo de ~420 px (N360-auth-03). Alvos de 15 px (N360-auth-01). Erro de senha fala por `role=alert` (bom), borda vermelha sem texto por campo (decisão de plano PR-20).
- **MFA**: campo único, `inputmode=numeric`, auto-envio ao 6º dígito, contador. Bom. Contador "expira em Ns" muda a cada segundo dentro de região lida? **[I]** conferir `aria-live`.
- **Reautenticação**: título, motivo e rascunho preservado; "Sair e descartar" claro. Referência de qualidade para ENT-05.
- **Início**: botão primário único por linha (bom), mas 3 botões empilhados em linha de 100 px (N360-inicio-01). Cor de estado acompanhada de texto (bom).
- **Seletor de projeto**: `<select>` nativo invisível sobre uma "face" `aria-hidden` (`login.html:281-288`); nome acessível correto (`globals.js:757`); anel de foco da face **[I: confirmar]**.
- **Menu**: `div role=link` sem `href` (UX-T20), sem `aria-current` fora do router; abas de módulo são `<nav aria-label="Módulo">` com `aria-current` (bom).
- **Troca de página**: a recarga não anuncia nada a leitor de tela e devolve o foco ao `body` **[I]**.

---

Ponytail: não rodei o app nem medi tempo em aparelho real, então os tempos e o efeito do bundle em celular são estimativa; "anel de foco do seletor", "`aria-live` do contador MFA" e "link de e-mail para outro projeto" ficaram como [I]. Risco: ENT-03 e ENT-02 mexem no menu inteiro e contrariam uma decisão do dono (19/10/2026); precisam de resposta à Q5 antes de entrar em PR.
