# Auditoria UX/UI, Fase B: páginas públicas, páginas do servidor e e-mails

Base: `n.360` em `8231825`. Somente leitura. Evidências: imagens em `ux/shots2/{publica,servidor,email}/`, achados automáticos de `resultados-v2.json` e código. Esforço: P (< 1 h), M (até 1 dia), G (mais).
Critérios aplicados: crítica de design, WCAG 2.1 AA, validação por persona (auditor externo, titular de dados, signatário da proposta, aprovador por e-mail, fornecedor, funcionário que dá ciência).

## 0. Cobertura e limites das capturas (leia antes)

- Telas cobertas: 14 `publica` (login, login-esqueci, login-erro, 5 páginas com link válido, 5 com link inválido, consulta de protocolo), 7 `servidor` (4 OAuth, RIPD, RoPA, documento da proposta), 16 e-mails. Total 37, todas em 1280 e 375, escuro e claro.
- **`srv-proposta-documento` não foi capturada de verdade.** A imagem mostra `{"error":"API route not found: /api/v1/propostas//documento"}` (id vazio). A análise do documento da proposta é só por código (seção 9).
- **`pub-proposta` e `pub-politicas` "com link válido" mostram o estado de link inválido** (`pub-proposta__publico__escuro__1280.png`: "Link inválido ou expirado"; idem políticas). Nunca foram vistos: formulário de aceite/ajuste/recusa, iframe do documento, portal de leitura, lista de documentos, confirmação. Análise só por código (`proposta.js`, `politicas.js`). **Lacuna de cobertura a refazer.**
- `pub-solicitacao-invalido` mostra o formulário completo, não um estado inválido (isso é achado, PUB-SOL-02).
- `srv-oauth-consentimento` 375 caiu na página 429 (limite de tentativas do robô): artefato. A de 1280 é boa. Os cinco "Cliente Exemplo" são dado de teste.
- **O claro das páginas públicas não existe de verdade.** `publico.css` só liga o claro por `data-theme="light"` e na impressão; nenhum script das páginas põe o atributo, e `?tema=claro` é ignorado (campo `tema_via_param=false`). As capturas "claro" injetaram o atributo. Para o titular, o signatário e o auditor, a página é sempre escura. OAuth é escuro fixo (CSS inline). Relatórios e e-mails são claros por desenho; o "escuro" desses é a mesma imagem.
- Fontes Google bloqueadas na captura; nos e-mails reais Inter/Montserrat também não chegam (só nomes na pilha), então o aspecto real é Segoe/Arial.
- Falsos positivos automáticos (explicados, não contados): (a) 4 reprovações de contraste por captura em páginas e e-mails são o ponto `.` ciano (#00ade8, 2,46 a 2,58:1) do logotipo `n.360`/`ness.`: logotipo é exceção do WCAG 1.4.3; (b) `main` ausente em e-mail não se aplica a cliente de e-mail; (c) "48 alvos pequenos" na homologação são rádios de 18 px dentro de rótulo com 44 px de altura (parcial, ver PUB-HOM-01).

Telas ignoradas: nenhuma tela do escopo; lacunas acima. Fora do escopo (outra área): telas de `auth` (MFA, convite, SSO), apenas o trio login/esqueci/erro entra aqui por estar no produto `publica`.

---

## 1. Entrada (login, esqueci a senha, senha errada)

Primeira impressão: sóbria e clara, marca forte, mensagem de erro útil ("Restam 3 tentativas antes do bloqueio temporário"). Em 375 o título de marketing empurra o formulário para baixo.

Problemas
- **PUB-LOGIN-01** (média) Em 375 o formulário só começa em y≈420 depois de logotipo, título de 4 linhas e parágrafo; o logotipo `n.360` aparece duas vezes (herói e cartão). Evidência: `login__publico__claro__375.png`. Correção: esconder o parágrafo e o logotipo do herói abaixo de 600 px, ou formulário primeiro. Esforço P.
- **PUB-LOGIN-02** (baixa) "Esqueceu sua senha?" mede 128x15 px (alvos, `button.login-link`); em 375 há 10 alvos abaixo de 44. Correção: `min-height:44px` com padding. P.
- **PUB-LOGIN-03** (baixa) Duas `h1` (`a11y.h1=2`) e marcação do menu do app dentro da página (`span#sidebar-logo-mark`, `#nav-inicio`, `texto_cortado:3` em 375; contraste 2,46:1 reportado nesses nós). Correção: tirar o menu da página de entrada (ou `hidden`/`inert`) e deixar uma `h1`. P a M.

O que funciona: rótulos, foco visível, erro junto ao botão com contagem de tentativas, SSO como alternativa clara.

---

## 2. Portal do auditor (`/auditor`)

Primeira impressão: correto e honesto (somente leitura, prazo do acesso, hash SHA-256 por evidência, prova das aprovações em JSON). Mas é uma tabela única de ~93 controles por norma, 7.000+ px de rolagem (imagem truncada), sem resumo nem atalhos: o auditor tem de ler tudo para achar o que importa.

Problemas
- **PUB-AUD-01** (alta) Sem resumo, filtro nem navegação para um documento de 90+ linhas por norma. Evidência: `pub-auditor__publico__escuro__1280.png` (a página inteira é a tabela); `auditor.js:111-129`. Correção: faixa de contagens por status e "sem evidência ligada", âncoras por norma, filtro por status/aplicabilidade/"só com evidência", cabeçalho de tabela fixo. Esforço M.
- **PUB-AUD-02** (média) "Nenhuma evidência ligada." repetida em quase todas as linhas (ruído; esconde as 5 linhas com evidência). `auditor.js:93-94`. Correção: "—" em cinza e a contagem no cabeçalho da coluna. P.
- **PUB-AUD-03** (média) Botões "Baixar" idênticos sem nome acessível (leitor de tela ouve "Baixar" N vezes). `auditor.js:84`. Correção: `aria-label="Baixar ${nome}"`. P.
- **PUB-AUD-04** (média) `.pa-tabela-wrap{overflow-x:auto}` sem `tabindex="0"`, `role="region"` e rótulo: usuário de teclado não rola a SoA em tela estreita (WCAG 2.1.1). `auditor.css:21`, `auditor.js:123`. Correção: acrescentar os três atributos; `<caption class="pub-sr">` com o nome da norma. P.
- **PUB-AUD-05** (média) Sem retorno ao baixar evidência ou a prova (a prova pagina 500 pedidos por vez): só o botão desabilita. `auditor.js:138-176`. Correção: texto "Preparando..." no botão e mensagem em `aria-live`, com o nome do arquivo ao concluir. P.
- **PUB-AUD-06** (baixa) O rótulo do campo de pergunta é a frase de ajuda inteira; sem rótulo curto. `auditor.html:69`. Correção: rótulo "Sua pergunta" + ajuda por `aria-describedby`. P.

O que funciona: `main`, `h1/h2/h3` sem salto, `th scope`, justificativa de exclusão visível, legenda de status e maturidade, hash em mono, erro de link com instrução.

Perguntas de produto (não são defeito)
- A SoA mostra "dados de quando"? Hoje só "Acesso válido até". O auditor precisa da data/hora do retrato dos dados para citar no relatório.
- Exportar a SoA (CSV/PDF) e visualizar evidência sem baixar entram no escopo do portal?
- O auditor pode filtrar por amostra de controles? (Telemetria: quais controles foram abertos/baixados serve de trilha da auditoria.)

---

## 3. Questionário de homologação (`/homologacao`)

Primeira impressão: limpo, agrupado por tema, progresso visível ("0% (0 de 12 perguntas)"). Em 375 vira coluna única de 12 blocos (~4.700 px).

Problemas
- **PUB-HOM-01** (baixa) Rádios de 18 px (`homologacao.css:18`); o rótulo tem 44 px de altura (alvo OK), então a reprovação automática é em parte falso positivo. Aumentar para 22 px melhora o alvo visual. P.
- **PUB-HOM-02** (média) Sem salvamento automático: o rascunho só vai pelo botão. Quem fecha a aba no meio perde tudo, e o questionário tem 12 perguntas com justificativa. `homologacao.js:122-134`. Correção: salvar ao mudar (debounce 2 s) com "Salvo às HH:MM". M.
- **PUB-HOM-03** (média) No celular, "Enviar respostas" e "Salvar rascunho" ficam só no fim de 4.700 px e o progresso só no topo/rodapé. Correção: barra fixa inferior em ≤600 px com progresso e ações. P a M.
- **PUB-HOM-04** (baixa) Progresso duplicado: "Respondido 0% (0 de 12)" no topo e "0 de 12 respondidas" no rodapé. P.

O que funciona: `fieldset/legend`, confirmação antes do envio que lista perguntas sem resposta com botão por pergunta, foco movido, estado de link expirado, "Link válido até".

Perguntas de produto: permitir anexar o certificado/relatório citado na pergunta 4 ("Indique qual na justificativa")? Exigir justificativa quando a resposta é Não/Parcial? Lembrete por e-mail (existe) leva ao link original: o fornecedor que perdeu o e-mail original fica sem caminho (ver PUB-EML-08).

---

## 4. Portal de políticas (`/politicas`)

Primeira impressão (só o estado inválido foi visto): coerente, mas o estado inválido é um título genérico ("Ciência de documento") com aviso vermelho, diferente de proposta/auditor, que têm cartão "Link inválido ou expirado".

Problemas
- **PUB-POL-01** (média) `handleRequestOtp` não desabilita o botão nem bloqueia reenvio: duplo clique manda dois e-mails e queima a taxa. `politicas.js:182-208`. Correção: `disabled` durante o envio (padrão de `proposta.js:enviando`). P.
- **PUB-POL-02** (baixa) Atraso fixo de 1.200 ms antes de mostrar a etapa do código (`politicas.js:207`); o aviso de sucesso some junto. Correção: trocar de etapa na hora e mover o foco. P.
- **PUB-POL-03** (média) Beco sem saída no link inválido: "Peça um novo a quem enviou" sem dizer quem; o titular do link não sabe a quem pedir. Evidência: `pub-politicas-invalido__publico__escuro__1280.png`. Correção: usar o mesmo cartão `pub-estado` (título + próximo passo) e, quando houver, mostrar a organização. P.
- **PUB-POL-04** (baixa) Inconsistência: o estado inválido aqui usa `.pub-aviso-erro`, os outros usam `.pub-estado` com `h1` do estado. P.

O que funciona (por código): `autocomplete="one-time-code"`, `inputmode`, botão de confirmar só habilita com a declaração marcada, hash do documento exibido com explicação, "Sair", lista de documentos como `nav`.

Perguntas de produto: a ciência exige dois e-mails (link e depois código); no celular o funcionário troca de app duas vezes. O ganho de segurança compensa, ou o link pessoal já basta como segundo fator? Há controle de "leu até o fim" (o texto pede, nada impede)? (Telemetria: link aberto, código pedido, código acertado, confirmado, abandono por etapa.)

---

## 5. Proposta (página do cliente, `/proposta`)

Primeira impressão (só por código): é o melhor desenho das públicas (iframe do documento, painel de resposta com três opções, botão "Ir para a resposta", recusa em dois passos, IP e versão declarados).

Problemas
- **PUB-PRO-01** (média) Assimetria nos atos: recusar tem confirmação, mas **aceitar** (o ato vinculante, com poderes e valor) envia direto após a validação. `proposta.js:165-185`. Correção: passo de revisão "Você vai aceitar a proposta NESS-... de R$ ... como Nome, Cargo" com Voltar/Confirmar. M.
- **PUB-PRO-02** (média) Depois de aceitar, a tela final é só texto ("Proposta aceita em... por..."), sem comprovante: nenhum código do documento, nenhum PDF/impressão e, pelo que o código mostra, nenhum e-mail ao signatário (não achei envio em `public-propostas.ts`). `proposta.js:76-79`. Correção: e-mail de confirmação com número, hash e data; botão "Baixar/Imprimir". M.
- **PUB-PRO-03** (média) O documento é uma folha branca (`.pp-doc{background:#fff}`, `proposta.css:17`) dentro de uma página escura fixa: contraste de brilho forte para quem lê no celular à noite e dissonância com o resto. Correção: ver PUB-TRA-01 (página clara por padrão ou por `prefers-color-scheme`). P.
- **PUB-PRO-04** (baixa) Não há como imprimir/baixar o documento antes de decidir (o documento tem CSS de impressão A4). Correção: botão "Imprimir / salvar PDF" que chama `print()` do iframe. P.

O que funciona: foco movido a cada estado, `aria-expanded/controls`, erro por campo com `aria-invalid`, `autocomplete`, estados aceita/recusada/substituída/expirada com texto próprio, token sai da barra de endereço.

Perguntas de produto: o signatário precisa saber para quem escrever se tiver dúvida (o rodapé diz "fale com quem enviou" sem nome nem e-mail: mostrar o contato do comercial na página, não só no e-mail); a assinatura em papel do documento (seção 9) convive com o aceite eletrônico?

---

## 6. Solicitação do titular (`/solicitacao`, acompanhamento)

Primeira impressão: simples e direta, com aviso útil ("Não informe CPF"). Para um titular de dados, porém, falta o essencial de confiança: a quem estou escrevendo?

Problemas
- **PUB-SOL-01** (alta) A página nunca identifica o controlador nem o encarregado: o topo diz só "n.360 ness." e "Solicitação do titular" (`solicitacao.html:22`), e o texto fala em "esta organização". Evidência: `pub-solicitacao__publico__claro__1280.png`. O titular entrega nome, e-mail e descrição sem saber a quem, e a LGPD (art. 41, §1º) pede identidade e contato do encarregado divulgados. Correção: a API de abertura devolve nome da organização e canal do encarregado, exibidos no topo e sob o título. M.
- **PUB-SOL-02** (alta) O link inválido só é descoberto ao enviar: `mostrarFormulario()` abre o formulário sem validar o token (`solicitacao.js:34-47`), então com link inválido o titular preenche tudo e recebe erro no fim. Evidência: `pub-solicitacao-invalido__publico__escuro__1280.png` (formulário completo). Correção: chamar um `ver` antes (como as outras páginas) ou ao menos preservar os campos no erro. M.
- **PUB-SOL-03** (média) Erro cru da API na consulta: "Payload inválido" (`pub-solicitacao-consulta__publico__escuro__375.png`; `solicitacao.js:~150` usa `d.error`). O texto também fica colado no botão (`.pub-erro` sem espaço). Correção: mapear 400 para "Confira o protocolo (ex.: PT-2026-0001) e o código" e dar `margin-bottom` ao erro. P.
- **PUB-SOL-04** (média) O tipo vem pré-selecionado com "Confirmação de que meus dados são tratados" e sem explicação de cada direito nem do prazo de resposta: quem não mexe envia o direito errado. `solicitacao.js:34-47`. Correção: opção inicial "Escolha o tipo", `required`, e uma linha de ajuda por tipo mais o prazo legal. P.
- **PUB-SOL-05** (média) Tela "Solicitação recebida": protocolo e código em 28 px mono, sem copiar nem imprimir; o aviso de que o código "não pode ser recuperado" só aparece se o e-mail falhar. `solicitacao.js:99-105`. Correção: botão "Copiar" por campo, aviso sempre visível. P.
- **PUB-SOL-06** (média) Erros de validação sem `aria-invalid`/`aria-describedby` nos campos (a proposta faz certo): `solicitacao.html:54`, `solicitacao.js:66-72`. Correção: marcar o campo com problema e focá-lo. P.
- **PUB-SOL-07** (baixa) A consulta mostra "Prazo: Não definido" sem explicação e, em "Negada", sem motivo nem canal para contestar. `solicitacao.js:~155`. P (texto).

O que funciona: rótulos reais, `autocomplete`, `maxlength`, protocolo e código por e-mail, o link do e-mail abre a consulta já preenchida, foco movido ao título de cada estado.

Perguntas de produto: o titular tem direito a resposta em 15 dias (LGPD art. 19): mostrar a data prevista na confirmação? Como o titular contesta uma negativa?

---

## 7. OAuth do agente (`/oauth/authorize...`)

Primeira impressão: tela técnica, sóbria, em cartão de 440 px. O consentimento é o ponto fraco: o texto do alcance do agente é uma parede de ~1.000 caracteres.

Problemas
- **PUB-OAU-01** (média) Rolagem horizontal em 375 nas quatro telas (`scrollWidth 392`, culpado `html > body > main`). Causa: `main{width:min(440px,100% - 32px);padding:32px}` sem `box-sizing:border-box` (só os inputs têm): o cartão fica com 409 px e é cortado à direita (`srv-oauth-entrar__publico__claro__375.png`). `oauth-autorizacao.ts:59`. Correção: `*{box-sizing:border-box}`. P.
- **PUB-OAU-02** (alta) Consentimento ilegível: o alcance do papel consultor é um único parágrafo de 13 px cinza dentro do rótulo do rádio (`ALCANCE_PAPEL.consultor.texto`, `oauth-autorizacao.ts:42`); quem concede acesso de gravação, exclusão e decisões em nome da pessoa não consegue ler nem comparar com o auditor. Evidência: `srv-oauth-consentimento__publico__escuro__1280.png`. Correção: três blocos curtos "Pode", "Só com o seu sim" e "Nunca", com o detalhe em `<details>`. M.
- **PUB-OAU-03** (média) Becos sem saída: senha errada consome o pedido (l.137) e a página 401 não tem formulário nem instrução ("Não foi possível entrar"); "Código inválido" (l.149) também não devolve o formulário, embora o pedido siga válido; "Muitas tentativas" não diz quanto esperar. Evidência: `srv-oauth-senha-errada__publico__escuro__1280.png`. Correção: reapresentar o formulário com o erro (novo token quando o pedido foi consumido) ou dizer "volte ao cliente MCP e conecte de novo". M.
- **PUB-OAU-04** (média) Rádios sem `fieldset/legend` ("Em qual cliente" e "Com qual papel?" são `h1/h2` soltos), rádios crus (13 px, brancos, sem `accent-color`): leitor de tela não anuncia o grupo (WCAG 1.3.1/4.1.2) e o alvo visual é 13 px (7 alvos pequenos nos achados). `oauth-autorizacao.ts:172-186`, CSS l.64. Correção: `fieldset` + `legend`, `accent-color:#00ade8`, `min-height:44px`. P.
- **PUB-OAU-05** (média) Página de sucesso improvisada (`oauth-autorizacao.ts:250`): sem `viewport`, sem `h1/main`, estilo inline, só um link; se o callback loopback não abrir, a pessoa fica sem orientação e sem "pode fechar esta janela". Correção: reaproveitar `pagina()` com mensagem e o link. P.
- **PUB-OAU-06** (baixa) Sempre escuro, CSS próprio com cores copiadas (l.58-66), sem `prefers-color-scheme`, sem `theme-color`; cópia dos tokens fora do teste `publico-css.test.js`. P a M.
- **PUB-OAU-07** (baixa) Aviso de destino não-loopback ("o acesso será entregue a X") é só texto vermelho do mesmo tamanho do resto (l.182); é o aviso de segurança mais importante da tela. Correção: caixa com borda `danger` e negrito. P.
- **PUB-OAU-08** (baixa) Marca "n.iso" no logotipo e no título (`· n.iso`) num produto chamado n.360 (e-mails e URLs dizem n.360): confirmar se é intencional. Pergunta de produto.

O que funciona: nenhum papel pré-marcado (escolha explícita), mensagem única para senha errada/conta inativa (sem oráculo), `autocomplete` correto, `Cache-Control: no-store`, separação de funções explicada no erro 409.

---

## 8. Relatórios HTML do servidor: RoPA e RIPD/DPIA

Primeira impressão: claros, quadrados, sem sombra, legíveis, cartões por atividade com assinaturas. O RoPA tem rótulos em caixa alta bem espaçados. Mas são documentos de evidência (ANPD, auditor) e têm defeitos de comprovante.

Problemas
- **PUB-REL-01** (alta) Datas de assinatura/aprovação com `new Date(...).toLocaleDateString()` sem locale nem fuso no Worker (`ropa.ts:705-706`, `platform.ts:260`): a imagem mostra "Assinado por carlos@exemplo.test em 11/10/2026", que pode ser 11 de outubro ou 10 de novembro. Em evidência de aprovação, a data ambígua é inaceitável. Correção: usar `dataBr()` de `email-layout.ts` (já em pt-BR, fuso de Brasília). P.
- **PUB-REL-02** (média) Sem `<meta name="viewport">` nos dois relatórios (`ropa.ts:767`, `platform.ts:240`): no celular real a página renderiza a 980 px reduzida. A captura em 375 (emulada com largura fixa) não mostra isso. Correção: acrescentar o meta. P.
- **PUB-REL-03** (média) Valores internos cruos: selo "ACTIVE" (`ropa.ts:712`, a classe só cobre Approved/Draft) e "Nível de risco residual: Medium" no RIPD (`srv-dpia-relatorio__publico__claro__1280.png`). Correção: mapa de rótulos em português (Ativo, Aprovado, Rascunho; Baixo/Médio/Alto). P.
- **PUB-REL-04** (média) Sem `main`/landmark, salto `h1 → h3` no RoPA (`a11y.saltos_de_titulo`), RIPD sem lista semântica (rótulo e valor em `div`). Correção: `<main>`, `h2` nos cartões, `dl/dt/dd` nos campos. P a M.
- **PUB-REL-05** (média) Faltam metadados de documento: data/hora de geração, quem gerou, versão/hash. Um relatório que vira anexo de auditoria não se reconstitui. Correção: linha "Gerado em ... por ..." no topo e rodapé. P.
- **PUB-REL-06** (baixa) Sem botão de imprimir/PDF e sem `@media print` próprio (só `break-inside` nos cartões do RoPA). P.
- **PUB-REL-07** (baixa) No RIPD, campos vazios somem em silêncio (`filter(v != '')`, `platform.ts:229`): relatório incompleto parece completo. Correção: mostrar "Não preenchido" nos obrigatórios. P.
- **PUB-REL-08** (baixa) Layouts irmãos diferentes: RIPD em cartão centrado de 900 px, RoPA em largura total alinhado à esquerda (imagens). P.

O que funciona: tokens claros do v2, contraste de texto 0 reprovações em 92 elementos, selo de assinatura por texto + ícone (não só cor), `lang`, `title` com o cliente, escape de HTML em tudo.

Pergunta de produto: relatório precisa de marca d'água/"rascunho" quando há assinaturas pendentes (hoje mistura "Assinado" e "Aguardando" sem selo global)?

---

## 9. Documento da proposta (`/api/v1/propostas/{id}/documento`; só por código, ver limites)

Primeira impressão (código): documento A4 de qualidade (capa, sumário, seções, tabelas, KPIs, cronograma), HTML congelado e com hash.

Problemas
- **PUB-DOC-01** (alta) Cobertura: a captura gravou 404 em JSON. Refazer com id real antes de qualquer correção visual. Esforço P (refazer captura).
- **PUB-DOC-02** (média) `--ink-3:#8a94a6` sobre branco é 3,06:1 (2,85:1 sobre `--tint`), usada em legendas dos KPIs (8 pt), cabeçalhos de tabela (7 pt), escala do cronograma (6,5 pt) e cabeçalho/rodapé (7,5 pt). `documento-proposta.ts:337-340`. Correção: `#64748b` (4,76:1) ou `#5b6577`.
- **PUB-DOC-03** (média) A cor de marca `--acc` (padrão `#00ade8`, 2,46:1 sobre branco) é usada como texto no "eyebrow" da capa (8,5 pt) e no número de seção `.doc h2 .n`; a organização pode escolher qualquer `#rrggbb` sem teste de contraste (`documento-proposta.ts:411`). Correção: texto em `--ink`, `--acc` só em barras, ou cor de texto derivada com contraste mínimo.
- **PUB-DOC-04** (média) Corpo pequeno demais para tela: 6,5 a 8 pt (≈ 9 a 11 px) em escala, cabeçalhos e legendas. Piso de 9 pt (12 px).
- **PUB-DOC-05** (média, hipótese a verificar) No celular (iframe de ~343 px) o CSS tem `.cover dl` com 4 colunas `nowrap`, `.gantt` com coluna fixa de 58 mm, `.bar` com 52 mm + 14 mm e tabelas sem contêiner rolável: provável rolagem horizontal dentro do iframe. Não há `@media (max-width)` fora de impressão. Correção: bloco `@media screen and (max-width: 600px)` com uma coluna e `overflow-x:auto` nas tabelas.
- **PUB-DOC-06** (baixa) Na tela, a capa tem `min-height:250mm` e ocupa quase toda a primeira rolagem sem conteúdo. Correção: `min-height:60vh` em `@media screen`.
- **PUB-DOC-07** (baixa) Cronograma e barras só visuais: o texto dos meses/valores ajuda, mas o gantt não tem alternativa textual das fases e datas. P.

Atenção ao hash: qualquer mudança de CSS ou marcação muda o HTML e quebra o teste do hash fixado em `test/documento-proposta.test.ts:278` (`3d126e03...`); é preciso atualizar o valor. Propostas já emitidas guardam o HTML congelado e não mudam; só as novas.

Pergunta de produto: o bloco "Nome e cargo do representante legal / Data" no fim (assinatura em papel) combina com o aceite eletrônico da página? O cliente fica em dúvida se deve imprimir e assinar.

---

## 10. E-mails transacionais (16)

Lista: alerta-sonda, ciencia, ciencia-reenvio, codigo-ciencia, codigo-politicas, convite, encaminhamento-titular, homologacao, homologacao-lembrete, homologacao-respondida, pedido-aprovacao, proposta, protocolo-titular, redefinicao-senha, resumo-prazos, senha-definida.

Primeira impressão: família coerente e madura. Cartão claro de 600 px, `table role="presentation"`, botão `#0e1116`/branco (18,9:1), link de reserva em texto, versão `text` equivalente, "Quem pede / O que fazer / Até quando" na ordem certa, rodapé que diz por que a pessoa recebeu e a quem responder (e o `Reply-To` está ligado aos e-mails com pessoa).

Problemas
- **PUB-EML-01** (média) Rolagem horizontal em 375: 381 px em 6 e-mails (ciencia, ciencia-reenvio, codigo-ciencia, homologacao, homologacao-lembrete, pedido-aprovacao), 396 em proposta e 397 em convite. Causa provável: preenchimento lateral somado (12 + 32 px de cada lado deixa ~287 px de conteúdo), `white-space:nowrap;width:120px` no rótulo da tabela de fatos e valores mono sem quebra (e-mail, título). `email-layout.ts:96,118-122,127`. Correção: `@media (max-width:480px)` com padding 20 px (Gmail/Apple Mail suportam), `word-break:break-word` nos valores, rótulo empilhado sobre o valor em tela estreita. Esforço M.
- **PUB-EML-02** (média) Código de acesso em segundo plano: em `codigo-politicas`/`codigo-ciencia`/`redefinicao-senha` o código vem depois de uma tabela de fatos; o título é "Políticas de Metalúrgica Exemplo Ltda" (não diz "seu código") e "Quem pede: Metalúrgica Exemplo" é falso (quem pediu foi o próprio destinatário). Evidência: `email-codigo-politicas__publico__claro__375.png`. Correção: título "Seu código de acesso", código no topo, sem "Quem pede" nos e-mails de código. P.
- **PUB-EML-03** (média) `protocolo-titular`: protocolo e código de acompanhamento em parágrafo corrido, o código quebra no hífen em duas linhas (`K7QM-3XRP-9WTD-` / `H2FN`) e o endereço mostra o segredo quebrado em `acompa/nhar`. Evidência: `email-protocolo-titular__publico__claro__375.png`. Correção: usar `dados` (tabela mono, `white-space:nowrap`) para protocolo e código. P.
- **PUB-EML-04** (média) `resumo-prazos` não ordena por urgência nem destaca o vencido (vencido, hoje e daqui a 7 dias têm o mesmo peso e vêm por projeto). Correção: ordenar vencidos, hoje, próximos; prefixo "VENCIDO". M.
- **PUB-EML-05** (baixa) Título duplicado "Aprovação pedida: Política: Política de Segurança da Informação" (`email-pedido-aprovacao__publico__claro__1280.png`): o título do item já traz o prefixo "Política:" (`emails.ts:148`, `154`). Correção: tirar o tipo do título ou do dado. P.
- **PUB-EML-06** (baixa) Valores em mono negrito para título e papel (`pedido-aprovacao`): mono só para código e senha. `email-layout.ts:127`. P.
- **PUB-EML-07** (baixa) "Até quando: Sem data marcada: o pedido..." com dois-pontos seguidos. Texto em `emails.ts`. P.
- **PUB-EML-08** (média) O lembrete de homologação "não traz o link" por segurança; quem perdeu o e-mail original só pode responder e pedir outro. Pergunta de produto abaixo; sem regra de reenvio visível.
- **PUB-EML-09** (baixa) Texto de pré-visualização (`previa ?? titulo`) sem espaçadores: clientes de e-mail completam a prévia com o corpo ("Quem pede..."). Correção: acrescentar `&zwnj;&nbsp;` repetido. P.
- **PUB-EML-10** (baixa) Mock de design `docs/design/emails/resumo-prazos.txt` mostra "Assunto: undefined" (artefato do gerador; o envio real usa `avisos-prazo.ts:440`). P.
- **PUB-EML-11** (baixa) Ponto ciano do logotipo (2,46:1) é exceção de logotipo; manter, mas deixar o `.` como parte de imagem/`aria-hidden` não é necessário. Sem ação.

O que funciona: contraste de texto 4,5+ em todos (`#0f172a`, `#475569`), `lang`, `<title>` e `h1`, `color-scheme: light`, botões grandes (44+ px), assunto com contexto (quem pede + o quê), tom claro e "se você não pediu, ignore".

Perguntas de produto
- Aprovador por e-mail: o botão leva a `/?tela=meus-pedidos`, que exige login e senha ("Este e-mail não aprova nada sozinho", ótimo). O deep link sobrevive ao login? Quanto tempo vai do clique à decisão? (Telemetria: e-mail enviado, aberto, login concluído, decisão, tempo.)
- O titular recebe e-mail de "n.360 | ness." ou "Cliente via n.360": reconhece o remetente? O assunto cita a organização?
- A ciência por link pede ainda um código por e-mail: dois e-mails por funcionário.

---

## A. Transversais

- **PUB-TRA-01** (alta) Páginas públicas só escuras, sem escolha nem `prefers-color-scheme`; `?tema=claro` ignorado; `theme-color` fixo `#0e1116`. Quem recebe link por e-mail (titular, signatário, fornecedor, auditor) abre num tema que nunca escolheu, e o documento da proposta é uma folha branca dentro de página escura. Correção: `@media (prefers-color-scheme: light)` espelhando o bloco `[data-theme="light"]` de `publico.css:48` e `theme-color` dos dois temas; ou claro por padrão para externos. M. (Pergunta: o escuro para externos é decisão de marca?)
- **PUB-TRA-02** (média) Contorno dos campos abaixo de 3:1 (WCAG 1.4.11): `--border` dá 1,47:1 no escuro e 1,23:1 no claro sobre o fundo; o campo ainda tem fundo quase igual (`rgb(var(--wash)/.03)`). Visível em `pub-solicitacao__publico__claro__1280.png` (campos quase sem borda). `publico.css:121`, `homologacao.css:20`, OAuth l.62. Correção: `.pub-input{border-color:var(--text-dim)}` (7:1 no claro) ou borda de 3:1.
- **PUB-TRA-03** (média) Campos de formulário não marcam erro de forma consistente: proposta faz certo (`aria-invalid`, `aria-describedby`); solicitação e políticas não. Padronizar um auxiliar de erro em `publico.css`/JS comum.
- **PUB-TRA-04** (média) Telemetria zero nas públicas (CSP sem script de terceiros, sem eventos no servidor). Medir por link: aberto, etapa atingida, concluído, abandono, erro por tipo (inválido/expirado/429), tempo até a decisão. Pode ser só no servidor, sem cookies. M a G.
- **PUB-TRA-05** (baixa) `a{color:var(--accent-text)}` sublinhado ok; mas a cor de marca no texto continua sendo usada em `.sl-protocolo` e `.pp-opcao-ativa` (claro: `#006a8f`, 6,07:1, correto). Sem ação; registro de que o `#00ade8` como texto está restrito ao ponto do logotipo nas públicas e nos e-mails. No documento da proposta, não (PUB-DOC-03).
- **PUB-TRA-06** (baixa) Dependência de Google Fonts nas públicas, nos relatórios e no documento da proposta (requisição de terceiro a quem abre um link pessoal; `referrer: no-referrer` já ajuda). Considerar fontes próprias. Pergunta de produto/privacidade.
- Padrão bom a replicar: estado de página inteira (`pub-estado` com `h1` focável), recusa em dois passos, confirmação com lista de lacunas (homologação), token fora da barra, `fieldset/legend`.

---

## B. Top 15 (por impacto)

1. PUB-SOL-01 (alta) identificar controlador e encarregado na página do titular.
2. PUB-SOL-02 (alta) validar o link antes de mostrar o formulário do titular.
3. PUB-REL-01 (alta) datas de assinatura ambíguas nos relatórios RoPA/RIPD.
4. PUB-OAU-02 (alta) consentimento do agente ilegível.
5. PUB-AUD-01 (alta) resumo, filtro e âncoras na SoA do auditor.
6. PUB-TRA-01 (alta) tema claro/preferência do sistema nas públicas.
7. PUB-DOC-01 (alta) refazer a captura do documento da proposta.
8. PUB-PRO-01/02 (média) confirmação do aceite e comprovante ao signatário.
9. PUB-OAU-03 (média) becos sem saída após senha/código errados.
10. PUB-OAU-01 (média) rolagem horizontal em 375 no OAuth (um `box-sizing`).
11. PUB-EML-01 (média) rolagem horizontal em 8 e-mails.
12. PUB-EML-02 (média) código no topo e título correto nos e-mails de código.
13. PUB-TRA-02 (média) contorno dos campos abaixo de 3:1.
14. PUB-REL-02/03 (média) viewport e rótulos em português nos relatórios.
15. PUB-DOC-02/03 (média) contraste de `--ink-3` e de `--acc` como texto.

## C. Quick wins (< 1 h)

- `src/routes/oauth-autorizacao.ts:58` acrescentar `*{box-sizing:border-box}` no CSS inline (PUB-OAU-01).
- `src/routes/oauth-autorizacao.ts:172-186` `fieldset/legend` e `accent-color:#00ade8` nos rádios (PUB-OAU-04).
- `src/routes/ropa.ts:705-706` e `src/routes/platform.ts:260` trocar `toLocaleDateString()` por `dataBr(...)` (PUB-REL-01).
- `src/routes/ropa.ts:767` e `src/routes/platform.ts:240` acrescentar `<meta name="viewport" content="width=device-width, initial-scale=1">` (PUB-REL-02).
- `src/routes/ropa.ts:712` e RIPD: mapa de rótulos (ACTIVE, Medium) (PUB-REL-03).
- `frontend/public/auditor.js:84` `aria-label` no "Baixar"; `:123` `tabindex="0" role="region" aria-label` no contêiner da tabela (PUB-AUD-03/04).
- `frontend/public/politicas.js:182-208` desabilitar o botão durante o envio e tirar o `setTimeout` de 1,2 s (PUB-POL-01/02).
- `frontend/public/solicitacao.js:34-40` opção inicial "Escolha o tipo"; `:~150` mapear "Payload inválido" para texto útil (PUB-SOL-03/04).
- `frontend/public/publico.css:121` borda de campo com 3:1 (PUB-TRA-02).
- `src/services/email-layout.ts:127` `dados` sem mono em negrito para texto comum; `:96` tirar `width:120px` e `nowrap` do rótulo (PUB-EML-01/06).
- `src/services/emails.ts:148,154` tirar o prefixo duplicado "Política:" (PUB-EML-05).
- `docs/design/emails` (gerador): corrigir "Assunto: undefined" de `resumo-prazos` (PUB-EML-10).

Contagem por severidade (IDs deste relatório): ver o resumo devolvido.
