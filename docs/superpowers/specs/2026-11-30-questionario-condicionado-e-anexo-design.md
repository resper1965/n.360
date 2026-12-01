# Questionário do fornecedor: pergunta condicionada, formas de resposta e anexo

Data: 30/11/2026. Situação: **desenho aprovado e tabela das perguntas (seção 9) conferida pelo dono em 30/11/2026**; nada construído.
Plano: `docs/superpowers/plans/2026-11-30-questionario-condicionado-e-anexo.md`.
Base: a planilha "Avaliação de Fornecedores - Sugestão" (aba Questionário, 171 linhas) e a spec
`2026-11-09-ciclo-avaliacao-fornecedor-design.md` (modelos da consultoria, migration 0106).

## Problema

- O modelo padrão tem 12 perguntas (`PERGUNTAS_PADRAO`, `src/services/fornecedor-modelos.ts`). A planilha tem 171, e só nove temas
  coincidem. Blocos inteiros não existem no sistema: configuração segura, anti-malware, vulnerabilidades, backup, treinamento,
  gestão de terceiros, desenvolvimento seguro, logs, consentimento e Privacy by Design.
- A pergunta tem só tema, texto, ordem e ativa. Todas aparecem sempre. Na planilha, 68 linhas só fazem sentido conforme a
  resposta de outra ("Se sim, forneça…", "Enviar a política", o bloco de dispositivos móveis).
- Toda resposta é sim, não, parcial ou não se aplica, com justificativa. A planilha pede documento em 30 linhas e texto em 14.
- O fornecedor não tem como anexar arquivo.

Medido em produção em 30/11/2026 (consulta só de leitura ao D1 `niso-db`): 2 organizações com modelo, 8 modelos e 82 perguntas,
todos de origem `padrao` e ativos; nenhum ajuste de projeto, nenhuma pergunta própria de projeto; 1 homologação, `respondida`.
Ninguém editou modelo ainda.

## Decisões do dono (30/11/2026)

1. **Escopo:** mecanismo e conteúdo. As perguntas da planilha viram o modelo padrão dos tipos pequeno, médio e crítico.
2. **Três formas de pergunta:** `escolha` (como hoje), `texto` e `documento`.
3. **Condição:** a filha "Se sim" abre com **sim ou parcial** na mãe; a filha "Se não" abre só com **não**. Não se aplica nunca abre.
4. **As 12 atuais:** ficam certificações, DPA e transferência internacional (não estão na planilha); as outras nove são desativadas.
5. **Anexo:** PDF, DOC, DOCX, PNG e JPG, até 10 MB cada, até 3 por pergunta.
6. **Abordagem:** a condição mora em colunas da própria pergunta (mãe e resposta que abre). Regra genérica em JSON e pergunta
   embutida na mãe foram descartadas.

## 1. Dados (migration 0123, também no `schema.sql`)

`fornecedor_modelo_perguntas` e `homologacao_perguntas` ganham, por `ALTER TABLE ADD COLUMN`:

| Coluna | Valor |
|---|---|
| `forma` | `TEXT NOT NULL DEFAULT 'escolha' CHECK (forma IN ('escolha', 'texto', 'documento'))` |
| `depende_de` | `TEXT`, id de outra pergunta da MESMA tabela; nulo = sem condição |
| `abre_com` | `TEXT CHECK (abre_com IS NULL OR abre_com IN ('positiva', 'negativa'))` |

`fornecedor_modelos` ganha `catalogo_versao INTEGER NOT NULL DEFAULT 1` (seção 8).

Tabela nova `homologacao_anexos`:

```sql
CREATE TABLE IF NOT EXISTS homologacao_anexos (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    homologacao_id TEXT NOT NULL REFERENCES homologacoes(id) ON DELETE CASCADE,
    pergunta_id TEXT NOT NULL,
    file_name TEXT NOT NULL,
    r2_key TEXT NOT NULL,
    file_hash TEXT NOT NULL,
    file_type TEXT NOT NULL CHECK (file_type IN ('pdf', 'doc', 'docx', 'png', 'jpg')),
    file_size INTEGER NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_homologacao_anexos ON homologacao_anexos(homologacao_id, pergunta_id);
```

Três gatilhos, no molde do `homologacao_imutavel` (o SQLite pede um por evento):

- `homologacao_anexo_so_aberta`: `BEFORE INSERT` recusa quando a homologação não está `aberta`.
- `homologacao_anexo_imutavel`: `BEFORE UPDATE` recusa sempre.
- `homologacao_anexo_fica`: `BEFORE DELETE` recusa quando a homologação foi enviada (`enviada_em` preenchido) ou está `respondida` ou `concluida`. Aberta e
  cancelada sem envio deixam apagar (o fornecedor remove; a manutenção purga).

`pergunta_id` não tem chave estrangeira: aponta para a pergunta CONGELADA em `perguntas_json`, que pode não existir mais no modelo.

## 2. Regras da pergunta (modelo e projeto)

Validadas no servidor, em `criarPerguntaModelo`/`atualizarPerguntaModelo` e em `criarPergunta`/`atualizarPergunta`:

- `depende_de` e `abre_com` andam juntos: os dois nulos ou os dois preenchidos (400).
- A mãe é do mesmo modelo (ou, na pergunta própria, do mesmo projeto), não é a própria pergunta e tem `forma = 'escolha'` (400).
- Cadeia é permitida (mãe que também é filha). Ciclo é recusado: o servidor sobe pela cadeia e recusa (400) se voltar à pergunta
  ou passar de 5 níveis.
- Mudar para `texto` ou `documento` a forma de uma pergunta que é mãe de outra: 409, com a contagem das filhas.
- Pergunta própria do projeto só depende de pergunta própria do mesmo projeto. Depender de pergunta do modelo fica fora.
- Mudar `forma`, `depende_de` ou `abre_com` no modelo torna a pergunta `origem = 'consultoria'`, como mudar o texto.

O roteiro do grande provedor (`grande_provedor`) não muda: é conferência da equipe, não questionário.

## 3. Envio: o que congela

`perguntasDoEnvio` devolve também `forma`, `depende_de` e `abre_com`, e `criarHomologacao` os grava em `perguntas_json`:

```json
{ "id": "…", "tema": "…", "texto": "…", "forma": "documento", "depende_de": "…", "abre_com": "positiva" }
```

- Pergunta congelada sem `forma` (envio anterior a esta mudança) é `escolha` sem condição. `lerCongelado` normaliza.
- **Filha sem a mãe no envio sai junto.** Vale para mãe inativa no modelo, desligada pelo ajuste do projeto ou filtrada (as
  perguntas de OT). A regra roda até estabilizar, por causa da cadeia.
- A ordem do envio é a ordem das perguntas; a filha vem depois da mãe (o catálogo já nasce assim, e o editor não reordena sozinho).

## 4. Visibilidade e respostas

Uma função pura, `visiveis(perguntas, respostas)`, em `src/services/homologacao.ts`:

- pergunta sem mãe é visível;
- pergunta com mãe é visível quando a mãe é visível E a resposta da mãe abre: `positiva` = `sim` ou `parcial`; `negativa` = `nao`.

Quem usa: `percentual`, `gravarRespostas`, `visaoDoFornecedor`, `lerHomologacao`. A página pública tem um espelho em
`frontend/public/homologacao.js`, conferido por teste contra a função do servidor (o padrão de `classe-controle.js`).

**Resposta por forma** (`respostas_json` continua `{ [perguntaId]: { resposta?, justificativa? } }`):

| Forma | Conta como respondida quando | Campos |
|---|---|---|
| `escolha` | `resposta` é sim, não, parcial ou não se aplica | `resposta` obrigatória; `justificativa` opcional |
| `texto` | `justificativa` não está em branco | só `justificativa` (a tela a rotula "Resposta") |
| `documento` | há ao menos um anexo da pergunta | `justificativa` opcional (a tela a rotula "Observação") |

- `respostasHomologacao` (`src/schemas/nucleo.ts`): `resposta` passa a opcional, `justificativa` sobe para 2000 caracteres e o
  teto de 100 respostas por gravação sobe para 300 (o modelo crítico tem 170 perguntas).
- `gravarRespostas` confere a forma de cada pergunta: `resposta` em pergunta de `texto` ou `documento`, ou a falta dela em
  `escolha`, é 400.
- **Percentual:** respondidas sobre VISÍVEIS. `percentual` passa a receber a contagem de anexos por pergunta;
  `listarHomologacoes` a busca numa consulta agrupada só, sem consulta por linha.
- **Ao enviar:** o servidor recalcula a visibilidade com as respostas finais, tira de `respostas_json` a resposta de pergunta
  escondida e apaga os anexos dela, no mesmo `db.batch` do UPDATE que fecha o envio; depois apaga os objetos do R2 (falha vai
  ao log `homologacao_anexo_orfao`, não derruba o envio).
- Enviar incompleto continua permitido; a página avisa quantas visíveis ficaram sem resposta, como hoje.
- Durante o rascunho, resposta e anexo de pergunta que ficou escondida são mantidos (o fornecedor pode voltar atrás na mãe).

## 5. Anexo do fornecedor

Serviço novo `src/services/homologacao-anexos.ts`. `tipoDoAnexo` e `MIME_ANEXO` (`src/services/ropa-abas/anexos.ts`) ganham
`png` (`89 50 4E 47`) e `jpg` (`FF D8 FF`; extensões `.jpg` e `.jpeg`) por um parâmetro de tipos aceitos, para os outros anexos
do sistema continuarem só com PDF e Word.

Rotas públicas novas em `src/routes/public-homologacao.ts`, atrás do mesmo limite por IP:

| Rota | Corpo | Resposta |
|---|---|---|
| `POST /api/v1/public/homologacao/anexar` | multipart: `token`, `pergunta_id`, `arquivo` | `{ ok, id, file_name, file_size }` |
| `POST /api/v1/public/homologacao/anexo/remover` | JSON: `token`, `anexo_id` | `{ ok }` |

- O token vai no corpo, nunca no caminho nem na query. Token inválido, vencido, enviado, cancelado ou de fornecedor inativo: o
  mesmo 404 das outras rotas (`homologacaoDoToken`).
- `pergunta_id` tem de ser pergunta deste envio e de forma `documento` (400). Anexo de outra homologação: o mesmo 404.
- Limites: 10 MB por arquivo, 3 por pergunta, 100 arquivos e 300 MB por homologação (400 com a mensagem do limite). O crítico
  tem 30 perguntas de documento, então o teto real dele é 90 arquivos.
- O tamanho é conferido no `Content-Length` antes de ler o corpo e de novo nos bytes lidos: o `bodyGuard` isenta multipart
  (`src/middleware/body-guard.ts`), então o teto é desta rota.
- Tipo conferido pelo conteúdo e pela extensão. Nome do arquivo cortado em 255 caracteres.
- Ordem de gravação: confere tudo, grava no R2 (`homologacoes/<project_id>/<homologacao_id>/<id>`), insere a linha; se o INSERT
  falhar (o gatilho, por exemplo, porque o envio fechou no meio), apaga o objeto.
- Não há download público. `/ver` devolve, por pergunta, só `anexos: [{ id, file_name, file_size }]`.
- Rascunho não vai à trilha. O envio grava `homologacao.enviada` com a contagem de anexos, sem nome de arquivo.

Lado da equipe, em `src/routes/homologacoes.ts` (faixa `privacy`, quem já lê a homologação):

- `GET /projects/:id/homologacoes/:hid` traz `anexos` por pergunta e `exibida: false` na pergunta que a condição escondeu.
- `GET /projects/:id/homologacoes/:hid/anexos/:anexoId` baixa: `Content-Disposition: attachment`, `nosniff`, `no-store`, nome
  codificado (o molde de `baixarAnexo`). Em `FORA_DO_AGENTE`, como os outros anexos. Trilha `homologacao.anexo_baixado` só com ids.

**Retenção** (`src/manutencao.ts`): apaga linha e objeto dos anexos de homologação `cancelada` (sem `enviada_em`) há mais de 30 dias e de
homologação `aberta` vencida há mais de 30 dias. Questionário enviado (`respondida`, `concluida`, ou `cancelada` depois do envio) guarda os anexos: são a evidência da avaliação.

Decisão do dono (01/12/2026): anexo de questionário enviado não é purgado, mesmo se cancelado depois.

**Exportação de portabilidade:** `homologacao_anexos` tem `project_id` e sai como as outras tabelas (chave, hash e tamanho); o
arquivo não vai, como já acontece com a evidência (`src/portabilidade.ts`).

**Limite conhecido:** não há antivírus. O arquivo vem da internet, de quem tem o link; só sai como download, nunca é aberto no
navegador nem processado pelo servidor. A ficha avisa a equipe disso ao lado dos anexos.

## 6. Telas

- **Modelos de avaliação de fornecedor** (`views/modelos-fornecedor.js`) e **Questionários** do projeto
  (`views/questionarios-fornecedor.js`): no formulário da pergunta, "Forma" (Escolha, Texto, Documento), "Depende de" (as
  perguntas de escolha do mesmo modelo, ou "Nenhuma") e "Abre com" (Resposta positiva: sim ou parcial; Resposta negativa: não).
  Na lista, a filha aparece recuada sob a mãe, com "Abre com sim ou parcial em: <início do texto da mãe>".
- **Questionários do projeto:** desligar uma mãe pede confirmação com o número de perguntas que saem junto.
- **Página do fornecedor** (`frontend/public/homologacao.*`): a filha aparece logo abaixo da mãe quando a resposta abre e some
  quando deixa de abrir (anúncio em `aria-live`); campo de texto na forma `texto`; na forma `documento`, a lista dos anexos com
  "Remover", o botão de escolher arquivo, os tipos e o tamanho aceitos escritos, e o erro do servidor ao lado do campo. O
  progresso conta as visíveis. Temas viram seções, na ordem do questionário.
- **Ficha da homologação** (`views/terceiros.js`): cada pergunta com a forma, a resposta e os anexos para baixar
  (`baixarArquivo`); a escondida aparece como "Não exibida: a condição não foi atendida".

## 7. Agente e permissões

- Nada muda em quem cria, prorroga, cancela e conclui a homologação.
- `niso_avaliar_fornecedor` (`ajustar_questionario`) segue ligando e desligando pergunta; não edita forma nem condição.
- O download do anexo e as duas rotas públicas ficam fora do agente (`caminhoSeguro` já recusa `/api/v1/public`).

## 8. Conteúdo: o catálogo da planilha

- `src/data/fornecedor-perguntas.ts`: as 167 perguntas da seção 9, cada uma com `chave` estável (`p001` a `p171`, o número da
  linha na planilha), `tema`, `texto`, `tipos` (B, M, C viram `pequeno`, `medio`, `critico`), `forma`, `depende_de` (a chave da
  mãe) e `abre_com`.
- Mais as três que ficam de `PERGUNTAS_PADRAO`: certificações, DPA e transferência internacional, nos três tipos, no fim.
- Resultado por tipo: pequeno 82, médio 144, crítico 170.
- Um teste confere o catálogo: toda mãe existe, é `escolha`, vem antes da filha e está em todo tipo em que a filha está; texto
  até 500 e tema até 80 caracteres.

**Semeio (`semearModelos`):** por modelo com `catalogo_versao < 2`, num `db.batch` só:

1. `INSERT OR IGNORE` das perguntas do catálogo do tipo, com id determinístico `fp-<hash(org:tipo:c2:chave)>` e `depende_de`
   calculado do mesmo jeito;
2. `UPDATE … SET ativa = 0` nas nove perguntas antigas repetidas (ids determinísticos de hoje, índices 1, 2, 3, 6, 7, 8, 10, 11
   e 12), só onde `origem = 'padrao'`;
3. `UPDATE fornecedor_modelos SET catalogo_versao = 2`.

Organização nova já nasce na versão 2, sem as nove. Como a desativação roda uma vez por modelo, a consultoria que religar uma
das nove não a perde na leitura seguinte. Questionário já enviado não muda: as perguntas dele estão congeladas.

O modelo segue marcado "a validar" (`aValidar`) enquanto tiver pergunta de origem `padrao`.

**Leituras do agente a conferir na tabela** (o texto da planilha não diz):

- Linha 13 (opt-out, "explique e envie evidência") virou `documento`, com a explicação na observação.
- Linha 43 ("Se sim, as normas… alinhadas à gestão de riscos") depende da 40, não da 42 que a antecede.
- Linha 44 (cópia da política de segurança) depende da 40.
- Linha 71 (MDM implantado) e linha 72 (BYOD) dependem da 64 (dispositivos móveis autorizados); a 75 depende da 71.
- Linha 90 ("Forneça evidências do processo definido") depende da 83 (processo de concessão de acessos).
- Linhas 12 e 13 (consentimento e opt-out) dependem da 11 (fundamento legal é o consentimento).
- Linhas 115, 117 e 118 (classificação, papéis e comunicação de incidentes) ficaram sem mãe.
- Linhas 141 a 145 (treinamento contínuo, integração, campanhas) ficaram sem mãe.
- Saíram: 6 (repetida da 5), 59 e 60 (repetidas da 106 e 107) e 135 (cabeçalho; o texto entrou nas linhas 136 a 140).

## 9. Tabela das perguntas

Texto cortado em 90 caracteres para caber; o catálogo leva o texto inteiro da planilha. "Mãe" é o número da linha.

| Linha | Tema | Tipos | Forma | Mãe | Abre com | Texto |
|---|---|---|---|---|---|---|
| 1 | LGPD | BMC | escolha |  |  | A empresa realizou a adequação à LGPD? |
| 2 | LGPD | MC | documento | 1 | sim ou parcial | Apresente evidência do mapeamento de dados |
| 3 | LGPD | BMC | escolha |  |  | A empresa possui uma política de proteção de dados pessoais? |
| 4 | LGPD | BMC | escolha |  |  | A empresa nomeou um Encarregado de proteção de dados pessoais (DPO)? Se sim, favor informa… |
| 5 | LGPD | BMC | escolha |  |  | A empresa possui canal de atendimento aos seus titulares de dados pessoais? Se sim, inform… |
| 7 | LGPD | MC | escolha |  |  | A empresa adota o Privacy By Design? |
| 8 | LGPD | MC | documento | 7 | sim ou parcial | Apresente evidência da aplicação da metodologia |
| 9 | LGPD | BMC | escolha |  |  | O serviço contratado envolve o tratamento de dados pessoais sensíveis? |
| 10 | LGPD | BMC | escolha |  |  | O serviço contratado envolve o tratamento de dados financeiros (dados bancários, informaçõ… |
| 11 | LGPD | BMC | escolha |  |  | Para o serviço contratado, o tratamento de dados tem como fundamento legal o "Consentimen… |
| 12 | LGPD | BMC | escolha | 11 | sim ou parcial | A empresa está apta a fazer a gestão de consentimento? |
| 13 | LGPD | BMC | documento | 11 | sim ou parcial | A empresa tem implementado o processo de opt-out (revogação do consentimento), explique e … |
| 14 | LGPD | BMC | escolha |  |  | A empresa tem implementado o processo de descarte dos dados não mais necessários (se aplic… |
| 15 | LGPD | BMC | escolha |  |  | A empresa possui uma política de Segurança da Informação? |
| 16 | LGPD | BMC | documento | 15 | sim ou parcial | Enviar a política, devidamente aprovada. |
| 17 | LGPD | BMC | texto |  |  | Quais medidas de segurança o fornecedor adota para proteger os dados pessoais tratados? |
| 18 | LGPD | MC | escolha |  |  | Os dados pessoais são armazenados em ambientes com medidas de segurança adequadas |
| 19 | LGPD | MC | escolha |  |  | A empresa realiza backup dos dados pessoais e tem um processo de recuperação em caso de pe… |
| 20 | LGPD | BMC | escolha |  |  | Há um processo de Gestão de Incidentes de Dados Pessoais, implementado na empresa? |
| 21 | LGPD | MC | documento | 20 | sim ou parcial | Enviar evidência do processo implementado |
| 22 | LGPD | BMC | escolha |  |  | A empresa passou por incidente envolvendo dados pessoais recentemente (últimos 12 meses)? |
| 23 | LGPD | BMC | documento | 22 | sim ou parcial | Envie o(s) relatório(s) do(s) incidente(s) |
| 24 | LGPD | BMC | escolha |  |  | A empresa possui uma Política de Retenção e Descarte de Dados? |
| 25 | LGPD | BMC | escolha |  |  | A empresa está apta a executar rotineiramente a eliminação dos dados, conforme prazos esta… |
| 26 | LGPD | BMC | escolha |  |  | A empresa subcontrata terceiros para realizar o tratamento de dados pessoais? |
| 27 | LGPD | BMC | escolha | 26 | sim ou parcial | A empresa avalia o subcontratado e firma contratos com este exigindo o cumprimento das nor… |
| 28 | LGPD | MC | escolha |  |  | A empresa realiza avaliações de risco regularmente para identificar potenciais vulnerabili… |
| 29 | LGPD | C | escolha | 28 | sim ou parcial | Para os riscos identificados, foi estabelecida a estratégia para tratá-los? |
| 30 | LGPD | BMC | escolha |  |  | A empresa oferece treinamento de conscientização sobre proteção de dados pessoais para tod… |
| 31 | LGPD | BMC | documento | 30 | sim ou parcial | Apresente evidência do material/treinamento aplicado. |
| 32 | LGPD | MC | escolha |  |  | A empresa tem conhecimento das condições de tratamento de dados pessoais determinadas pelo… |
| 33 | Governança & Normatização | BMC | escolha |  |  | Existe um departamento responsável por segurança da informação com papéis e responsabilida… |
| 34 | Governança & Normatização | MC | escolha |  |  | A empresa possui um processo de gestão de risco estabelecido e documentado? |
| 35 | Governança & Normatização | C | documento | 34 | sim ou parcial | Se sim, forneça as evidências que suportam o processo. Forneça documentos de suporte. (doc… |
| 36 | Governança & Normatização | C | escolha |  |  | Você realiza análises de risco regulares para identificar as ameaças e os requisitos de se… |
| 37 | Governança & Normatização | C | documento | 36 | sim ou parcial | Forneça uma cópia do seu relatório de análise de ameaças. Descreva brevemente o anexo forn… |
| 38 | Governança & Normatização | MC | escolha |  |  | Você tem um processo definido para mitigar os riscos identificados com base na análise e a… |
| 39 | Governança & Normatização | C | documento | 38 | sim ou parcial | Forneça uma cópia das estratégias de mitigação de risco que você implantou. Descreva breve… |
| 40 | Governança & Normatização | BMC | escolha |  |  | Existem diretrizes, normas técnicas e/ou administrativas, procedimentos e/ou instruções de… |
| 41 | Governança & Normatização | MC | escolha |  |  | Há processo de revisão das políticas de segurança da informação em intervalos planejados o… |
| 42 | Governança & Normatização | BMC | escolha |  |  | A política de segurança da informação inclui diretrizes de classificação de informações? |
| 43 | Governança & Normatização | MC | escolha | 40 | sim ou parcial | Se sim, as normas definidas e publicadas estão alinhadas ao processo de gestão de riscos d… |
| 44 | Governança & Normatização | BMC | documento | 40 | sim ou parcial | Forneça a cópia da Política de Segurança da Informação |
| 45 | Governança & Normatização | BMC | escolha |  |  | Antes do processo de disponibilização dos dispositivos, os usuários são obrigados a assina… |
| 46 | Proteção de Dados | BMC | escolha |  |  | Sua organização possui uma política formal de proteção de dados que cobre todos os aspecto… |
| 47 | Proteção de Dados | BMC | documento | 46 | sim ou parcial | Se sim, forneça a política de proteção de dados e os procedimentos de apoio. |
| 48 | Proteção de Dados | BMC | escolha |  |  | Os dados sensíveis são classificados e protegidos de acordo com sua criticidade e sensibil… |
| 49 | Proteção de Dados | BMC | escolha |  |  | Sua organização realiza criptografia de dados sensíveis em repouso e em trânsito? |
| 50 | Proteção de Dados | C | texto | 49 | sim ou parcial | Quais algoritmos de criptografia são utilizados para proteger os dados sensíveis em sua or… |
| 51 | Proteção de Dados | BMC | escolha |  |  | Existe um processo para garantir que os dados sejam removidos de forma segura quando não f… |
| 52 | Proteção de Dados | MC | escolha |  |  | Existe um processo para garantir que os dados não sejam compartilhados com terceiros sem o… |
| 53 | Configuração Segura | BMC | escolha |  |  | O escopo de estações, servidores e dispositivos móveis são inventariados e classificados p… |
| 54 | Configuração Segura | BMC | escolha |  |  | Os padrões de configuração de segurança para dispositivos estão devidamente documentados e… |
| 55 | Configuração Segura | BMC | escolha |  |  | Os padrões de configuração de segurança para dispositivos de usuários finais são revisados… |
| 56 | Configuração Segura | MC | escolha |  |  | Todos os serviços desnecessários/não utilizados são desinstalados ou desativados para disp… |
| 57 | Configuração Segura | C | escolha |  |  | Todos os serviços de acesso remoto e compartilhamento de arquivos são configurados para ex… |
| 58 | Configuração Segura | BMC | escolha |  |  | Os dispositivos de usuário final são configurados para bloquear as telas após 10 minutos d… |
| 61 | Configuração Segura | MC | escolha |  |  | Todos os logs do sistema operacional e da aplicação dos dispositivos de usuário final estã… |
| 62 | Configuração Segura | MC | escolha |  |  | Existem procedimentos definidos para identificar e corrigir sistemas sem antivírus pelo me… |
| 63 | Configuração Segura | MC | escolha |  |  | A lista de permissões de aplicativos, a lista de bloqueio de aplicativos ou a restrição da… |
| 64 | Configuração Segura | MC | escolha |  |  | Os usuários estão autorizados a utilizar dispositivos móveis dentro do seu ambiente? Se si… |
| 65 | Configuração Segura | MC | escolha | 64 | sim ou parcial | Os usuários podem visualizar dados usando dispositivos móveis? |
| 66 | Configuração Segura | MC | escolha | 64 | sim ou parcial | Os usuários podem processar dados usando dispositivos móveis? |
| 67 | Configuração Segura | MC | escolha | 64 | sim ou parcial | Os usuários podem excluir dados usando dispositivos móveis? |
| 68 | Configuração Segura | MC | escolha | 64 | sim ou parcial | Os usuários podem armazenar dados usando dispositivos móveis? |
| 69 | Configuração Segura | MC | escolha | 64 | sim ou parcial | Os usuários podem acessar e-mails corporativos usando dispositivos móveis? |
| 70 | Configuração Segura | MC | escolha | 64 | sim ou parcial | Os usuários podem se conectar a Sistemas usando dispositivos móveis? |
| 71 | Configuração Segura | MC | escolha | 64 | sim ou parcial | Existe solução de gerenciamento de dispositivos móveis implantado? |
| 72 | Configuração Segura | MC | escolha | 64 | sim ou parcial | A empresa permite a utilização de dispositivos móveis pessoais? Se sim, possui a política … |
| 73 | Configuração Segura | MC | documento | 72 | sim ou parcial | Enviar a política de BYOD |
| 74 | Configuração Segura | MC | escolha | 72 | sim ou parcial | Os dispositivos móveis BYOD (Bring Your Own Device) são gerenciados pela empresa utilizand… |
| 75 | Configuração Segura | C | escolha | 71 | sim ou parcial | O Gerenciamento de Dispositivos Móveis está sujeito a uma auditoria interna ou externa? |
| 76 | Configuração Segura | BMC | escolha |  |  | A instalação de software em equipamentos da empresa (workstations, dispositivos móveis) é … |
| 77 | Defesas de Malware | BMC | escolha |  |  | Existe uma solução de anti-malware implantado em todos os ativos compatíveis? Se sim |
| 78 | Defesas de Malware | MC | escolha | 77 | sim ou parcial | Há procedimentos e papéis definidos para gestão da solução? |
| 79 | Defesas de Malware | MC | escolha | 77 | sim ou parcial | A gestão é realizada de forma centralizada? |
| 80 | Defesas de Malware | BMC | escolha | 77 | sim ou parcial | A solução de anti-malware impõe o bloqueio de portas USB? |
| 81 | Defesas de Malware | BMC | escolha | 77 | sim ou parcial | Há rotinas configuradas para atualizações automáticas de vacinas (assinaturas)? |
| 82 | Defesas de Malware | MC | escolha | 77 | sim ou parcial | Alertas de atividade, como infecções não limpas e atividades suspeitas, são revisados e tr… |
| 83 | Gestão de Acessos | BMC | escolha |  |  | A empresa possui processo definido e formalizado para concessão, revogação e alteração de … |
| 84 | Gestão de Acessos | BMC | documento | 83 | sim ou parcial | Se sim, forneça a norma de gestão de acessos lógicos e os procedimentos de apoio. |
| 85 | Gestão de Acessos | BMC | escolha |  |  | Os acessos às informações e recursos de tecnologia são concedidos baseado na necessidade d… |
| 86 | Gestão de Acessos | BMC | escolha |  |  | É permitido a utilização de usuários genéricos (não nominais) |
| 87 | Gestão de Acessos | MC | escolha |  |  | São realizadas revisões periódicas dos privilégios de acesso dos colaboradores e prestadore… |
| 88 | Gestão de Acessos | MC | texto | 87 | sim ou parcial | Se sim, com qual frequência a revisão dos acessos é executada? |
| 89 | Gestão de Acessos | MC | texto |  |  | Com que frequência são revisados os acessos de usuários privilegiados? |
| 90 | Gestão de Acessos | C | documento | 83 | sim ou parcial | Forneça evidências do processo definido e exemplos do material de apoio. |
| 91 | Gestão de Acessos | BMC | escolha |  |  | A organização utiliza autenticação multifator (MFA) para acessar sistemas críticos ou dado… |
| 92 | Gestão de Acessos | BMC | escolha |  |  | Você impõe uma política de gerenciamento de senhas para acesso a todas as plataformas, apl… |
| 93 | Gestão de Acessos | BMC | texto | 92 | sim ou parcial | Se sim, descreva |
| 94 | Gestão de Acessos | MC | escolha |  |  | Você criptografa os arquivos de senha em todas as plataformas (aplicações e bancos de dado… |
| 95 | Gestão de Acessos | BMC | escolha |  |  | Você restringe o compartilhamento de senhas? |
| 96 | Gestão de Acessos | BMC | texto |  |  | Como sua organização gerencia o acesso remoto a sistemas críticos, incluindo o uso de VPNs… |
| 97 | Gestão de Acessos | BMC | escolha |  |  | Existe um processo documentado para a criação de senhas fortes e para garantir que elas se… |
| 98 | Gestão de Acessos | C | escolha |  |  | Existe um sistema de monitoramento de acessos para detectar comportamentos anômalos, como … |
| 99 | Gestão de Vulnerabilidades | BMC | escolha |  |  | A empresa realiza periodicamente testes e varreduras para detecção de vulnerabilidades (Ex… |
| 100 | Gestão de Vulnerabilidades | MC | documento | 99 | sim ou parcial | Se sim, forneça as evidências do último scan. |
| 101 | Gestão de Vulnerabilidades | MC | documento | 99 | sim ou parcial | Forneça evidências do processo definido (Política) e exemplos do material de apoio. |
| 102 | Gestão de Vulnerabilidades | BMC | escolha |  |  | Há processo de gestão de vulnerabilidades implantado? |
| 103 | Gestão de Vulnerabilidades | BMC | documento | 102 | sim ou parcial | Se sim, forneça uma cópia da política para classificação e tratamento |
| 104 | Gestão de Vulnerabilidades | BMC | escolha |  |  | A empresa dispõe de processos documentados e formalizados para Gestão de Patches? |
| 105 | Gestão de Vulnerabilidades | C | escolha |  |  | Todos os patches, pacotes de serviço e hotfixes são testados antes de serem implantados no… |
| 106 | Gestão de Vulnerabilidades | C | escolha |  |  | Todas as versões do sistema operacional dos dispositivos de usuário final que não recebem … |
| 107 | Gestão de Vulnerabilidades | C | texto | 106 | não | Se não, explique como esses dispositivos são protegidos, mitigados ou isolados para reduzi… |
| 108 | Gestão de Vulnerabilidades | C | escolha |  |  | São usados serviços de alerta de terceiros para manter os dispositivos de usuário final at… |
| 109 | Gestão de Vulnerabilidades | C | texto | 108 | sim ou parcial | Se sim, quais serviços são utilizados? |
| 110 | Gestão de Mudança e Incidentes | BMC | escolha |  |  | A empresa dispõe de processos documentados e formalizados a serem seguidos em caso de inci… |
| 111 | Gestão de Mudança e Incidentes | BMC | documento | 110 | sim ou parcial | Forneça a cópia da Norma de Gestão e Tratamento de Incidentes |
| 112 | Gestão de Mudança e Incidentes | BMC | documento | 110 | sim ou parcial | Forneça evidências do processo definido e exemplos do material de apoio |
| 113 | Gestão de Mudança e Incidentes | MC | escolha | 110 | sim ou parcial | O processo definido foi testado nos últimos 12 meses? |
| 114 | Gestão de Mudança e Incidentes | MC | documento | 113 | sim ou parcial | Forneça um exemplo do resultado do teste. |
| 115 | Gestão de Mudança e Incidentes | MC | escolha |  |  | Os incidentes são classificados com base na severidade |
| 116 | Gestão de Mudança e Incidentes | MC | texto | 115 | sim ou parcial | Forneça a descrição dos critérios para classificação dos incidentes |
| 117 | Gestão de Mudança e Incidentes | BMC | escolha |  |  | Há papéis e responsabilidades definidos no processo de gestão de incidentes? |
| 118 | Gestão de Mudança e Incidentes | MC | escolha |  |  | O processo definido contempla a comunicação interna e externa quando aplicado? |
| 119 | Gestão de Mudança e Incidentes | MC | escolha |  |  | Existem procedimentos em vigor para executar uma análise de causa raiz de incidentes? |
| 120 | Gestão de Mudança e Incidentes | MC | documento | 119 | sim ou parcial | Forneça um exemplo de relatório de análise de causa raiz de incidente. Descreva brevemente… |
| 121 | Gestão de Mudança e Incidentes | C | escolha |  |  | As lições aprendidas são incorporadas ao seu plano e procedimentos de resposta a incidente… |
| 122 | Gestão de Mudança e Incidentes | MC | escolha |  |  | A empresa possui processo documentado e formalizado que estabeleça um Programa de Controle… |
| 123 | Gestão de Mudança e Incidentes | MC | documento | 122 | sim ou parcial | Forneça evidências do processo definido e exemplos do material de apoio. |
| 124 | Backup e Recuperação de Dados | BMC | escolha |  |  | Sua organização possui uma política formal de backup e restauração de dados que cobre todo… |
| 125 | Backup e Recuperação de Dados | BMC | documento | 124 | sim ou parcial | Se sim, forneça uma cópia da política para backup e restauração de dados |
| 126 | Backup e Recuperação de Dados | BMC | escolha |  |  | Os backups são criptografados tanto em repouso quanto em trânsito? |
| 127 | Backup e Recuperação de Dados | BMC | escolha |  |  | Existe um processo formal para testar a restauração de dados de backups de forma periódica… |
| 128 | Backup e Recuperação de Dados | BMC | escolha |  |  | Existe um processo de verificação para confirmar a integridade dos dados armazenados nos b… |
| 129 | Backup e Recuperação de Dados | C | escolha |  |  | Sua organização possui um plano documentado de recuperação de desastres (DRP) e ele é test… |
| 130 | Backup e Recuperação de Dados | C | texto |  |  | Existe uma estratégia de backup em nuvem, local ou híbrida? Como são protegidos os dados e… |
| 131 | Conscientização de Segurança e Treinamento de Competência | BMC | escolha |  |  | A empresa possui um programa de treinamento e conscientização em segurança da informação e… |
| 132 | Conscientização de Segurança e Treinamento de Competência | BMC | documento | 131 | sim ou parcial | Forneça o material do último treinamento |
| 133 | Conscientização de Segurança e Treinamento de Competência | BMC | texto | 131 | sim ou parcial | Descreva brevemente o processo e método utilizado |
| 134 | Conscientização de Segurança e Treinamento de Competência | BMC | texto | 131 | sim ou parcial | Com que frequência o treinamento de segurança é oferecido aos funcionários (anualmente, se… |
| 136 | Conscientização de Segurança e Treinamento de Competência | BMC | escolha | 131 | sim ou parcial | O programa de treinamento cobre senhas seguras? Descreva na justificativa. |
| 137 | Conscientização de Segurança e Treinamento de Competência | BMC | escolha | 131 | sim ou parcial | O programa de treinamento cobre phishing? Descreva na justificativa. |
| 138 | Conscientização de Segurança e Treinamento de Competência | BMC | escolha | 131 | sim ou parcial | O programa de treinamento cobre engenharia social? Descreva na justificativa. |
| 139 | Conscientização de Segurança e Treinamento de Competência | BMC | escolha | 131 | sim ou parcial | O programa de treinamento cobre proteção de dados? Descreva na justificativa. |
| 140 | Conscientização de Segurança e Treinamento de Competência | BMC | escolha | 131 | sim ou parcial | O programa de treinamento cobre práticas de segurança cibernética? Descreva na justificati… |
| 141 | Conscientização de Segurança e Treinamento de Competência | MC | escolha |  |  | Os funcionários recebem treinamento contínuo ou atualizações quando novas ameaças ou mudan… |
| 142 | Conscientização de Segurança e Treinamento de Competência | BMC | escolha |  |  | Os novos funcionários recebem treinamento de segurança como parte do processo de integraçã… |
| 143 | Conscientização de Segurança e Treinamento de Competência | MC | escolha |  |  | Existe um processo para reforçar a conscientização sobre segurança de maneira contínua, co… |
| 144 | Conscientização de Segurança e Treinamento de Competência | MC | escolha |  |  | Sua organização oferece treinamento específico sobre segurança para equipes técnicas (como… |
| 145 | Conscientização de Segurança e Treinamento de Competência | BMC | escolha |  |  | O treinamento inclui informações sobre como os funcionários devem agir em caso de incident… |
| 146 | Gestão de Terceiros | BMC | escolha |  |  | A empresa possui uma política/programa documentada de gerenciamento de riscos relacionados… |
| 147 | Gestão de Terceiros | MC | escolha | 146 | sim ou parcial | A norma contempla a classificação do fornecedor quanto a criticidade |
| 148 | Gestão de Terceiros | BMC | documento | 146 | sim ou parcial | Forneça uma cópia da sua Política de Gerenciamento de Risco de Terceiros |
| 149 | Gestão de Terceiros | BMC | escolha |  |  | A empresa utiliza subcontratados que têm acesso aos dados confidenciais dos clientes ou ao… |
| 150 | Gestão de Terceiros | MC | escolha |  |  | Existem acordos de confidencialidade ou não divulgação (NDA) em vigor com seus terceiros? |
| 151 | Gestão de Terceiros | MC | documento | 150 | sim ou parcial | Forneça uma cópia do seu acordo de confidencialidade (NDA) |
| 152 | Gestão de Terceiros | MC | texto | 150 | sim ou parcial | Descreva brevemente o conteúdo do anexo fornecido |
| 153 | Gestão de Terceiros | C | escolha | 149 | sim ou parcial | O processo de revisão de subcontratados inclui a avaliação da criticidade desses parceiros… |
| 154 | Gestão de Terceiros | C | escolha | 149 | sim ou parcial | A empresa possui processo formal para revisar o desempenho dos subcontratados em relação a… |
| 155 | Gestão de Terceiros | C | escolha |  |  | Os contratos com terceiros incluem todos os requisitos de segurança cibernética, conforme … |
| 156 | Gestão de Terceiros | C | escolha |  |  | Existe um processo formal de revisão de segurança e conformidade de todos os terceiros, re… |
| 157 | Gestão de Terceiros | C | documento | 156 | sim ou parcial | Forneça uma cópia do processo |
| 158 | Segurança de Software de Aplicativos | MC | escolha |  |  | A empresa possui uma política formal para segurança no desenvolvimento de software e aplic… |
| 159 | Segurança de Software de Aplicativos | MC | documento | 158 | sim ou parcial | Forneça uma cópia da sua política de segurança no desenvolvimento de softwares |
| 160 | Segurança de Software de Aplicativos | MC | escolha |  |  | Os fornecedores de software seguem práticas seguras de desenvolvimento, como a implementaç… |
| 161 | Segurança de Software de Aplicativos | MC | escolha |  |  | Os fornecedores de software realizam uma análise de segurança de código-fonte (como anális… |
| 162 | Segurança de Software de Aplicativos | MC | escolha |  |  | No processo de contratação de softwares, é realizada uma avaliação formal da segurança da … |
| 163 | Segurança de Software de Aplicativos | MC | escolha |  |  | A aprovação de segurança é necessária antes de implementar aplicativos freeware ou sharewa… |
| 164 | Gestão de Logs | BMC | escolha |  |  | A empresa possui uma política documentada para a gestão de logs que abrange a coleta, arma… |
| 165 | Gestão de Logs | BMC | documento | 164 | sim ou parcial | Forneça uma cópia da sua política de gestão de logs |
| 166 | Gestão de Logs | MC | escolha |  |  | Os logs de eventos críticos de segurança são centralizados e armazenados em um repositório… |
| 167 | Gestão de Logs | MC | escolha |  |  | Há um processo de retenção de logs que garante que os logs sejam armazenados por um períod… |
| 168 | Gestão de Logs | MC | texto | 167 | sim ou parcial | Qual o período utilizado para retenção de logs |
| 169 | Gestão de Logs | C | escolha |  |  | Você possui uma solução de gerenciamento de logs (SIEM, por exemplo) que integra, correlac… |
| 170 | Gestão de Logs | C | escolha |  |  | É realizada a auditoria periódica dos logs de segurança para garantir que todos os sistema… |
| 171 | Gestão de Logs | C | escolha |  |  | Os logs de eventos de segurança são gerados automaticamente para todas as atividades críti… |

## 10. Fatias (um PR cada)

1. **Condição.** Migration 0123 inteira (as colunas das três fatias e a tabela de anexos, para haver uma migration só), regras da
   seção 2, o que congela, `visiveis`, percentual sobre visíveis, página do fornecedor e editor com "Depende de" e "Abre com".
2. **Formas e anexo.** `texto` e `documento`, o serviço e as rotas de anexo, o download da equipe, a retenção e a ficha.
3. **Conteúdo.** O catálogo, o semeio da versão 2 e a desativação das nove.

Ordem de publicação: migration aplicada antes do merge da fatia 1 (`npm run db:backup` antes), como manda o `migrations/README.md`.

## 11. Testes

D1 real do `cloudflare:test`, sem dublê de banco.

- **Condição:** `visiveis` com cadeia de três níveis, mãe em não se aplica, filha negativa; ciclo e mãe de outra forma recusados;
  filha sai do envio quando a mãe está inativa ou desligada no projeto; percentual sobre visíveis; envio descarta resposta de
  escondida; envio antigo (array, sem `forma`) lido como antes.
- **Espelho:** a função da página pública dá o mesmo resultado da do servidor para os mesmos casos.
- **Anexo:** tipo pelo conteúdo (executável renomeado para `.pdf` recusado), os quatro limites, pergunta de outra forma, anexo de
  outra homologação (404), INSERT e DELETE recusados pelo gatilho depois do envio, objeto apagado quando o INSERT falha, download
  só para quem lê a homologação e 403 ao agente, purga da cancelada e da vencida, anexo da concluída preservado.
- **Conteúdo:** o teste do catálogo (seção 8); semeio da versão 2 idempotente; as nove desativadas só onde eram `padrao`; a
  religada não é desativada de novo; contagem por tipo 82, 144 e 170.
- **Tela:** jsdom do editor e da página do fornecedor (filha aparece e some; progresso); um E2E do fornecedor respondendo uma mãe,
  anexando e enviando.
- **Contratos existentes:** `test/modulos-produto.test.ts` (rota nova com faixa), `test/schema-contract.test.ts`, a lista
  `FORA_DO_AGENTE`.

## 12. Fora

- A regra de criticidade: a planilha soma pontos, o sistema usa a pior resposta. É outra decisão.
- Importação de perguntas por planilha.
- Pergunta própria do projeto dependendo de pergunta do modelo.
- Condição sobre resposta de texto ou sobre mais de uma pergunta.
- Antivírus nos anexos e pré-visualização de arquivo.
- Exclusão de projeto: se um dia existir, precisa limpar o prefixo `homologacoes/<project_id>/` do R2 e de exceção no gatilho
  de DELETE dos anexos.
