# Plano de UX/UI do n.360 (Fase C da auditoria)

Base: `resper1965/n.360`, `main` em `8231825`. Entradas: 6 análises da Fase B (`iso`, `privacy`, `ot`, `n360`, `publicas`, `cliente-leitor`), `data/LEIAME.md` e `data/resultados-v2.json` (3.191 capturas, 167 telas, 9 papéis, escuro e claro, 1280 e 375). Nada do repositório foi editado para fazer este plano.

Como ler: **Defeito** = comprovado por imagem, medida automática ou linha de código. **Decisão** = depende do dono (seção 5). **Confirmar** = as análises marcaram como não confirmado (seção 5.A diz como confirmar). Esforço: **P** < 1 h, **M** < 1 dia, **G** > 1 dia (reestimado por mim na escala deste plano; as análises usavam escalas diferentes e as estimativas continuam estimativas).

---

## 0. Sumário executivo

### 0.1 Veredito

O produto tem conteúdo e linguagem acima da média (frases de situação no Painel, vazios que explicam a norma, mensagens de erro que dizem "nada foi apagado", e-mails maduros, modais com foco correto nos 78 casos testados, contraste de texto limpo no conteúdo dos módulos). Os problemas que sobram são de **infraestrutura de interface repetida em dezenas de telas** (toast de erro sem cor, tabela que esconde coluna, menu de celular, estados sem padrão, selos que se contradizem) e de **papéis**: depois de ver cliente e leitor (v3), o achado mais pesado é que o leitor vê botões de escrita que o servidor recusa e que o cliente decide num modal com Aprovar/Recusar abaixo da dobra. Corrigir cinco componentes compartilhados resolve cerca de 60% dos achados.

### 0.2 Nota de maturidade por área (0 a 5; opinião fundamentada nas análises, não métrica)

| Área | Nota | Por quê (em uma linha) |
|---|---|---|
| Núcleo n.360 (hub, casca, Início, Projetos, Usuários, Organizações) | 3,0 | Início excelente em 1280; casca depende de JS para esconder itens; becos sem projeto; sino fora do teclado |
| Entrada e autenticação | 3,5 | Rótulos, `autocomplete`, erros e MFA bons; alvos de 15 px, labels de MFA sem `for`, hero longo em 375 |
| n.iso | 3,5 | Conteúdo forte (Painel, Jornada, SoA); Controles sem busca, importação que some em 4 s, "100% de cobertura" enganoso |
| n.privacy | 3,5 | Painel do encarregado é a melhor tela do produto; listas de prazo sem data-limite, 11 colunas em Fornecedores, RoPA guiado não avaliado |
| n.ot | 3,5 | Assistente de implantação e "Para avançar" muito bons; Desvios com 5 botões, aprovação cega da base, "Em dia" enganoso |
| Páginas públicas | 3,5 | Proposta bem desenhada; titular sem identificar o controlador, OAuth ilegível, só escuro |
| Relatórios do servidor | 3,0 | Datas ambíguas em evidência, sem viewport nem metadados |
| E-mails | 4,0 | Família coerente; falta largura em 375 e o código de acesso em segundo plano |
| Celular (transversal, 375 px) | 1,5 | Gaveta funciona, mas sem scrim e só 2 de 23 itens visíveis na trilha; alvos pequenos, sino cortado, tabelas só por rolagem do conteúdo sem indício |
| Cobertura de evidência (cliente e leitor) | 3,5 | 1.603 capturas válidas de cliente, leitor e públicas (v3); faltam carregando do leitor, vazio/modal em claro e 375, aprovar com alçada, leitor de tela real |

### 0.3 As 10 mudanças de maior retorno (ordem de execução recomendada)

1. **Toast de erro com cor de erro** (UX-T01): 322 chamadas `showToast(..., 'error')` aparecem com borda ciano. Uma linha de CSS. Esforço P.
2. **Leitor com botões de escrita que dão 403 e modal de aprovação com Aprovar/Recusar abaixo da dobra** (UX-T23, CL-ped-01): o leitor (`client`) vê "Assinar CEO", "+ Novo Risco", "Editar Ata" e o servidor recusa; o cliente que decide risco residual lê o resumo e a senha antes de achar "Aprovar". Esforço P (leitor, `somenteLeitura(user)`) e M (modal com rodapé fixo).
3. **Tabelas que escondem colunas** (UX-T02): medido em 14 telas, quem rola é o `#content` (não a tabela), levando título e filtros, sem sinal. Evidências perde "Assinar/Revisar", Propostas perde ações, Incidentes perde os prazos legais. Contêiner rolável com `role=region` primeiro (P), cartões em ≤640 px nas telas de ação depois (G).
4. **Celular: menu e alvos** (UX-T03, UX-T14, UX-T19): a gaveta funciona (verificado), mas sem scrim, só 2 de 23 itens visíveis na trilha, alvos de 24 a 33 px, sino com painel cortado e cabeçalho do padmin com rolagem de 753 px. Decisão D-01 define se, além de completar a gaveta, o menu nasce fechado.
5. **Estados vazio/erro/carregando com um componente** (UX-T04): erro de Desvios sem "Tentar de novo", vazio de Fornecedores de OT quebrado, vazios sem botão em 5 telas do n.privacy.
6. **Selos e números que se contradizem** (UX-T10): "Em dia" com desvios abertos, "100% de cobertura" com tudo "Pendente", "Vigente" com "Falta: DPA", menu "4" contra aba "3".
7. **Prazos legais na lista** (PRV-titular-01, PRV-incidentes-privacy-02, PRV-incidente-ficha-01): data-limite, "há N dias" e ação na faixa de atraso. É o JTBD jurídico do encarregado.
8. **Páginas públicas que lidam com confiança**: titular sem controlador/encarregado e link inválido só no envio (PUB-SOL-01/02), datas ambíguas nos relatórios (PUB-REL-01), consentimento OAuth ilegível (PUB-OAU-02).
9. **n.ot em campo e na decisão**: Desvios com um botão principal e identidade do ativo (OT-DESVIOS-01/03), aprovação da base com resumo (OT-BASE-01), 13 px no Assessment (OT-ASS-01).
10. **Menu e vocabulário** (UX-T09, UX-T08): becos sem projeto, itens que o papel não usa, "client", "Medium/Low", textos sem acento, marca antiga no `<title>`.

Habilitador, não retorno imediato: **telemetria mínima de servidor** (UX-T12), para medir o que o plano promete. Fica na Onda 4 e pode antecipar se D-23 for aprovada.

### 0.4 O que NÃO fazer

- **Não mexer no accent ciano nem no ponto do logotipo.** O ponto `.` a 2,46:1 é logotipo (WCAG 1.4.3 isenta). A regra do design system continua: ciano não é cor de texto. O que se corrige é o ponto em texto corrido (`pn-ponto`, `entry-dot`), não o logotipo (N360-shell-11). O robô deve listar os seletores de logotipo como exceção, não "consertá-los".
- **Não converter todas as tabelas em cartões de uma vez.** Primeiro CSS de rolagem sinalizada (P) em todas; cartões só nas 6 telas onde a ação principal fica na coluna cortada.
- **Não tratar "armadilha de foco" como defeito.** Verificado em teclado real: é `<input type="date">` (4 Tab por campo). O que se corrige é o robô (V-02).
- **Não mexer no HTML do documento da proposta fora da Onda 3.** Qualquer mudança exige novo hash em `test/documento-proposta.test.ts:278`.
- **Não construir datepicker, uploader ou formatador de data próprios.** `<html lang="pt-BR">` já existe (`login.html:2`); `mm/dd/yyyy` e "Choose File" vêm do navegador. Corrigir só o que é texto montado pelo produto ("33.3%").
- **Não tratar `cores_fora_da_paleta` (1.473 escuro, 1.531 claro) sem amostrar.** Ninguém analisou; pode ser ruído do medidor.
- **Não afrouxar segregação de funções para "ajudar" o fluxo** (criador não conclui, quem implementa não audita). Os ajustes de UX são de explicação e resumo, não de regra.
- **Não adicionar telemetria com cookies, terceiros, IP, e-mail, IP/MAC/nome de ativo (P0-6).** Só servidor, sem PII.
- **Não redesenhar a Jornada de 3 colunas nem o assistente de 4 etapas do n.ot.** São pontos fortes; os ajustes são localizados.
- **Não esconder item de menu como único controle de acesso.** A API continua recusando; a UI só deixa de oferecer o que o papel não usa.

### 0.5 Contagens (após integrar cliente e leitor)

263 linhas de backlog (23 transversais + 240 de área): Crítica 1, Alta 32, Média 124, Baixa 106. Tipo: 187 defeitos comprovados, 25 de juízo de design, 10 defeito + decisão, 26 decisões, 15 a confirmar (só OT-DESVIOS-03 é Alta). 32 decisões do dono (D-01..D-32), 19 verificações (6 resolvidas, 3 parciais, 10 pendentes), 5 ondas e 32 PRs previstos (PR-01..PR-32). Detalhe em 4.7.

---

## 1. Método, cobertura e limites da evidência

### 1.1 Método

Fase A: robô (Playwright) capturou 3.191 imagens e medidas por tela, papel, tema, largura e estado, mais 19 telas de autenticação (v2 sobre `8231825`). Fase B: cinco análises de leitura de imagens, achados automáticos e código, com critérios de crítica de design, WCAG 2.1 AA e validação por persona/JTBD (aplicados à mão; não existe `docs/ux-discovery/` no repositório). Fase C (este documento): consolidação, deduplicação em IDs mestre, ordem de correção.

Fatos que conferi no código antes de escrever:

- `ui.js:222` monta `toast-${type}`; `style.css:622-625` só define `.toast-danger/.warning/.success`; 321 chamadas de uma linha com `'error'` em 50 arquivos (o número de 322 do pedido inclui chamada multilinha). **Três testes existentes afirmam a classe `.toast-error`** (`test/formularios-niso.test.js:63`, `test/novo-projeto.test.js:203`, `test/globals-ui.test.js:187`): por isso a correção certa é **acrescentar `.toast-error` ao CSS**, não renomear a classe em `ui.js` (renomear quebraria esses testes e exigiria reescrevê-los sem ganho).
- `style.css:645` `.table-container{overflow:visible}`; `style.css:189` `body{overflow:hidden;height:100vh}`. **Medido em 14 telas (cliente, 375): não há rolagem interna da tabela; quem rola é `#content` (`overflow-x:auto`)**, levando junto título e filtros, sem sombra nem seta; a coluna Ações fica alcançável por rolagem em todas (V-12 resolvida).
- `style.css:2331-2340` já tem a trilha de 72 px e `gaveta.js` (12 linhas) recolhe o menu em ≤640 px e o abre pelo botão `«`/`»`. **Verificado em navegador real (375): a gaveta funciona** (abre por cima a 232 px, fecha com Esc, clique fora e ao escolher item, foco volta ao botão `«`). Faltam: fundo escurecido (scrim), rótulos na trilha (só 2 dos 23 itens aparecem como ícone; grupos nascem recolhidos), toggle de 24×24 e sino de 29×29. O defeito é a trilha fixa com alvos pequenos e rótulos de 1 px (`.sidebar.collapsed .sidebar-nav-text`, `style.css:283`), não a falta de gaveta. Decisão D-01 (menu fechado por padrão em vez de trilha).
- `h3` do estado vazio/erro é estilizado por seletor (`style.css:589,603`) e testado em pelo menos 8 arquivos de teste (`ui.test.js:444,472`, `erro-de-carga.test.js:138`, `produto.test.js:406,423,427`, `painel-view.test.js:413,428`…). Trocar para `h2` não é "uma linha": é CSS, `ui.js:380/399` e esses testes (esforço M pequeno, risco baixo).

### 1.2 Cobertura por papel e estado

| Papel | Visto de verdade | Limite |
|---|---|---|
| consultor, padmin, orgadmin | n.360, n.iso, n.privacy, n.ot, 1280 e 375, escuro e claro | imagem "normal" do consultor sobrescrita pelo "vazio" no n.privacy (usaram orgadmin/padmin) |
| comercial | leads, funil, propostas, catálogo, config, hub ("Agentes") | menus vieram sem módulos na v2 (corrigido na corrida) |
| dirigente (org direta) | Início, Identidade, 5 telas do n.iso | 156 capturas |
| técnico (n.ot) | Painel, Sites, Desvios, Assessment em 1280 e 375 | 175 capturas; várias abas do site em 375 caíram no login |
| **cliente e leitor** | 1.603 PNG válidos na v3 (cliente 792, leitor 710, públicas 76), 1280 e 375, escuro e claro, normal; vazio e erro em 1280 escuro; zero capturas na tela de login | a v2 caiu no login por **sessões mortas** (arquivos `auth-<papel>.json` de rodada anterior) e por 500 do wrangler local sob carga; não era defeito do produto (seção 9) |
| público (sem login) | login, 5 portais, OAuth, 2 relatórios, 16 e-mails | **proposta e políticas com link válido nunca foram vistas** (mostram o estado inválido); documento da proposta = JSON 404 |

| Estado | Situação |
|---|---|
| normal, vazio, modal | bom (78 modais abriram; foco entra, Esc fecha, foco volta, nos dois temas) |
| erro simulado | bom no n.iso/n.privacy/n.ot; Painel do n.iso mostrou o painel normal (não avaliado) |
| carregando | v3: só cliente em 1280 escuro; **leitor sem carregando**. Na v2 foi **pouco confiável**: nas telas listadas nas análises a captura mostra outra tela; só `project`, `soa`, `governance`, `assessment-detail` mostram carregamento próprio |
| menu de conta, seletor de projeto, sino aberto | imagens iguais à de `notificacoes` (md5): nunca vistos abertos; auditados só por código |
| tema claro nas públicas | **não existe de verdade**: o robô injetou `data-theme="light"` (39 telas distintas, `tema_via_param=false`) |

### 1.3 Telas só por código ou ignoradas

`politica` (sem id), `audit-execution` (só "selecione"), LIA com id real (`lia-ficha`; o RoPA guiado foi visto na v3 só como cliente, em leitura), abas do RIPD/incidente/fornecedor (só código), `srv-proposta-documento` (capturado na v3 como comercial, ainda sem análise visual), SSO configurado, retorno `#sso_token`, aceite dos termos (barreira simulada), reautenticação (chamada direta)  (menu de conta, seletor e sino abertos, propostas e políticas com link válido e relatório impresso do n.ot foram vistos na v3). Cada uma vira uma verificação em 5.A e é recapturada na v3.

### 1.4 Falsos positivos já explicados (não contados)

- Contraste do ponto ciano do logotipo (2,46 a 2,58:1): ~194 telas no claro. Exceção de logotipo.
- Razões de contraste 1,2 a 2,3:1 em capturas durante animação de entrada (LEIAME).
- "Armadilha de foco" em leads e project: **falso positivo confirmado** em teclado real (V-02): `<input type="date">` consome 4 Tab (dia, mês, ano, calendário) e o robô conta o mesmo elemento.
- Cliente e leitor "caindo no login" na v2: sessões mortas e 500 do wrangler local, não defeito do produto (V-01). `/requisitos*` responde 200 com sessão válida.
- 300 a 400 reprovações de contraste a 375 por corrida do cliente: rótulo transparente de seção da trilha (falso positivo).
- 48 "alvos pequenos" na homologação: rádios de 18 px dentro de rótulos de 44 px.
- `main` ausente em e-mails.
- `mm/dd/yyyy` e "Choose File": locale do navegador do robô.
- Erros 500 e `Falha simulada` do estado "erro" são induzidos pelo robô; o que conta é a tela mostrar mensagem e saída.

### 1.5 Números de base (v2, para comparar com a v3)

| Medida | Escuro | Claro |
|---|---|---|
| Capturas com rolagem horizontal em 375 | 17 | 16 |
| Alvos abaixo de 24 px | 524 | 593 |
| Alvos abaixo de 44 px em 375 | 558 | 617 |
| Campos sem label | 46 | 50 |
| Saltos de título (h1→h3) | 739 | 763 |
| Sem `main` | 41 | 42 |
| Sem anel de foco | 8 | 8 |
| Armadilha de foco (falso positivo; o robô passa a aceitar até 4 paradas em `input[type=date]`) | 9 | 10 |
| Console com erro | 404 | 369 |
| Requisições com falha | 264 | 225 |
| Texto cortado | 839 | 894 |
| Entrelinha < 1,4 | 172 | 178 |
| Contraste reprovado | 36 | 1.513 (quase tudo o ponto do logotipo) |

Persistentes da v1: 336; corrigidos: 47; novos no escuro: 102; novos só no claro: 12.

### 1.6 Lacunas restantes de evidência (depois da v3 de cliente e leitor)

- **Carregando do leitor**: só o cliente tem estado carregando (1280 escuro, 64 capturas); o leitor não.
- **Vazio e modal em claro e a 375**: vazio (155) e erro simulado (190) só em 1280 escuro; modais (35) idem. Claro e 375 estão cobertos só em "normal".
- **Fluxo de aprovar com alçada CEO/CISO**: o cliente de teste não tem a alçada; o botão "Aprovar" nunca foi disparado. Foram vistos o modal e a validação sem senha. Efeito do aceite de risco, mensagem de sucesso e o que o leitor/auditor vê depois **não foram avaliados**.
- **Leitor de tela real** (NVDA, VoiceOver): não foi feito; o nome acessível vem do DOM.
- Telas do n.ot por site para o leitor (403) e `ot-site-*` do cliente só aparecem nas corridas normais do cliente.
- Documento da proposta (servidor) capturado como comercial e ainda sem análise visual; RoPA guiado só como cliente (leitura); LIA com id real; `politica` e `audit-execution` com id.
- Painel do n.iso em estado de erro (V-06).
- Consultor/comercial/dirigente/técnico: valem as lacunas de 1.2 e 1.3.

---

## 2. Princípios de UX/UI do n.360 e catraca

Cada princípio vem das análises, tem regra testável e a catraca (teste que impede a volta). Segue o padrão já usado em `frontend/test/catracas-visuais.test.js` (teto por arquivo que só desce; lista de exceções com motivo).

| # | Princípio | Regra testável | Catraca (onde) |
|---|---|---|---|
| P1 | **Falha parece falha.** Todo estado de erro tem cor, texto e saída | (a) todo `type` passado a `showToast` tem regra CSS; (b) todo erro de carga usa `renderErrorState` com botão "Tentar de novo" | C1 em `frontend/test/ui.test.js` (para cada tipo em `['info','success','warning','danger','error']` existe seletor `.toast-<tipo>` em `style.css`); C2 E2E de erro (7.3) |
| P2 | **Nada some em silêncio.** Coluna, ação, resultado de importação e aviso nunca ficam inalcançáveis | `.table-container` não usa `overflow:visible`; tabela rolável tem `tabindex="0"` e `aria-label`; resultado de operação em lote fica na tela | C3 `frontend/test/tabelas-css.test.js`; C9 E2E 375 (`scrollWidth ≤ 375` e coluna "Ações" visível ou cartão) |
| P3 | **Toque é de 44 px; clique é de 24 px.** | `@media (pointer:coarse)` dá `min-height:44px` a `.btn`, itens do menu, `.login-link`, checkbox com rótulo; desktop nunca abaixo de 24 px | C4 CSS; C9 E2E mede alvos nos fluxos de campo |
| P4 | **Um número, um critério.** Selo, aba e frase usam a mesma fonte; "100%", "Em dia", "Vigente" só quando verdadeiros | glossário de métricas (D-04) e função única por métrica; teste de contrato por tela | C10 testes de contrato `test/*-selos.test.ts` (menu×aba; "Em dia" só sem desvio aberto) |
| P5 | **Texto da tela é português correto e do vocabulário do produto.** Sem enum cru, sem inglês, sem acento faltando, sem marca antiga | lista de palavras proibidas em strings de tela; enums passam por `rotulos.js` | C7 `frontend/test/vocabulario.test.js` (baseline com exceções) |
| P6 | **Todo campo tem nome e todo erro está junto do campo.** `label for`, `aria-invalid`, `aria-describedby`, foco no primeiro inválido | varredura de `<label class="form-label">` sem `for`; E2E de um formulário por padrão | C5 teste de fonte (teto que só desce) + C11 E2E |
| P7 | **Foco é visível e não se perde.** Nunca `outline:none` sem substituto; redesenho devolve o foco | varredura de `outline:\s*none` fora de `:focus-visible`; E2E de filtro de Desvios mantém `document.activeElement` | C6 teste de fonte; C12 E2E |
| P8 | **Cada papel só vê o que usa e nenhum item abre beco.** Menu por papel; item dependente de projeto some ou explica | por papel, nenhum item do menu leva a "Sem projeto ativo"/"Sem acesso" como estado padrão | C13 E2E `frontend/e2e/menu-papeis.spec.js` (percorre o menu de cada papel) |
| P9 | **Externo vê o produto que escolheu.** Páginas públicas respeitam `prefers-color-scheme`; documentos legais têm data pt-BR e fuso de Brasília | paridade dos blocos claro/escuro em `publico.css`; `dataBr()` em relatórios; `viewport` em toda página | C14 `frontend/test/publico-css.test.js` (estender); `test/relatorios-html.test.ts` |
| P10 | **Estrutura de documento.** Um `h1`, sem salto de nível, um `main` | `renderEmptyState/ErrorState` emitem `h2`; overlay de login `hidden` depois do login | C2 `ui.test.js`; E2E conta `h1` visíveis |
| P11 | **Cada papel só vê ação que pode executar.** `org_user` e `client` nunca veem botão de escrita que o servidor recusa; leitor não vê "Assinar", "+ Novo", "Editar" | um `somenteLeitura(user)` em todas as views; nenhum `role === 'org_user'` isolado | C15 `frontend/test/somente-leitura.test.js` (varre as views) + E `leitor-somente-leitura.spec.js` (nenhum PUT/POST 403 ao percorrer SoA, Riscos, Evidências como leitor) |

Regras de catraca comuns: (1) a catraca nasce no mesmo PR da correção, nunca antes; (2) lista de exceções com motivo; (3) contadores com teto "só desce" quando a limpeza é gradual (labels, acentos, hex).

---

## 3. Problemas transversais

Formato: causa raiz, impacto, correção, esforço, tipo. Os IDs UX-Txx são os mestres; cada um lista os IDs originais absorvidos (preservados na seção 4).

### UX-T01. Toast de erro com a cor de informação
- **Causa**: `ui.js:222` gera `toast-error`; `style.css:622-625` não tem `.toast-error`. 321 chamadas em 50 arquivos. Absorve ISO-TRANSV-01.
- **Impacto**: toda falha ("Erro ao salvar justificativa", validações) parece mensagem neutra: borda ciano, sem ícone, 4,2 s (`ui.js:201`).
- **Correção**: `style.css:623`: `.toast-error, .toast-danger { border-left-color: var(--danger); }` (não renomear a classe: três testes dependem dela). Opcional no mesmo PR: prefixo textual "Erro:" para quem não distingue cor, e `role="alert"` em erro (hoje confirmar `ui.js:222-240`) e `role="status"` nos demais. Erro não deve sumir em 4,2 s: duração 8 s ou até fechar.
- **Esforço**: P (CSS) + P (alert/duração). **Tipo**: Defeito.
- **Catraca**: C1.

### UX-T02. Tabelas largas escondem colunas, inclusive a de ação
- **Causa**: `.table-container{overflow:visible}` (`style.css:645`) + `body{overflow:hidden}` (`style.css:189`) + tabelas montadas com estilo inline (`ui.js:448-512`; `padding:12px 10px` fixo, OT-GER-12). **Verificado (V-12, 14 telas medidas no cliente a 375):** não há rolagem interna; quem rola é `#content`. Riscos 828 px de tabela para 302 de conteúdo, Evidências 1.114 (leitor 1.187), Documentos 794, Fornecedores LGPD 950, Desvios 705, Ações corretivas 600, Auditorias 621, Fornecedores 586, RoPA 525, Sites do n.ot 485. A coluna Ações chega a ser visível ao rolar `#content` até o fim, mas a rolagem leva junto título e filtros, nada indica colunas à direita e por teclado só chega quem tabula até lá. Defeito comprovado.
- **Impacto**: Evidências perde "Assinar/Revisar" (a ação do cliente); Propostas, Catálogo, Incidentes (prazos), Desvios, Assessment, Sites, Inventário, Revalidação perdem colunas em 375; 1280 também em Evidências.
- **Absorve**: ISO-TRANSV-02, ISO-EVIDENCE-01, ISO-PROPOSALS-01, ISO-CATALOGO-01, ISO-INCIDENTES-03, ISO-COMERCIAL-02, N360-catalogo-01, N360-users-02, OT-GER-03, OT-GER-12, OT-SITES-02, OT-DESVIOS-05, OT-ASS-04, CL-mob-02.
- **Correção em duas etapas**: (1) CSS: `.table-container{overflow-x:auto}`, borda/gradiente de dica, primeira coluna sticky, `tabindex="0"` e `aria-label` no contêiner (PUB-AUD-04 pede o mesmo no portal do auditor), classe em vez de estilo inline para poder ajustar por tela. P a M. (2) Contêiner `overflow-x:auto` próprio com `role="region"` (a rolagem passa a ser da tabela, não da página). (3) Em ≤640 px linha vira cartão ("rótulo: valor", ação ao fim) **só** em Evidências, Propostas, Incidentes, Desvios, Assessment, Sites. G, em 2 PRs.
- **Tipo**: Defeito. **Catraca**: C3, C9.

### UX-T03. Celular (≤640 px): trilha de 72 px, rótulos de 1 px, alvos de 28 a 33 px
- **Causa**: `style.css:2331-2340` (`body{padding-left:var(--side-w-rail)}`, `.sidebar` fixa); `gaveta.js` recolhe e abre (funciona; ver 1.1); `.sidebar.collapsed .sidebar-nav-text` vira 1×1 px (`style.css:283`); `button#toggle-sidebar` 24×24, itens 71×28/32, sino 29×29. Efeitos: área útil 303 px, logotipo vira "|", seletor de projeto vira "–", título e sino em duas linhas (N360-shell-01, ISO-TRANSV-03, PRV-TRV-01, OT-GER-01/02, ISO-TRANSV-11, CL-mob-01). Na trilha só 2 dos 23 itens aparecem (grupos recolhidos): chegar a "Riscos" exige abrir a gaveta e abrir o grupo, dois toques.
- **Impacto**: técnico de OT com luvas e consultor de campo erram o toque; Jornada, Levantamento, Evidências ficam inutilizáveis; 558/617 alvos <44 px em 375.
- **Correção**: (a) alvos: `@media (pointer:coarse){ .btn, .sidebar-nav-item, .login-link, label.check { min-height:44px } }`, toggle 44×44 (P/M); (b) **scrim** (fundo escurecido) e `inert` no conteúdo quando a gaveta abre; grupos expandidos ou rótulo na trilha; logotipo e seletor de projeto legíveis (P/M); (c) **decisão D-01**: menu fechado por padrão em ≤640 px com botão hambúrguer de 44 px no cabeçalho, gaveta existente com scrim, `inert` no conteúdo e `padding-left:0` (G); se D-01 for "manter trilha", só (a) e (b).
- **Tipo**: Defeito (alvos, rótulo 1 px) + Decisão (D-01). **Catraca**: C4, C9.

### UX-T04. Estados vazio, erro e carregando sem padrão
- **Causa**: existem `renderEmptyState` (`ui.js:~370`), `renderErrorState` (`ui.js:~395`) e `falhaDeCarga` com "Tentar de novo", mas há telas que montam à mão: erro de Desvios é `<p class="org-dica">Falha simulada...</p>` (`ot-desvios.js:35`); vazio de Fornecedores de OT mistura título e texto sem ponto e mostra formulário vazio (`ot-fornecedores.js:45`); `documentos`, `partes`, `organizar-politicas` têm vazio de uma frase (ISO-TRANSV-09); `sistemas`, `titulares`, `dados-titular`, `areas` mandam criar "pelo + dentro da atividade" sem botão (PRV-cadastros-01); `mapa-de-risco` sem "Nada foi apagado" e sem botão (PRV-mapa-de-risco-02); `assets` sem carregamento próprio (ISO-ASSETS-02); Mudanças com quatro seções vazias empilhadas (OT-MUD-01); `partes` manda usar "Importar do projeto" que está em "Mais ações" (ISO-PARTES-01); erro simulado mostra texto cru do servidor.
- **Absorve**: ISO-TRANSV-09, ISO-ASSETS-02, ISO-PARTES-01, ISO-DOCUMENTOS-03, OT-DESVIOS-02, OT-MUD-01, PRV-cadastros-01, PRV-mapa-de-risco-02.
- **Correção**: contrato único (título, por que importa, ação) em `renderEmptyState` com `acao`; `renderErrorState` sempre com "Tentar de novo" e "Nada foi apagado" quando for leitura; carregamento com `skeleton` e texto "Carregando <coisa>…" (`renderCarregando`); texto cru do servidor nunca vai ao usuário sem título. Migrar as telas listadas (1 PR por módulo, na Onda 2) e **mapear no E2E de erro todas as telas do inventário** (C2).
- **Esforço**: M (componente) + P por tela. **Tipo**: Defeito. **Catraca**: C2.

### UX-T05. Hierarquia de títulos
- **Causa**: `ui.js:380` e `ui.js:399` emitem `h3` logo depois do `h1` (739/763 capturas com salto); o overlay de login deixa um segundo `h1` no DOM (também ISO-… e PUB-LOGIN-03); Assessment do OT usa `h3` sem `h2` (OT-ASS-03); RIPD/ficha "Assinaturas do RIPD" `h3`.
- **Absorve**: ISO-TRANSV-12, PRV-TRV-07, N360-inicio-03, N360-auth-04, OT-ASS-03, PUB-LOGIN-03, CL-a11y-03 (39 telas no cliente).
- **Correção**: `h2` nos dois montadores **e** nos seletores `style.css:589,603` **e** nos testes que consultam `h3` (lista em 1.1); `hidden`/`inert` no `#login-overlay` após o login; "Entrar" como `h2` na caixa. M pequeno.
- **Tipo**: Defeito (WCAG 1.3.1 advisória). **Catraca**: C2 e contagem de `h1` visíveis no E2E.

### UX-T06. Rótulos de campo e erros de validação junto ao campo
- **Causa**: `<label class="form-label">` sem `for` em `security.js:64,115,224` (3 campos de MFA); `textarea#in-aval` sem label (`titular.js`); validação por toast (`compliance.js`, ack: "Preencha o nome e o e-mail…" a 4 s, longe do campo); solicitação do titular sem `aria-invalid` (`solicitacao.js:66-72`); primeiro acesso mostra o erro abaixo do botão (`login.html:80-96,188-208`); pergunta do auditor usa a frase de ajuda como rótulo (`auditor.html:69`). 46/50 campos sem label no robô.
- **Absorve**: N360-auth-02, N360-auth-05, PRV-incidente-ficha-04, ISO-ACKNOWLEDGMENTS-02, PUB-SOL-06, PUB-TRA-03, PUB-AUD-06, CL-a11y-02 (SoA: 49 campos só com placeholder; 58 por corrida).
- **Correção**: Onda 0: os 3 `for` e o `label` do `in-aval`. Depois: auxiliar único `marcarErro(campo, msg)` (`aria-invalid`, `aria-describedby`, foco no primeiro inválido) usado nos formulários dos módulos e em `publico.js` (proposta já faz certo: copiar).
- **Esforço**: P (rótulos), M (auxiliar). **Tipo**: Defeito (WCAG 1.3.1, 3.3.1, 3.3.2, 4.1.2). **Catraca**: C5.

### UX-T07. Anel de foco ausente ou fraco
- **Causa**: `outline:none` inline em `#soa-search` (`compliance.js:838`); `.form-input:focus` sem `:focus-visible` (`style.css:447-448`); anel do `select#sidebar-project-select` 2,07:1 (`anel-v2.json`); `login-email` claro 2,7:1 (anel cinza); anel do menu cortado pelo contêiner (`style.css:~1322` contra `.sidebar{overflow}`); `.skip-link:focus` 1:1.
- **Absorve**: ISO-SOA-02, OT-GER-05, PRV-TRV-05, CL-a11y-04 (anel ciano sobre fundo ciano em botão primário e `skip-link`, 1:1).
- **Correção**: remover o `outline:none`; `.form-input:focus-visible{outline:2px solid var(--focus);outline-offset:1px}`; itens do menu `outline-offset:-2px`; anel do select da barra com contraste ≥3:1. P.
- **Tipo**: Defeito (WCAG 2.4.7, 1.4.11). **Catraca**: C6.

### UX-T08. Vocabulário, idioma e enums crus
- **Causa**: texto sem acento (`compliance.js:1769,1793`; `data/assessment.js:4` e os 10 blocos: "Qualificacao", "Tecnologico", "Documentacao"); Title Case e inglês ("Salvar Alterações", "Root Cause", "Strengths", "Critical (Tier 4)", "C-Level / Sponsor"); enums crus (`client` em Usuários, `residual_risk_level` "Medium/Low" em `privacy.js:437`, "ACTIVE" em `ropa.ts:712`); marca antiga (`<title>` "n.iso", "n.iso 1.8.0", `niso.ness.com.br/mcp`); nomes que mudam entre menu e título; "dia(s)", "achado(s)".
- **Absorve**: ISO-TRANSV-08, ISO-TRANSV-13, ISO-DPIA-01, ISO-TRAINING-01, ISO-CAPA-01, ISO-METRICS-01, ISO-AUDIT-EXECUTION-01, ISO-GOVERNANCE-02, ISO-PARTES-02, N360-users-01, N360-shell-07, N360-shell-12, PRV-TRV-09, PUB-REL-03, OT-SITE-05, OT-IMPL-02, OT-IMPL-03, OT-GER-08, OT-PAINEL-02 (a parte de vocabulário; o rótulo de etapa vem do servidor).
- **Correção**: Onda 0: acentos, `client`→"Cliente" em `rotulos.js`, `NIVEIS[...]` no RIPD (já existe em `mapa-de-risco.js:18`), título/rodapé do HTML, `toLocaleString('pt-BR')`, plural certo. Onda 2/3: glossário (D-11/D-02) e mapa de rótulos nos relatórios do servidor. P cada.
- **Tipo**: Defeito (texto) + Decisão (nomes, D-02, D-11). **Catraca**: C7.

### UX-T09. Menu: itens que o papel não usa e becos sem projeto
- **Causa**: o menu é um HTML único filtrado por produto e papel em JS (`produto.js:331-350`, `globals.js:1006-1100`). No hub n.360 (11 itens), "Segurança do projeto", "Trilha de auditoria" e "Chaves de API" abrem "Sem projeto ativo"; "Nova chave" fica ativo sem projeto; Comercial/Leads/Propostas/Preços e margens aparecem para cliente, leitor, técnico (em "sem projeto"; ver V-… se também com projeto, ISO P-03); `GET /leads` 403 com texto de projeto; "Agentes" aparece ao comercial que não conecta; "Organizar políticas" é beco para o cliente.
- **Absorve**: N360-shell-06, N360-api-01, N360-agentes-02, ISO-TRANSV-10, ISO-LEADS-01, ISO-SETTINGS-01, CL-glob-06 (seletor desabilitado que pede escolha). PRV-governance-01 fecha: o "Sem projeto ativo" do cliente era sessão morta (V-01).
- **Correção**: Onda 0/2: ocultar Comercial para quem não é `comercial`/`padmin` (P); item dependente de projeto desabilitado com dica ou seletor inline (M); mensagem de 403 específica; esconder "Agentes" a quem não conecta (P). **Arquitetura nova** (proposta do n360.md §3) fica atrás de D-02 e é a Onda 2 do núcleo (G).
- **Proposta de arquitetura** (resumo): Trabalho (Início, Aprovações), Comercial (Funil, Levantamentos, Propostas, Catálogo com "Preços e margens" como aba), Clientes e projetos (Projetos, Organizações, Usuários/Equipe), Administração (Identidade, Integrações = Chaves de API + Agentes), Conta (Minha conta e MFA, Trilha da minha sessão); ≤7 itens por papel; nomes ≤24 caracteres; seletor de projeto só onde há projeto ativo ("Todos os projetos" no hub); itens como `<a href>`.
- **Tipo**: Defeito (becos, itens sem permissão) + Decisão (D-02, D-03). **Catraca**: C13.

### UX-T10. Selos, números e frases que se contradizem
- **Causa e instâncias**: "Em dia / Nada vencido" com 2 desvios abertos e 18 itens sem preencher quando o papel não vê sondas (`painel.ts:76-79`, OT-PAINEL-01); "Controles aplicáveis 93/93, 100% de cobertura" com 0/37 implementados (ISO-SOA-01); régua "0 de 7" com programa "Em operação" (ISO-DASH-02) e passo "Feito" em programa que "ainda não começou" (ISO-DASH-03, confirmar seed); lista de CAPA "Concluído" com prazo vencido contra Painel "2 ações passaram do prazo" (ISO-CAPA-03, confirmar seed); "Vigente" verde com "Falta: Criticidade, DPA" (PRV-terceiros-02); menu "Incidentes 4" contra aba "Incidentes (3 · 1 atrasado)" e "Solicitações 1" contra "(4 · 1 atrasado)" (PRV-TRV-03); aviso "Prazos legais não cadastrados" ao lado de incidentes "No prazo/Atrasado" (PRV-incidentes-privacy-01); "Sem prazo de revalidação" e "Nenhum ativo vence em 60 dias" juntos (OT-REV-01).
- **Absorve**: OT-PAINEL-01, ISO-SOA-01, ISO-DASH-02, ISO-DASH-03, ISO-CAPA-03, PRV-terceiros-02, PRV-TRV-03, PRV-incidentes-privacy-01, OT-REV-01.
- **Correção**: glossário de métricas (D-04) com uma função por métrica; rótulos honestos ("100% definidos como aplicáveis", "passos do plano"); "Em dia" só sem desvio/pendência exigida, e "Saúde das sondas não visível para o seu papel" quando o papel não vê sondas; selo composto ("Vigente, incompleto"); mesmo critério e `aria-label` no selo do menu e na aba; esconder a segunda frase quando a primeira a nega.
- **Esforço**: M. **Tipo**: Defeito + Decisão (D-04); CAPA-03 e DASH-03 **Confirmar** (dado semeado?). **Catraca**: C10.

### UX-T11. Tema claro e preferência do sistema nas páginas públicas
- **Causa**: `publico.css` só liga o claro por `data-theme="light"` e na impressão (`publico.css:48`); nenhum script das públicas põe o atributo; `?tema=claro` só é lido por `main.js` (app); OAuth tem CSS inline escuro fixo (`oauth-autorizacao.ts:58-66`); `theme-color` fixo `#0e1116`. O documento da proposta é uma folha branca em página escura (`proposta.css:17`).
- **Absorve**: PUB-TRA-01, PUB-OAU-06, PUB-PRO-03.
- **Correção**: `@media (prefers-color-scheme: light)` espelhando o bloco `[data-theme="light"]`; `theme-color` para os dois temas; OAuth passa a usar os mesmos tokens (ou um bloco espelhado com teste de paridade). D-05 decide se o claro vira o padrão para externos. M.
- **Tipo**: Defeito (CSS claro existe e nunca é ativado) + Decisão (D-05). **Catraca**: C14.

### UX-T12. Telemetria de produto ausente
- **Causa**: nenhum `track/analytics/telemetr` em `frontend/src`; CSP sem terceiros; sem eventos no servidor.
- **Proposta mínima, só servidor, sem PII, sem cookies, sem IP/MAC/nome de ativo (P0-6)**: tabela de eventos agregada por dia, papel e módulo; nada de identificador de pessoa.
  - Núcleo: `login_ok/erro(motivo)`, `mfa_ok/erro/recuperacao`, `convite_concluido`, `aceite_termos`, `inicio_visto(papel, n_projetos, n_atrasados)`, `projeto_aberto(modulo, origem)`, `notificacao_aberta(tipo)`, `menu_item(id)`, `beco_sem_projeto(tela)`.
  - n.iso: `jornada_passo_concluido/pulado/excecao`, `soa_filtro_usado`, `politica_importacao_resultado(criados, ignorados)`, `evidencia_assinada`, `aprovacao_tempo_ate_decisao`.
  - n.privacy: tempo pedido→resposta; % no prazo; ciência→comunicação ANPD; % atividades com 5 etapas; abandono do RIPD por campo.
  - n.ot: `implantacao_passo_aberto`, `base_pedida/aprovada/devolvida` (com tempo), `desvio_tratado` (tempo desde `primeira_vez`), `levantamento_enviado`.
  - Públicas, por link: aberto, etapa atingida, concluído, abandono, erro por tipo (inválido/expirado/429), tempo até a decisão.
  - Qualidade de interface (cliente → servidor, só contagem): `erro_carga(status, tela)`, `toast_erro(tela)`, `viewport_estreito_uso` (responde D-01), `tabela_rolagem_horizontal`.
- **Esforço**: M (endpoint + 5 eventos) a G (todos). **Tipo**: Decisão (D-23). Não é pré-requisito das ondas 0 a 3.

### UX-T13. Contador de lista sem rótulo
- **Causa**: `lista.js:57,93` escreve só `${total}`; "0" solto acima de listas vazias em Áreas, Partes, RIPD, RoPA, Documentos, Incidentes, CAPA; leitor de tela anuncia "zero".
- **Absorve**: ISO-TRANSV-05, PRV-TRV-04, ISO-AREAS-01, ISO-PARTES-04, ISO-INCIDENTES-04, ISO-ROPA-02.
- **Correção**: "`${n} de ${total} atividades`" (unidade vem do chamador), `aria-live="polite"`, não renderizar em lista vazia. P.
- **Tipo**: Defeito. **Catraca**: teste de `lista.js` (unidade obrigatória).

### UX-T14. Cabeçalho com seletor de organização estoura em 375
- **Causa**: `.header-right{display:flex}` sem `flex-wrap` em ≤640 px (`style.css:388`) e `.org-seletor select` sem `min-width:0` (`style.css:1426-1431`). `scrollWidth` 753 (Organizações), 694 (Propostas), 600 (Catálogo), 413 (Jornada) para o padmin.
- **Absorve**: N360-org-01, N360-propostas-01, N360-project-02, ISO-TRANSV-04, ISO-COMERCIAL-01.
- **Correção**: `@media(max-width:640px){.header-right{flex-wrap:wrap;min-width:0;flex-basis:100%}.org-seletor select{max-width:100%}}`. P. **Tipo**: Defeito. **Catraca**: C9.

### UX-T15. Cabeçalho do modal
- **Causa**: "Fechar" sticky com margem negativa flutua sobre o campo Nome (`style.css:471`); "Fechar" e "Cancelar" com o mesmo efeito; rótulo "Título" encosta no título do diálogo; foco inicial vai ao `.modal` (`ui.js:45`).
- **Absorve**: ISO-TRANSV-07, OT-GER-10, OT-DESVIOS-07 (parte), N360-auth-09, ISO-INCIDENTES-02, PRV-incidentes-privacy-05.
- **Correção**: cabeçalho sticky real (título + Fechar numa linha, fundo opaco), rodapé fixo com a ação; um só "fechar" visível por modal (mantém Esc e retorno de foco, que funcionam nos 78 casos). M. **Tipo**: Defeito.

### UX-T16. Formatos do navegador e controles nativos
- `<input type=date>` (`mm/dd/yyyy`) e `<input type=file>` ("Choose File") seguem o idioma do navegador; `<html lang="pt-BR">` já existe. Corrigir só o texto montado: "33.3%" (`grc.js:940`), placeholders "99.5". Para arquivo, rótulo próprio "Escolher arquivo" com `label`+`input` oculto (M, repetido em Identidade, Config e ficha de incidente). Pré-visualização de logo (Identidade).
- **Absorve**: ISO-TRANSV-15, OT-GER-11, N360-ident-01, PRV-incidente-ficha-03, ISO-CONFIG-01. **Tipo**: Defeito (baixo); D-28.

### UX-T17. Foco perdido quando a tela se redesenha
- **Causa**: `otFiltrarDesvios`, `otFiltrarSite`, `otFiltrarZona` chamam `window.render()` (`ot.js:134-135`); `otSiteAba` e `otTela` recarregam sem mover o foco (AUTO `foco_perdido_no_corpo: 2`). WCAG 2.4.3.
- **Absorve**: OT-DESVIOS-06, OT-GER-04. **Correção**: redesenhar só a tabela ou restaurar o foco por id; foco no `h2` da aba nova. M. **Tipo**: Defeito.

### UX-T18. Chamadas que falham em silêncio no console
- **Causa**: `GET /assessments` 403 em 102 capturas (n.privacy chama API do n.iso sem checar módulo, `produto.js`); `GET /org/logo` 404 em 12 (caso "sem logo"); 401 de `/projects` 33.
- **Absorve**: PRV-TRV-08, N360-ident-02, ISO-CONFIG-02, CL-glob-01 (`globals.js:1373` pede `/assessments` por `comercialAtivo()`; guardar por `ehEquipeNess()` como `loadLeads`), CL-ot-02 (`/ot/sites/:id/situacao` 404 e `/sensores` 403). **Correção**: só chamar com módulo/papel; `204` ou `{logo:null}`. P. **Tipo**: Defeito (ruído; sem impacto visual). `/requisitos*` responde 200 com sessão válida (V-01); o 401 que se via era sessão morta.

### UX-T19. Sino e painel de notificações
- **Causa**: `div role="button"` sem `tabindex` (`login.html:650`), observador só trata `[onclick]` (`globals.js:2078`), itens `div` (`globals.js:1138`), sem `aria-expanded`, Esc nem clique fora; em 375 o painel (320 px, `right:0`, `style.css:397`) fica atrás da trilha; badge cobre o sino (`style.css:396`); sem "marcar todas", sem tipo/projeto, corta em 15 sem avisar (`slice(0,15)`).
- **Absorve**: N360-shell-02, N360-shell-03, N360-shell-10, N360-notif-01, CL-notif-01 (sem `aria-expanded`; vazio "Sem notificações" sem saída), CL-notif-02 (Alta em 375: painel de ~58 px, mostra faixa vazia).
- **Correção**: `<button aria-expanded aria-controls>`, itens `<button>`, Esc e clique fora, foco volta ao sino, `position:fixed;inset:56px 8px auto 8px` em ≤640 px, badge `top:-4px;right:-4px`, "Mostrando 15 de N". P a M. **Tipo**: Defeito (WCAG 2.1.1, 4.1.2).

### UX-T20. Menu como links reais e menu de conta
- **Causa**: itens do menu são `div role="link"` sem `href` (`login.html:292…`), `router.js:59` só troca classe (sem `aria-current`); menu de conta com `role="menu"` sem setas (`globals.js:789-895`).
- **Absorve**: N360-shell-04, N360-shell-08. **Correção**: `<a href="?tela=...">` + `aria-current="page"`; setas/Home/End (já existe em `ui.js:593-602` para "Mais ações"). M. **Tipo**: Defeito. Atenção: `frontend/e2e/ot.spec.js` trava rótulos do menu do n.ot.

### UX-T21. Item ativo do menu fora da vista
- **Causa**: ao navegar a lista rola e o ativo fica fora ou colado ao limite (`assets`, `context`, `capa`, `incidentes`, `mgmt`, `audits`, `evidence`). **Absorve**: ISO-TRANSV-06, ISO-ASSETS-03. **Correção**: `scrollIntoView({block:'nearest'})` após `navigate`. P. **Tipo**: Defeito.

### UX-T22. Alvos de clique abaixo de 24 px no desktop
- **Causa**: checkboxes de 13×13 (Mostrar arquivados/inativos, "Ativa" em modelos, 12 `qf-usar-fp-*`, vendors), `summary` de 15 px ("Ver como tabela", "Como esta frase é montada"), botão-link de 15 a 20 px em tabela.
- **Absorve**: ISO-DASH-05, ISO-VENDORS-02, PRV-TRV-06, PRV-questionarios-fornecedor-01, PRV-encarregado-03, PRV-titular-03, N360-modelos-02 (alvo), N360-projects-02, CL-glob-07. **Correção**: `label` clicável com padding; `summary{min-height:24px;padding:6px 0}`; `accent-color`. P. **Tipo**: Defeito (WCAG 2.2 2.5.8; no 2.1 AA é boa prática).

### UX-T23. Leitor (`client`) vê controles de escrita que o servidor recusa
- **Causa**: o front só trata `org_user` como somente leitura (`grc.js:32-33,99`, `monitor.js:1140-1141,1178,1267,1303`, `compliance.js:1597-1637`); `client` não. O servidor recusa escrita aos dois (`src/middleware/auth.ts:398-428`, "Read-only role cannot perform write operations"), com a mesma lista de escritas permitidas para ambos (D-30). No leitor aparecem "+ Novo Risco", "Assinar CEO", "Revisar (Líder SGSI)", "Avaliar com IA", "Ligar a controles", "Requisitos e validade", "Editar Ata", justificativas editáveis na SoA. Papel mostrado como "Usuário leitor / CLIENTE" (CL-glob-08).
- **Absorve**: CL-glob-02 (Alta), CL-glob-08. Relacionados em linha própria: CL-glob-03 (SoA grava ao sair do campo: `compliance.js:968`).
- **Correção**: um `somenteLeitura(user)` (`['org_user','client'].includes(role)`) usado em todas as telas; teste que varre as views por `role === 'org_user'`; rótulo "Leitor" ou "Cliente (leitura)" no cartão do usuário. M. No n.ot o menu do leitor já está certo (Painel, Assessment, Relatórios); o n.iso e o n.privacy não filtram. **Tipo**: Defeito + Decisão (D-30: o leitor sobe evidência, dá ciência, usa o Assistente, aceita risco?). **Catraca**: C15 (U, varredura por `'org_user'` isolado).

---
## 4. Backlog por área e por tela

Convenções: **ID** mestre `UX-Txx` (transversal, detalhado na seção 3) ou ID original da análise (preservado). Cada linha de área é única: o que se repete entre áreas está no mestre e nas linhas dele aparece em "absorve". Evidência: **I**=imagem em `ux/shots2/<produto>/<tela>__<papel>__<tema>__<largura>.png`, **A**=achado automático de `resultados-v2.json`, **C**=código (`frontend/src/` salvo indicação). Tipo: Defeito / Decisão / Confirmar. "Dep." = depende de (V = verificação 5.A, D = decisão 5.B, T = mestre).

Contagem por severidade e por tipo: ver 4.7 (calculada sobre estas tabelas).

### 4.0 Mestres transversais

| ID | Tela | Problema | Sev | Evidência | Correção | Esf | Dep. | Tipo |
|---|---|---|---|---|---|---|---|---|
| UX-T01 | todas | Toast de erro com borda ciano (322 chamadas) | Alta | C ui.js:222; style.css:622-625 | `.toast-error` no CSS (não renomear classe) | P | - | Defeito |
| UX-T02 | Evidências, Propostas, Catálogo, Incidentes, Desvios, Assessment, Sites, Riscos, Documentos | Coluna de ação só por rolagem do `#content`, sem sinal; 14 telas medidas (485 a 1.187 px de tabela em 302 de conteúdo) | Alta | I evidence__orgadmin__escuro__1280, shots3/verif/4d; C style.css:645 | CSS contêiner rolável (`role=region`) + cartões ≤640 px em 6 telas | P+G | - | Defeito |
| UX-T03 | casca, todos os módulos | Trilha 72 px, rótulos 1 px, alvos 24-33 px em 375; gaveta funciona mas sem scrim; só 2 de 23 itens visíveis | Crítica | I inicio__consultor__escuro__375, shots3/verif/4c-*; A alvos; C style.css:2333, 283 | Alvos 44 px por `pointer:coarse`; scrim e grupos visíveis; menu fechado + hambúrguer se D-01 | M+G | D-01 | Defeito+Decisão |
| UX-T04 | vazio/erro/carregando de ~25 telas | Estados montados à mão, sem "Tentar de novo" | Alta | I ot-desvios~erro, ot-fornecedores, documentos; C ot-desvios.js:35 | Contrato único + migrar telas | M | - | Defeito |
| UX-T05 | todas com vazio/erro | h1→h3 e dois h1 | Média | A saltos 739/763; C ui.js:380,399 | `h2` + CSS + testes | M | - | Defeito |
| UX-T06 | MFA, titular, ack, solicitação | Campo sem label e erro longe do campo | Alta | A campos_sem_label 46/50; C security.js:64,115,224 | `for` + `marcarErro` | P+M | - | Defeito |
| UX-T07 | SoA busca, selects, menu | Anel de foco ausente/fraco | Média | A sem_anel 8; I anel-v2.json; C compliance.js:838 | remover `outline:none`; `:focus-visible` | P | - | Defeito |
| UX-T08 | várias | Acento, inglês, enum cru, marca antiga | Média | C compliance.js:1769; privacy.js:437; login.html:6 | Onda 0 textos; glossário | P+M | D-02, D-11 | Defeito+Decisão |
| UX-T09 | menu do hub e módulos | Itens sem permissão e becos sem projeto | Alta | I seguranca-projeto__consultor__escuro__1280; A menus_visiveis | Ocultar/desabilitar; arquitetura nova | M+G | D-02, D-03 | Defeito+Decisão |
| UX-T10 | Painéis, SoA, CAPA, fornecedores, menu | Selos e números contraditórios | Alta | I painel__padmin__escuro__1280, soa__consultor__escuro__1280, incidentes-privacy__padmin__escuro__1280 | Glossário + função única + rótulo honesto | M | D-04, V-14, V-15 | Defeito+Decisão |
| UX-T11 | públicas, OAuth, proposta | Só escuro; claro existe e nunca liga | Alta | A tema_via_param=false; C publico.css:48 | `prefers-color-scheme` + `theme-color` | M | D-05 | Defeito+Decisão |
| UX-T12 | produto inteiro | Sem telemetria | Média | C grep sem resultado | Eventos de servidor sem PII | M-G | D-23 | Decisão |
| UX-T13 | listas | Contador sem rótulo | Média | I areas__consultor__escuro__1280; C lista.js:57,93 | "N atividades", `aria-live`, ocultar vazio | P | - | Defeito |
| UX-T14 | cabeçalho do padmin em 375 | `header-right` sem quebra; scrollWidth 753/694/600/413 | Alta | A rolagem_horizontal_375; C style.css:388, 1426 | `flex-wrap`, `min-width:0` | P | - | Defeito |
| UX-T15 | modais | "Fechar" sticky sobre o campo; Fechar+Cancelar | Média | I vendors~modal__consultor__escuro__1280; C style.css:471 | cabeçalho e rodapé fixos | M | - | Defeito |
| UX-T16 | datas, arquivos, percentuais | Formato do navegador e "33.3%" | Baixa | I project, audits~modal; C grc.js:940 | texto pt-BR; rótulo de arquivo | P-M | D-28 | Defeito |
| UX-T17 | Desvios, filtros do site | Foco vai ao corpo no redesenho | Média | A foco_perdido 2; C ot.js:134-135 | redesenhar só a tabela | M | - | Defeito |
| UX-T18 | n.privacy, Identidade, Config, n.ot, Início | 403/404 evitáveis no console (`/assessments` 403 em toda carga de cliente e leitor) | Média | A requisicoes_com_falha (102, 12); C globals.js:1373 | checar módulo/papel antes; 204 | P | - | Defeito |
| UX-T19 | sino e notificações | Não focável; sem `aria-expanded`; em 375 painel de ~58 px atrás da trilha | Alta | I notificacoes__aberto__cliente__escuro__375; C login.html:650; globals.js:2078,1138 | `<button>`, Esc, `position:fixed` | P-M | - | Defeito |
| UX-T20 | menu e menu de conta | `div role=link` sem href; sem `aria-current`; sem setas | Alta | C login.html:292; router.js:59; globals.js:789 | `<a href>`, `aria-current`, setas | M | - | Defeito |
| UX-T21 | menu | Item ativo fora da vista | Média | I assets__consultor__escuro__1280 | `scrollIntoView` | P | - | Defeito |
| UX-T22 | listas e painéis | Alvos < 24 px (13 px, 15 px); sino 29×29, toggle 24×24 | Média | A alvos_abaixo_24 524/593 | label clicável; `summary` 24 px | P | - | Defeito |
| UX-T23 | Riscos, Evidências, SoA, Análise crítica (leitor) | Leitor vê botões de escrita que dão 403 | Alta | I evidence__normal__leitor__escuro__1280, risks__normal__leitor; C grc.js:32; compliance.js:1597 | `somenteLeitura(user)` em todas as telas; rótulo do papel | M | D-30 | Defeito+Decisão |

### 4.1 Núcleo n.360: casca, entrada, Início, cadastros

Removido: leads-02 (falso positivo, V-02). Absorvidos nos mestres: shell-01,02,03,04,06,07,08,10,12; auth-02,04,05,09; inicio-03; users-01,02; org-01; ident-01,02; api-01; agentes-02; notif-01; catalogo-01; propostas-01; project-02; modelos-02; projects-02.

| ID | Tela | Problema | Sev | Evidência | Correção | Esf | Dep. | Tipo |
|---|---|---|---|---|---|---|---|---|
| N360-shell-05 | menu | "Modelos de avaliação de...", "COLABORADOR DO C…", "ADMIN DA CONSULT…" truncados | Média | A texto_cortado; I todos__*__1280 | renomear; `.sidebar-user-role` quebra linha | P | D-02 | Defeito |
| N360-shell-09 | painel de contexto | "Fechar" 39×15; `toggle-context-open` nome "..." | Baixa | C style.css:413 | `min-height:44px`; nome acessível | P | - | Defeito |
| N360-shell-11 | títulos, entrada | Ponto ciano em texto corrido (`pn-ponto`, `entry-dot`) 2,46:1; absorve PRV-TRV-10, CL-tema-01 | Baixa | A contraste; C painel.js `.pn-ponto` | `--accent-text` no ponto de texto; logotipo fica | P | - | Defeito |
| N360-auth-01 | login, MFA, convite, aceite | Alvos 15 px: "Esqueceu sua senha?" 128×15, "Usar código de recuperação" 354×15, checkboxes 13 px; absorve PUB-LOGIN-02 | Alta | A alvos 65 telas; C style.css:257 | `.login-link{display:inline-block;min-height:44px;padding:12px 8px}` | P | - | Defeito |
| N360-auth-03 | login 375 | Formulário começa em y≈420; logotipo duas vezes; absorve PUB-LOGIN-01 | Média | I login__publico__claro__375 | ocultar lede e marca do herói ≤600 px | P | - | Defeito |
| N360-auth-06 | aceite de termos | Botão desabilitado quase igual ao habilitado; só `title` explica | Média | I auth-aceite-legal__claro__375 | texto visível e estado distinguível | P | - | Defeito |
| N360-auth-07 | botões 100% | Texto alinhado à esquerda ("Entrar") | Baixa | I auth-login-padrao | `text-align:center` | P | - | Defeito (opinião) |
| N360-auth-08 | login, reauth | Placeholder "••••••••" parece valor; sem mostrar/ocultar | Baixa | C login.html | placeholder vazio; botão mostrar | P | - | Decisão leve |
| N360-inicio-01 | Início, tabela | Coluna "Entrar" colada à direita, 3 botões empilhados, linha de 100 px | Média | I inicio__padmin__escuro__1280 | coluna "Abrir" com menu, rótulo "5 projetos" | M | D-29 | Defeito (opinião) |
| N360-inicio-02 | Início do dirigente | Texto manda ao funil que a org direta não tem; botão diz "Novo projeto" | Média | I inicio__dirigente; C painel/produto.js:~395 | texto por tipo de org | P | D-29 | Defeito |
| N360-inicio-04 | Início do orgadmin | 3 cartões de módulo gigantes por projeto, 1 passa de 1 viewport | Baixa | I inicio__orgadmin__escuro__1280 | compactar | M | D-29 | Decisão |
| N360-meus-01 | Minhas aprovações | (absorve CL-ped-04: caixa "Abra o pedido para marcar" em item que não vai em lote) Cartões em x=264/358/482 conforme haja lote; textos 11 px; checkbox 13 px | Média | I meus__orgadmin__claro__1280 | coluna de seleção fixa; nota única do lote | M | - | Defeito |
| N360-projects-01 | Projetos | Nome azul ou negrito; "Abrir no n.iso" em 2 linhas; só 1 módulo oferecido; sem nome do projeto | Média | I projects__consultor__escuro__1280 | padrão único (nome = link; botão por módulo) | M | V-19 | Defeito |
| N360-users-03 | Usuários | KPI "Administradores & consultores 0"; "Mostrar desativadas" sem estado; "Editar" 12 px | Baixa | I users__consultor__escuro__1280 | rótulos e estado | P | - | Defeito |
| N360-org-02 | Organizações | "5 de 3" sem destaque; "Termo de uso: sem registro" sem ação; linhas desiguais | Média | I organizacoes__padmin__escuro__1280 | destaque de cota; ação | P | - | Defeito |
| N360-org-03 | Organizações | "Transferir projeto" com estilo diferente | Baixa | I idem | padronizar | P | - | Defeito (opinião) |
| N360-ident-03 | Identidade | Título "organização" x menu "consultoria"; cor sem aviso de contraste; CNPJ sem máscara; sem pré-visualização do logo | Média | I identidade__dirigente__escuro__1280 | renomear; aviso de contraste; prévia | M | D-02 | Defeito |
| N360-modelos-01 | Modelos de fornecedor | Pergunta em `input` de 1 linha truncado; "Salvar" por linha em 10+ linhas; aviso sem ícone | Média | I modelos-fornecedor__padmin__escuro__1280 | `textarea`, salvar em lote, `role="status"` | M | D-02 | Defeito |
| N360-agentes-01 | Conectar agente | Endereço legado `niso.ness.com.br/mcp`; só PowerShell; aba cortada; 3.144 px em 375 | Média | I conectar-agente__consultor; C conectar-agente.js | endereço n.360; abas com rolagem; instruções por SO | M | - | Defeito |
| N360-agentes-03 | Conectar agente | Cartão "Pede o seu 'sim'" com borda azul parece foco; blocos de 12 linhas | Baixa | I idem | borda neutra; resumir | P | - | Defeito (opinião) |
| N360-leads-01 | Leads | 6 KPIs empurram a lista; "Em diagnóstico" x "Levantamento"; "Ver Detalhes →" 12 px | Média | I leads__comercial__escuro__1280 | KPIs como filtros da lista; nome único | M | D-03 | Defeito |
| N360-project-01 | Jornada | Ações do passo como links de 16 px de pesos iguais ("Concluir com exceção…" altera a trilha); absorve ISO-PROJECT-02 | Média | I project__consultor__escuro__1280 | primário único + "Mais ações" + confirmação da exceção | P-M | D-13 | Defeito |
| N360-project-03 | Jornada | 3 colunas, coluna central de 300 px, títulos longos em caixa alta, "Exemplo" cortado | Baixa | I idem; A campo-*-exemplo clientW 1 | largura mínima; frase em vez de caixa alta | M | - | Defeito (opinião) |

### 4.2 n.iso

Absorvidos nos mestres: TRANSV-01,02,03,04,05,06,07,08,09,10,11,12,13,15; DASH-02,03,05; SOA-01,02; GOVERNANCE-02; ASSETS-02,03; PARTES-01,02,04; AREAS-01; DOCUMENTOS-03; TRAINING-01; ACKNOWLEDGMENTS-01,02; CAPA-01,03; INCIDENTES-02,03,04; EVIDENCE-01; DPIA-01; ROPA-02; SETTINGS-01; METRICS-01; CONTROLS-03; ASSESSMENT-DETAIL-02; AUDIT-EXECUTION-01; COMERCIAL-01,02; LEADS-01; PROPOSALS-01; CATALOGO-01; CONFIG-01,02. Absorvidos em linha vizinha: CAPA-02 em ASSETS-01; ROPA-01 em PRV-ropa-01.

| ID | Tela | Problema | Sev | Evidência | Correção | Esf | Dep. | Tipo |
|---|---|---|---|---|---|---|---|---|
| ISO-TRANSV-14 | menu 375 | Tooltip de ícone preso sobre o conteúdo, sem Esc | Baixa | I settings__comercial__escuro__375 | Esc e posição fora do conteúdo (WCAG 1.4.13) | P | D-01 | Confirmar |
| ISO-DASH-01 | Painel (n.iso e n.ot) | Régua de fases sobreposta em 375, cabeçalho em 2 linhas; absorve OT-PAINEL-03, CL-mob-03 | Média | I dashboard__consultor__escuro__375, ot-painel__tecnico__escuro__375; C style.css:2310 | régua em lista vertical ≤640 px | P | - | Defeito |
| ISO-DASH-04 | Painel | Legenda "mesma escala em todos os temas" ambígua | Baixa | C painel.js:321 | "todas as categorias" | P | - | Defeito |
| ISO-DASH-06 | Painel erro | Erro simulado mostrou o painel normal | Baixa | I dashboard~erro | recapturar | P | V-06 | Confirmar |
| ISO-PROJECT-01 | Jornada | Rótulo de pergunta em caixa alta, até 3 linhas, esconde "obrigatório" | Média | I project__consultor__escuro__1280 | frase; "(obrigatório)" normal | P | - | Defeito |
| ISO-PROJECT-03 | Jornada | "Fases por etapa" parece título e é controle | Baixa | I idem | estilo de controle | P | - | Defeito (opinião) |
| ISO-PROJECT-04 | Assistente da Jornada | Campo cortado; 2 botões pequenos sem hierarquia | Baixa | I idem | rótulo completo; primário/secundário | P | D-13 | Defeito |
| ISO-PROJECT-05 | Jornada 375 | Só título e spinner; sem versão móvel visível | Média | I project__consultor__escuro__375 | recapturar; ver D-01 | M | V-06, D-01 | Confirmar |
| ISO-SOA-03 | SoA | "R: 0 E: 0" sem legenda | Média | C compliance.js:952 | "Riscos 0 · Evidências 0" | P | - | Defeito |
| ISO-SOA-04 | SoA 375 | 3 cartões ocupam 2 telas; atalhos de teclado em celular | Baixa | I soa__consultor__escuro__375 | esconder atalhos em `pointer:coarse`; KPIs compactos | P | D-01 | Defeito |
| ISO-SOA-05 | SoA | "Diagnóstico de prontidão" e "Migrar 27701" sem primário | Baixa | I soa__consultor__escuro__1280 | definir primário | P | - | Defeito (opinião) |
| ISO-GOVERNANCE-01 | Papéis e comitê | Bloqueios de assinatura ("ninguém poderá assinar como Direção") em texto cinza 13 px | Média | I governance__consultor__escuro__1280 | bloco de alerta + botão "Gerenciar governança" | P | D-13 | Defeito |
| ISO-GOVERNANCE-03 | Papéis, carregando | Captura mostra menu do n.privacy | Baixa | I governance~carregando | recapturar | P | V-06 | Confirmar |
| ISO-STAKEHOLDERS-01 | Partes interessadas | 4 cartões "0" repetem o vazio | Baixa | I stakeholders__consultor__escuro__1280 | esconder KPIs sem dados | P | - | Defeito (opinião) |
| ISO-STAKEHOLDERS-02 | Partes interessadas | "Excluir" vermelho 11 px colado a "Editar" | Baixa | I stakeholders__orgadmin | alvo e confirmação | P | - | Defeito |
| ISO-CONTEXT-01 | Contexto | "Salvar Alterações" sempre ativo, sem estado salvo | Média | C monitor.js:695 | desabilitar sem mudança; "Salvo às hh:mm"; aviso ao sair | P-M | - | Defeito |
| ISO-CONTEXT-02 | Contexto | Inglês e exemplos AWS ("GuardDuty", "S3") | Baixa | I context__consultor__escuro__1280 | texto neutro | P | D-11 | Defeito |
| ISO-ASSETS-01 | Ativos, Riscos, Fornecedores, CAPA, Auditorias | 4 filtros quebram em 2 linhas, "Criticidade" órfão; absorve CAPA-02 | Baixa | I assets__consultor__escuro__1280 | grade 2×2 ou linha | P | - | Defeito |
| ISO-RISKS-01 | Novo risco | Impacto/Probabilidade 1-5 sem escala; ativo duplicado; gravar abaixo da dobra | Média | I risks~modal__consultor__escuro__1280; C style.css:465 | select com descrição; rodapé fixo (T15) | M | T15 | Defeito |
| ISO-RISKS-02 | Riscos | "0" colorido como severidade | Baixa | I risks__consultor__escuro__1280 | zero neutro | P | - | Defeito |
| ISO-RISKS-03 | Riscos | Lista e filtros com 0 riscos empurram o vazio | Baixa | I idem | esconder filtros sem dados | P | - | Defeito (opinião) |
| ISO-VENDORS-01 | Novo fornecedor | "Índice de confiança 0/100" em vermelho antes de preencher | Média | I vendors~modal; C grc.js:781,847 | neutro e "—" | P | - | Defeito |
| ISO-VENDORS-03 | Fornecedores (orgadmin) | 3 de 3 com "Não" vermelho no DPA | Média | I vendors__orgadmin__escuro__1280 | selo único "Sem avaliação"; ordenar | P | - | Defeito |
| ISO-PARTES-03 | Pessoas e parceiros | Botão "Áreas" duplica item de menu | Baixa | I partes__consultor__escuro__1280 | remover | P | - | Defeito (opinião) |
| ISO-AREAS-02 | Áreas | "Compartilhamento Interno" sem definição | Baixa | I areas__consultor | texto | P | - | Defeito |
| ISO-DOCUMENTOS-01 | Políticas e normas | Resultado da importação some em 4,2 s; "12 ignorados" sem lista nem motivo | Alta | I documentos~modal; C ui.js:201 | painel de resultado persistente, lista de ignorados, exportar | M | - | Defeito |
| ISO-DOCUMENTOS-02 | Políticas e normas | "+ Novo documento" e "Nova política" quase iguais | Média | I documentos__consultor__escuro__1280 | primário "Nova política", outro em "Mais ações" | P | - | Defeito |
| ISO-DOCUMENTOS-04 | Políticas e normas | Colunas "Dono" e "Aprovação" só "—" | Baixa | I documentos__orgadmin | ocultar coluna vazia | P | - | Defeito (opinião) |
| ISO-TRAINING-02 | Treinamento | "Importar JSON" como link técnico sem modelo | Baixa | C grc.js:923 | "Importar registros (JSON)" + modelo | P | - | Defeito |
| ISO-TRAINING-03 | Treinamento | "0" e "—" misturados no vazio | Baixa | I training__consultor | padronizar | P | - | Defeito |
| ISO-TRAINING-04 | Treinamento | Evidência "Ausente" sem ação de anexar | Baixa | I training__orgadmin | ação na linha | P | D-15 | Defeito |
| ISO-ACKNOWLEDGMENTS-03 | Ciência | Primário em "Assinar Ciência" (pessoa logada), secundário em registrar de terceiros | Baixa | I acknowledgments__consultor | hierarquia por papel | P | D-15 | Decisão |
| ISO-AUDITS-01 | Auditorias | Escala tipográfica quebrada em "Acesso do auditor externo" (~22 px, maior que o título) | Média | I audits__consultor__escuro__1280 | `h2` de seção | P | - | Defeito |
| ISO-AUDITS-02 | Auditorias | Gerar link de leitura (ação sensível) abaixo do vazio, sem listar o que expõe | Média | I idem | "Mais ações" + modal com o escopo exposto | M | D-14 | Defeito |
| ISO-AUDITS-03 | Nova auditoria | "Auditor" texto livre (9.2 pede independência) | Baixa | I audits~modal | seleção de Partes | P | D-14 | Decisão |
| ISO-INCIDENTES-01 | Incidentes | Uma "aba" só parece navegação | Baixa | I incidentes__consultor__escuro__1280 | título de seção | P | - | Defeito |
| ISO-MGMT-01 | Análise crítica | 6 entradas da 9.3.2 são texto morto | Baixa | I mgmt__consultor__escuro__1280 | links com estado ("0 auditorias") | M | - | Defeito (opinião) |
| ISO-MGMT-02 | Análise crítica | "Abrir Pauta / Editar" é um link com duas ações; "C-Level / Sponsor" | Baixa | I mgmt__orgadmin | separar; traduzir | P | - | Defeito |
| ISO-EVIDENCE-02 | Evidências | (absorve CL-evid-01) Coluna "Hash (SHA-256)" ocupa ~140 px e empurra Ações | Média | I evidence__orgadmin__escuro__1280 | hash no detalhe | P | - | Defeito |
| ISO-EVIDENCE-03 | Evidências | "CEO", "Líder SGSI" fixos nos rótulos | Baixa | I idem | "Direção" | P | D-11 | Defeito |
| ISO-EVIDENCE-04 | Evidências 375 orgadmin | Captura v2 é tela de erro (provável 500 do ambiente); cliente em 375 foi visto na v3 | Baixa | I evidence__orgadmin__escuro__375 | recapturar o orgadmin na v3 | P | v3 | Confirmar |
| ISO-DPIA-02 | RIPD (lista) | "Abrir / PDF / Word" em 3 linhas; absorve PRV-dpia-02 | Baixa | I dpia__orgadmin__escuro__1280 | "Abrir" + "Exportar ▾" | P | - | Defeito |
| ISO-DPIA-03 | RIPD | "RIPD" sem expandir | Baixa | I idem | expandir no título | P | - | Defeito |
| ISO-AI-01 | Assistente 375 | Placeholder cortado; "Enviar" ocupa 1/3 | Baixa | I ai__consultor__escuro__375 | ajustar | P | - | Defeito |
| ISO-AI-02 | Assistente | Sugestões não contextuais; conversa não salva | Baixa | I ai__consultor__escuro__1280 | contextual ao projeto | M | D-18 | Decisão |
| ISO-SETTINGS-02 | Preços e margens | "Critical (Tier 4)" com R$ 0/PD em inglês; zero silencioso | Baixa | I settings__padmin__escuro__1280 | traduzir; aviso de zero | P | D-03 | Defeito |
| ISO-METRICS-02 | Métricas | "Responsável" livre ("CTO"); "Meta (Alvo)" "99.5" | Baixa | I metrics~modal | seleção de Partes; formato | P | D-17 | Defeito |
| ISO-METRICS-03 | Métricas 375 | Vazio ocupa a tela em fonte grande | Baixa | I metrics__consultor__escuro__375 | reduzir | P | - | Defeito (opinião) |
| ISO-ORGANIZAR-POLITICAS-01 | Organizar políticas | 93 linhas com a mesma frase negativa; sem ação em lote | Média | I organizar-politicas__consultor; modal sugere POL-PSI/IAM/AST | agrupar por tema; "Criar as 3 sugeridas" | M | - | Defeito |
| ISO-ORGANIZAR-POLITICAS-02 | Organizar políticas | Dois "Buscar" sem apoio; contadores sem rótulo | Baixa | I idem | rótulos (T13) | P | T13 | Defeito |
| ISO-ORGANIZAR-POLITICAS-03 | Organizar políticas (cliente) | Beco "Só a equipe organiza"; absorve PRV-organizar-politicas-01 | Baixa | I organizar-politicas__orgadmin | link para "Políticas e normas" ou ocultar item | P | T09 | Defeito |
| ISO-CONTROLS-01 | Controles | Lista de 93-145 sem busca, filtro nem ordem (6.005 px) | Alta | I controls__consultor__escuro__1280 | ordenar por ID natural; reutilizar `lista.js` | M | - | Defeito |
| ISO-CONTROLS-02 | Controles | Estado só em texto; ID duplicado na linha | Baixa | I idem | selo como na SoA | P | - | Defeito |
| ISO-CONTROLS-04 | Controles | Sem item de menu ativo | Baixa | I idem | marcar "SoA" | P | - | Defeito |
| ISO-ASSESSMENT-DETAIL-01 | Levantamento 375 | Blocos (220 px) ao lado do formulário; sobram ~90 px | Alta | I assessment-detail__consultor__escuro__375 | <768 px: "Bloco 1 de 10" + formulário largo | M | D-01 | Defeito |
| ISO-ASSESSMENT-DETAIL-03 | Levantamento | Sem progresso por bloco nem "salvo" | Baixa | I idem | indicador por bloco | P | - | Defeito |
| ISO-ASSESSMENT-DETAIL-04 | Levantamento | 20+ selects "Selecione uma opção" sem agrupar | Baixa | I idem | agrupar e marcar obrigatórios | M | D-15 | Defeito (opinião) |
| ISO-PROPOSALS-02 | Propostas 375 | Selo "VISUALIZADA" cortado | Baixa | I proposals__padmin__escuro__375 | abreviar/quebrar | P | - | Defeito |
| ISO-CONFIG-03 | Configuração (comercial) | Somente leitura em texto; campos parecem editáveis | Baixa | I config__comercial | desabilitar visualmente | P | - | Defeito |

### 4.3 n.privacy

Fechados como artefato (sessão morta, V-01): referencia-juridica-01, governance-01. Absorvidos nos mestres: TRV-01,03,04,05,06,07,08,09; encarregado-03; titular-03; incidentes-privacy-01,05; incidente-ficha-03,04; dpia-01; cadastros-01; mapa-de-risco-02; terceiros-02; questionarios-fornecedor-01; gaps-01; governance-01; referencia-juridica-01 (= TRV-02). Absorvidos em linha vizinha: TRV-10 em N360-shell-11; TRV-11 em PRV-titular-01; dpia-02 em ISO-DPIA-02; ISO-ROPA-01 em PRV-ropa-01.

| ID | Tela | Problema | Sev | Evidência | Correção | Esf | Dep. | Tipo |
|---|---|---|---|---|---|---|---|---|
| PRV-TRV-02 | api.js, toda a app | Todo 401 de rota derruba a sessão e leva ao login sem aviso (`api.js:99`); um 401 inesperado de middleware parece "sessão caiu". `/requisitos*` responde **200** com sessão válida (o 401 da v2 era sessão morta) | Média | C api.js:99; verificação 4b (cliente, leitor, técnico = 200; `/requisitos/mapeamentos/resumo` 403) | mostrar "Sua sessão terminou"; distinguir 401 de `/auth/me` de 401 de rota no log | P | D-32 | Defeito+Decisão |
| PRV-encarregado-01 | Painel do encarregado (orgadmin) | Conteúdo deslocado para trás do menu ("plo" por "Cliente Exemplo"), `h2#pn-saude-t` clientW 1 | Alta | I encarregado__orgadmin__escuro__1280; A texto_cortado | `min-width:0`/margem em `.pn-*`; testar orgadmin | M | - | Defeito |
| PRV-encarregado-02 | Painel do encarregado | "Mapa de risco: Nenhum risco" sem botão | Média | I encarregado__padmin | "Registrar o primeiro risco" | P | - | Defeito |
| PRV-encarregado-04 | Painel do encarregado | "Encarregado e canal" repetido; art. 41 em "Nesta semana", abaixo de atrasados | Média | I idem | consolidar a ação | P | D-10 | Decisão |
| PRV-encarregado-05 | Painel do encarregado | Textos de apoio de 5 linhas no meio da lista | Baixa | I idem | resumir | P | - | Defeito (opinião) |
| PRV-titular-01 | Pedidos do titular | Lista sem data-limite nem "em N dias / há N dias"; absorve TRV-11 | Alta | C titular.js:25 | coluna Prazo (data + delta), ordenar por prazo | P | V-09 | Defeito |
| PRV-titular-02 | Pedidos do titular | Pedido sem verificação de identidade registrada | Média | C titular.js | decidir fluxo | M | D-09 | Decisão |
| PRV-titular-04 | Abas do titular | `aria-selected`/`tabpanel` não conferidos | Baixa | C titular.js | conferir `role=tablist` | P | - | Confirmar |
| PRV-incidentes-privacy-02 | Incidentes (lista) | Sem data-limite ANPD e do titular, só chips | Alta | I incidentes-privacy__padmin__escuro__1280 | coluna "Prazo ANPD" com data e delta | P | V-09, D-08 | Defeito |
| PRV-incidentes-privacy-03 | Incidentes (lista) | "Risco não avaliado" não sinalizado | Média | I idem | chip âmbar "Avaliar risco" | P | - | Defeito |
| PRV-incidentes-privacy-04 | Registrar incidente | Pede só título, descrição e 2 datas; "Ciência em" não vem agora | Média | I incidentes-privacy~modal | "Ciência = agora"; "Registrar e abrir" | P | D-08 | Decisão |
| PRV-incidente-ficha-01 | Ficha do incidente | Faixa "Comunicação à ANPD atrasada" sem ação | Alta | I incidente-ficha-url__consultor__escuro__1280; C titular.js:565 | botão "Registrar comunicação à ANPD" | P | - | Defeito |
| PRV-incidente-ficha-02 | Ficha do incidente | Aba Registro de 13 linhas "rótulo: valor" com "não informado" repetido | Média | I idem | grupos `<dl>`; marcador "preencher" | M | - | Defeito |
| PRV-incidente-ficha-05 | Ficha do incidente | "o prazo era 23/11" sem ano e sem "úteis/corridos" | Baixa | I idem | data completa e unidade | P | V-09 | Confirmar |
| PRV-consentimentos-01 | Consentimentos | Filtros Todos/Vigentes/Revogados sem `aria-pressed` | Média | I titular__padmin__escuro__1280 | `aria-pressed` | P | - | Defeito |
| PRV-consentimentos-02 | Registrar consentimento | Finalidade e canal livres | Baixa | I titular~modal | lista do RoPA | M | D-09 | Decisão |
| PRV-consentimentos-03 | Consentimentos (vazio) | 3 ações no mesmo peso, 2 links 12 px | Média | I consentimentos__consultor | primário + secundárias | P | - | Defeito |
| PRV-ropa-01 | RoPA | 5 cartões (~260 px) antes da lista; absorve ISO-ROPA-01 ("LIA" sem definição) | Média | I ropa__orgadmin__escuro__1280 | faixa de chips | P | - | Defeito |
| PRV-ropa-02 | RoPA | Área "—" e "Rascunho" em todas; lista não diz a etapa pendente | Média | I idem | coluna "Falta" (ex.: "base legal") | M | - | Defeito |
| PRV-ropa-03 | RoPA | "Importar planilha" só no vazio; com dados some em "Mais ações" | Média | I idem | manter visível | P | - | Defeito |
| PRV-ropa-04 | RoPA | Cartões ("1 sem salvaguarda") não filtram a lista | Média | I idem | cartões clicáveis | P | - | Defeito (opinião) |
| PRV-ropa-atividade-01 | RoPA guiado (consultor) | Na v3 a ficha foi vista só como cliente (campos desabilitados, leitura); o fluxo de quem grava (consultor/orgadmin) segue sem avaliação. O endereço `ropa-atividade-url` do inventário não existe (ver CL-ropa-01) | Média | I shots3/privacy/ropa-ficha-guiada__guiado__cliente | capturar como consultor com id real | P | V-04 | Confirmar |
| PRV-ropa-atividade-02 | RoPA guiado | Estado vazio sem lista das últimas atividades | Baixa | I idem | listar | P | - | Defeito |
| PRV-dpia-03 | RIPD (lista) | RIPD "Aprovado" com Titulares e Categorias "N/A" | Baixa | I dpia__orgadmin | validar completude | P | D-16 | Decisão |
| PRV-ripd-ficha-01 | RIPD ficha | Sem progresso nem o que bloqueia "Pedir aprovação" | Alta | I ripd-ficha-url__consultor__escuro__1280 | barra "7 de 12; faltam 4"; `required` | M | - | Defeito |
| PRV-ripd-ficha-02 | RIPD ficha | "Salvar" e "Excluir" a 8 px; exportar no fim | Média | I idem | separar; confirmar com nome | P | - | Defeito |
| PRV-ripd-ficha-03 | RIPD ficha | Select "Situação" e assinaturas = duas vias de aprovar | Média | I idem | uma via | M | D-16 | Decisão |
| PRV-ripd-ficha-04 | RIPD ficha | Titulares e categorias em texto livre, sem usar `titulares`/`dados-titular` | Média | I idem | seleção do cadastro | G | D-16 | Decisão |
| PRV-lia-01 | LIA (vazio) | Texto sem link para atividades com legítimo interesse | Média | I lia__consultor__escuro__1280 | botão | P | - | Defeito |
| PRV-lia-ficha-01 | LIA ficha | "LIA não encontrada" com projeto completo; formulário não avaliado | Média | I lia-ficha-url | recapturar com LIA real | P | V-04 | Confirmar |
| PRV-terceiros-01 | Fornecedores | Tabela de 11 colunas com "—" em 4 | Alta | I terceiros__padmin__claro__1280 | 5 colunas (Fornecedor, Criticidade, Avaliação, O que falta, Ação) | M | - | Defeito |
| PRV-terceiros-03 | Fornecedores | "1 com avaliação vencida" sem ação | Média | I idem | "Ver vencidas" aplica filtro | P | - | Defeito |
| PRV-terceiro-ficha-01 | Ficha do fornecedor | "Nenhum responsável" com select já em "Ana Souza (DPO)" | Média | I terceiro-ficha__padmin__escuro__1280 | "Escolher…" vazio | P | - | Defeito |
| PRV-terceiro-ficha-02 | Ficha do fornecedor | 7 abas; Cadastro com 3 formulários; links 12 px | Baixa | I idem | reduzir | M | - | Defeito (opinião) |
| PRV-avaliacoes-terceiros-01 | Avaliações | "Vencidas (1)" em h3; coluna "Dias" sem unidade | Média | I avaliacoes-terceiros__consultor (só texto) | unidade; T05 | P | T05 | Defeito |
| PRV-questionarios-fornecedor-02 | Questionários de fornecedor | Aviso "mudam para todos os clientes" visível ao cliente? | Baixa | C/I questionarios-fornecedor | conferir papel | P | V-16 | Confirmar |
| PRV-cadastros-02 | Empresas | Linha com CNPJ/Cidade "—" | Baixa | I empresas | "Completar o cadastro" | P | - | Defeito |
| PRV-cadastros-03 | Pessoas e parceiros | "(DPO)" no nome | Baixa | I partes | campo próprio | P | D-10 | Decisão |
| PRV-referencia-juridica-02 | Referência jurídica (admin) | "Validar mapeamentos" ativo sobre catálogo vazio, sem link | Média | I referencia-juridica__padmin | link à Cobertura; esconder botão | P | - | Defeito |
| PRV-requisitos-01 | Requisitos | Mostra "ONS RO-CB.BR.01" (n.ot) dentro do n.privacy | Média | I requisitos__padmin | filtrar por módulo | P | D-12 | Decisão |
| PRV-mapa-de-risco-01 | Mapa de risco | Vazio cita aba antiga "Ligações do tratamento"; sem link | Média | I mapa-de-risco__consultor | atualizar texto e link | P | - | Defeito |
| PRV-importacao-01 | Importação | Fluxo em etapas mostra tudo de uma vez | Média | I importacao__consultor | etapas | M | - | Defeito |
| PRV-documentos-01 | Políticas (no n.privacy) | "0 de 145 controles" (ISO 27001) em produto LGPD | Média | I documentos__orgadmin | régua por módulo | M | D-12 | Decisão |
| PRV-training-01 | Treinamento (no n.privacy) | "Meta ISO 27001", "CEO", "Líder SGSI" no módulo LGPD | Média | I training__orgadmin | vocabulário por módulo | M | D-12 | Decisão |
| PRV-ai-01 | Assistente | 1 texto cortado em 1280 | Baixa | A texto_cortado | ajustar | P | - | Defeito |
| PRV-politica-01 | Política | "Sem projeto ativo" sem botão em foco | Baixa | I politica | botão | P | V-05 | Confirmar |

### 4.4 n.ot

Fechado como artefato (sessão morta, V-01/V-17): GER-07. Absorvidos nos mestres: PAINEL-01,03(→ISO-DASH-01); IMPL-02,03; SITES-02; SITE-05; DESVIOS-02,05,06,07; MUD-01; REV-01; ASS-03,04; GER-01,02,03,04,05,06(→OT-SITE-06),08,09,10,11,12; SON-01(→OT-SAUDE-02). Observação sem ação: OT-SITES-04 (três controles por linha, 29-33 px, "aceitável; observar em campo").

| ID | Tela | Problema | Sev | Evidência | Correção | Esf | Dep. | Tipo |
|---|---|---|---|---|---|---|---|---|
| OT-PAINEL-02 | Painel do n.ot | Régua "Começar/Levantar/Avaliar/Tratar/Operar" herdada do n.iso colide com "2. Levantar" do site; "7" sem objeto | Média | C painel.js:144; I ot-painel | rótulos por módulo (do servidor); "5 de 7 sites" | M | D-02 | Defeito+Decisão |
| OT-PAINEL-04 | Painel do n.ot | "Por site": nome em 4 linhas, "Abrir" sob o nome, data cortada | Média | I painel__padmin__escuro__1280 | larguras e coluna Abrir | P | - | Defeito |
| OT-PAINEL-05 | Painel do n.ot | Entrelinha 1,2 em 11/12 amostras | Média | A line_height_abaixo_1_4 172/178 | `line-height:1.4` em `.pn-*` | P | - | Defeito |
| OT-PAINEL-06 | Painel do n.ot | Bloco "Conformidade" em 11-12 px, linguagem interna | Baixa | I painel__consultor | duas frases; "aguardando o Gestor" | P | - | Defeito |
| OT-PAINEL-07 | Painel do n.ot | 4 trilhos pretos vazios em "Próximos vencimentos" | Baixa | I painel__padmin (fim) | uma linha de texto | P | - | Defeito (opinião) |
| OT-IMPL-01 | Sites em implantação | 9 passos em `<ol>` sem "0 de 9"; só o passo 1 é primário | Média | I ot-implantacao__consultor; C ot-configuracao.js:56-62 | grade; contador; primário no 1º pendente | M | - | Defeito |
| OT-SITES-01 | Sites | Lista sem Área nem etapa | Média | C ot-site.js:41 | coluna Situação (`rotuloDaArea`) | P | D-22 | Defeito |
| OT-SITES-03 | Novo site | CIDR junto dos básicos; Tipo "Outro" pré-selecionado | Baixa | I ot-sites~modal | `<details>`; sem pré-seleção | P | - | Defeito |
| OT-SITE-01 | Site | (absorve CL-ot-03) Duas réguas de etapa (cartão e abas) respondem "onde estou" diferente | Média | I ot-site-s2-levantar; C ot-base.js:56-62 | manter só abas marcadas | M | - | Defeito |
| OT-SITE-02 | Site em Operação | Cartão sem informação ("Operação desde…") | Média | I s5-desvios/saude/inventario | base aprovada em, revalidar até, desvios abertos | M | - | Defeito (opinião) |
| OT-SITE-03 | Tabelas do site | Coluna Site repetida com site fixo | Média | C ot.js:142,195 | omitir com `siteFixo` | P | - | Defeito |
| OT-SITE-04 | Abas do site 375 | Abas rolam sem indício e cortam "Inventário/Mudanças/Revalidação" | Média | I ot-site-s5-desvios__tecnico__375; C style.css:1293 | gradiente/seta; `scrollIntoView`; ou select <480 px | P | - | Defeito |
| OT-SITE-06 | Site | Título volta a "Site" até a aba carregar | Baixa | C ot.js:94-99 | gravar o nome antes | P | - | Defeito |
| OT-SITE-07 | Obra | Selo "Obra até" e marcador solto na mesma linha | Baixa | I s7-cadastrar; C ot-base.js:66 | separar | P | D-22 | Defeito |
| OT-DESVIOS-01 | Desvios | Até 5 botões por linha; "Criar ação corretiva" em 3 linhas | Alta | I ot-site-s5-desvios__consultor__escuro__1280; C ot-desvios.js `linha` | 1 visível ("Tratar") + `renderMaisAcoes` | P | D-21 | Defeito |
| OT-DESVIOS-03 | Desvios | Desvio de "Ativo" com Origem e Destino "—": quem trata não sabe o quê | Alta | I s5-desvios; C ot-desvios.js `ponta(d.origem)` | tipo, fabricante e zona (sem IP/MAC) | M | V-13, D-21 | Confirmar |
| OT-DESVIOS-04 | Desvios | 4 verbos sem diferença explicada; "registre num levantamento" sem botão | Média | I idem | botão "Registrar achado"; ajuda de 1 linha | M | D-21 | Decisão |
| OT-DESVIOS-08 | Desvios (vazio) | Mesma frase para "sem sondas" e "sem desvios" fora de site fixo | Baixa | C ot-desvios.js:41 | diferenciar | P | - | Defeito |
| OT-SAUDE-01 | Saúde da coleta | "0 de 1 · nunca" sem dizer o que fazer; "Revogar sonda" igual ao primário | Média | I s5-saude | frase de ação; Revogar em "Mais ações" | M | D-22 | Defeito |
| OT-SAUDE-02 | Saúde / Sondas | Dois títulos para a mesma informação | Baixa | I idem | unir | P | - | Defeito |
| OT-INV-01 | Inventário | 9 colunas, 2 selos amarelos por ativo (Falta IP, Falta MAC) | Média | I s5-inventario, s4-base; C ot.js:195-201 | coluna Identificação; selo só se faltam os dois | M | - | Defeito |
| OT-INV-02 | Inventário | Texto de 12 px e Zonas antes dos ativos | Média | I idem | ativos primeiro | P | - | Defeito |
| OT-INV-03 | Inventário | "Propor alteração" + "Mais ações" (só remoção) | Baixa | I idem | unificar | P | - | Defeito (opinião) |
| OT-MUD-02 | Mudanças/Revalidação | Botão colado ao parágrafo | Baixa | I mudancas, revalidacao | margem | P | - | Defeito |
| OT-BASE-01 | Aprovar a base | Gestor aprova sem resumo (zonas, ativos, "não verificados", fluxos sem VPN) | Alta | I ot-site-s4-base__consultor; C ot-base.js `aprovar` | resumo de 1 linha no cartão e no modal; "Propor…" vira leitura | M | D-20 | Defeito+Decisão |
| OT-BASE-02 | Aprovar a base | Gestor lê "Aguardando o Gestor aprovar a base" em 3ª pessoa | Média | C ot-base.js:aguardar_base | "Sua decisão: aprovar a base" | P | - | Defeito |
| OT-BASE-03 | Revisar (etapa 3) | Dois títulos seguidos; parágrafo de 24 palavras | Média | I ot-site-s3-revisar | um título; texto curto | P | - | Defeito |
| OT-BASE-04 | Cadastrar (etapa 1) | "Dados do site" em tabela de uma linha | Baixa | I s1 | lista de definição | P | - | Defeito (opinião) |
| OT-ASS-01 | Assessment | Filtros são checkboxes de 13×13 px ("Só o que espera por mim") | Alta | A alvos `ass-meus`, `ass-revisar`; C ot-assessment.js:47 | label com 44 px ou alternância `.pn-alterna` | P | - | Defeito |
| OT-ASS-02 | Assessment | 7 tabelas com larguras diferentes; títulos colados | Média | I ot-assessment__consultor | `colgroup` único; margem | P | - | Defeito |
| OT-ASS-05 | Assessment | Contadores em 11 px sem ênfase | Baixa | I idem | destacar resumo | P | - | Defeito (opinião) |
| OT-ASS-06 | Assessment | "Aguardando base aprovada" x "Não avaliado" iguais | Baixa | I idem | estados distintos | P | - | Defeito |
| OT-REL-01 | Relatórios | 26 "Sem evidência" e 17 "Fora do inventário" idênticos | Média | I ot-relatorios__consultor (2.260 px) | agrupar por tema | M | - | Defeito |
| OT-REL-02 | Relatórios | "Vencido há 1148 dia(s)" em projeto novo, sem tom | Média | C ot-saidas.js | singular/plural; tom só com projeto iniciado | P | D-22 | Decisão |
| OT-REL-03 | Relatórios | "0 de 0" em azul parece boa notícia | Baixa | I idem | neutro | P | - | Defeito (opinião) |
| OT-REL-04 | Relatório de conformidade impresso | **Verificado na v3 (absorve CL-ot-01):** imprime em A4 em 3 páginas legíveis, `@media print` esconde o shell; mas 9 colunas deixam "Justificativa ou inventário" estreita (palavras quebradas) e 4 colunas só com "—"; na tela a tabela tem 981 px sem contêiner rolável | Baixa | I ot-relatorio-impresso__impressao__cliente__escuro__1280 (PDF); C ot-relatorio.js:23-37 | `@page` paisagem, `colgroup`, ocultar colunas vazias, `thead` repetido | M | - | Defeito |
| OT-ACE-01 | Acessos de técnicos | Concede 1 par (site, técnico) por vez; sem visão por técnico | Média | C ot.js:408-437 | seleção múltipla | M | - | Defeito |
| OT-ACE-02 | Acessos | Técnico só por e-mail; modal sem técnicos leva ao n.360 sem volta | Baixa | I ot-acessos | nome; nova aba | P | - | Defeito |
| OT-ACE-03 | Acessos | Texto colado à caixa | Baixa | I ot-acessos | margem | P | - | Defeito |
| OT-FORN-01 | Fornecedores de OT | Vazio com título e texto corridos; formulário com 4 selects de 980 px e "Vincular" ativo sem terceiros | Alta | I ot-fornecedores__consultor__escuro__1280; C ot-fornecedores.js:45 | `compacto` em blocos; formulário só com terceiros | P | - | Defeito |
| OT-AG-01 | Agente de coleta | Aviso de privacidade em negrito no meio de parágrafo; nomes de produto fixos | Média | I ot-agente__consultor | caixa de aviso junto do interruptor | P | D-20 | Defeito |
| OT-AG-02 (+OT-INT-01) | Agente, Integração | "Só o Gestor liga" sem dizer quem é | Média | I ot-agente, ot-integracao | mostrar o Gestor | P | D-20 | Decisão |

### 4.5 Páginas públicas, servidor e e-mails

Absorvidos nos mestres: LOGIN-03(T05); PRO-03(T11); OAU-06(T11); SOL-06(T06); AUD-06(T06); REL-03(T08); TRA-01(T11); TRA-03(T06); TRA-04(T12). Sem ação: EML-11, TRA-05.

| ID | Tela | Problema | Sev | Evidência | Correção | Esf | Dep. | Tipo |
|---|---|---|---|---|---|---|---|---|
| PUB-AUD-01 | Portal do auditor | SoA de 90+ linhas por norma sem resumo, filtro nem âncoras (7.000+ px) | Alta | I pub-auditor__publico__escuro__1280; C auditor.js:111-129 | contagens por status, âncoras, filtros, cabeçalho fixo | M | D-26 | Defeito |
| PUB-AUD-02 | Portal do auditor | "Nenhuma evidência ligada." em quase todas as linhas | Média | C auditor.js:93-94 | "—" e contagem no cabeçalho | P | - | Defeito |
| PUB-AUD-03 | Portal do auditor | Botões "Baixar" idênticos sem nome acessível | Média | C auditor.js:84 | `aria-label="Baixar <nome>"` | P | - | Defeito |
| PUB-AUD-04 | Portal do auditor | `.pa-tabela-wrap{overflow-x:auto}` sem foco por teclado | Média | C auditor.css:21; auditor.js:123 | `tabindex=0`, `role=region`, `aria-label`, `caption` | P | - | Defeito |
| PUB-AUD-05 | Portal do auditor | Sem retorno ao baixar evidência ou prova | Média | C auditor.js:138-176 | "Preparando…" + `aria-live` | P | - | Defeito |
| PUB-HOM-01 | Homologação | Rádios de 18 px | Baixa | C homologacao.css:18 | 22 px | P | - | Defeito (parcial) |
| PUB-HOM-02 | Homologação | Sem salvamento automático em 12 perguntas | Média | C homologacao.js:122-134 | salvar ao mudar (2 s) e "Salvo às HH:MM" | M | - | Defeito |
| PUB-HOM-03 | Homologação 375 | Ações só no fim de 4.700 px | Média | I pub-homologacao__375 | barra fixa ≤600 px | M | - | Defeito |
| PUB-HOM-04 | Homologação | Progresso duplicado | Baixa | I idem | um só | P | - | Defeito |
| PUB-POL-01 | Políticas | Pedir código sem desabilitar: duplo clique manda 2 e-mails | Média | C politicas.js:182-208 | `disabled` durante envio | P | - | Defeito |
| PUB-POL-02 | Políticas | Atraso fixo de 1,2 s antes da etapa do código | Baixa | C politicas.js:207 | trocar na hora; mover foco | P | - | Defeito |
| PUB-POL-03 | Políticas | Link inválido: "Peça um novo a quem enviou" sem quem | Média | I pub-politicas-invalido__publico__escuro__1280 | cartão `pub-estado`; mostrar organização | P | - | Defeito |
| PUB-POL-04 | Políticas | Estado inválido com `.pub-aviso-erro`, outras com `.pub-estado` | Baixa | C politicas.js | unificar | P | - | Defeito |
| PUB-PRO-01 | Proposta | Recusar tem confirmação; aceitar (ato vinculante) não | Média | C proposta.js:165-185 | passo de revisão | M | D-06 | Decisão |
| PUB-PRO-02 | Proposta | (absorve CL-pub-prop-01, Média: depois de aceitar o documento some e a pessoa não guarda cópia) Sem comprovante nem e-mail ao signatário após aceitar | Média | C proposta.js:76-79; public-propostas.ts | e-mail com número, hash e data; baixar | M | D-06, V-10 | Confirmar |
| PUB-PRO-04 | Proposta | Sem imprimir/baixar antes de decidir | Baixa | C proposta.js | botão `print()` do iframe | P | - | Defeito |
| PUB-SOL-01 | Solicitação do titular | Não identifica controlador nem encarregado | Alta | I pub-solicitacao__publico__claro__1280; C solicitacao.html:22 | API devolve organização e canal; exibir | M | D-09 | Defeito+Decisão |
| PUB-SOL-02 | Solicitação do titular | Link inválido só descoberto ao enviar | Alta | I pub-solicitacao-invalido; C solicitacao.js:34-47 | validar token antes | M | - | Defeito |
| PUB-SOL-03 | Consulta de protocolo | "Payload inválido" cru; erro colado ao botão | Média | I pub-solicitacao-consulta__375 | mapear 400; margem | P | - | Defeito |
| PUB-SOL-04 | Solicitação do titular | Tipo pré-selecionado, sem explicar direitos nem prazo | Média | C solicitacao.js:34-47 | "Escolha o tipo", `required`, ajuda | P | D-09 | Defeito |
| PUB-SOL-05 | Solicitação recebida | Protocolo/código em 28 px sem copiar; aviso só se o e-mail falhar | Média | C solicitacao.js:99-105 | botão Copiar; aviso fixo | P | - | Defeito |
| PUB-SOL-07 | Consulta | "Prazo: Não definido"; "Negada" sem motivo nem contestação | Baixa | C solicitacao.js:~155 | texto | P | D-09 | Decisão |
| PUB-OAU-01 | OAuth 375 | Rolagem horizontal (392 px): `main` sem `box-sizing` | Média | A rolagem_horizontal; C oauth-autorizacao.ts:59 | `*{box-sizing:border-box}` | P | - | Defeito |
| PUB-OAU-02 | OAuth consentimento | Alcance do consultor em parágrafo de ~1.000 caracteres, 13 px cinza | Alta | I srv-oauth-consentimento__publico__escuro__1280; C oauth-autorizacao.ts:42 | "Pode / Só com o seu sim / Nunca" + `<details>` | M | - | Defeito |
| PUB-OAU-03 | OAuth | Becos: senha errada consome o pedido; "Código inválido" sem formulário; "Muitas tentativas" sem tempo | Média | I srv-oauth-senha-errada | reapresentar formulário ou orientar | M | - | Defeito |
| PUB-OAU-04 | OAuth | Rádios sem `fieldset/legend`, 13 px | Média | C oauth-autorizacao.ts:172-186 | `fieldset`, `accent-color`, 44 px | P | - | Defeito |
| PUB-OAU-05 | OAuth sucesso | Página sem `viewport`, `h1`, `main` | Média | C oauth-autorizacao.ts:250 | reaproveitar `pagina()` | P | - | Defeito |
| PUB-OAU-07 | OAuth | Aviso de destino não-loopback é texto comum | Baixa | C oauth-autorizacao.ts:182 | caixa `danger` | P | - | Defeito |
| PUB-OAU-08 | OAuth | Marca "n.iso" no logotipo e título | Baixa | C oauth-autorizacao.ts | confirmar intenção | P | D-25 | Decisão |
| PUB-REL-01 | Relatórios RoPA/RIPD | `toLocaleDateString()` sem locale nem fuso: "11/10/2026" ambíguo em evidência | Alta | I srv-ropa-relatorio; C ropa.ts:705-706; platform.ts:260 | `dataBr()` de `email-layout.ts` | P | - | Defeito |
| PUB-REL-02 | Relatórios | Sem `<meta viewport>` | Média | C ropa.ts:767; platform.ts:240 | acrescentar | P | - | Defeito |
| PUB-REL-04 | Relatórios | Sem `main`; h1→h3; rótulo/valor em `div` | Média | A saltos; C idem | `main`, `h2`, `dl` | M | - | Defeito |
| PUB-REL-05 | Relatórios | Sem data de geração, quem gerou, versão/hash | Média | I idem | linha "Gerado em … por …" | P | D-27 | Defeito |
| PUB-REL-06 | Relatórios | Sem imprimir/PDF nem `@media print` | Baixa | C idem | botão e CSS | P | - | Defeito |
| PUB-REL-07 | RIPD (relatório) | Campos vazios somem em silêncio | Baixa | C platform.ts:229 | "Não preenchido" nos obrigatórios | P | - | Defeito |
| PUB-REL-08 | Relatórios | RIPD centrado 900 px, RoPA largura total | Baixa | I idem | alinhar | P | - | Defeito (opinião) |
| PUB-DOC-01 | Documento da proposta | Capturado na v3 com id real (comercial); falta análise visual (1280 e 375) e conferir PUB-DOC-02..07 | Média | I shots3/servidor/srv-proposta-documento-comercial | analisar capturas | P | V-03 | Confirmar |
| PUB-DOC-02 | Documento da proposta | `--ink-3 #8a94a6` 3,06:1 em legendas de 6,5-8 pt | Média | C documento-proposta.ts:337-340 | `#64748b` | P | hash | Defeito |
| PUB-DOC-03 | Documento da proposta | `--acc` (2,46:1) como texto no eyebrow e `h2 .n`; cor livre da organização | Média | C documento-proposta.ts:411 | texto em `--ink`; `--acc` só em barras | P | hash | Defeito |
| PUB-DOC-04 | Documento da proposta | Corpo de 6,5-8 pt em tela | Média | C idem | piso 9 pt | P | hash | Defeito |
| PUB-DOC-05 | Documento da proposta no celular | Provável rolagem horizontal no iframe (capa 4 colunas, gantt fixo) | Média | C idem | `@media` ≤600 px | M | V-03, hash | Confirmar |
| PUB-DOC-06 | Documento da proposta | Capa `min-height:250mm` em tela | Baixa | C idem | `60vh` em `screen` | P | hash | Defeito |
| PUB-DOC-07 | Documento da proposta | Gantt sem alternativa textual | Baixa | C idem | lista de fases e datas | P | hash | Defeito |
| PUB-EML-01 | 8 e-mails em 375 | Rolagem horizontal (381-397 px): `width:120px;nowrap`, mono sem quebra | Média | A rolagem_horizontal; C email-layout.ts:96,118-122,127 | `@media (max-width:480px)`; `word-break` | M | - | Defeito |
| PUB-EML-02 | E-mails de código | Código após tabela de fatos; título "Políticas de …"; "Quem pede" falso | Média | I email-codigo-politicas__375 | título "Seu código de acesso"; código no topo | P | - | Defeito |
| PUB-EML-03 | E-mail do protocolo | Protocolo e código quebram no hífen; URL quebrada | Média | I email-protocolo-titular__375 | tabela mono `nowrap` | P | - | Defeito |
| PUB-EML-04 | Resumo de prazos | Sem ordenar por urgência nem destacar vencido | Média | C avisos-prazo.ts | vencidos, hoje, próximos; "VENCIDO" | M | - | Defeito |
| PUB-EML-05 | Pedido de aprovação | "Política: Política de…" duplicado | Baixa | C emails.ts:148,154 | tirar prefixo | P | - | Defeito |
| PUB-EML-06 | Pedido de aprovação | Mono negrito em título e papel | Baixa | C email-layout.ts:127 | mono só em código | P | - | Defeito (opinião) |
| PUB-EML-07 | E-mails | "Até quando: Sem data marcada: …" | Baixa | C emails.ts | texto | P | - | Defeito |
| PUB-EML-08 | Lembrete de homologação | Sem link; quem perdeu o original responde e pede | Média | C emails.ts | regra de reenvio | M | D-25 | Decisão |
| PUB-EML-09 | E-mails | Prévia completa com o corpo | Baixa | C email-layout.ts | espaçadores `&zwnj;&nbsp;` | P | - | Defeito |
| PUB-EML-10 | Mock `resumo-prazos` | "Assunto: undefined" no gerador | Baixa | docs/design/emails/resumo-prazos.txt | corrigir gerador | P | - | Defeito |
| PUB-TRA-02 | Campos públicos | Contorno 1,47:1 (escuro) e 1,23:1 (claro) sobre o fundo | Média | I pub-solicitacao__publico__claro__1280; C publico.css:121 | borda ≥3:1 | P | - | Defeito (WCAG 1.4.11) |
| PUB-TRA-06 | Públicas, relatórios, proposta | Google Fonts requisitada por quem abre link pessoal | Baixa | C publico.css | fontes próprias | M | D-24 | Decisão |

### 4.6 Cliente e leitor (análise `cliente-leitor.md`, v3)

Papéis: **cliente** = `org_user` ("Colaborador do Cliente": responde, anexa, aprova); **leitor** = `client` ("Cliente"/"Cliente (leitura)": só lê). Os dois têm projeto fixo. 34 achados CL-*: 15 viram linha própria abaixo (mais o mestre UX-T23), 19 foram absorvidos (lista abaixo). Alta 5 originais: CL-glob-02 (→UX-T23), CL-ped-01 (linha própria), CL-notif-02 (→UX-T19), CL-mob-01 (→UX-T03), CL-mob-02 (→UX-T02).

Absorvidos: CL-glob-01→UX-T18; CL-glob-02, CL-glob-08→UX-T23; CL-glob-07→UX-T22; CL-tema-01→N360-shell-11; CL-notif-01, CL-notif-02→UX-T19; CL-ped-04→N360-meus-01; CL-evid-01→ISO-EVIDENCE-02; CL-a11y-02→UX-T06; CL-a11y-03→UX-T05; CL-a11y-04→UX-T07; CL-ot-01→OT-REL-04; CL-ot-02→UX-T18; CL-ot-03→OT-SITE-01; CL-pub-prop-01→PUB-PRO-02; CL-mob-01→UX-T03; CL-mob-02→UX-T02; CL-mob-03→ISO-DASH-01.

| ID | Tela | Problema | Sev | Evidência | Correção | Esf | Dep. | Tipo |
|---|---|---|---|---|---|---|---|---|
| CL-ped-01 | Minhas aprovações, modal de decisão | Aprovar/Recusar abaixo da dobra (1280×800); foco inicial no campo de senha, pulando o que se aprova; em 375 rolagem dupla | Alta | I n360/pedido-aprovar-modal-1__modal__cliente__claro__1280 e `-0__...375` | rodapé fixo com as ações; foco no título/resumo; rolagem única | M | UX-T15 | Defeito |
| CL-ped-02 | Modal do pedido (aceite de risco) | "Critical", "Low", "Mitigate" crus (o modal de aceite usa `rotuloDe`, o do pedido não) | Média | I cenas3-cliente-claro-1280 (`pedido-modal`) | mesma função de rótulos e escala 1-25 | P | UX-T08 | Defeito |
| CL-ped-03 | Minhas aprovações | Lista diz "Aguardando você"; ao abrir o pedido está "Substituído" (checado só ao abrir) | Baixa | I cenas3 (aceite do risco "Servidor de arquivos") | conferir ao listar ou botão "Abrir o pedido novo" | M | - | Defeito |
| CL-glob-03 | SoA (cliente e leitor) | Justificativa grava ao sair do campo mesmo sem mudança (`compliance.js:968`): 6 PUT 403 no leitor, 2 no cliente e toast "Erro ao salvar justificativa" vazando para outra tela | Média | I iso/risks__normal__cliente__escuro__1280; A requisicoes_com_falha | gravar só se mudou; `readonly` com explicação | P | UX-T23 | Defeito |
| CL-glob-04 | Painel (cliente) | Primeiro botão "Completar o cadastro" abre "Somente leitura"; compete com "Ler e aprovar" (`painel.js:82`) | Baixa | I cenas3-cliente-claro-1280 (`empresa-modal`) | "Ver dados da empresa" sem destaque | P | - | Defeito |
| CL-glob-05 | Menu de conta | "Trilha da minha sess…", "Encerrar s…" e "COLABORADOR DO C…" truncados | Baixa | I iso/menu-usuario__aberto__cliente__escuro__1280 | menu 240 px ou quebra; `title` do papel | P | - | Defeito |
| CL-glob-06 | Seletor de projeto | Select desabilitado que diz "Nenhum projeto escolhido / Selecione um projeto" | Baixa | cenas3-cliente-escuro-1280 (`seletor-projeto`) | nome do projeto como texto | P | D-02 | Defeito |
| CL-painel-01 | Menu (Painel 5, Fornecedores 2, Evidências 4) | Contadores sem rótulo ("Painel 5") | Baixa | I iso/menu-iso__completo__cliente | `aria-label` "5 itens pedem atenção" | P | D-04 | Defeito |
| CL-ropa-01 | RoPA, ficha | Ficha sem endereço (`?ropa=` não existe): F5, colar link ou voltar levam ao Painel e perdem a Entrevista guiada (27 perguntas) | Média | cenas3 (`ropa-ficha-recarga`) | `?ropa=<id>` e leitura na casca | M | - | Defeito |
| CL-ropa-02 | RoPA, ficha (cliente) | Campos desabilitados, mas "Editar nome", "Editar", "Ações" e "Entrevista guiada: Pergunta 1 de 27" convidam a responder; servidor recusa escrita | Média | I privacy/ropa-ficha-editar-tentativa__erro__cliente__claro__1280 | esconder o que não grava; esclarecer quem responde | M | D-15 | Decisão |
| CL-jor-01 | Jornada 375 (cliente) | `scrollWidth` 413: "Mais ações" termina em x=448; texto de 90 px | Média | I verif/4a-jornada-cliente-375 | cabeçalho em coluna ≤640 px | P | - | Defeito |
| CL-a11y-01 | Riscos, Documentos, RoPA, Cobertura da LGPD | "Abrir" repetido (7, 4, 4 e 25 vezes) sem contexto | Média | A botoes-*; cenas3 | `aria-label="Abrir <título>"` | P | - | Defeito |
| CL-pub-prop-02 | Proposta aceita 375 | "n.360 ness." e "ness." empilhados no cabeçalho | Baixa | I publica/pub-proposta-valida__aceitar-sucesso__375 | uma marca | P | - | Defeito |
| CL-pub-pol-01 | Política por link | Texto do documento em Markdown cru ("# Procedimento de Backup"); título 3 vezes; `marked.min.js` existe e não é usado (`politicas.js:111,115,315`) | Média | I publica/pub-politicas-valida__normal__publico__escuro__1280 | renderizar Markdown sanitizado | P | - | Defeito |
| CL-srv-01 | Documento da proposta (403) | Cliente/leitor abrindo o endereço veem JSON cru | Baixa | I servidor/srv-proposta-documento-cliente__erro | página de erro com texto | P | - | Defeito |

O que funciona e foi confirmado (v3): "Sua vez: 2 pedidos esperam a sua decisão" e "Ler e aprovar"; pedido exige senha e mostra hash; modais com foco dentro e retorno; menu do n.ot do leitor reduzido a Painel, Assessment e Relatórios; proposta pública (validação, foco, recusa em duas etapas); políticas por link com código; relatório do n.ot imprime em A4; zero reprovação de contraste de texto a 1280.

Quadro de menu (cliente x leitor; do relatório): n.360 hub = Início e Minhas aprovações (igual). n.iso = 22 itens para os dois, sem Comercial; **leitor** tem itens com botões de escrita (UX-T23). n.privacy = 27 itens para os dois; "Dados de titular" aparece embora `/data-subject` aceite só platform_admin, consultor e org_admin (D-31); "Empresas" e "Parceiros" para quem só tem um projeto. n.ot = cliente 6 itens (Sites e Implantação aparecem mesmo sem site atribuído); leitor 3 itens (correto).

### 4.7 Contagem (calculada sobre as tabelas acima, após integrar cliente e leitor)

Total de linhas de backlog: **263** (23 mestres transversais + 240 linhas de área). Os mestres absorvem cerca de 220 IDs originais das seis análises (mapeamento nas listas "Absorvidos" de cada subseção e na seção 3).

| Severidade | Mestres (4.0) | Núcleo | n.iso | n.privacy | n.ot | Públicas | Cliente/leitor | **Total** |
|---|---|---|---|---|---|---|---|---|
| Crítica | 1 | 0 | 0 | 0 | 0 | 0 | 0 | **1** |
| Alta | 11 | 1 | 3 | 6 | 5 | 5 | 1 | **32** |
| Média | 10 | 13 | 14 | 28 | 21 | 31 | 7 | **124** |
| Baixa | 1 | 9 | 42 | 12 | 16 | 19 | 7 | **106** |
| Total | 23 | 23 | 59 | 46 | 42 | 55 | 15 | **263** |

| Tipo | Linhas |
|---|---|
| Defeito comprovado (imagem, medida ou código) | 187 |
| Defeito de juízo de design ("opinião" marcada) | 25 |
| Defeito + decisão (corrige-se parte já; parte espera o dono) | 10 |
| Decisão de produto | 26 |
| A confirmar (V-xx) | 15 |

Mudanças desta revisão (cliente e leitor + verificações): +16 linhas (UX-T23 e 15 CL-*); −2 (N360-leads-02, falso positivo; OT-GER-07, artefato de sessão morta); rebaixadas: PRV-TRV-02 (Alta→Média, vira defeito pequeno de `api.js:99`), OT-REL-04 (Alta→Baixa, imprime bem), PRV-ropa-atividade-01 e PUB-DOC-01 (Alta→Média, capturas passaram a existir). A única linha **Alta + a confirmar** que resta é OT-DESVIOS-03. Fora do backlog: 19 verificações (5.A: 6 resolvidas, 3 parciais, 10 pendentes), 32 decisões (5.B), lacunas restantes (seção 9).

---
## 5. Verificações e decisões

### 5.A Verificações factuais (não são decisão; resolvem "a confirmar")

Cada uma custa de 1 minuto a 1 hora e destrava itens do backlog. **Estado após a análise de cliente e leitor: 6 resolvidas (V-01, V-02, V-07, V-08, V-12, V-17), 3 parciais (V-03, V-04, V-06) e 10 pendentes (V-05, V-09, V-10, V-11, V-13, V-14, V-15, V-16, V-18, V-19).** Fazer as pendentes antes da onda que as usa.

| ID | O que confirmar | Como | Destrava |
|---|---|---|---|
| V-01 | **Resolvida.** `GET /projects` 401 para cliente e leitor | Era sessão morta: `auth-<papel>.json` de rodada anterior (`preparar-login.js` pula quem "já tem" arquivo) e 500 do wrangler local sob carga (`Maximum call stack size exceeded` em `lerChecagens`, `/health` seguia 200). **`/requisitos*` dá 200** a cliente, leitor e técnico com sessão válida (`/requisitos/mapeamentos/resumo` 403, só administrador da plataforma). `api.js:99` trata **qualquer** 401 de rota como sessão terminada, sem aviso | PRV-TRV-02 vira defeito pequeno (D-32); fecha PRV-referencia-juridica-01, PRV-governance-01, OT-GER-07 |
| V-02 | **Resolvida: falso positivo.** "Armadilha de foco" em leads e project | Teclado real: cada `input[type=date]` consome 4 Tab (dia, mês, ano, calendário); o robô conta o mesmo elemento. Sai do campo no 4º Tab (leads comercial; `#bancada-prazo` da Jornada, cliente e consultor, 1280 e 375). Achado novo: o robô abria a Jornada por `navigate('project')` (que no cliente é o Painel); a Jornada é `project-detail` | Remove N360-leads-02; robô e catraca (7.1, 7.3) |
| V-03 | **Parcial.** `pub-proposta`, `pub-politicas` e documento da proposta | v3 capturou proposta (aceitar, ajuste, recusar, revisitar), políticas (código errado, confirmada), auditor e o documento com id real (como comercial). Falta analisar o documento (1280 e 375) | PUB-DOC-01 (Média, Confirmar), PUB-DOC-05 |
| V-04 | **Parcial.** RoPA guiado e LIA | RoPA: a ficha não tem endereço (`?ropa=` não existe), abre pelo estado da página; 9 abas capturadas como cliente (leitura). Falta capturar como consultor e a LIA com id real | CL-ropa-01, PRV-ropa-atividade-01, PRV-lia-ficha-01 |
| V-05 | `politica` e `audit-execution` com id real | Capturar com id | PRV-politica-01, fluxo de auditoria |
| V-06 | **Parcial.** Estados "carregando" e "erro" do Painel e da Jornada em 375 | v3 tem carregando só do cliente em 1280 escuro; leitor sem carregando; Painel em erro ainda não conferido | ISO-DASH-06, ISO-PROJECT-05, ISO-GOVERNANCE-03 |
| V-07 | **Resolvida.** Menu de conta, seletor de projeto, sino, painel de contexto abertos | v3 capturou nos dois papéis, dois temas, 1280 e 375. Resultado: sino sem `aria-expanded` e painel cortado em 375, menu de conta truncado, seletor desabilitado com texto de erro | UX-T19, CL-glob-05/06 |
| V-08 | **Resolvida.** Relatório de conformidade impresso do n.ot | Imprime em A4, 3 páginas legíveis, shell oculto; defeito reduzido a colunas estreitas e vazias | OT-REL-04 (Baixa) |
| V-09 | Prazo ANPD: dias úteis ou corridos; feriado nacional (20/11) entra? | Ler `parametros-legais.ts:69`; conferir com o jurídico | PRV-titular-01, PRV-incidente-ficha-05 |
| V-10 | Existe e-mail ao signatário depois do aceite? | Ler `public-propostas.ts`; aceitar na base local e ler o log de e-mail | PUB-PRO-02 |
| V-11 | Comercial/Leads/Propostas/Preços aparecem para cliente e técnico **com** projeto aberto (ISO P-03)? | `menus_visiveis` por papel com projeto | UX-T09 |
| V-12 | **Resolvida, defeito comprovado.** Onde a coluna é cortada | Não há rolagem interna: `.table-container{overflow:visible}`; rola o `#content` (`overflow-x:auto`). 14 telas medidas (485 a 1.187 px de tabela em 302 de conteúdo). A coluna Ações é alcançável rolando o `#content`, mas a rolagem leva título e filtros e nada a sinaliza | UX-T02 |
| V-13 | A API de desvios manda `origem` do ativo ou é mascarada (P0-6)? | `GET /ot/desvios` com técnico | OT-DESVIOS-03 |
| V-14 | CAPA "Concluído" com prazo vencido x Painel "2 ações passaram do prazo": regra diferente ou seed? | Ler `capa-prazo-*` e o cálculo do Painel | ISO-CAPA-03 |
| V-15 | "Passo 2: Feito" em programa que "ainda não começou": regra ou seed? | Idem | ISO-DASH-03 |
| V-16 | Aviso de questionário "mudam para todos os clientes" aparece ao cliente? | Capturar como orgadmin | PRV-questionarios-fornecedor-02 |
| V-17 | **Fechada como provável artefato.** Deep link `/ot?ot=site&site=…` sem sessão | O branco/login vinha de sessão morta (V-01). Conferir na v3 sem login e com login sem projeto | OT-GER-07 removida |
| V-18 | Critério do selo do menu x aba (total, a tratar, atrasado) | Ler `selos-menu.js` e `titular.js:88-91` | UX-T10 |
| V-19 | Projetos do mesmo cliente com o mesmo nome são esperados? | Perguntar ao dono; olhar dados reais | N360-projects-01 |

### 5.B Decisões de produto (32; D-30 a D-32 vieram de cliente e leitor)

Origem entre parênteses (P-x do iso, P-1.. do privacy, CL P-1..P-9 do cliente-leitor, "OT q." do ot, "N360 q." do n360, "PUB q." do publicas). Em cada decisão: minha recomendação e a consequência de escolher o contrário.

| ID | Pergunta | Recomendação | Se escolher o contrário |
|---|---|---|---|
| D-01 | Quem usa em celular e qual o padrão do menu? (ISO P-02, P-31; OT q.4; N360 shell-01; CL-mob-01) **Reaberta/afinada**: a gaveta existente funciona (verificado) | Meta 375 **"funciona e decide"** para técnico do n.ot, cliente que aprova e comercial; "funciona" para consultor. **Manter a gaveta** e completá-la: scrim, grupos visíveis ou rótulos na trilha, toggle de 44 px, sino de 44 px, painel de notificações corrigido. Menu totalmente fechado com hambúrguer só se a trilha continuar ruim depois disso | Manter a trilha como está: só 2 de 23 itens visíveis, "Riscos" a dois toques, área útil 302 px; formulários e tabelas seguem difíceis. Custo menor (sem PR-05) |
| D-02 | Arquitetura do menu: hub com seções por papel, ≤7 itens, seletor só em módulo, nomes ≤24 caracteres? Nomes (Agentes/Conectar agente, Identidade da consultoria/organização, Gestão de Equipe/Usuários, Preços e margens/Configuração comercial). Trilha de auditoria só com projeto? (N360 q.; OT-GER-08; ISO-TRANSV-10; CL: leitor com 22+27 itens do n.iso e n.privacy sem filtro; seletor de projeto desabilitado, CL P-8) | Adotar a proposta de 3.UX-T09 em 2 fases: (1) ocultar o que o papel não usa e renomear; (2) reagrupar. Um glossário de nomes | Manter menu único filtrado: becos e itens inúteis continuam (o n.ot do leitor já filtra; n.iso e n.privacy não); 70 itens por filtro de JS; cada novo módulo repete o problema |
| D-03 | O comercial é equipe própria com módulo no hub? Vê "Custo interno por PD" e margem? (ISO P-26; N360 q.) | Sim, "Comercial" como seção do hub; comercial vê preço de venda, **não** custo interno e margem (a confirmar com o dono) | Comercial continua dentro do n.iso: menu dele no hub fica só "Agentes"; custo interno visível a quem não precisa |
| D-04 | Definição de "cobertura", "Em dia", "passo" e do critério do selo do menu (ISO P-04, P-08; OT q.1; PRV-TRV-03) | Glossário: aplicabilidade ≠ implementação ≠ evidência; régua = "passos do plano"; "Em dia" só sem desvio e pendência exigida; papel sem sondas vê "não visível para o seu papel"; selo do menu = "a tratar", com atrasados no `aria-label` | Números continuam divergindo entre selo, aba e frase; risco de leitura "100% coberto" por diretoria e auditor |
| D-05 | Páginas públicas seguem o tema do sistema ou ficam escuras? (PUB q. TRA-01) | `prefers-color-scheme`; claro como padrão para documentos (proposta). Escuro para quem o sistema escolhe escuro | Escuro fixo: folha branca da proposta continua dentro de página escura; claro existente em `publico.css` segue morto |
| D-06 | Aceite da proposta: confirmação em dois passos e comprovante por e-mail; assinatura em papel do documento (PUB-PRO-01/02; PUB q.; CL P-7 e CL-pub-prop-01: o documento some depois do aceite) | Confirmar (resumo: número, valor, nome, cargo) + e-mail com número, hash e data; tirar o bloco de assinatura em papel ou marcá-lo "opcional"; manter o documento visível e oferecer "Baixar/Imprimir cópia" no estado aceito | Aceite de um clique sem comprovante: disputa comercial sem prova; assinatura em papel confunde |
| D-07 | Onde o cliente aprova política, evidência e risco: na tela ou só em "Minhas aprovações"? (ISO P-13, P-16, P-23). **Afinada pelo cliente-leitor**: o cliente decide no modal do pedido (CL-ped-01), com senha e hash | Caminho único "Aprovações" com contagem; modal com resumo primeiro, rodapé fixo e foco no resumo; na tela de origem, faixa "Aguardando você" com atalho. A assinatura continua gravada no registro | Dois caminhos para a mesma decisão; telas do cliente seguem com ação cortada em tabela |
| D-08 | Incidente: classificação (tipo, gravidade, ativo) no registro? Prazo ANPD em dias úteis (feriado?) (ISO P-21; PRV P-2) | Abrir com mínimo ("Ciência = agora") e pedir classificação logo após; **só mostrar "há N dias" depois de V-09** | Formulário longo na crise ou incidente sem classificação (A.5.25); delta errado em prazo legal é pior que não mostrar |
| D-09 | Canal do titular: identificar controlador e encarregado; verificação de identidade; mostrar prazo (art. 19); finalidade do consentimento da lista do RoPA (PUB q.; PRV P-6, P-7) | Sim: identificar (art. 41 §1º), mostrar data prevista; identidade registrada antes de o prazo correr **se o jurídico confirmar**; finalidade por lista | Titular entrega dados sem saber a quem; prazo percebido como arbitrário |
| D-10 | Encarregado (art. 41) como 1º passo e DPO como campo próprio? (PRV P-4, P-5) | Sim, 1º passo antes de pedidos atrasados só quando não há encarregado; DPO campo próprio | "(DPO)" no nome e obrigação básica abaixo de pedidos |
| D-11 | Vocabulário LGPD e ISO: Atividades/Tratamentos/RoPA; Pessoas e parceiros/Partes; Direção x CEO x Líder SGSI; RIPD; "Papéis e comitê" (PRV P-8; ISO-GOVERNANCE-02, EVIDENCE-03) | "Atividade de tratamento" como nome; "Direção" como papel; RIPD expandido na primeira ocorrência; glossário em `rotulos.js` | 3 nomes para a mesma lista; empresas sem CEO leem "Assinatura CEO" |
| D-12 | Telas e réguas dependem do módulo do projeto? RoPA/RIPD no n.iso em projeto só 27001; "145 controles" no n.privacy; ONS no n.privacy; meta ISO no treinamento LGPD (ISO P-24, P-15; PRV P-13, P-15) | Sim: régua e vocabulário por módulo; Requisitos filtrados pelo módulo | DPO lê "145 controles" como "falta tudo"; produto LGPD com meta ISO |
| D-13 | Jornada do n.iso: "Concluir com exceção" é do consultor ou precisa do cliente? O Assistente só propõe (taxa de aceite medida)? Escopo 4.3 em Contexto ou fase 3? Ata e decisões da análise crítica? (ISO P-06, P-07, P-10, P-22) | Exceção com confirmação e motivo, ciência do cliente; Assistente só propõe e a taxa de aceite entra na telemetria; escopo 4.3 na Jornada com link de Contexto; ata como campo da reunião | Exceção sem registro visível a quem audita; escopo duplicado |
| D-14 | Auditoria interna independente: a ness. audita o que implementa? Quem pode ser "Auditor"? Tela de execução para quem? (ISO P-19, P-30; 9.2) | Auditor = pessoa que não implementou (lista de Partes; aviso se for consultor do projeto); tela de execução para o auditor | Conflito de interesse invisível; auditoria sem independência |
| D-15 | Quem preenche: postura do fornecedor, treinamento, ciência, levantamento, pessoas duplicadas em Partes e Papéis (ISO P-14, P-15, P-17, P-18, P-29; CL P-2: quem responde a Entrevista guiada do RoPA, hoje só consultoria e `org_admin` gravam) | Registrar o papel esperado de cada tela; ação principal por papel; a mesma pessoa é um registro só; a Entrevista guiada some para quem não grava (ou o colaborador passa a gravar) | Cadastro duplo e ação principal errada (hoje primário é a ciência do próprio consultor) |
| D-16 | RIPD: pode ser aprovado com "N/A"? Select "Situação" e assinaturas são 2 vias? Campos livres x cadastro de titulares (PRV P-10, P-11) | Bloquear aprovação sem campos obrigatórios; só assinatura aprova; seleção do cadastro (G, depois) | RIPD de menores aprovado vazio; duas formas de aprovar |
| D-17 | Métricas do SGSI: manuais ou derivadas? Onde registrar a eficácia da ação corretiva (10.2)? (ISO P-20, P-27) | Derivar o que existe (controles, evidências, incidentes); eficácia como campo da CAPA | Métricas sem fonte; 10.2 sem lugar |
| D-18 | Capacidades que as análises não viram: importar ativos por planilha, célula da matriz filtra, detalhe do controle, conversa do Assistente salva (ISO P-11, P-12, P-25, P-28) | Confirmar existência (V-05); só então priorizar. Matriz clicável e importação são esperadas | Promessa na tela sem fluxo ("Ou importar uma planilha") |
| D-19 | Técnico em campo: "sites do dia", foto de evidência, trabalho sem sinal? (OT q.4) | Fora desta fase; medir antes (telemetria `viewport_estreito_uso`); consertar o que já existe em 375 primeiro | Escopo de produto novo antes de curar o celular atual |
| D-20 | Gestor aprova a base com itens "não verificado"? Resumo obrigatório? Consultor vê agente e integração desligados? (OT q.7, q.8) | Aprovar com resumo explícito e contagem de não verificados (não bloquear); mostrar o nome do Gestor ao consultor | Aprovação cega; beco sem saída "só o Gestor liga" |
| D-21 | Desvios: diferença oficial entre Tratar, Regularizar, Aceitar temporariamente, Criar ação corretiva; identificar o ativo por tipo, fabricante, zona (OT q.2, q.3) | Um botão visível (Tratar) e "Mais ações" com texto de 1 linha por verbo; identidade sem IP/MAC | 5 botões por linha; quem trata não sabe o quê |
| D-22 | n.ot: "Sites" e "Sites em implantação" uma lista com filtro? Obra reabre o assistente? Prazo ONS vencido em projeto novo? Revogar sonda por digitação? (OT q.5, q.6, q.9, q.10; CL P-5: cliente sem site atribuído vê lista vazia) | Uma lista com coluna Situação e, sem site atribuído, "nenhum site foi atribuído a você; peça ao administrador"; Obra só edição de zona com aviso; tom de vencido só com projeto iniciado; confirmar por digitação | Duas listas duplicadas; "Vencido há 1148 dias" em projeto novo |
| D-23 | Telemetria: o que medir, onde (todas as análises) | Só servidor, agregada por dia/papel/módulo, sem PII, sem cookies, sem terceiros, sem IP/MAC/nome de ativo; começar com 10 eventos (3.UX-T12) | Sem telemetria: nenhuma métrica de sucesso deste plano é mensurável em produção |
| D-24 | Fontes do Google nas públicas e documentos (PUB-TRA-06) | Fontes próprias (autohospedadas) | Requisição de terceiro a quem abre link pessoal |
| D-25 | Marca "n.iso" no OAuth; lembrete de homologação sem link; ciência exige 2 e-mails; deep link do e-mail sobrevive ao login? (PUB q.) | OAuth com a marca do n.360; reenvio controlado do link; ciência com 1 fator se o link pessoal já basta (risco aceito pelo dono); testar o deep link | Marca confusa; fornecedor sem caminho; 2 e-mails por funcionário |
| D-26 | Portal do auditor: data do retrato, exportar SoA, ver evidência sem baixar, amostra (PUB q.) | Mostrar data/hora do retrato e exportar CSV; resto depois | Auditor cita dados sem data |
| D-27 | Relatórios HTML do servidor: selo "rascunho" com assinaturas pendentes; metadados (PUB q.) | Sim: "Gerado em… por…" e selo global de pendência | Anexo de auditoria sem como reconstituir |
| D-28 | Forçar `dd/mm/aaaa` e "Escolher arquivo" em português? (PRV P-3) | Não construir; `lang="pt-BR"` já existe; corrigir só textos montados; rótulo próprio no arquivo | Datepicker próprio: custo alto, acessibilidade pior |
| D-29 | Início por papel: consultor "o que vence hoje" ou carteira? dirigente "criar o primeiro projeto"; resumo executivo em 10 s; técnico vê "Minhas aprovações" vazio? (N360 q.; ISO P-05) | Consultor: filtro "só atrasados" e ordenação por prazo; dirigente: trilho de 1 passo; técnico: ocultar o item vazio | Tabela longa continua; dirigente de org direta vê texto de funil que não existe |
| D-30 | O leitor (`client`, "Cliente (leitura)") compartilha com o colaborador (`org_user`) a mesma lista de escritas permitidas (`auth.ts:398`): sobe evidência e documento, dá ciência, usa o Assistente, aceita risco, decide pedidos. O leitor deve poder? E o Assistente? (CL P-1, P-3; CL-glob-02) | Papel próprio com escrita mínima: leitor **não** decide nem aceita risco; Assistente só leitura/sem enviar contexto de projeto sem aviso. Front e servidor passam a concordar (`somenteLeitura(user)`) | Se o leitor mantém tudo: o nome "leitor" mente e o botão que dá 403 vira botão que funciona onde ninguém espera; auditoria de quem decidiu perde sentido |
| D-31 | O que cliente e leitor veem de dados sensíveis e exportação: item "Dados de titular" (rota só platform_admin/consultor/org_admin), "Empresas" e "Parceiros", `GET /projects/:id/export` (portabilidade, 200 ao leitor) sem MFA nem justificativa (CL P-4, P-6) | Esconder "Dados de titular" de quem a rota recusa; exportação do projeto com a mesma regra do n.ot (justificativa e MFA) ou restrita a quem edita | Item de menu que leva a 403 e leitor exportando o projeto inteiro sem rastro |
| D-32 | Todo 401 de rota derruba a sessão sem aviso (`api.js:99`): é o desejado para 401 que não seja de `/auth/me`? (CL P-9; PRV-TRV-02) | Manter o logout, mas mostrar "Sua sessão terminou" e registrar a rota; só `/auth/me` decide fim de sessão | Um bug de middleware desloga o usuário em silêncio e parece falha do cliente |

---

## 6. Ondas e fatias de PR

Regras: máximo **2 PRs abertos por vez**; cada PR pequeno (alvo ≤300 linhas alteradas, 1 tema, testes no mesmo PR); a catraca nasce com a correção; PR de CSS e PR de comportamento não se misturam. Sequência no fim da seção. IDs entre colchetes são do backlog (seção 4). Testes: **U** = unitário (`frontend/test/*.test.js` ou `test/*.test.ts`), **E** = E2E (`frontend/e2e/*.spec.js`), **C** = catraca (seção 2).

### Onda 0: quick wins sem risco (1 PR)

**PR-01 "UX: quick wins de frontend"** (se passar de ~300 linhas, dividir em PR-01a CSS/atributos e PR-01b textos)
- **Escopo**: UX-T01 (`.toast-error`); UX-T06 (3 `for` do MFA, `label` de `in-aval`); UX-T07 (`#soa-search` sem `outline:none`; `.form-input:focus-visible`); UX-T13 (unidade no contador); UX-T14 (header em 375); UX-T21 (`scrollIntoView`); UX-T22 (`summary` 24 px, checkboxes com label); UX-T19 só CSS (painel `position:fixed` ≤640 px, badge); N360-auth-01, N360-auth-07, N360-shell-09, N360-shell-11; ISO-DASH-01 (régua), ISO-DASH-04, ISO-RISKS-02, ISO-VENDORS-01, ISO-SOA-03, ISO-TRAINING-02/03, ISO-AREAS-02, ISO-STAKEHOLDERS-02, ISO-DPIA-03, ISO-AI-01, ISO-MGMT-02, ISO-CONTROLS-04; OT-DESVIOS-02 (já é `falhaDeCarga`), CL-a11y-01 (`aria-label="Abrir <título>"`), CL-jor-01, CL-glob-04, CL-glob-05, CL-painel-01 (`aria-label`), OT-ASS-01, OT-FORN-01, OT-SITE-03, OT-SITE-06, OT-BASE-02; textos de UX-T08: acentos (`compliance.js:1769,1793`, `data/assessment.js`), `client`→"Cliente", `NIVEIS` no RIPD (`privacy.js:437`), `toLocaleString('pt-BR')` (`grc.js:940`), "Métricas do SGSI", "Voltar às auditorias", `login.html` título e rodapé, plural de "achado(s)"/"dia(s)" (`ot-fase.ts` é servidor: fica na PR-27).
- **Arquivos**: `frontend/src/style.css`, `ui.js`, `lista.js`, `views/{compliance,security,privacy,grc,monitor,ot-assessment,ot-fornecedores,ot-desvios,ot-site,ot-base,painel}.js`, `data/assessment.js`, `rotulos.js`, `login.html`, `globals.js` (scroll do menu).
- **Testes**: C1 (U): para cada tipo em `{info,success,warning,danger,error}` existe `.toast-<tipo>` em `style.css`; os 3 testes que usam `.toast-error` continuam verdes. U: `lista.js` renderiza unidade e some em vazio. U: `rotulos` mapeia `client`. U: RIPD mostra "Médio". C6 (U): nenhum `outline:\s*none` fora de `:focus-visible`. C5 (U, baseline): `<label class="form-label">` sem `for` ≤ N (teto) e os 3 do MFA fora da lista. E: `frontend/e2e/n360.spec.js` já cobre o shell; acrescentar `Tab` até o `#soa-search` e checar anel.
- **Aceite**: toast de erro com borda `--danger` (captura); 3 campos de MFA com nome acessível (A: `campos_sem_label` MFA = 0); `dashboard__consultor__375` sem sobreposição da régua; `scrollWidth ≤ 375` em Organizações, Propostas, Catálogo e Jornada como padmin; `ot-assessment` filtros ≥44 px; erro de Desvios com "Tentar de novo".
- **Risco**: baixo. Visual de toda falha muda (esperado). Atenção aos testes que fixam rótulos do n.ot (`ot.spec.js`).

### Onda 1: transversais

| PR | Escopo | Arquivos | Testes | Aceite verificável | Risco | Depende |
|---|---|---|---|---|---|---|
| **PR-31** | Leitor somente leitura: UX-T23 (`somenteLeitura(user)` em `grc.js`, `monitor.js`, `compliance.js`), CL-glob-03 (SoA grava só se mudou; `readonly` com texto), rótulo "Leitor", UX-T18 (`globals.js:1373` por `ehEquipeNess()`) | `frontend/src/{grc,monitor,compliance,globals}.js`, `login.html` (rótulo) | C15 U `somente-leitura.test.js`; E `frontend/e2e/leitor-somente-leitura.spec.js` (percorre SoA, Riscos, Evidências, Análise crítica: 0 respostas 403 de escrita) | leitor sem "Assinar CEO", "+ Novo Risco", "Editar Ata"; console do cliente sem 403 de `/assessments` | baixo (UI esconde; o servidor já recusa) | D-30 |
| **PR-02** | UX-T04 (componente) + UX-T05 (`h2`): contrato de `renderEmptyState/renderErrorState/renderCarregando`; CSS `h3→h2` | `ui.js:380,399`, `style.css:589,603`, testes que consultam `h3` (`ui.test.js`, `erro-de-carga.test.js`, `produto.test.js`, `painel-view.test.js`, `ot-*.test.js`) | C2 (U): vazio e erro emitem `h2`, erro sempre tem botão; E novo `frontend/e2e/erro-geral.spec.js`: por tela do inventário, resposta 500 → `.error-state` com "Tentar de novo" (0 telas sem mensagem) | A: `saltos_de_titulo` <50 (só salto legítimo); E de erro verde para as telas do inventário | médio (muitos testes tocados) | PR-01 |
| **PR-03** | UX-T02 etapa 1: `.table-container{overflow-x:auto}` com dica, 1ª coluna sticky, `tabindex=0` + `aria-label`, classe em vez de estilo inline | `ui.js:448-512`, `style.css:645` | C3 (U, `frontend/test/tabelas-css.test.js`): sem `overflow:visible`; U de `renderDataTable` emite `tabindex` e `aria-label`; E `frontend/e2e/mobile.spec.js` (novo): Evidências em 1280 tem "Assinar" alcançável por teclado | V-12 já mediu: rola o `#content`; "Assinar/Revisar" visíveis por rolagem; `rolagem_horizontal_375` da página = 0 | médio (toca todas as tabelas) | - |
| **PR-04** | UX-T03 (a, b): alvos 44 px (`pointer:coarse`), toggle 44×44, sino 44 px, **scrim** e `inert` na gaveta existente, grupos visíveis ou rótulo na trilha; UX-T19 (painel de notificações em 375) | `style.css` (bloco ≤640), `gaveta.js`, `login.html` | C4 (U, CSS): regra `@media (pointer:coarse)`; U `gaveta.test.js` (scrim, Esc, foco volta); E `mobile.spec.js`: itens do menu e `.btn` ≥44 px nos fluxos Desvios, Assessment, Evidências; painel de notificações visível em 375 | A: `alvos_abaixo_44_em_375` cai ≥70% nos fluxos de campo; sino abre painel legível a 375 | baixo | PR-01 |
| **PR-05** | UX-T03 (c): só se D-01 pedir menu totalmente fechado: hambúrguer de 44 px, `padding-left:0` | `style.css:2331`, `gaveta.js`, `login.html`, `globals.js` | U `gaveta.test.js` (Esc, clique fora, foco volta); E `mobile.spec.js`: em 375 o conteúdo ocupa 375 px e o menu abre por botão | área útil 375 px; rótulos visíveis na gaveta | médio (fluxo principal de navegação) | D-01 |
| **PR-06** | UX-T02 etapa 2A: cartões ≤640 px em Evidências, Propostas, Incidentes | `views/compliance.js`, `grc.js`, `titular.js`, `ui.js` (helper `renderCartoes`) | U do helper; E: em 375 cada cartão mostra a ação e o prazo | "Assinar" e "prazo ANPD" visíveis em 375 | médio | PR-03 |
| **PR-07** | UX-T02 etapa 2B: cartões em Desvios, Assessment, Sites | `views/ot-desvios.js`, `ot-assessment.js`, `ot.js` | idem; E `ot.spec.js` acrescenta 375 | ação visível em 375 | médio | PR-03, PR-06 |

### Onda 2: por módulo (cada módulo = 2 a 4 PRs pequenos)

**n.ot** (cuidado: `frontend/e2e/ot.spec.js` trava rótulos do menu)

| PR | Escopo | Arquivos | Testes | Aceite | Risco | Depende |
|---|---|---|---|---|---|---|
| PR-08 | Desvios: OT-DESVIOS-01/03/04/08, UX-T17 (foco) | `ot-desvios.js`, `ot.js:134-135`, serviço de desvios (se faltar identidade) | U: linha tem 1 botão visível + "Mais ações"; E: filtrar mantém foco no select; U servidor: `GET /ot/desvios` traz tipo/fabricante/zona sem IP/MAC (P0-6) | `foco_perdido_no_corpo`=0; desvio de ativo com identidade | médio | D-21, V-13 |
| PR-09 | Base e implantação: OT-BASE-01/03, OT-IMPL-01, OT-SITE-01/02/04/07, OT-SAUDE-01/02, OT-INV-01/02/03, OT-MUD-02 | `ot-base.js`, `ot-site.js`, `ot-configuracao.js`, `ot.js` | U: resumo da aprovação (zonas, ativos, não verificados); E: aprovar a base mostra o resumo | modal de aprovação lista contagens | médio (segregação de funções intacta) | D-20, D-22 |
| PR-10 | Painel e relatórios do n.ot: OT-PAINEL-01 (via UX-T10), -02/-04/-05/-06/-07, OT-REL-01/02/03/04, OT-ACE-*, OT-AG-*, OT-ASS-02/05/06 | `painel.js`, `src/services/painel.ts:76-79`, `ot-saidas.js`, `ot-relatorio.js`, `ot-assessment.js` | U servidor: "Em dia" só sem desvio aberto e, sem `ver_sondas`, frase de papel (`test/painel-ot-*.test.ts`); E: imprimir paisagem (V-08) | Painel nunca diz "Em dia" com desvio aberto | médio (regra de painel) | D-04, V-08 |

**n.privacy**

| PR | Escopo | Arquivos | Testes | Aceite | Risco | Depende |
|---|---|---|---|---|---|---|
| PR-11 | Prazos: PRV-titular-01/02/04, PRV-incidentes-privacy-02/03/04, PRV-incidente-ficha-01/02/05, UX-T10 (selo do menu x aba, aviso de prazos) | `views/titular.js:25,88-91,565`, `selos-menu.js` | U: `diasAte(prazo)` e rótulo "há 2 dias"; U contrato: contagem do menu = contagem da aba; E: lista de incidentes mostra data-limite | menu e aba iguais; faixa de atraso com botão | médio (regra legal; só após V-09) | V-09, V-18, D-08 |
| PR-12 | RIPD, terceiros e RoPA: PRV-ripd-ficha-01/02, PRV-terceiros-01/03, PRV-terceiro-ficha-01, PRV-ropa-01/02/03/04, CL-ropa-01 (`?ropa=<id>` na URL), CL-ropa-02, PRV-lia-01, PRV-referencia-juridica-02, PRV-mapa-de-risco-01, PRV-importacao-01 | `views/ripd-ficha.js`, `terceiros.js`, `privacy.js`, `referencia-juridica.js` | E `ripd-ficha.spec.js` (progresso); E `fornecedores.spec.js` (5 colunas); E `ropa-abas.spec.js` | barra "N de M campos"; 5 colunas | médio | D-16 |
| PR-13 | Painel do encarregado e módulos: PRV-encarregado-01/02/04/05, PRV-documentos-01, PRV-training-01, PRV-requisitos-01, PRV-cadastros-02/03 | `views/encarregado*.js`, `documentos.js`, `training.js` | E: orgadmin sem texto cortado (`encarregado__orgadmin`) | `texto_cortado` do painel = 0 | médio | D-10, D-12 |

**n.iso**

| PR | Escopo | Arquivos | Testes | Aceite | Risco | Depende |
|---|---|---|---|---|---|---|
| PR-14 | Controles e Documentos: ISO-CONTROLS-01/02, ISO-DOCUMENTOS-01/02/04, ISO-ORGANIZAR-POLITICAS-01/02/03 | `views/compliance.js`, `documentos.js`, `organizar-politicas.js`, `lista.js` | U: controles ordenados por ID natural (A.5.2 antes de A.5.10); E `listas.spec.js` (busca em Controles); U: resultado da importação persiste com lista de ignorados | achar "A.8.2" digitando; importação com lista | médio | - |
| PR-15 | Cobertura e selos honestos: ISO-SOA-04/05, ISO-DASH-02/03 (rótulos), ISO-CAPA-03, ISO-CONTEXT-01/02, ISO-GOVERNANCE-01/03, ISO-RISKS-01/03 | `views/compliance.js`, `painel.js`, `monitor.js`, `grc.js` | C10 U: rótulo "100% definidos como aplicáveis"; U: contexto desabilita "Salvar" sem mudança | "100% de cobertura" não aparece com 0 implementados | baixo | D-04, V-14, V-15 |
| PR-16 | Levantamento e Evidências: ISO-ASSESSMENT-DETAIL-01/03/04, ISO-EVIDENCE-02/03, UX-T15 (cabeçalho do modal) | `views/assessment*.js`, `compliance.js`, `style.css:465-471`, `ui.js:45` | E: Levantamento 375 sem corte; U: modal com título e Fechar numa linha; foco/Esc/retorno preservados (78 modais) | `assessment-detail__375` utilizável | médio (toca todo modal) | D-01 |

**Núcleo n.360**

| PR | Escopo | Arquivos | Testes | Aceite | Risco | Depende |
|---|---|---|---|---|---|---|
| PR-17 | Menu fase 1: UX-T09 (ocultar o que o papel não usa; desabilitar item de projeto sem projeto; 403 com texto próprio), UX-T19 (sino `<button>`), UX-T20 (`<a href>`, `aria-current`, setas), N360-shell-05 | `login.html`, `produto.js:331-350`, `globals.js`, `router.js` | C13 E `frontend/e2e/menu-papeis.spec.js`: por papel nenhum item leva a "Sem projeto ativo"; U: sino com `aria-expanded`, Esc fecha | 0 becos por papel; sino por teclado | médio (menu inteiro) | V-11, D-02 |
| PR-18 | Menu fase 2: arquitetura (3.UX-T09) | `login.html`, `produto.js`, rótulos, `ot.spec.js` | E: ≤7 itens por papel no hub | contagem de itens por papel | alto (muda hábito) | D-02, D-03 |
| PR-19 | Início, Projetos, Organizações, Identidade: N360-inicio-01/02/04, N360-meus-01, N360-projects-01, N360-org-02/03, N360-ident-03, N360-modelos-01, N360-agentes-01/03, N360-leads-01, N360-project-01/03, N360-users-03 | `painel/produto.js`, `views/*` | E `n360.spec.js` | Início do dirigente sem texto de funil | baixo | D-29, V-19 |
| PR-20 | Entrada: N360-auth-03/06/08, UX-T06 (auxiliar `marcarErro`), PRV-TRV-02 (`api.js:99`: "Sua sessão terminou") | `login.html`, `security.js`, `style.css:257` | U `marcarErro`; E `login-desafio.spec.js` | erro de senha junto do campo | baixo | PR-01 |
| PR-32 | Modal de decisão do cliente: CL-ped-01 (rodapé fixo, foco no resumo, rolagem única), CL-ped-02 (rótulos), CL-ped-03 (conferir substituição ao listar) | `views/meus-pedidos.js` (ou equivalente), `ui.js` (modal de pedido), `style.css:465-471` | U: Aprovar/Recusar visíveis em 1280×800 e 375; foco inicial no resumo; E `n360.spec.js` abre o pedido e acha "Aprovar" sem rolar | `pedido-aprovar-modal__cliente__1280` com ações na primeira tela | médio (decisão com efeito jurídico: não mudar o fluxo de senha/hash) | PR-16 (UX-T15), D-07 |

### Onda 3: públicas, servidor e e-mails

| PR | Escopo | Arquivos | Testes | Aceite | Risco | Depende |
|---|---|---|---|---|---|---|
| PR-21 | Relatórios RoPA/RIPD: PUB-REL-01/02/04/05/06/07/08 (datas pt-BR de Brasília, `viewport`, `main`/`h2`/`dl`, "Gerado em… por…") | `src/routes/ropa.ts:705-706,767`, `platform.ts:229,240,260`, `email-layout.ts` (`dataBr`) | U `test/ropa-abas-relatorio.test.ts` estendido: sem `toLocaleDateString()`, `<meta viewport>` presente; U relatório com campo vazio mostra "Não preenchido" | data "11 de outubro de 2026" sem ambiguidade | baixo | D-27 |
| PR-22 | OAuth: PUB-OAU-01/02/03/04/05/07/08 | `src/routes/oauth-autorizacao.ts:42,58-66,137-149,172-186,250` | U `test/oauth-*.test.ts`: `box-sizing`, `fieldset/legend`, retorno do formulário após erro; E (se houver) 375 sem rolagem | OAuth sem `scrollWidth>375`; consentimento em 3 blocos | médio (fluxo de autenticação de agentes) | D-25 |
| PR-23 | Públicas JS/CSS: PUB-SOL-01/02/03/04/05/07, PUB-POL-01/02/03/04, PUB-AUD-01..05, PUB-HOM-01..04, PUB-TRA-02, PUB-PRO-04, CL-pub-pol-01 (Markdown da política), CL-pub-prop-02 | `frontend/public/{solicitacao,politicas,auditor,homologacao,proposta}.{js,css}`, `publico.css:121`, API de abertura de solicitação | U `publico-css.test.js` (borda ≥3:1 por cálculo); U: duplo clique em "pedir código" envia 1; U servidor: abertura devolve organização e canal | titular vê controlador e encarregado; link inválido barra antes do formulário | médio (rota pública: revisar `docs/agente/seguranca.md`) | D-09, D-26 |
| PR-24 | E-mails: PUB-EML-01..10 | `src/services/email-layout.ts:96,118-127`, `emails.ts:148,154`, `avisos-prazo.ts`, `scripts/emails-amostra.mjs` | U `test/emails-marca.test.ts` estendido: `@media (max-width:480px)`, código no topo, sem prefixo duplicado; regenerar `docs/design/emails/` | A: e-mails sem rolagem em 375 | baixo | D-25 |
| PR-25 | Documento da proposta: PUB-DOC-02..07 | `src/services/documento-proposta.ts:337-340,411` | U `test/documento-proposta.test.ts`: **novo hash em `:278`** (calcular após a mudança e registrar no PR); novo U: contraste de `--ink-3` ≥4,5:1 | propostas novas com contraste correto; propostas emitidas não mudam (HTML congelado) | médio (hash) | V-03 |
| PR-26 | Aceite da proposta: PUB-PRO-01/02 | `frontend/public/proposta.js:165-185`, `src/routes/public-propostas.ts`, `emails.ts` | U: aceitar exige passo de revisão; U servidor: e-mail ao signatário com hash | comprovante enviado | médio | D-06, V-10 |
| PR-27 | Servidor pequeno: UX-T18 (`/org/logo` 204; módulo antes de `/assessments`), OT-SITE-05 (plural em `ot-fase.ts`), OT-IMPL-02 (texto em `ot-implantacao.ts:38`), CL-srv-01 (403 do documento da proposta em página) | `src/routes/org*.ts`, `src/services/ot-fase.ts`, `ot-implantacao.ts` | U de rota e serviço | console limpo no caso "sem logo" | baixo | - |

### Onda 4: tema claro público e polimento

| PR | Escopo | Arquivos | Testes | Aceite | Risco | Depende |
|---|---|---|---|---|---|---|
| PR-28 | UX-T11: `prefers-color-scheme` em `publico.css`, OAuth e relatórios; `theme-color` dos dois temas | `frontend/public/publico.css:48`, `oauth-autorizacao.ts`, `homologacao.css`, `auditor.css` | C14 U: o bloco claro por `prefers-color-scheme` é idêntico ao `[data-theme="light"]` (paridade de tokens); `tema-claro-css.test.js` verde | com `prefers-color-scheme: light` a página abre clara (captura sem injetar atributo) | médio | D-05, PR-22/PR-23 |
| PR-29 | UX-T12: telemetria mínima de servidor (endpoint + 10 eventos) | `src/routes/telemetria.ts` (novo), `frontend/src/telemetria.js` (novo) | U: sem PII (teste varre o payload), agregação por dia; E: evento `erro_carga` ao falhar tela | painel interno com contagens | médio (privacidade) | D-23 |
| PR-30 | Polimento: linhas Baixa e "opinião" restantes (ver 8.3) em lotes de ≤10 | vários | catracas já existentes | ver 7.2 | baixo | tudo acima |

### Sequência (2 PRs abertos por vez)

| Passo | Slot A | Slot B | Antes de abrir |
|---|---|---|---|
| 0 | verificações pendentes de 5.A (sem PR) | - | V-05, V-09, V-11, V-13 |
| 1 | PR-01 | PR-31 | D-30 |
| 2 | PR-02 | PR-03 | PR-01 mesclado |
| 3 | PR-04 | PR-20 | PR-02, PR-03 |
| 4 | PR-05 (só se D-01 pedir) | PR-06 | PR-04 |
| 5 | PR-07 | PR-08 | PR-06 |
| 6 | PR-09 | PR-11 | PR-07, PR-08, V-09 |
| 7 | PR-10 | PR-12 | PR-09, PR-11 |
| 8 | PR-14 | PR-13 | PR-10, PR-12 |
| 9 | PR-15 | PR-16 | PR-14 |
| 10 | PR-32 | PR-17 | PR-16 |
| 11 | PR-19 | PR-18 (se D-02) | PR-15, PR-17 |
| 12 | PR-21 | PR-22 | PR-19 |
| 13 | PR-23 | PR-24 | PR-21, PR-22 |
| 14 | PR-25 | PR-26 | PR-23 |
| 15 | PR-27 | PR-28 | PR-25, PR-26 |
| 16 | PR-29 | PR-30 em lotes | D-23 |

Os 32 PRs são PR-01..PR-32 (o antigo PR-H saiu: o 401 de `/requisitos*` era sessão morta). Se D-30 for "leitor mantém escrita", PR-31 reduz-se a CL-glob-03. Se D-01 for "completar a gaveta", PR-05 sai e PR-16 mantém o escopo.

---

## 7. Roteiro de verificação visual e métricas de sucesso

### 7.1 Como refazer as capturas (v3) e comparar com a v2

1. **Preparar**: `ux/_scripts/recriar.sh` (worktree em `origin/main`, build, D1 local, wrangler na 8799; grava `data/base-sha.txt`); depois `node ux/_scripts/seed6.js` e `node ux/_scripts/preparar-login.js`. Se `comercial` vier sem módulos, conceder iso e privacy em `usuario_modulos`. Abrir sempre por `http://127.0.0.2:8799`.
2. **Ajustes no robô antes da v3 (para fechar as lacunas de cobertura)**:
   - **Sessão e ambiente (causa das capturas de login da v2)**: apagar `auth-*.json` antes de `preparar-login.js` (ele pula quem "já tem" arquivo); reiniciar o wrangler entre corridas e checar além de `/health` (o runtime local passa a responder 500 `Maximum call stack size exceeded` sob carga e o app chama `POST /auth/logout`); marcar `status: LOGIN` se o `#login-overlay` aparecer (a v3 de cliente e leitor teve 0 em 1.953 registros).
   - **Robô e foco (V-02)**: `input[type=date]` conta como até 4 paradas de Tab; abrir a Jornada por `navigate('project-detail')`, não `navigate('project')` (que no cliente é o Painel). Reaproveitar `ux/shots3/verif/` e `ux/data/verif3*.json`.
   - **Limite de login**: 20 por 5 min por IP; um login por papel e reuso do token; cenas de `--auth` espaçadas em 5 min.
   - **Ids reais** (`seed7.js`): LIA, política, auditoria para `audit-execution`, solicitação do titular válida (proposta com link válido, documento e RoPA como cliente já existem na v3); RoPA guiado como consultor; cliente com alçada CEO/CISO para disparar "Aprovar"; cliente e leitor também em vazio, erro e modal em claro e 375, e leitor em carregando.
   - **Ainda sem captura**: estado carregando com atraso real de API para o leitor e o Painel; e-mail em 375 com cliente real se possível; leitor de tela real (roteiro manual com NVDA e VoiceOver para modal de aprovação, sino, tabelas e Jornada). (Menu de conta, seletor, sino abertos e relatório OT impresso já existem na v3.)
   - **Um arquivo por estado** (o "normal" do consultor no n.privacy foi sobrescrito pelo "vazio"; o padrão da v3 `<tela>__<estado>__<papel>__<tema>__<largura>` já separa).
   - **Tema das públicas**: capturar com `emulateMedia({colorScheme:'light'})` em vez de injetar atributo (a partir do PR-28).
3. **Rodar** (1 ou 2 trilhas; o wrangler local é um processo e cai com 3 navegadores): `node ux/_scripts/capturar2.js --papel <p> --largura <1280|375> --tema <escuro|claro> [--modo vazio|carregando|erro|modais|variantes]`, `--publico`, `--auth`, `--global`; salvar em `ux/shots3/` e `ux/data/res3-*.json` (copiar o script como `capturar3.js`, sem alterar o v2). Depois `consolidar2.js` (adaptado a `resultados-v3.json`) e `anel-v2.js`.
4. **Comparar com a v2**: `comparacao_v1` já mostra persistentes, corrigidos e novos por chave de achado; reaproveitar com v2 como base e v3 como alvo. Cada PR da seção 6 tem uma "captura de aceite" (tela e papel indicados); a v3 completa roda no fim de cada onda, não a cada PR. Relatório da onda: tabela por métrica (7.2) e lista de "persistentes/novos".
5. **Encerrar** só por PID próprio: `kill -- -$(cat ux/data/wrangler.pid)`; nunca `pkill` por nome; apagar `.dev.vars`, `auth-*.json`, `tokens.json`, `mfa.json`, `ux/state`; remover a worktree.

### 7.2 Métricas de sucesso (base v2 → meta)

| Métrica | Base v2 (escuro/claro) | Meta Onda 1 | Meta final |
|---|---|---|---|
| Telas do inventário sem mensagem de erro com saída ("Tentar de novo") no E2E de erro | não medido (≥3 conhecidas: Desvios, Fornecedores de OT, Mapa de risco) | 0 | 0 |
| Toast com cor de erro (U C1) | 0 de 322 | 100% | 100% |
| Rolagem horizontal da **página** em 375 | 17 / 16 | 0 | 0 |
| Coluna de ação alcançável em 375 (E, 6 telas) | 0 de 6 | 6 de 6 (rolagem ou cartão) | 6 de 6 |
| Alvos ≥44 px nos fluxos de campo (Desvios, Assessment, Evidências, Levantamento) em 375 | `alvos_abaixo_44_em_375` 558 / 617 (total) | −70% | 0 nos 4 fluxos |
| Alvos <24 px no desktop | 524 / 593 | −80% | 0 fora de lista de exceções |
| Campos sem label | 46 / 50 | 0 nos modais e MFA | 0 |
| Saltos h1→h3 e dois `h1` | 739 / 763 | <50 | 0 |
| `sem_anel_de_foco` | 8 / 8 | 0 | 0 |
| Becos por papel (menu → "Sem projeto ativo"/"Sem acesso") | ≥3 no hub, vários no módulo | 0 no hub | 0 |
| Console com erro evitável (403/404/401 de rotina; `/assessments` 403 em toda carga de cliente e leitor) | 404 / 369 (264 / 225 requisições) | −50% | só erros reais |
| Contraste reprovado fora do logotipo | 36 / 1.513 (maior parte = ponto do logotipo, 194 telas) | 0 fora da lista de logotipo | 0 |
| Texto cortado | 839 / 894 | −50% | revisar caso a caso |
| Entrelinha <1,4 | 172 / 178 | −80% | 0 em texto corrido |
| Cliente e leitor com capturas válidas (sem login) | v2: 0 de 560; v3: 1.502 de 1.502 (zero `LOGIN`) | manter | 100% |
| Leitor: respostas 403 de escrita ao percorrer SoA, Riscos, Evidências, Análise crítica (E) | 6 PUT 403 só na SoA | 0 | 0 |
| Aprovar/Recusar visíveis na 1ª tela do modal de pedido (1280×800 e 375) | 0 de 2 | 2 de 2 | 2 de 2 |
| Falsos positivos de "armadilha de foco" no robô | 9 / 10 | 0 | 0 |
| Páginas públicas com claro por preferência do sistema | 0 de 14 + OAuth | - | 100% |
| Datas ambíguas em relatórios | 2 relatórios | 0 | 0 |
| Telemetria: eventos mínimos gravados | 0 | - | 10 (se D-23) |

Métricas de produto (só com PR-29): tempo do login ao primeiro "Abrir no módulo" (consultor); tempo até "Ler e aprovar" (cliente/orgadmin); % de pedidos do titular respondidos no prazo; tempo ciência→comunicação à ANPD; tempo da base pedida à aprovada (n.ot); % de links públicos concluídos; uso real de 375 por papel (responde D-01).

### 7.3 E2E novos recomendados

`frontend/e2e/leitor-somente-leitura.spec.js` (nenhum 403 de escrita), `frontend/e2e/mobile.spec.js` (375: sem rolagem de página, alvos ≥44 nos 4 fluxos, coluna de ação alcançável), `erro-geral.spec.js` (500 por tela do inventário), `menu-papeis.spec.js` (menu por papel, sem becos), e extensões de `ot.spec.js`, `ripd-ficha.spec.js`, `login-desafio.spec.js`.

---

## 8. Apêndice

### 8.1 Top 15 por área (IDs originais preservados; "T" = mestre)

**n.360 núcleo**
1. UX-T03 (era N360-shell-01) trilha e alvos em 375; 2. UX-T14 header que estoura; 3. UX-T02 (N360-catalogo-01) tabela com rolagem sinalizada; 4. UX-T19 sino e notificações; 5. N360-auth-02 (T06) labels do MFA; 6. N360-auth-01 alvos do login; 7. UX-T09 (N360-shell-06) becos sem projeto; 8. UX-T20 menu como links; 9. UX-T09 (N360-agentes-02) esconder Agentes a quem não conecta; 10. UX-T08 (N360-users-01) "client"; 11. N360-meus-01 alinhamento das aprovações; 12. N360-inicio-02 vazio do dirigente; 13. N360-leads-01 KPIs como filtros; 14. N360-modelos-01 `textarea` e salvar em lote; 15. N360-ident-03 identidade e contraste da cor.

**n.iso**
1. UX-T02 (ISO-EVIDENCE-01) coluna Assinar cortada; 2. UX-T01 toast de erro; 3. UX-T23 leitor com botões de escrita (cliente-leitor); 4. ISO-CONTROLS-01 busca e ordem; 5. ISO-DOCUMENTOS-01 importação some em 4 s; 6. ISO-ASSESSMENT-DETAIL-01 Levantamento em 375; 7. UX-T02/T14 (ISO-PROPOSALS-01) Propostas em 375; 8. UX-T03 menu de 375; 9. UX-T10 (ISO-SOA-01) "100% de cobertura"; 10. UX-T09 (ISO-TRANSV-10) itens que o papel não usa; 11. ISO-GOVERNANCE-01 bloqueios de assinatura invisíveis; 12. ISO-ORGANIZAR-POLITICAS-01 93 linhas iguais; 13. UX-T06 (ISO-ACKNOWLEDGMENTS-02) validação por toast; 14. UX-T07 (ISO-SOA-02) busca sem anel; 15. UX-T08 (ISO-TRANSV-08) texto sem acento.

**n.privacy**
1. UX-T23/PRV-TRV-02 (leitor com escrita que dá 403; 401 de rota derruba sessão sem aviso); 2. UX-T03 (PRV-TRV-01) trilha e corte em 375; 3. PRV-incidentes-privacy-02 data-limite em incidentes; 4. PRV-incidente-ficha-01 faixa de atraso sem ação; 5. PRV-titular-01 data-limite em pedidos; 6. UX-T10 (PRV-TRV-03) selo x aba; 7. PRV-ripd-ficha-01 progresso do RIPD; 8. PRV-encarregado-01 painel do orgadmin cortado; 9. PRV-terceiros-01 11 colunas; 10. PRV-ropa-atividade-01 (Média, confirmar) fluxo do consultor no RoPA guiado; 11. UX-T10 (PRV-incidentes-privacy-01) aviso de prazos contraditório; 12. UX-T08 (PRV-TRV-09) "Medium/Low"; 13. UX-T10 (PRV-terceiros-02) "Vigente" com "Falta"; 14. UX-T05 (PRV-TRV-07) h1/h3; 15. PRV-documentos-01 145 controles ISO no módulo LGPD.

**n.ot**
1. UX-T03 (OT-GER-01) trilha de ícones em 375; 2. UX-T02 (OT-GER-03) tabelas cortadas; 3. UX-T10 (OT-PAINEL-01) "Em dia" enganoso; 4. OT-BASE-01 aprovação cega da base; 5. OT-DESVIOS-01 cinco botões; 6. OT-DESVIOS-03 desvio sem identidade (confirmar); 7. OT-REL-04 relatório impresso (Baixa, verificado); 8. OT-ASS-01 caixas de 13 px; 9. UX-T04 (OT-DESVIOS-02) erro sem "Tentar de novo"; 10. OT-FORN-01 vazio quebrado; 11. OT-INV-01 inventário de 9 colunas; 12. UX-T17 foco perdido; 13. OT-SITE-01 duas réguas; 14. UX-T08 (OT-PAINEL-02/GER-08) vocabulário; 15. UX-T12 (OT-GER-09) telemetria.

**Públicas, servidor, e-mails**
1. PUB-SOL-01 controlador e encarregado; 2. PUB-SOL-02 link inválido só no envio; 3. PUB-REL-01 datas ambíguas; 4. PUB-OAU-02 consentimento ilegível; 5. PUB-AUD-01 resumo e filtro do auditor; 6. UX-T11 (PUB-TRA-01) tema claro; 7. PUB-DOC-01 (Média) analisar o documento já capturado; 8. PUB-PRO-01/02 confirmação e comprovante do aceite; 9. PUB-OAU-03 becos do OAuth; 10. PUB-OAU-01 `box-sizing`; 11. PUB-EML-01 e-mails em 375; 12. PUB-EML-02 código no topo; 13. PUB-TRA-02 borda dos campos; 14. PUB-REL-02/04 viewport e semântica; 15. PUB-DOC-02/03 contraste.

**Cliente e leitor (CL-*)**
1. UX-T23 (CL-glob-02) leitor com botões de escrita; 2. CL-ped-01 modal de decisão com Aprovar/Recusar abaixo da dobra; 3. UX-T19 (CL-notif-02) sino cortado em 375; 4. UX-T03 (CL-mob-01) trilha com 2 de 23 itens; 5. UX-T02 (CL-mob-02) tabelas só pela rolagem do conteúdo; 6. CL-ropa-01 ficha do RoPA sem endereço; 7. CL-glob-03 SoA grava ao sair do campo; 8. CL-pub-pol-01 Markdown cru na política por link; 9. CL-a11y-01 "Abrir" repetido; 10. CL-jor-01 Jornada com 413 px em 375; 11. CL-ropa-02 leitura e edição misturadas; 12. CL-ped-02 "Critical/Low/Mitigate" no aceite; 13. UX-T18 (CL-glob-01) 403 de `/assessments` em toda carga; 14. UX-T06 (CL-a11y-02) 49 campos sem rótulo na SoA; 15. CL-ped-03 "Aguardando você" para pedido substituído.

### 8.2 Quick wins < 1 h (arquivo:linha; consolidado e sem duplicata)

Frontend (`frontend/src/`):
1. `style.css:623`: `.toast-error, .toast-danger { border-left-color: var(--danger); }` (UX-T01).
2. `views/compliance.js:838`: remover `outline:none` de `#soa-search`; `style.css:447-448`: `.form-input:focus-visible` (UX-T07).
3. `views/security.js:64,115,224`: `<label class="form-label" for="mfa-setup-pass|mfa-codigo|mfa-off-pass">` (UX-T06).
4. `views/titular.js` (`textarea#in-aval`): `<label>` (UX-T06).
5. `style.css:257`: `.login-link{display:inline-block;min-height:44px;padding:12px 8px}` (N360-auth-01).
6. `style.css:388` e `1426-1431`: `@media(max-width:640px){.header-right{flex-wrap:wrap;min-width:0}.org-seletor select{max-width:100%}}` (UX-T14).
7. `style.css:397`: `@media(max-width:640px){.notif-dropdown{position:fixed;left:8px;right:8px;width:auto}}`; `style.css:396` badge `top:-4px;right:-4px` (UX-T19).
8. `style.css:413`: `.toggle-context{min-height:44px;padding:0 12px}` (N360-shell-09).
9. `style.css:2310`: régua do Painel em 1 coluna ≤640 px (ISO-DASH-01).
10. `style.css:1882`: `.pn-equiv summary{padding:6px 0;min-height:24px}` (UX-T22).
11. `lista.js:57-58,93`: contagem com unidade (UX-T13).
12. `views/privacy.js:437`: `NIVEIS[dp.residual_risk_level]` com import de `mapa-de-risco.js:18` (UX-T08).
13. `views/grc.js:940`: `toLocaleString('pt-BR')`; `grc.js:781,847`: índice neutro e "—" (UX-T08, ISO-VENDORS-01).
14. `views/compliance.js:1769,1793` e `data/assessment.js:4`: acentos (UX-T08).
15. `views/compliance.js:952`: "Riscos 0 · Evidências 0" (ISO-SOA-03).
16. `views/monitor.js:46,695`: "Métricas do SGSI"; "Salvar alterações" (UX-T08).
17. `views/grc.js:1758-1759`: "Voltar às auditorias" (UX-T08).
18. `views/partes.js:43,77`: botão "Importar do projeto" no vazio (UX-T04).
19. `rotulos.js`: `client` → "Cliente" (UX-T08).
20. `login.html:6,70,94,124` e rodapé "n.iso 1.8.0": n.360; `login.html:376,382`: nomes iguais ao título (UX-T08, D-02).
21. `globals.js:~1137`: "Mostrando 15 de N" (UX-T19).
22. `views/ot-desvios.js:35`: `falhaDeCarga(c, a, 'Não foi possível carregar os desvios do n.ot.', e)` (UX-T04).
23. `views/ot-fornecedores.js:45`: título e texto em blocos; formulário só com terceiros (OT-FORN-01).
24. `views/ot-assessment.js:47`: label com 44 px (OT-ASS-01).
25. `views/ot.js:94-99`: nome do site no título antes de montar (OT-SITE-06); `ot.js:142,195`: omitir coluna Site com `siteFixo` (OT-SITE-03).
26. `views/ot-base.js:aguardar_base`: "Sua decisão: aprovar a base" (OT-BASE-02).
27. `views/ot-site.js:montarRevalidacao`: esconder "vence nos próximos 60 dias" sem `revalidar_em` (OT-REV-01, via UX-T10).
28. `views/conectar-agente.js`: endereço n.360 no comando; item oculto a quem não conecta (N360-agentes-01/UX-T09).
29. `ui.js` após `navigate`/`globals.js`: `document.querySelector('.sidebar-nav .active')?.scrollIntoView({block:'nearest'})` (UX-T21).
30. `views/terceiros.js` (select de responsável): primeira opção "Escolher pessoa…" (PRV-terceiro-ficha-01).
31. `views/titular.js:565`: botão "Registrar comunicação" na faixa (PRV-incidente-ficha-01).
32. `views/titular.js:25`: data e delta no selo (PRV-titular-01; **só depois de V-09**).

Servidor e públicas (`src/`, `frontend/public/`):
33. `src/routes/oauth-autorizacao.ts:58`: `*{box-sizing:border-box}` (PUB-OAU-01).
34. `src/routes/oauth-autorizacao.ts:172-186`: `fieldset/legend`, `accent-color:#00ade8` (PUB-OAU-04).
35. `src/routes/ropa.ts:705-706` e `src/routes/platform.ts:260`: `dataBr()` (PUB-REL-01).
36. `src/routes/ropa.ts:767` e `platform.ts:240`: `<meta name="viewport" content="width=device-width, initial-scale=1">` (PUB-REL-02).
37. `src/routes/ropa.ts:712`: mapa de rótulos (ACTIVE) (PUB-REL-03/UX-T08).
38. `frontend/public/auditor.js:84,123`: `aria-label` em "Baixar"; `tabindex="0" role="region" aria-label` na tabela (PUB-AUD-03/04).
39. `frontend/public/politicas.js:182-208`: `disabled` durante envio e sem `setTimeout` de 1,2 s (PUB-POL-01/02).
40. `frontend/public/solicitacao.js:34-40,~150`: "Escolha o tipo" e texto para "Payload inválido" (PUB-SOL-03/04).
41. `frontend/public/publico.css:121`: borda de campo ≥3:1 (PUB-TRA-02).
42. `src/services/email-layout.ts:127,96`: sem mono em negrito; sem `width:120px` + `nowrap` no rótulo (PUB-EML-01/06).
43. `src/services/emails.ts:148,154`: sem prefixo duplicado (PUB-EML-05).
44. gerador de `docs/design/emails`: "Assunto: undefined" em `resumo-prazos` (PUB-EML-10).
45. `src/routes/org*.ts` (`GET /org/logo`): `204` sem logo (UX-T18).
46. `globals.js:1373`: `loadAssessments` por `ehEquipeNess()` como `loadLeads` (UX-T18, CL-glob-01).
47. `compliance.js:968`: `__saveSoAJustification` só se o valor mudou (CL-glob-03).
48. `api.js:99`: aviso "Sua sessão terminou" antes de ir ao login (PRV-TRV-02).
49. `frontend/public/politicas.js:111,115,315`: renderizar com `marked.min.js` e sanitizar (CL-pub-pol-01).
50. `views/painel.js:82`: "Ver dados da empresa" para quem só lê (CL-glob-04).
51. Listas (Riscos, Documentos, RoPA, Cobertura da LGPD): `aria-label="Abrir <título>"` (CL-a11y-01).

Não são < 1 h (não listar como quick win): `h3→h2` (UX-T05: CSS e ~8 testes), cartões em 375, menu fechado, arquitetura do menu, documento da proposta (hash), telemetria.

### 8.3 Linhas de "opinião" e de baixo retorno (PR-30)

Linhas marcadas "Defeito (opinião)" em 4.x (25 linhas) e as de severidade Baixa que dependem de gosto: tratar só depois da Onda 3, em lotes de até 10, sem catraca nova.

---

## 9. Cliente e leitor (análise integrada)

Fonte: `ux/analise/cliente-leitor.md` (Fase B2; 1.603 PNG em `ux/shots3/`, 29 arquivos de verificação em `ux/shots3/verif/`). Papéis: **cliente** = `org_user` ("Colaborador do Cliente"); **leitor** = `client` ("Cliente"/"Cliente (leitura)"). Os dois têm projeto fixo.

### 9.1 Por que a v2 caiu no login (causa resolvida)

1. Arquivos `auth-<papel>.json` de rodada anterior guardavam sessões que não existiam mais no banco; `preparar-login.js` pula quem "já tem" arquivo. Não era o limite de 20 logins.
2. Depois de milhares de requisições o runtime local do wrangler respondeu 500 (`Maximum call stack size exceeded` em `lerChecagens`, `middleware/auth.ts`) com `/health` ainda 200; o app chamava `POST /auth/logout` e a sessão sumia.
3. Dados só do ambiente local ajustados: módulos de cliente e leitor, catálogo de requisitos semeado, cliente com acesso a sites s2 e s5, dois pedidos de aprovação, proposta real.

Consequência: nenhum achado da v2 sobre "cliente cai no login" é defeito do produto. Fechados: PRV-referencia-juridica-01, PRV-governance-01, OT-GER-07, ISO P-01, PRV P-1 e P-14. Ficou o defeito pequeno de `api.js:99` (PRV-TRV-02) e a decisão D-32.

### 9.2 Verificações em navegador real

| Pergunta | Resultado |
|---|---|
| Armadilha de foco em leads e Jornada (V-02) | **Falso positivo**: `input[type=date]` consome 4 Tab. Ressalva real: 14 paradas de menu antes do conteúdo (há "Pular para o conteúdo") e itens `div role="link"` (UX-T20) |
| `/requisitos*` dá 401? (V-01) | **200** com sessão válida para cliente, leitor e técnico; 403 em `/requisitos/mapeamentos/resumo`. Todo 401 de rota derruba a sessão (`api.js:99`) |
| 375 px: gaveta | **Funciona** (abre por cima a 232 px, Esc, clique fora, escolha de item, foco volta); faltam scrim e rótulos; dos 23 itens só 2 aparecem na trilha; toggle 24×24, sino 29×29, itens 71×32; 45 de 47 áreas do Painel abaixo de 44 px |
| 375 px: tabelas (V-12) | Sem rolagem interna; rola o `#content`; 14 telas medidas; Ações alcançável, sem sinal, levando título e filtros |

### 9.3 O que mudou no plano

Linhas novas: UX-T23 e 15 CL-* (4.6); 19 CL-* absorvidos em mestres e linhas existentes. As cinco Alta originais: CL-glob-02 (UX-T23), CL-ped-01, CL-notif-02 (UX-T19), CL-mob-01 (UX-T03), CL-mob-02 (UX-T02). Os mestres UX-T02, UX-T03, UX-T18, UX-T19 foram reescritos com a evidência real. PR-H saiu; entraram PR-31 (leitor somente leitura) e PR-32 (modal de decisão). A coluna "Base v2" da seção 7.2 ganhou três métricas de papel.

### 9.4 Decisões reabertas, novas e fechadas

| Decisão | Situação | O que muda |
|---|---|---|
| D-01 (celular) | **Reaberta e afinada** | A gaveta existe e funciona: recomenda-se completá-la (scrim, rótulos, alvos) antes de trocar por menu fechado |
| D-02 (menu) | **Reaberta** | Leitor vê 22 itens do n.iso e 27 do n.privacy sem filtro por papel (o n.ot filtra); seletor de projeto desabilitado com texto de erro |
| D-06 (aceite da proposta) | **Ampliada** | O documento some depois do aceite (CL-pub-prop-01; CL P-7) |
| D-07 (onde o cliente aprova) | **Afinada** | O cliente decide no modal do pedido (senha e hash); CL-ped-01 pede rodapé fixo e foco no resumo |
| D-15 (quem preenche) | **Ampliada** | Quem responde a Entrevista guiada do RoPA: hoje só consultoria e `org_admin` gravam (CL P-2) |
| D-22 (n.ot) | **Ampliada** | Cliente sem site atribuído vê lista vazia (CL P-5) |
| D-30 (nova) | **Aberta** | Escrita do leitor e Assistente (CL P-1, P-3) |
| D-31 (nova) | **Aberta** | "Dados de titular", exportação do projeto e Empresas/Parceiros para cliente e leitor (CL P-4, P-6) |
| D-32 (nova) | **Aberta** | 401 de rota derruba a sessão sem aviso (CL P-9) |
| D-04, D-05, D-08..D-14, D-16..D-21, D-23..D-29 | Sem mudança | - |

Perguntas CL P-1 a P-9: P-1, P-3 em D-30; P-2 em D-15; P-4, P-6 em D-31; P-5 em D-22; P-7 em D-06; P-8 em D-02; P-9 em D-32.

### 9.5 Limites restantes

Ver 1.6: carregando do leitor; vazio, erro e modal em claro e 375; fluxo de aprovar com alçada CEO/CISO (o botão "Aprovar" nunca foi disparado); leitor de tela real; documento da proposta ainda sem análise visual; RoPA guiado como consultor. Uma recaptura na v3 completa fecha as quatro primeiras com custo baixo, exceto o leitor de tela, que é roteiro manual.

---

## 10. Decisões do dono (2026-12-01)

D-01 a D-32: o dono escolheu, uma a uma, **a recomendação do plano em todas as 32**. Efeito nas ondas: PR-05 (menu totalmente fechado) sai; D-30 mantém PR-31 completo (leitor passa a ter escrita mínima, mudança de permissão no servidor); D-31 inclui MFA e justificativa na exportação do projeto; D-19 (técnico em campo) fica fora desta fase; D-18 e D-08 dependem das verificações V-05 e V-09 antes de mexer. As ondas 1 a 4 podem ser planejadas e executadas.

### 10.1 Fluxo de entrada (2026-12-01)

O dono aceitou a proposta de `analise/entrada.md`: fluxo desejado (seção 4), wireframes (seção 5) e os 4 PRs de entrada (E-1 sessão e retorno, E-2 modelo mental e aterrissagem, E-3 onde estou, E-4 carga), na ordem E-1 → E-2 → E-3 → E-4(a,b) → E-4(c). A decisão de 19/10/2026 (abas de módulo só no Painel) fica **revogada**: o seletor de módulo aparece em toda tela de módulo (na barra lateral). E-1 incorpora D-32 e PR-20; E-2 depende de D-29 e D-03; E-3 depende de PR-17 (menu fase 1) e D-02 fase 2. As perguntas Q1-Q4 e Q6-Q10 da análise seguem em aberto até o PR que as exige.

### 10.2 Alinhamento ao NESS Design System 2.5 (03/12/2026)

D-01 REVISADA pelo dono: o menu no celular segue o DS 2.5 (shell: menu expandido ≥1280, trilho 641–1279, e ≤640 px botão "Abrir menu" com a navegação em gaveta, sem trilha). Isso volta o PR-05 ao plano (hambúrguer de 44 px, `padding-left:0`, foco preso, Esc, sem animação por teclado) e SUBSTITUI a parte "completar a trilha" do PR-04 (scrim e inert da gaveta ficam). Novo PR "alinhar ao DS 2.5": `--accent-text-strong` escuro `#7fd6f6`, saída animada `--dur-exit` 150 ms (Dialog, Drawer, Menu; teclado sem animação), skeleton no lugar de spinner, tabelas (milhar, "—", "Nenhum registro."), quebra de linha em Tooltip/Tabs/PageHeader/Button/Pagination a 320 px.
