# Roteiro de aceite do n.360 em produção

Cerca de 90 minutos, logado em `https://n360.ness.com.br`, num **projeto de teste vazio** com os módulos n.iso e n.privacy
habilitados (e o n.ot, para a seção 11). Não use projeto de cliente. Atualizado em 06/11/2026: entram as fichas de RIPD e LIA, a mescla,
o CNPJ, os órgãos públicos, o portal do titular, o incidente completo e o n.ot.

Anote cada passo como OK ou FALHA. Para cada FALHA, registre a tela, o que você fez, o que esperava e o que aconteceu. Cada falha
vira um PR próprio.

Antes de começar:

- Confira a versão em produção. O `version` deve ser o SHA do último merge na `main` (`git log -1 origin/main`).

  ```
  curl -s https://n360.ness.com.br/health
  ```

- Ligue o segundo fator na sua conta (cartão de perfil, no rodapé da barra lateral). Sem ele, o passo 11.15 (exportar do n.ot) não funciona.
- Para a seção 11, uma segunda conta da equipe no mesmo projeto: o lote do n.ot não é aprovado por quem o criou.

## 1. Entrada (n.360)

| # | Faça | Esperado |
|---|---|---|
| 1.1 | Entre em `/` | Início com uma linha por módulo, cada uma com o nome e uma frase do que o módulo cobre. |
| 1.2 | Clique em "Abrir o n.iso" | Vai para `/iso`. No Painel, o cabeçalho mostra o seletor "n.iso / n.privacy" com o n.iso marcado. |
| 1.3 | No seletor, clique em "n.privacy" | Vai para `/privacy`, com o n.privacy marcado. |
| 1.4 | Abra qualquer outra tela do n.privacy | O seletor não aparece fora do Painel. A troca de módulo é pelo link do rodapé do menu. |
| 1.5 | No rodapé do menu, clique em "n.360" | Volta ao início. |

## 2. n.privacy: menu

| # | Faça | Esperado |
|---|---|---|
| 2.1 | Olhe o menu | Dashboard e Empresas; Cadastros (Áreas, Ativos, Titulares, Dados de titular, Parceiros, Pessoas); Mapeamento (Atividades, DPIA, LIA); Diagnóstico (Gaps, Riscos); Fornecedores (Fornecedores, Avaliações, Questionários); Documentos e Solicitações; Mais (Referência jurídica, Incidentes, Consentimentos, Cobertura da LGPD, Políticas, Evidências, Treinamento, Papéis e comitê, Importar programa); Assistente. |

## 3. n.privacy: cadastros

| # | Faça | Esperado |
|---|---|---|
| 3.1 | Titulares: crie "Colaborador" com uma descrição | O item aparece na lista, com a descrição. |
| 3.2 | Crie "colaborador" de novo | O sistema recusa e mostra que já existe "Colaborador". |
| 3.3 | Dados de titular: crie "Saúde" e marque "É um Dado Sensível?" | Aparece com o selo Sensível; o filtro "Sensíveis" a mostra. |
| 3.4 | Exclua "Saúde" e marque "Mostrar inativos" | Some da lista; volta com o filtro, com o selo Inativo e o botão Reativar. Reative. |
| 3.5 | Áreas: crie "RH" com uma descrição | Aparece com a descrição. Edite e inative. |
| 3.6 | Ativos: crie "ERP Exemplo" com uma descrição | Aparece na lista com Ativo, Descrição e Empresa. |
| 3.7 | Pessoas: crie "Responsável Exemplo", com um e-mail seu | Só pessoas aparecem aqui; organizações ficam em Parceiros e Fornecedores. |
| 3.8 | Parceiros: crie "Fornecedor Exemplo" | A organização aparece na lista. |
| 3.9 | Empresas: abra "Dados da empresa" e preencha à mão | Salva sem depender da consulta de CNPJ. Se a consulta falhar, a mensagem pede o preenchimento à mão e nada bloqueia. |
| 3.10 | Ainda em Empresas, digite um CNPJ com o último dígito trocado | O sistema recusa o CNPJ inválido. Com um CNPJ válido, a consulta (administrador da plataforma ou da consultoria) preenche razão social e endereço. |
| 3.11 | Pessoas → Mais → Padronizar nomes | Lista cada nome antes e depois. Se houver duplicata (o mesmo nome escrito de dois jeitos), "Mesclar" mostra a prévia e só une depois de confirmar; o duplicado fica inativo. |

## 4. n.privacy: fornecedores (TPRM)

| # | Faça | Esperado |
|---|---|---|
| 4.1 | Fornecedores: "Adicionar parte existente" com "Fornecedor Exemplo" | Entra na lista com "Falta: Tipo, Criticidade, Avaliação, DPA". |
| 4.2 | Abra o fornecedor, aba Criticidade: responda as 5 perguntas, uma delas em "Alto", e confirme | O nível é Alto e o tipo vira Crítico. A lista mostra Alto, e as pendências "Tipo" e "Criticidade" somem. |
| 4.3 | Aba Avaliações: registre uma avaliação aprovada, com validade daqui a 1 ano e uma observação | A situação fica Vigente. A observação aparece no histórico. |
| 4.4 | Aba Documentos: ligue como DPA um documento de Documentos (seção 6.3), publicado e com arquivo | A pendência "DPA" some e a linha do topo diz "Completo". Um documento sem arquivo não conta como DPA. |
| 4.5 | Aba Segurança: marque MFA e salve. Abra o n.iso, em Fornecedores | O mesmo fornecedor aparece com MFA marcado. |
| 4.6 | Avaliações (menu): abra a fila | O fornecedor aparece em "Em dia". Um fornecedor sem avaliação aparece em "Sem avaliação"; críticos primeiro. |
| 4.7 | n.360 > Conta e acessos > "Modelos de avaliação de fornecedor" (como administrador da consultoria): aba Crítico, mude o prazo e o texto de uma pergunta | Cada tipo tem o seu modelo; o grande provedor é um roteiro. O aviso "conteúdo padrão" some quando o modelo é editado. Como consultor, a tela só mostra. |
| 4.8 | n.privacy > Fornecedores > Questionários, aba Crítico | A pergunta editada no 4.7 aparece no bloco "Do modelo". Desmarque "Usar neste projeto" numa pergunta e crie uma pergunta "deste projeto" só para este tipo. |
| 4.9a | Na ficha de um fornecedor médio, registre uma avaliação com validade além de 24 meses; depois com a data sugerida. Em seguida, responda a criticidade com um item "Alto" | A primeira é recusada com o prazo máximo; a sugerida é aceita. Ao virar Crítico, a situação passa a "Reavaliar", com "o tipo mudou de Médio para Crítico", e o fornecedor aparece na fila em "Reavaliar: o tipo mudou". |
| 4.9b | Na ficha de um fornecedor crítico, registre uma avaliação "Aprovado" sem o link da evidência; depois com o link. Repita ao concluir um questionário respondido de um crítico | Sem o link, é recusada com "exige o link da evidência"; com o link, é aceita. "Reprovado" é aceito sem link. |
| 4.9c | Envie um questionário com o e-mail do fornecedor e link de 2 dias; no dia seguinte, confira o e-mail e o sino. Depois use "Prorrogar" (10 dias) e "Novo link" | O fornecedor recebe um lembrete sem o link, uma vez; a equipe vê "Questionário vence em 3 dias" no sino. Prorrogar muda a data; o link novo invalida o anterior e aparece uma vez para copiar. Questionário respondido aparece na fila em "Questionário respondido, aguardando conclusão". |
| 4.9 | Na ficha do fornecedor crítico, envie o questionário e abra o link | O fornecedor vê as perguntas do modelo crítico, sem a desmarcada e com a do projeto. Mudar o modelo depois não muda esse envio. |

## 5. n.privacy: atividades (RoPA)

| # | Faça | Esperado |
|---|---|---|
| 5.1 | Atividades: "Nova atividade" com a finalidade "Folha de pagamento", modo guiado | A primeira pergunta é o responsável. |
| 5.2 | Clique em "Não sei agora" | Vem a pergunta seguinte, sobre as áreas. |
| 5.3 | Responda as áreas (RH) e clique em "Continuar" | Avança para os titulares da Coleta. |
| 5.4 | Responda tudo até o fim | O guiado lista "Falta 1 resposta que você deixou para depois", com "Responder agora". |
| 5.5 | Clique em "Responder agora" e preencha o responsável | Termina com "Tudo respondido" e sugere gaps e riscos. |
| 5.6 | Na etapa Compartilhamento Externo, escolha "Fornecedor Exemplo" | Em Fornecedores, a coluna Atividades mostra 1, e a ficha lista a atividade com a origem "Compartilhamento externo". |
| 5.7 | Na etapa Eliminação, escolha um ativo diferente do Armazenamento | A Eliminação guarda os próprios ativos; o Armazenamento não muda. |
| 5.8 | Aba Agentes de Tratamento: "Adicionar órgão" (nome e obrigação legal) | O órgão entra na lista e nos destinatários da atividade. Remover pede confirmação. |
| 5.9 | Aba Base Jurídica: escolha uma base | A finalidade da atividade já vem preenchida na base escolhida. |
| 5.10 | Aba Teste de Impacto: responda as perguntas em sequência | Cada resposta grava sem travar a próxima. |
| 5.11 | Saia do guiado e percorra as 9 abas | Cada aba mostra o que foi respondido. Nenhuma tela dá erro. |
| 5.12 | Em Ações, clique em "Conferir/Aprovar" | Mostra o que falta ou abre o pedido de aprovação. |

## 6. n.privacy: diagnóstico, documentos e jurídico

| # | Faça | Esperado |
|---|---|---|
| 6.1 | Gaps: abra um gap e confira as abas Gap, Plano de Ação e Anexo | Edita e salva. A área e o "Em atraso" aparecem na lista. |
| 6.2 | Riscos: use os filtros Motivo, Área, Risco e Status; abra "Tratar Risco" | Três abas: Risco (leitura), Tratamento (campos obrigatórios, grava) e Risco residual com "Recalcular". |
| 6.3 | Documentos: crie um documento com tipo, status, vencimento e um PDF | Aparece com vencimento e arquivo; ver e baixar funcionam. Marque "Sem vencimento": a data some. |
| 6.4 | Mais → Referência jurídica | LGPD (art. 7 e art. 11 como "Bases legais"), ANPD e GDPR com as seis bases; a busca por "consentimento" acha. |
| 6.5 | Só como administrador da plataforma: "Validar mapeamentos propostos" | Mostra a contagem, pede confirmação e depois mostra "Validado por <seu e-mail> em <data>". Faça só se você é quem valida. |
| 6.6 | Consentimentos: registre um | O consentimento fica ligado à atividade. |
| 6.7 | Cobertura da LGPD e Dashboard | Abrem sem erro; a cobertura explica a regra (só o implementado cobre). |
| 6.8 | Cobertura da LGPD (ou da ANPD): abra um requisito que não vale para o cliente e use "Marcar como não aplicável" com uma justificativa; depois "Voltar a aplicar" | Com menos de 20 caracteres é recusado. Marcado, ele (e os itens dentro dele, com "Herdada de") vai para o cartão "Não aplicáveis" com a justificativa, o seu e-mail e a data, e sai do total da cobertura; o painel do encarregado mostra os mesmos números. Como cliente, os botões não aparecem. |

## 7. n.privacy: RIPD e LIA

| # | Faça | Esperado |
|---|---|---|
| 7.1 | DPIA: "Novo RIPD" e escolha "Folha de pagamento" | Abre a página do RIPD com as abas Dados, Teste de Impacto, Conformidade, Armazenamento e Logs, já com o que a atividade informa. |
| 7.2 | Responda uma pergunta de Conformidade e troque de aba | A resposta fica gravada. A pergunta das bases legais mostra as bases da atividade, só para leitura. |
| 7.3 | Aba Logs | Mostra os eventos do RIPD, sem o texto das respostas. |
| 7.4 | "Baixar Word" | Baixa o RIPD com "RASCUNHO" no cabeçalho enquanto não for aprovado. |
| 7.5 | Numa atividade com base "legítimo interesse", abra a LIA (menu LIA) | Abas Finalidade, Necessidade, Proporcionalidade, Conclusão e Logs, com as 23 perguntas do legado. |
| 7.6 | Responda uma pergunta e "Imprimir LIA" | Grava a resposta; o Word traz as perguntas com a resposta. |

## 8. n.privacy: Solicitações e portal do titular

| # | Faça | Esperado |
|---|---|---|
| 8.1 | Solicitações: registre um pedido | Recebe um protocolo PT-AAAA-NNNN, com Canal. O prazo aparece, ou "não calculado" se o parâmetro legal não estiver cadastrado. |
| 8.2 | Abra o pedido e registre uma tratativa ("Nova tratativa") | A tratativa entra no histórico do atendimento. |
| 8.3 | No pedido, "Identidade do titular": escolha "Presencial", uma observação, e "Registrar conferência" | Mostra o método e "Conferida por <você> em <data>". Uma observação com número de documento é recusada. |
| 8.4 | Noutro pedido, sem conferência, mude o status para Respondido e salve | Pergunta "Identidade não conferida. Responder mesmo assim?". Na lista, os pedidos abertos sem conferência têm o selo. |
| 8.5 | "Encaminhar" a "Responsável Exemplo" (com e-mail) com prazo e mensagem | O encaminhamento aparece com o prazo e "Aguardando"; vira uma tratativa. O e-mail ao ponto focal não traz nome, contato nem descrição do titular. |
| 8.6 | "Registrar retorno" com um texto; noutro encaminhamento, "Cancelar" | O retorno fica registrado; o cancelado pede confirmação e sai de "Aguardando". |
| 8.7 | "Link do portal" → "Gerar link" | Mostra o link do portal de solicitações. |
| 8.8 | Abra o link numa janela anônima e envie uma solicitação | A página devolve o protocolo. O pedido aparece em Solicitações com o canal Formulário. |
| 8.8a | Na confirmação, anote o protocolo e o código; abra "Acompanhar uma solicitação" e consulte. Abra também o link do e-mail do protocolo | A página mostra a situação (Recebida), o tipo, a data de abertura e o prazo, sem nome nem descrição. O link do e-mail já abre a consulta. Um código errado diz "Protocolo ou código não conferem". |
| 8.9 | "Gerar novo link" e tente o link antigo | O sistema avisa antes de trocar; o link antigo para de funcionar. Desative o portal no fim. |
| 8.10 | Filtre a lista por Tipo e "Exportar CSV" | A planilha abre no Excel em português, só com os pedidos do filtro: protocolo, tipo, canal, datas na hora de Brasília, prazo e status. Não leva nome, contato nem descrição do titular. |

## 9. Incidente (n.privacy, Mais → Incidentes)

| # | Faça | Esperado |
|---|---|---|
| 9.1 | "+ Registrar incidente" | Recebe um protocolo IN-AAAA-NNNN e o prazo da ANPD (ou "não calculado"). |
| 9.2 | Abra o incidente | Página com as abas Registro, Análise, Ações corretivas, Comunicação, Post mortem e Histórico, e os botões "Voltar aos incidentes" e "Baixar em Word". |
| 9.3 | Registro → "Editar registro": severidade, tipo, áreas, comprometimento e titulares × dados | Grava tudo de uma vez; o registro mostra os nomes. |
| 9.4 | Registro → "Anexar evidência" com um PDF | O anexo aparece e baixa. |
| 9.5 | Análise → "Registrar análise" | A análise aparece com o seu nome e a data; só você pode alterá-la. |
| 9.6 | Ações corretivas → "Nova ação" com tratamento Contenção | A ação aparece com o protocolo `IN-…-PA01`. |
| 9.7 | Comunicação: canal SEI, um nº de protocolo, "Registrei a comunicação à ANPD" | Pede confirmação. Depois mostra `IN-…-COM01`, a data, o canal e o protocolo. A comunicação não se desfaz. |
| 9.8 | Post mortem, antes de encerrar | A aba diz que o post mortem abre depois do encerramento. |
| 9.9 | Registro: avalie o risco ao titular como Baixo ("Salvar avaliação") e "Encerrar incidente" | Encerra (só a equipe da consultoria encerra). O registro deixa de ser editável. |
| 9.10 | Post mortem: responda 2 das 14 perguntas e "Salvar post mortem" | Grava sem reabrir o incidente. |
| 9.11 | Histórico | Mostra Registrado, Registro alterado, Evidência, Análise, Ação corretiva, Comunicação registrada, Risco ao titular avaliado, Encerrado e "Post mortem: 2 de 14 respondidas", sem texto livre. "Exportar CSV" baixa a planilha, com a hora de Brasília. |
| 9.12 | "Baixar em Word" | O Word traz todas as seções, sem "RASCUNHO" (o incidente está encerrado). |

## 10. n.iso

| # | Faça | Esperado |
|---|---|---|
| 10.1 | Painel do n.iso | Abre sem erro. |
| 10.2 | Controles: abra um controle e mude o status para Implementado | Grava. A cobertura muda. |
| 10.3 | SoA | Lista os controles com aplicabilidade. |
| 10.4 | Riscos: crie um risco | Aparece no mapa de risco. |
| 10.5 | Bancada (trilha) | Mostra os passos, e o passo atual tem uma ação. |
| 10.6 | Documentos → "Nova política": escolha um tema | Cria a política em rascunho com as seções do tema; gerar uma seção grava o texto no rascunho, nunca publica. O indicador de cobertura mostra os controles sem política. |
| 10.7 | Peça uma aprovação de um documento e aprove em Minhas aprovações | A aprovação fica registrada, com o hash. |

## 11. n.ot

Antes: em Projetos, habilite o n.ot no projeto de teste e, em Usuários, marque o n.ot nas contas (a caixa nunca vem marcada). Use duas contas
que editam o n.ot: a **A** (equipe) faz o cadastro e o levantamento; a **B** é a do **Gestor ARCiber** do projeto (comitê de governança) e decide. Uma
terceira conta de **técnico** (com acesso ao site) e uma de **cliente leitor** são opcionais (11.13 e 11.14). Vocabulário: o site está em **Implantação**
(etapas 1 Cadastrar, 2 Levantar, 3 Revisar, 4 Aprovar a base), em **Operação** ou em **Obra**.

### Implantar um site

| # | Quem | Faça | Esperado |
|---|---|---|---|
| 11.1 | A | No início do n.360, "Abrir no n.ot" na linha do projeto | O n.ot abre. O menu tem três grupos: **Operação** (Painel, Sites, Desvios, Assessment RO-CB.BR.01, Relatórios), **Implantação** e **Configuração** (Acessos de técnicos, Sondas, Agente de coleta, Integração ness.OS, Fornecedores de OT). Sem nenhum site em Operação, a tela inicial é a **Implantação**, com a lista de verificação do projeto (9 passos: o que falta, o que está feito e o agente como opcional) e os sites em implantação. Uma conta sem o n.ot não vê o botão. |
| 11.2 | A | Em Sites, "+ Novo site" (ou "Cadastrar o primeiro site") | O site abre em **Implantação · 1. Cadastrar**. A régua do cartão "Para avançar" mostra "1. Cadastrar" em destaque (as quatro etapas: 1. Cadastrar, 2. Levantar, 3. Revisar, 4. Aprovar a base) e o cartão lista o que falta (as zonas dos níveis Purdue 2, 3 e 4). As abas das etapas seguintes aparecem como "(ainda não)". |
| 11.3 | A | Na etapa 1, "+ Nova zona", uma zona de cada nível Purdue 2, 3 e 4 | As zonas aparecem na lista e o site passa para **2. Levantar**. |
| 11.4 | A | Na etapa 2, "Novo levantamento" (entrevista ou visita); responda uma pergunta do roteiro e registre um ativo ("Registrar achado") | O ativo é um achado em rascunho; nada entra no inventário. Não existe "Novo ativo" nem "Editar" que grave direto. Um achado recusado volta como rascunho com o motivo e o botão "Corrigir e enviar de novo". |
| 11.5 | A | Na etapa 3 (**3. Revisar**), marque os achados e "Enviar para aprovação (N)" | Nasce um lote em revisão; o cartão diz "Aguardando o Gestor decidir o lote" (o servidor lista "Há N lote(s) de aprovação em revisão" no que falta). Quem criou o lote não consegue aprová-lo. |
| 11.6 | B | Abra o lote ("Abrir o lote"): "Aprovar lote"; para testar a recusa, "Recusar" um item com motivo (só aquele item) ou "Rejeitar" o lote inteiro com motivo (nenhum item entra) | O ativo entra no inventário. Item recusado ou lote rejeitado: o achado volta ao rascunho da equipe, com o motivo à vista. O site chega a **4. Aprovar a base**; o cartão diz "Tudo aprovado: peça a aprovação da base". |
| 11.7 | A | "Pedir aprovação da base" (o Gestor também a vê) | O cartão diz "Aguardando o Gestor aprovar a base". Quem pediu não vê "Aprovar a base" (se o Gestor pediu, outra pessoa aprova). Sem ativo no site, o pedido é recusado (a base exige ao menos um ativo). |
| 11.8 | B | "Aprovar a base": a janela pede a confirmação "Confirmo que este inventário representa o site." (sem caixa de seleção; basta confirmar). Para testar a devolução, antes use "Devolver" com um motivo | Devolvida a base, o cartão mostra "Base devolvida em dd/mm/aaaa: <motivo>". A base aprovada abre o site em **Operação**, na aba **Desvios**. Só o Gestor ARCiber aprova ou devolve. |

### Operar o site

| # | Quem | Faça | Esperado |
|---|---|---|---|
| 11.9 | A | No site em Operação, percorra as abas **Desvios**, **Saúde da coleta**, **Inventário**, **Mudanças**, **Revalidação** | Cinco abas, Desvios primeiro. O Inventário e os fluxos só se leem: não há "Registrar ativo" nem edição direta; cada ativo e fluxo tem "Propor alteração" e "Propor remoção", que viram achado na aba Mudanças. A aba Revalidação mostra "Revalidar até dd/mm/aaaa" (ou, sem prazo, "Sem prazo de revalidação. O site ainda não tem ativos cadastrados" / "Sem prazo de revalidação: nenhum ativo do ARCiber foi verificado ainda") e a lista de ativos do ARCiber a vencer em 60 dias. A Saúde da coleta é de quem vê as sondas; o técnico lê "Sua função não vê a saúde da coleta". |
| 11.10 | A | No Inventário (ou na Implantação, em "4. Aprovar a base"), em um ativo, "Propor alteração" (mude um campo e dê a evidência) e, em outro, "Propor remoção" (evidência); em Mudanças, confira os dois achados e envie para aprovação. "Registrar mudança" reaproveita a visita aberta e vazia do site | A mudança aparece em **Abertas**. A conta B a decide; ao aprovar, passa a **Concluídas**. Uma mudança recusada fica em "Recusadas nos últimos 7 dias" e sai da lista depois disso. Os achados aparecem como "Alteração de <ativo>" e "Remoção de <ativo>", nunca como "Novo no inventário". Remover um ativo que ainda tem fluxo ativo é recusado. |
| 11.11 | B | Em Sites, abra o site e use "Abrir obra" (fim e justificativa, até 90 dias) | O site passa para **Obra**; "Renovar obra" vale uma vez. A zona só muda na Implantação e na Obra. Ao aprovar a base de novo, a obra fecha. |
| 11.12 | A | Painel: use o botão "Abrir" de um item da lista de pendências que envolve um só site | O endereço leva `?ot=site&site=<id>&aba=<aba>` e a página recarregada mantém a aba. O sino de um aviso de obra ou de aceite abre o site ou o desvio certo. |
| 11.13 | Técnico | Entre com a conta do técnico | O Painel mostra "Meu trabalho" (achados dele em rascunho e lote dele recusado nos últimos 7 dias), só dos sites dele. O técnico cria levantamento e lote, mas não aprova, não vê Configuração e não pede a base. |
| 11.14 | Leitor | Entre com a conta do cliente leitor | O menu mostra só Painel, Assessment e Relatórios; o resto do endereço volta ao Painel e a API responde 403. |
| 11.15 | A | Relatórios: "Exportar CSV" com uma justificativa | Conta sem o segundo fator: a tela avisa antes de pedir a justificativa e leva ao perfil. Com o autenticador ativo, pede a justificativa e o código; com ele, baixa a planilha. |
| 11.16 | A | Configuração > Sondas: "Nova sonda" | A credencial aparece uma vez só; a sonda fica na lista com a saúde da coleta. Revogue-a no fim. |

## Resultado

O aceite passa quando todos os passos estão OK. Guarde o roteiro marcado fora do repositório se ele tiver nome de pessoa real.
