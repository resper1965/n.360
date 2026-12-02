# Editor do questionário de fornecedor: ler, editar e ver como o fornecedor

Data: 02/12/2026. Situação: proposta, a aprovar pelo dono.
Telas: "Modelos de avaliação de fornecedor" (Conta e acessos, `frontend/src/views/modelos-fornecedor.js`) e "Fornecedores > Questionários"
do n.privacy (`frontend/src/views/questionarios-fornecedor.js`).
Antecede: `2026-11-30-questionario-condicionado-e-anexo-design.md` (condição, forma, anexo e o catálogo da planilha, já em produção).

## Problema

As duas telas mostram o questionário como uma tabela em que tudo é campo de edição (ordem, tema, pergunta, forma, "Depende de",
"Abre com", "Ativa"), com um "Salvar" por linha. Com o catálogo da planilha, o modelo crítico tem 179 linhas (167 ativas e 12 desativadas).
Olhando como a pessoa da consultoria que vai revisar o questionário:

1. A pergunta não se lê: o campo corta o texto ("A empresa…"); é preciso clicar linha a linha.
2. Mais de mil campos abertos ao mesmo tempo; mudança sem querer e mudança perdida ao trocar de aba sem salvar.
3. A condição está em jargão ("Depende de", "Abre com"); "Abre com" aparece até sem mãe; a filha não fica sob a mãe.
4. A ordem é um número digitado (10, 20, 30).
5. Sem busca, sem filtro e sem tema visível como recorte; lista corrida.
6. Não há como ver o que o fornecedor vai ver antes de enviar.
7. Topo com um parágrafo de instrução, um aviso amarelo vago e "Padrão, a validar" repetido em toda linha; "Nova pergunta" no fim da página.

## Decisões do dono (02/12/2026)

- As duas telas, com o mesmo componente.
- Edição numa janela por pergunta (o `openModal` do sistema).
- A pré-visualização "Ver como o fornecedor" entra nesta spec.

## 1. A lista (as duas telas)

Usa `montarLista` (`frontend/src/lista.js`), como toda lista do sistema: busca sem acento, filtros, contagem "N de M", 25 por vez.

- **Linha = pergunta, na ordem do questionário.** Colunas: Tema, Pergunta (texto inteiro, quebra de linha permitida), Resposta (a forma por
  extenso: "Sim, não, parcial ou não se aplica", "Resposta escrita", "Anexo"), Situação e, para quem edita, o botão "Editar".
- **Condição na própria linha.** A filha leva recuo pelo nível (classe por nível, sem `style=`; até `MAX_NIVEIS`) e, abaixo do texto, a frase
  "Aparece quando a resposta a «mãe, curta» for sim ou parcial" (ou "for não"). Sem mãe, nada (some o "Abre com" sem efeito).
- **Situação**, por `renderStatusBadge`: "Ativa", "Desativada" e, no modelo, "Não revisada" (origem `padrao`) ou nada (revisada). No projeto,
  a pergunta do modelo mostra "Do modelo" e, desligada no projeto, "Fora deste projeto"; a própria do projeto mostra "Do projeto".
- **Filtros**: Tema (os temas da lista), Resposta (as três formas), Situação (ativas, desativadas, não revisadas; no projeto: do modelo,
  do projeto, fora deste projeto) e "Só condicionais". O padrão ao abrir é "ativas" (no projeto, "usadas neste projeto"); as outras ficam a um
  filtro.
- **Topo**, acima da lista, numa linha: a contagem ("167 ativas · 12 desativadas · 68 condicionais · 30 pedem anexo"; números da lista que o
  servidor devolveu), "Nova pergunta" (só quem edita) e "Ver como o fornecedor". "Ver como o fornecedor" é o único `.btn-primary` da tela.
- **Aviso**: o amarelo genérico vira "N perguntas ainda não revisadas" com um link que aplica o filtro "Não revisadas" (só no modelo, só com
  N maior que zero).
- **Validade da avaliação** (modelo): bloco próprio, acima da lista, com rótulo, campo de meses e "Salvar prazo" (o comportamento de hoje).
- **Texto de instrução**: uma frase curta abaixo do título ("O fornecedor de cada tipo recebe este questionário. Cada projeto herda o modelo
  e pode desligar perguntas ou acrescentar as próprias.") e o resto vai para a janela de edição, onde ele importa.
- **Quem não edita** (consultor no modelo; cliente no projeto) vê a mesma lista sem "Editar" nem "Nova pergunta".

## 2. A janela de edição

`openModal`, com "Fechar", foco preso e pergunta antes de descartar mudança (o comportamento do `openModal`). Campos, todos rotulados:

| Campo | Controle | Regra |
|---|---|---|
| Tema | texto, até 80 | obrigatório |
| Pergunta | área de texto, até 500, com contagem | obrigatória |
| Resposta | três opções em rádio: "Sim, não, parcial ou não se aplica", "Resposta escrita", "Anexo" | mãe com filhas só pode ser "Sim, não…": as outras duas ficam desabilitadas, com o motivo escrito |
| Quando mostrar | rádio "Sempre" ou "Só quando a resposta a [pergunta] for [sim ou parcial / não]" | a lista de mães só traz perguntas de escolha, nunca a própria nem uma descendente dela; no projeto, a pergunta própria só tem por mãe outra própria do mesmo tipo (a regra de hoje) |
| Posição | "No início" ou "Depois de [pergunta]" | grava pela rota `mover` (seção 3) |
| Ativa | caixa "Usar no questionário" | desligar uma mãe pede confirmação com a contagem das descendentes (`descendentes`, já existe) |

- Um "Salvar" só, que grava os campos pela rota de hoje (`PUT .../perguntas/:id`) e, se a posição mudou, chama `mover`. Erro do servidor
  (400 de condição, 409 de mãe) aparece dentro da janela, junto do campo, e a janela fica aberta.
- "Nova pergunta" abre a mesma janela vazia (Posição padrão: no fim).
- **No projeto**, a pergunta do modelo não abre a janela: a linha tem só "Usar neste projeto"/"Tirar deste projeto" (o `PUT
  .../perguntas/modelo/:id` de hoje, com a confirmação das descendentes). A janela vale para a pergunta própria do projeto.

## 3. Ordem pelo servidor

Rota nova em cada tela, que renumera todas as perguntas do conjunto numa transação, de 10 em 10, com a pergunta movida depois de `depois_de`
(ou no início, com `depois_de: null`):

- `POST /api/v1/fornecedor-modelos/:tipo/perguntas/:perguntaId/mover` — conjunto: as perguntas do modelo daquele tipo, da organização
  (`exigirOrg`). Quem grava hoje o modelo (`consultoria_admin` da própria e `platform_admin` por `X-Org-Id`). Fora do agente (o router já é).
- `POST /api/v1/projects/:projectId/homologacoes/perguntas/:perguntaId/mover` — conjunto: as perguntas PRÓPRIAS do projeto. Só a equipe
  (`ehEquipeNess`, como as outras escritas de pergunta). Entra em `FORA_DO_AGENTE` (o agente já ajusta a ordem pela `editar_pergunta_homologacao`).
- Corpo `{ depois_de: string | null }` por esquema estrito; `depois_de` precisa ser do mesmo conjunto (senão 400); pergunta de outra
  organização ou projeto é 404. A renumeração lê o conjunto e grava num `db.batch`, `UPDATE ... WHERE id = ? AND modelo_id = ?` (ou
  `project_id = ?`). Trilha: `fornecedor_modelo.pergunta` / `homologacao.pergunta` só com o id movido e o `depois_de`.
- Renumerar não muda `origem` (mover não é editar o conteúdo) nem `updated_at` das outras.
- O campo "Ordem" sai das telas; a coluna continua no banco e no `PUT` (o agente usa).

## 4. "Ver como o fornecedor"

Janela (`openModal`, larga) com o questionário montado como no envio, a pergunta por pergunta, com os mesmos controles da página pública
(sim, não, parcial, não se aplica; caixa de texto; "Anexo" mostrado como um campo desabilitado com a nota "na página real o fornecedor anexa
o arquivo aqui"). Marcar uma resposta mostra ou esconde as filhas na hora e atualiza "N perguntas visíveis". Nada é gravado; fechar descarta.

- **O que entra vem do servidor**, para ser o mesmo do envio:
  - modelo: `GET /api/v1/fornecedor-modelos/:tipo/previa` devolve as perguntas ativas do modelo depois de `semOrfas` (a função de hoje);
  - projeto: `GET /api/v1/projects/:projectId/homologacoes/perguntas/previa?tipo=` devolve `perguntasDoEnvio(db, projectId, tipo)` depois de
    `semOrfas`, exatamente o que `criarHomologacao` congelaria (sem as quatro do n.ot, que dependem do fornecedor).
  As duas são leitura, com as mesmas permissões de leitura de cada tela; a do projeto fica fora do agente.
- **A regra de mostrar** é uma terceira cópia de `visiveis`, em `frontend/src/homologacao-visiveis.js`, conferida pelos casos de
  `test/fixtures/homologacao-visiveis.json` (os mesmos da página pública e do servidor). Mudar a regra é mudar as três.

## 5. Fica de fora

Arrastar e soltar; edição em lote; mudar texto do catálogo no código; mudar a página pública do fornecedor; a aba Grande provedor muda só a
lista (sem forma, sem condição e sem pré-visualização, porque não vai ao fornecedor).

## 6. Testes

- Backend: `mover` nas duas rotas (renumera em ordem; início; `depois_de` de outro conjunto 400; pergunta de outra organização/projeto 404;
  papel sem permissão 403; agente 403 no do projeto; `origem` intacta); as duas `previa` (só ativas, sem órfã, no projeto igual a
  `perguntasDoEnvio`; permissões). Rotas novas de projeto com faixa (`test/modulos-produto.test.ts`).
- Frontend (jsdom): lista com texto inteiro, recuo e frase da filha, filtros e contagem, padrão "ativas"; janela (campos, mãe só de escolha e
  sem descendente, forma travada em mãe com filhas, erro do servidor na janela, pergunta antes de descartar); "Usar neste projeto" no projeto;
  pré-visualização (abre e fecha filha; nada gravado); `homologacao-visiveis.js` contra a fixture.
- Catraca: `style=` não sobe em nenhuma das duas telas (`frontend/test/catracas-visuais.test.js`).
- E2E: abrir Modelos, filtrar, editar uma pergunta pela janela, mover, ver como o fornecedor e abrir uma filha.

## 7. Fatias

1. Rotas `mover` e `previa` (backend, sem tela).
2. Lista nova e janela na tela de Modelos.
3. A mesma lista e janela em Fornecedores > Questionários.
4. "Ver como o fornecedor" nas duas, com `homologacao-visiveis.js`.

Sem migration.
