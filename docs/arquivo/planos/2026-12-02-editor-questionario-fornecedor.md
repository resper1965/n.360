# Editor do questionário de fornecedor — plano de implementação

> **Para agentes:** SUB-SKILL OBRIGATÓRIA: superpowers:subagent-driven-development (recomendada) ou superpowers:executing-plans, tarefa por tarefa. Passos com caixa (`- [ ]`).

**Objetivo:** trocar a tabela de campos das telas "Modelos de avaliação de fornecedor" e "Fornecedores > Questionários" por uma lista legível
(`montarLista`), edição numa janela por pergunta, ordem decidida pelo servidor e a pré-visualização "Ver como o fornecedor".

**Arquitetura:** duas rotas novas por tela no servidor (`mover` e `previa`), sem migration. No frontend, um módulo comum
`frontend/src/questionario-editor.js` (colunas, filtros, contagem e a janela) e `frontend/src/homologacao-visiveis.js` (terceira cópia da
regra de mostrar, conferida pela fixture). As duas telas viram cascas finas sobre esses módulos.

**Tecnologia:** Cloudflare Workers + Hono + D1, zod, vitest (`cloudflare:test` com D1 real), Vanilla JS, vitest + jsdom, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-02-editor-questionario-fornecedor-design.md` (ler antes de começar).

## Restrições globais

- Português do Brasil em código, comentário, mensagem e tela. Sem emoji, sem ícone, sem itálico.
- Nenhum `style=` novo nas duas telas e nos módulos novos (`frontend/test/catracas-visuais.test.js`); estilo em classe no fim de `frontend/src/style.css`.
- Um `.btn-primary` visível por tela: o "Ver como o fornecedor". O "Salvar" da janela é primário dentro do modal (o modal é outra camada).
- Modal só por `openModal` (`frontend/src/ui.js`); confirmação só por `window.confirmar`; selo só por `renderStatusBadge`; lista só por `montarLista`.
- Todo texto vindo do servidor passa por `escapeHTML`.
- Rota nova de escrita entra em `ROTAS_COM_SCHEMA` (`src/openapi.ts`). Rota de projeto em `homologacoes` já está na faixa `privacy` (`src/modulos.ts`).
- Sem migration. `ordem` continua no banco e no `PUT` (o agente usa).
- Antes de dizer "pronto": rodar o teste e colar a saída (AGENTS.md, regra número um).

## Arquivos

| Arquivo | O que muda |
|---|---|
| `src/services/homologacao-condicao.ts` | + `reordenar(ids, id, depoisDe)` (pura) |
| `src/services/fornecedor-modelos.ts` | + `moverPerguntaModelo`, + `previaDoModelo` |
| `src/services/homologacao.ts` | + `moverPergunta`, + `perguntasParaEnvio` (extraída de `criarHomologacao`) |
| `src/schemas/nucleo.ts` | + `perguntaMoverSchema` |
| `src/routes/fornecedor-modelos.ts` | + `POST /:tipo/perguntas/:perguntaId/mover`, + `GET /:tipo/previa` |
| `src/routes/homologacoes.ts` | + `POST /perguntas/:perguntaId/mover`, + `GET /perguntas/previa` |
| `src/middleware/agente.ts` | + entrada em `FORA_DO_AGENTE` para as duas rotas do projeto |
| `src/openapi.ts` | + duas entradas em `ROTAS_COM_SCHEMA` |
| `test/questionario-mover-previa.test.ts` | novo |
| `frontend/src/lista.js` | filtro com `padrao` (valor inicial) |
| `frontend/src/questionario-editor.js` | novo: colunas, filtros, contagem, janela de edição |
| `frontend/src/homologacao-visiveis.js` | novo: `visiveis` (terceira cópia) |
| `frontend/src/questionario-previa.js` | novo: janela "Ver como o fornecedor" |
| `frontend/src/views/modelos-fornecedor.js` | reescrita sobre os módulos |
| `frontend/src/views/questionarios-fornecedor.js` | reescrita sobre os módulos |
| `frontend/src/style.css` | + `.qe-nivel-1` a `.qe-nivel-5`, `.qe-condicao`, `.qe-topo` |
| `frontend/test/lista.test.js` | + caso do `padrao` |
| `frontend/test/questionario-editor.test.js` | novo |
| `frontend/test/questionario-previa.test.js` | novo |
| `frontend/test/questionarios-fornecedor-view.test.js` | reescrito para as telas novas |
| `frontend/e2e/questionario-editor.spec.js` | novo |
| `AGENTS.md`, `CHANGELOG.md`, `docs/superpowers/INDEX.md` | documentação |

---

### Tarefa 1: Ordem pelo servidor (`mover`)

**Arquivos:**
- Modificar: `src/services/homologacao-condicao.ts`, `src/services/fornecedor-modelos.ts`, `src/services/homologacao.ts`, `src/schemas/nucleo.ts`,
  `src/routes/fornecedor-modelos.ts`, `src/routes/homologacoes.ts`, `src/middleware/agente.ts`, `src/openapi.ts`
- Criar: `test/questionario-mover-previa.test.ts`

**Interfaces:**
- Produz: `reordenar(ids: string[], id: string, depoisDe: string | null): string[] | null`;
  `moverPerguntaModelo(db, orgId, tipo, id, depoisDe, ator): Promise<Recusa | { ok: true } | null>`;
  `moverPergunta(db, projectId, id, depoisDe, ator): Promise<Recusa | { ok: true } | null>`;
  rotas `POST /api/v1/fornecedor-modelos/:tipo/perguntas/:perguntaId/mover` e `POST /api/v1/projects/:projectId/homologacoes/perguntas/:perguntaId/mover`,
  corpo `{ depois_de: string | null }`, respostas 200 `{ ok: true }`, 400, 403, 404.

- [ ] **Passo 1: teste da função pura** (no fim de `test/homologacao-condicao.test.ts`)

```ts
import { reordenar } from '../src/services/homologacao-condicao';

describe('reordenar', () => {
  const ids = ['a', 'b', 'c', 'd'];
  it('põe depois da escolhida, no início com null, e recusa o que não é do conjunto', () => {
    expect(reordenar(ids, 'd', 'a')).toEqual(['a', 'd', 'b', 'c']);
    expect(reordenar(ids, 'c', null)).toEqual(['c', 'a', 'b', 'd']);
    expect(reordenar(ids, 'a', 'd')).toEqual(['b', 'c', 'd', 'a']);
    expect(reordenar(ids, 'a', 'x')).toBeNull();
    expect(reordenar(ids, 'a', 'a')).toBeNull();
    expect(reordenar(ids, 'x', 'a')).toBeNull();
  });
});
```

- [ ] **Passo 2:** `npx vitest run test/homologacao-condicao.test.ts` → FALHA (`reordenar` não existe).

- [ ] **Passo 3: implementar** (fim de `src/services/homologacao-condicao.ts`)

```ts
/** A ordem nova de um conjunto: `id` sai do lugar e entra logo depois de `depoisDe` (null = no início). null = id ou depoisDe fora do conjunto. */
export function reordenar(ids: string[], id: string, depoisDe: string | null): string[] | null {
  if (!ids.includes(id) || depoisDe === id || (depoisDe !== null && !ids.includes(depoisDe))) return null;
  const resto = ids.filter((x) => x !== id);
  const pos = depoisDe === null ? 0 : resto.indexOf(depoisDe) + 1;
  return [...resto.slice(0, pos), id, ...resto.slice(pos)];
}
```

- [ ] **Passo 4:** rodar de novo → PASSA.

- [ ] **Passo 5: testes das rotas** (`test/questionario-mover-previa.test.ts`; o `beforeAll` copia o de `test/fornecedor-modelos-rotas.test.ts`, com prefixo `qmp-`)

```ts
import { describe, it, expect, beforeAll } from 'vitest';
import { env } from 'cloudflare:test';
import app from '../src/index';
import { applySchema, sessionFor, workerEnv, habilitarPrivacy, concederModulos } from './helpers/d1';

/** Ordem pelo servidor e pré-visualização do questionário (spec 2026-12-02-editor-questionario-fornecedor-design). */
const P = 'qmp-proj';
const M = '/api/v1/fornecedor-modelos';
const H = `/api/v1/projects/${P}/homologacoes`;
const chamar = (h: Record<string, string>, metodo: string, caminho: string, corpo?: unknown) =>
  app.fetch(new Request('http://localhost' + caminho, {
    method: metodo, headers: { 'Content-Type': 'application/json', ...h },
    body: metodo === 'GET' ? undefined : JSON.stringify(corpo ?? {}),
  }), workerEnv());

let consultor: Record<string, string>, adminA: Record<string, string>, adminB: Record<string, string>, orgAdmin: Record<string, string>;

beforeAll(async () => {
  await applySchema();
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO organizations (id, name, slug) VALUES ('qmp-a', 'A', 'qmp-a'), ('qmp-b', 'B', 'qmp-b')`),
    env.DB.prepare(`INSERT INTO projects (id, client_name, standards, org_role, status, org_id) VALUES (?, 'Cliente', 'LGPD', 'Controller', 'Active', 'qmp-a')`).bind(P),
    env.DB.prepare(`INSERT INTO users (id, email, password_hash, name, role, client_project_id, org_id) VALUES
      ('qmp-cons', 'cons@a.teste', 'x', 'Cons', 'consultor', NULL, 'qmp-a'),
      ('qmp-adma', 'adm@a.teste', 'x', 'Adm A', 'consultoria_admin', NULL, 'qmp-a'),
      ('qmp-admb', 'adm@b.teste', 'x', 'Adm B', 'consultoria_admin', NULL, 'qmp-b'),
      ('qmp-cli', 'cli@cliente.teste', 'x', 'Cli', 'org_admin', ?1, 'qmp-a')`).bind(P),
    env.DB.prepare(`INSERT INTO project_governance (id, project_id, name, email, role_category, job_title) VALUES ('g-qmp', ?, 'Cons', 'cons@a.teste', 'consultor', 'Consultor')`).bind(P),
  ]);
  await habilitarPrivacy(P);
  await concederModulos(['qmp-cons', 'qmp-cli'], ['privacy']);
  consultor = await sessionFor({ id: 'qmp-cons', email: 'cons@a.teste', role: 'consultor', org_id: 'qmp-a' });
  adminA = await sessionFor({ id: 'qmp-adma', email: 'adm@a.teste', role: 'consultoria_admin', org_id: 'qmp-a' });
  adminB = await sessionFor({ id: 'qmp-admb', email: 'adm@b.teste', role: 'consultoria_admin', org_id: 'qmp-b' });
  orgAdmin = await sessionFor({ id: 'qmp-cli', email: 'cli@cliente.teste', role: 'org_admin', client_project_id: P, org_id: 'qmp-a' });
});

type Pergunta = { id: string; ordem: number; origem: string; ativa: number };
const pequeno = async () => ((await (await chamar(adminA, 'GET', M)).json()) as { modelos: { tipo: string; perguntas: Pergunta[] }[] })
  .modelos.find((m) => m.tipo === 'pequeno')!.perguntas;

describe('mover pergunta do modelo', () => {
  it('renumera de 10 em 10 com a pergunta depois da escolhida, sem mudar a origem', async () => {
    const antes = await pequeno();
    const [a, b, c] = antes;
    expect((await chamar(adminA, 'POST', `${M}/pequeno/perguntas/${c.id}/mover`, { depois_de: a.id })).status).toBe(200);
    const depois = await pequeno();
    expect(depois.slice(0, 3).map((p) => p.id)).toEqual([a.id, c.id, b.id]);
    expect(depois.map((p) => p.ordem)).toEqual(depois.map((_, i) => (i + 1) * 10));
    expect(depois.find((p) => p.id === c.id)!.origem).toBe(c.origem);
  });

  it('null leva ao início', async () => {
    const ultima = (await pequeno()).at(-1)!;
    expect((await chamar(adminA, 'POST', `${M}/pequeno/perguntas/${ultima.id}/mover`, { depois_de: null })).status).toBe(200);
    expect((await pequeno())[0].id).toBe(ultima.id);
  });

  it('depois_de de outro modelo é 400; pergunta de outra organização é 404; consultor é 403', async () => {
    const [a] = await pequeno();
    const doMedio = ((await (await chamar(adminA, 'GET', M)).json()) as { modelos: { tipo: string; perguntas: Pergunta[] }[] })
      .modelos.find((m) => m.tipo === 'medio')!.perguntas[0];
    expect((await chamar(adminA, 'POST', `${M}/pequeno/perguntas/${a.id}/mover`, { depois_de: doMedio.id })).status).toBe(400);
    expect((await chamar(adminB, 'POST', `${M}/pequeno/perguntas/${a.id}/mover`, { depois_de: null })).status).toBe(404);
    expect((await chamar(consultor, 'POST', `${M}/pequeno/perguntas/${a.id}/mover`, { depois_de: null })).status).toBe(403);
    expect((await chamar(adminA, 'POST', `${M}/pequeno/perguntas/${a.id}/mover`, { depois_de: 1 })).status).toBe(400);
  });
});

describe('mover pergunta própria do projeto', () => {
  it('a equipe move; o cliente recebe 403; pergunta de fora é 404', async () => {
    const ids: string[] = [];
    for (const texto of ['Primeira?', 'Segunda?', 'Terceira?']) {
      const r = await chamar(consultor, 'POST', `${H}/perguntas`, { tema: 'Local', texto, tipo: null });
      ids.push(((await r.json()) as { id: string }).id);
    }
    expect((await chamar(consultor, 'POST', `${H}/perguntas/${ids[2]}/mover`, { depois_de: null })).status).toBe(200);
    const lidas = await env.DB.prepare(`SELECT id FROM homologacao_perguntas WHERE project_id = ? AND origem = 'projeto' ORDER BY ordem`).bind(P).all<{ id: string }>();
    expect(lidas.results.map((r) => r.id)).toEqual([ids[2], ids[0], ids[1]]);
    expect((await chamar(orgAdmin, 'POST', `${H}/perguntas/${ids[0]}/mover`, { depois_de: null })).status).toBe(403);
    expect((await chamar(consultor, 'POST', `${H}/perguntas/nao-existe/mover`, { depois_de: null })).status).toBe(404);
  });
});
```

- [ ] **Passo 6:** `npx vitest run test/questionario-mover-previa.test.ts` → FALHA (404 nas rotas).

- [ ] **Passo 7: esquema** (`src/schemas/nucleo.ts`, depois de `homologacaoPerguntaAtualizarSchema`)

```ts
/** Mover pergunta do questionário (spec 2026-12-02): entra logo depois de `depois_de`; null = no início. */
export const perguntaMoverSchema = z.object({ depois_de: z.string().min(1).max(64).nullable() }).strict();
```

Conferir que `src/schemas/index.ts` (ou o arquivo que reexporta `nucleo.ts`) já reexporta tudo de `nucleo.ts`: `grep -n "nucleo" src/schemas/index.ts`.

- [ ] **Passo 8: serviço do modelo** (`src/services/fornecedor-modelos.ts`, depois de `atualizarPerguntaModelo`; importar `reordenar` de `./homologacao-condicao`)

```ts
const FORA_DO_CONJUNTO: Recusa = { ok: false, status: 400, error: 'A posição escolhida não é uma pergunta deste questionário' };

/** Move a pergunta para logo depois de `depoisDe` e renumera o modelo inteiro de 10 em 10. null = não é pergunta deste modelo. Não muda a origem. */
export async function moverPerguntaModelo(db: D1Database, orgId: string, tipo: TipoModelo, id: string, depoisDe: string | null, ator: string):
  Promise<Recusa | { ok: true } | null> {
  await semearModelos(db, orgId);
  const mid = await idModelo(orgId, tipo);
  const ids = (await db.prepare('SELECT id FROM fornecedor_modelo_perguntas WHERE modelo_id = ? ORDER BY ordem, created_at, id').bind(mid).all<{ id: string }>())
    .results.map((r) => r.id);
  if (!ids.includes(id)) return null;
  const nova = reordenar(ids, id, depoisDe);
  if (!nova) return FORA_DO_CONJUNTO;
  await db.batch(nova.map((p, i) => db.prepare('UPDATE fornecedor_modelo_perguntas SET ordem = ? WHERE id = ? AND modelo_id = ?').bind((i + 1) * 10, p, mid)));
  await logAudit(db, 'fornecedor_modelo.pergunta', ator, `Pergunta ${id} movida no modelo ${tipo} da organização ${orgId} (depois de ${depoisDe ?? 'início'})`, '', '');
  return { ok: true };
}
```

- [ ] **Passo 9: serviço do projeto** (`src/services/homologacao.ts`, depois de `atualizarPergunta`; importar `reordenar`)

```ts
/** Move uma pergunta própria do projeto e renumera as próprias (todos os tipos) de 10 em 10. null = não é pergunta própria deste projeto. */
export async function moverPergunta(db: D1Database, projectId: string, id: string, depoisDe: string | null, ator: string): Promise<Recusa | { ok: true } | null> {
  const ids = (await db.prepare(`SELECT id FROM homologacao_perguntas WHERE project_id = ? AND origem = 'projeto' ORDER BY ordem, created_at, id`)
    .bind(projectId).all<{ id: string }>()).results.map((r) => r.id);
  if (!ids.includes(id)) return null;
  const nova = reordenar(ids, id, depoisDe);
  if (!nova) return { ok: false, status: 400, error: 'A posição escolhida não é uma pergunta deste questionário' };
  await db.batch(nova.map((p, i) => db.prepare(`UPDATE homologacao_perguntas SET ordem = ? WHERE id = ? AND project_id = ? AND origem = 'projeto'`).bind((i + 1) * 10, p, projectId)));
  await logAudit(db, 'homologacao.pergunta', ator, `Pergunta ${id} movida no questionário do projeto (depois de ${depoisDe ?? 'início'})`, '', '', projectId);
  return { ok: true };
}
```

Conferir que `logAudit` e `Recusa` já estão importados em `homologacao.ts` (`grep -n "logAudit\|type Recusa" src/services/homologacao.ts`).

- [ ] **Passo 10: rotas.** Em `src/routes/fornecedor-modelos.ts` (importar `moverPerguntaModelo` e `perguntaMoverSchema`):

```ts
fornecedorModelosApp.post('/:tipo/perguntas/:perguntaId/mover', async (c) => {
  try {
    const tipo = c.req.param('tipo');
    if (!tipoValido(tipo)) return c.json({ error: 'tipo deve ser critico, medio, pequeno ou grande_provedor' }, 400);
    if (!podeAdministrarOrg(c.get('user'), c.get('orgId'))) return c.json(SO_ADMIN, 403);
    const v = await validateBody(c, perguntaMoverSchema);
    if (!v.success) return v.response;
    const r = await moverPerguntaModelo(c.env.DB, c.get('orgId'), tipo, c.req.param('perguntaId'), v.data.depois_de, c.get('user').email);
    if (!r) return c.json({ error: 'Pergunta não encontrada' }, 404);
    return r.ok ? c.json({ ok: true }) : c.json({ error: r.error }, r.status);
  } catch (e) { return erro500(c, 'Falha ao mover a pergunta do modelo', e); }
});
```

Em `src/routes/homologacoes.ts`, ANTES de `homologacoesApp.put('/perguntas/:perguntaId', …)` (importar `moverPergunta` e `perguntaMoverSchema`):

```ts
homologacoesApp.post('/perguntas/:perguntaId/mover', async (c) => {
  try {
    if (!ehEquipeNess(c.get('user'))) return c.json(SO_CONSULTORIA, 403);
    const v = await validateBody(c, perguntaMoverSchema);
    if (!v.success) return v.response;
    const r = await moverPergunta(c.env.DB, pid(c), c.req.param('perguntaId'), v.data.depois_de, c.get('user').email);
    if (!r) return c.json({ error: 'Pergunta não encontrada' }, 404);
    return r.ok ? c.json({ ok: true }) : c.json({ error: r.error }, r.status);
  } catch (e) { return erro500(c, 'Falha ao mover a pergunta', e); }
});
```

- [ ] **Passo 11: agente e OpenAPI.** Em `src/middleware/agente.ts`, na lista `FORA_DO_AGENTE`, depois da linha do anexo do questionário:

```ts
  [/^\/api\/v1\/projects\/[^/]+\/homologacoes\/perguntas\/(previa|[^/]+\/mover)$/, 'mover e pré-visualizar o questionário são da tela; o agente ajusta a ordem pela editar_pergunta_homologacao'],
```

Em `src/openapi.ts`, em `ROTAS_COM_SCHEMA`, junto das linhas 234 e 306:

```ts
  { metodo: 'POST', caminho: '/api/v1/fornecedor-modelos/:tipo/perguntas/:perguntaId/mover', schema: perguntaMoverSchema, nome: 'perguntaMoverSchema' },
  { metodo: 'POST', caminho: '/api/v1/projects/:projectId/homologacoes/perguntas/:perguntaId/mover', schema: perguntaMoverSchema, nome: 'perguntaMoverSchema' },
```

(importar `perguntaMoverSchema` no topo de `openapi.ts`, como os vizinhos.)

Acrescentar ao teste do Passo 5, no `describe` do projeto, a recusa ao agente: copiar o jeito de criar sessão de agente de `test/agente-decisoes.test.ts` (`grep -n "agente_concessoes\|sessaoDeAgente\|agenteFor" test/helpers/*.ts test/agente-*.test.ts | head`) e conferir `POST .../perguntas/<id>/mover` com status 403.

- [ ] **Passo 12:** `npx vitest run test/questionario-mover-previa.test.ts test/homologacao-condicao.test.ts test/openapi.test.ts test/modulos-produto.test.ts` → PASSA.

- [ ] **Passo 13: commit**

```bash
git add src test
git commit -m "feat: ordem do questionário de fornecedor pelo servidor (mover)"
```

### Tarefa 2: Pré-visualização pelo servidor (`previa`)

**Arquivos:**
- Modificar: `src/services/fornecedor-modelos.ts`, `src/services/homologacao.ts`, `src/routes/fornecedor-modelos.ts`, `src/routes/homologacoes.ts`
- Teste: `test/questionario-mover-previa.test.ts`

**Interfaces:**
- Consome: `semOrfas`, `perguntasDoEnvio`, `idsDasPerguntasOt`.
- Produz: `previaDoModelo(db, orgId, tipo: TipoQuestionario): Promise<PerguntaDaPrevia[]>`;
  `perguntasParaEnvio(db, projectId, tipo: TipoQuestionario, comOt: boolean): Promise<PerguntaCongelada[]>`;
  `GET /api/v1/fornecedor-modelos/:tipo/previa` e `GET /api/v1/projects/:projectId/homologacoes/perguntas/previa?tipo=` → `{ perguntas: { id, tema, texto, forma, depende_de, abre_com }[] }`.
  `grande_provedor` → 400 nas duas.

- [ ] **Passo 1: testes** (acrescentar ao arquivo da Tarefa 1)

```ts
type Previa = { perguntas: { id: string; depende_de: string | null }[] };

describe('pré-visualização', () => {
  it('modelo: só ativas e sem filha de mãe desativada; consultor lê; grande provedor é 400', async () => {
    const todas = await pequeno();
    const filha = todas.find((p) => (p as unknown as { depende_de: string | null }).depende_de)!;
    const mae = (filha as unknown as { depende_de: string }).depende_de;
    expect((await chamar(adminA, 'PUT', `${M}/pequeno/perguntas/${mae}`, { ativa: false })).status).toBe(200);
    const r = await chamar(consultor, 'GET', `${M}/pequeno/previa`);
    expect(r.status).toBe(200);
    const ids = ((await r.json()) as Previa).perguntas.map((p) => p.id);
    expect(ids).not.toContain(mae);
    expect(ids).not.toContain(filha.id);
    const { semOrfas } = await import('../src/services/homologacao-condicao');
    expect(ids).toEqual(semOrfas((await pequeno()).filter((p) => p.ativa) as never).map((p: { id: string }) => p.id));
    expect((await chamar(adminA, 'GET', `${M}/grande_provedor/previa`)).status).toBe(400);
    await chamar(adminA, 'PUT', `${M}/pequeno/perguntas/${mae}`, { ativa: true });
  });

  it('projeto: o mesmo que o envio congelaria sem o n.ot; o cliente lê', async () => {
    const r = await chamar(orgAdmin, 'GET', `${H}/perguntas/previa?tipo=pequeno`);
    expect(r.status).toBe(200);
    const { perguntasParaEnvio } = await import('../src/services/homologacao');
    const esperado = (await perguntasParaEnvio(env.DB, P, 'pequeno', false)).map((p) => p.id);
    expect(((await r.json()) as Previa).perguntas.map((p) => p.id)).toEqual(esperado);
    expect((await chamar(orgAdmin, 'GET', `${H}/perguntas/previa?tipo=grande_provedor`)).status).toBe(400);
  });
});
```

- [ ] **Passo 2:** rodar → FALHA (404).

- [ ] **Passo 3: extrair `perguntasParaEnvio`** em `src/services/homologacao.ts` e usá-la em `criarHomologacao`:

```ts
/** O que o envio congela: as perguntas usadas, sem as de OT quando o fornecedor não está ligado ao n.ot, e sem filha de mãe que ficou de fora. */
export async function perguntasParaEnvio(db: D1Database, projectId: string, tipo: TipoQuestionario, comOt: boolean): Promise<PerguntaCongelada[]> {
  const deOt = comOt ? new Set<string>() : new Set(await idsDasPerguntasOt(projectId));
  return semOrfas((await perguntasDoEnvio(db, projectId, tipo)).filter((p) => !deOt.has(p.id)));
}
```

Em `criarHomologacao`, trocar as duas linhas `const deOt = …` e `const ativas … = semOrfas(…)` por:

```ts
  const ativas = await perguntasParaEnvio(db, projectId, tipo, ligadoAoOt);
```

(o comentário de decisão do dono sobre OT fica acima de `ligadoAoOt`.)

- [ ] **Passo 4: `previaDoModelo`** em `src/services/fornecedor-modelos.ts` (importar `semOrfas`):

```ts
/** O questionário do modelo como o fornecedor o receberia hoje: as ativas, sem filha de mãe desativada. */
export async function previaDoModelo(db: D1Database, orgId: string, tipo: TipoQuestionario) {
  const modelo = (await lerModelos(db, orgId)).find((m) => m.tipo === tipo)!;
  return semOrfas(modelo.perguntas.filter((p) => p.ativa)).map(({ id, tema, texto, forma, depende_de, abre_com }) => ({ id, tema, texto, forma, depende_de, abre_com }));
}
```

- [ ] **Passo 5: rotas.** Em `src/routes/fornecedor-modelos.ts`, depois do `GET /`:

```ts
fornecedorModelosApp.get('/:tipo/previa', async (c) => {
  try {
    if (!ehEquipeNess(c.get('user'))) return c.json(SO_EQUIPE, 403);
    const tipo = c.req.param('tipo');
    if (!['critico', 'medio', 'pequeno'].includes(tipo)) return c.json({ error: 'tipo deve ser critico, medio ou pequeno' }, 400);
    return c.json({ perguntas: await previaDoModelo(c.env.DB, c.get('orgId'), tipo as TipoQuestionario) });
  } catch (e) { return erro500(c, 'Falha ao montar a pré-visualização', e); }
});
```

Em `src/routes/homologacoes.ts`, ANTES de `homologacoesApp.get('/perguntas', …)`:

```ts
homologacoesApp.get('/perguntas/previa', async (c) => {
  try {
    const tipo = c.req.query('tipo') || 'medio';
    if (!['critico', 'medio', 'pequeno'].includes(tipo)) return c.json({ error: 'tipo deve ser critico, medio ou pequeno' }, 400);
    // sem as perguntas de OT: elas dependem de o fornecedor estar ligado ao n.ot, e a tela não escolhe fornecedor
    return c.json({ perguntas: await perguntasParaEnvio(c.env.DB, pid(c), tipo as TipoQuestionario, false) });
  } catch (e) { return erro500(c, 'Falha ao montar a pré-visualização', e); }
});
```

(importar `TipoQuestionario` de `../services/fornecedor-modelos` nas duas rotas.)

- [ ] **Passo 6:** `npx vitest run test/questionario-mover-previa.test.ts test/homologacao.test.ts test/homologacao-condicao-envio.test.ts` → PASSA (o envio não mudou de comportamento).

- [ ] **Passo 7: commit**

```bash
git add src test
git commit -m "feat: pré-visualização do questionário de fornecedor pelo servidor"
```

### Tarefa 3: `montarLista` com filtro inicial

**Arquivos:** Modificar `frontend/src/lista.js`; Teste `frontend/test/lista.test.js`.

**Interfaces:** Produz: filtro aceita `padrao: string` (valor escolhido ao montar).

- [ ] **Passo 1: teste** (no fim de `frontend/test/lista.test.js`, usando o mesmo cabeçalho de import do arquivo)

```js
describe('filtro com valor inicial', () => {
    it('abre já filtrado e o select mostra o valor', () => {
        document.body.innerHTML = '<div id="alvo"></div>';
        montarLista(document.getElementById('alvo'), {
            id: 'lp', colunas: [{ label: 'Nome', key: 'nome' }],
            linhas: [{ nome: 'A', s: 'ativa' }, { nome: 'B', s: 'desativada' }],
            filtros: [{ chave: 's', rotulo: 'Situação', valor: (l) => l.s, opcoes: [['ativa', 'Ativas'], ['desativada', 'Desativadas']], padrao: 'ativa' }],
        });
        expect(document.getElementById('lp-f-s').value).toBe('ativa');
        expect(document.getElementById('lp-corpo').textContent).toContain('A');
        expect(document.getElementById('lp-corpo').textContent).not.toContain('B');
        expect(document.getElementById('lp-contagem').textContent).toBe('1 de 2');
    });
});
```

- [ ] **Passo 2:** `cd frontend && npx vitest run test/lista.test.js` → FALHA.

- [ ] **Passo 3: implementar.** Em `montarLista`, trocar `filtros: {}` por
`filtros: Object.fromEntries((cfg.filtros || []).filter((f) => f.padrao).map((f) => [f.chave, f.padrao]))`, e na montagem da `<option>`
acrescentar `${v === f.padrao ? ' selected' : ''}`:

```js
<option value="">Todos</option>${opcoesDe(f, L.linhas).map(([v, r]) => `<option value="${escapeHTML(v)}"${v === f.padrao ? ' selected' : ''}>${escapeHTML(r)}</option>`).join('')}</select></label>`),
```

Atualizar o comentário da função: `filtros[] = { chave, rotulo, valor, opcoes?, padrao? }`.

- [ ] **Passo 4:** rodar → PASSA. Rodar também `npx vitest run test/listas-niso-grc.test.js test/listas-niso-outras.test.js`.

- [ ] **Passo 5: commit** `git commit -am "feat: filtro da lista com valor inicial"`

### Tarefa 4: Módulo comum `questionario-editor.js` (lista e janela)

**Arquivos:**
- Criar: `frontend/src/questionario-editor.js`, `frontend/test/questionario-editor.test.js`
- Modificar: `frontend/src/pergunta-condicao.js` (só `FORMAS`: rótulos novos), `frontend/src/style.css`

**Interfaces:**
- Consome: `montarLista`/`colunasDe` (`lista.js`), `openModal`/`closeModal`/`escapeHTML`/`renderStatusBadge` (`ui.js`), `FORMAS`, `ABRE_COM` (`pergunta-condicao.js`).
- Produz:
  - `niveis(perguntas): Map<id, number>` (0 = sem mãe; até 5).
  - `descendentes(perguntas, id): number` (movido de `questionarios-fornecedor.js`).
  - `situacoesDe(p, modo): string[]` — modo `'modelo'`: `['ativa'|'desativada', 'nao_revisada'?]`; modo `'projeto'`: `['usada'|'fora', 'do_modelo'|'do_projeto']`.
  - `montarQuestionario(alvo, { id, modo, perguntas, editar, roteiro }) → { atualizar(perguntas), filtrarPor }` — a lista com colunas, busca, filtros e o filtro inicial.
  - `contagem(perguntas, modo): string` — "167 ativas · 12 desativadas · 68 condicionais · 30 pedem anexo" (projeto: "usadas" e "fora deste projeto").
  - `abrirEditor({ pergunta, todas, roteiro, titulo, salvar }): void` — `salvar(corpo, depoisDe)` devolve uma `Promise`; rejeição com `Error` mostra a mensagem em `#qe-erro` e mantém a janela aberta; sucesso fecha.
  - Ações de linha pela delegação: `data-action="questionarioEditar"` com `data-args='[listaId, perguntaId]'`; a tela registra `window.questionarioEditar` (Tarefas 5 e 6).

- [ ] **Passo 1: rótulos da forma** (`frontend/src/pergunta-condicao.js`)

```js
export const FORMAS = [['escolha', 'Sim, não, parcial ou não se aplica'], ['texto', 'Resposta escrita'], ['documento', 'Anexo']];
```

Rodar `cd frontend && npx vitest run test/homologacao-formas.test.js test/homologacao-ficha.test.js` e ajustar as expectativas que citavam os rótulos antigos.

- [ ] **Passo 2: testes do módulo** (`frontend/test/questionario-editor.test.js`)

```js
import { describe, it, expect, beforeEach, vi } from 'vitest';
import '../src/globals.js';
import { niveis, descendentes, contagem, montarQuestionario, abrirEditor } from '../src/questionario-editor.js';

const P = [
    { id: 'm', tema: 'Nuvem', texto: 'Usa <b>nuvem</b>?', ordem: 10, ativa: 1, origem: 'padrao', forma: 'escolha', depende_de: null, abre_com: null },
    { id: 'f', tema: 'Nuvem', texto: 'Tem contrato?', ordem: 20, ativa: 1, origem: 'consultoria', forma: 'documento', depende_de: 'm', abre_com: 'positiva' },
    { id: 'n', tema: 'Nuvem', texto: 'Onde ficam?', ordem: 30, ativa: 0, origem: 'padrao', forma: 'texto', depende_de: 'm', abre_com: 'negativa' },
    { id: 'z', tema: 'Outros', texto: 'Tem seguro?', ordem: 40, ativa: 1, origem: 'consultoria', forma: 'escolha', depende_de: null, abre_com: null },
];
const $ = (id) => document.getElementById(id);

beforeEach(() => {
    document.body.innerHTML = '<div id="modal-overlay"><div id="modal"><div id="modal-content"></div></div></div><div id="alvo"></div>';
});

describe('peças puras', () => {
    it('nível, descendentes e contagem', () => {
        expect([...niveis(P)]).toEqual([['m', 0], ['f', 1], ['n', 1], ['z', 0]]);
        expect(descendentes(P, 'm')).toBe(2);
        expect(contagem(P, 'modelo')).toBe('3 ativas · 1 desativada · 1 condicional · 1 pede anexo');
    });
});

describe('lista', () => {
    it('texto inteiro escapado, filha recuada com a frase, desativada escondida por padrão', () => {
        montarQuestionario($('alvo'), { id: 'qe', modo: 'modelo', perguntas: P, editar: true });
        const corpo = $('qe-corpo');
        expect(corpo.querySelector('b')).toBeNull();
        expect(corpo.textContent).toContain('Usa <b>nuvem</b>?');
        expect(corpo.querySelector('.qe-nivel-1').textContent).toContain('Aparece quando a resposta a "Usa <b>nuvem</b>?" for sim ou parcial');
        expect(corpo.textContent).not.toContain('Onde ficam?');
        expect(corpo.textContent).toContain('Não revisada');
        expect(corpo.querySelectorAll('[data-action="questionarioEditar"]').length).toBe(3);
        window.listaFiltrar('qe', 'situacao', '');
        expect($('qe-corpo').textContent).toContain('Onde ficam?');
    });

    it('sem editar, sem botão Editar', () => {
        montarQuestionario($('alvo'), { id: 'qe', modo: 'modelo', perguntas: P, editar: false });
        expect($('qe-corpo').querySelector('[data-action="questionarioEditar"]')).toBeNull();
    });
});

describe('janela de edição', () => {
    it('mãe só de escolha, sem a própria nem descendente; forma travada em mãe com filhas', () => {
        abrirEditor({ pergunta: P[0], todas: P, titulo: 'Editar pergunta', salvar: vi.fn() });
        const maes = [...$('qe-mae').options].map((o) => o.value);
        expect(maes).toEqual(['z']); // nem m (a própria), nem f/n (descendentes), nem forma texto/documento
        expect($('qe-forma-texto').disabled).toBe(true);
        expect($('modal-content').textContent).toContain('tem perguntas que dependem dela');
    });

    it('salvar manda os campos e a posição; erro do servidor fica na janela', async () => {
        const salvar = vi.fn().mockRejectedValueOnce(new Error('A cadeia passa de 5 níveis')).mockResolvedValueOnce(undefined);
        abrirEditor({ pergunta: P[3], todas: P, titulo: 'Editar pergunta', salvar });
        $('qe-texto').value = 'Tem seguro de responsabilidade?';
        $('qe-quando-condicao').checked = true;
        $('qe-mae').value = 'm';
        $('qe-abre').value = 'negativa';
        $('qe-depois').value = 'm';
        await window.questionarioSalvarEditor();
        expect(salvar).toHaveBeenLastCalledWith(
            { tema: 'Outros', texto: 'Tem seguro de responsabilidade?', forma: 'escolha', depende_de: 'm', abre_com: 'negativa', ativa: true }, 'm');
        expect($('qe-erro').textContent).toBe('A cadeia passa de 5 níveis');
        await window.questionarioSalvarEditor();
        expect(salvar).toHaveBeenCalledTimes(2);
    });
});
```

- [ ] **Passo 3:** `cd frontend && npx vitest run test/questionario-editor.test.js` → FALHA (módulo não existe).

- [ ] **Passo 4: implementar** `frontend/src/questionario-editor.js`

```js
import { escapeHTML, openModal, forceCloseModal, renderStatusBadge } from './ui.js';
import { montarLista, colunasDe } from './lista.js';
import { ABRE_COM, FORMAS, rotuloDaForma } from './pergunta-condicao.js';

// Lista e janela de edição do questionário de fornecedor, comuns a Modelos (Conta e acessos) e Questionários (n.privacy).
// Spec docs/superpowers/specs/2026-12-02-editor-questionario-fornecedor-design.md. Texto do servidor sempre escapado.

const MAX_NIVEIS = 5;
const curto = (t) => (t.length > 80 ? `${t.slice(0, 80)}…` : t);
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

/** Profundidade de cada pergunta na cadeia de condição (0 = sem mãe), limitada a MAX_NIVEIS. */
export function niveis(perguntas) {
    const porId = new Map(perguntas.map((p) => [p.id, p]));
    const nivel = (p, n = 0) => (!p.depende_de || n >= MAX_NIVEIS || !porId.has(p.depende_de) ? n : nivel(porId.get(p.depende_de), n + 1));
    return new Map(perguntas.map((p) => [p.id, nivel(p)]));
}

/** Quantas perguntas descendem de `id` (A→B→C: tirar A tira B e C, como faz `semOrfas` no envio). */
export function descendentes(perguntas, id) {
    const vistas = new Set([id]);
    for (let fila = [id]; fila.length;) {
        const mae = fila.shift();
        for (const x of perguntas) if (x.depende_de === mae && !vistas.has(x.id)) { vistas.add(x.id); fila.push(x.id); }
    }
    return vistas.size - 1;
}
const idsDescendentes = (perguntas, id) => {
    const vistas = new Set([id]);
    for (let fila = [id]; fila.length;) {
        const mae = fila.shift();
        for (const x of perguntas) if (x.depende_de === mae && !vistas.has(x.id)) { vistas.add(x.id); fila.push(x.id); }
    }
    return vistas;
};

const ligada = (p, modo) => (modo === 'projeto' ? !!p.usada : !!p.ativa);
export function situacoesDe(p, modo) {
    if (modo === 'projeto') return [p.usada ? 'usada' : 'fora', p.fonte === 'modelo' ? 'do_modelo' : 'do_projeto'];
    return [p.ativa ? 'ativa' : 'desativada', ...(p.origem === 'padrao' ? ['nao_revisada'] : [])];
}
const OPCOES = {
    modelo: [['ativa', 'Ativas'], ['desativada', 'Desativadas'], ['nao_revisada', 'Não revisadas']],
    projeto: [['usada', 'Usadas neste projeto'], ['fora', 'Fora deste projeto'], ['do_modelo', 'Do modelo'], ['do_projeto', 'Do projeto']],
};
const SELO = {
    ativa: ['Ativa', 'success'], desativada: ['Desativada', 'neutral'], nao_revisada: ['Não revisada', 'warning'],
    usada: ['Usada', 'success'], fora: ['Fora deste projeto', 'neutral'], do_modelo: ['Do modelo', 'info'], do_projeto: ['Do projeto', 'info'],
};

export function contagem(perguntas, modo) {
    const on = perguntas.filter((p) => ligada(p, modo)).length;
    const cond = perguntas.filter((p) => ligada(p, modo) && p.depende_de).length;
    const anexo = perguntas.filter((p) => ligada(p, modo) && p.forma === 'documento').length;
    const partes = modo === 'projeto'
        ? [plural(on, 'usada', 'usadas'), plural(perguntas.length - on, 'fora deste projeto', 'fora deste projeto')]
        : [plural(on, 'ativa', 'ativas'), plural(perguntas.length - on, 'desativada', 'desativadas')];
    return [...partes, plural(cond, 'condicional', 'condicionais'), `${anexo} ${anexo === 1 ? 'pede' : 'pedem'} anexo`].join(' · ');
}

function frase(p, porId) {
    const mae = porId.get(p.depende_de);
    return mae ? `Aparece quando a resposta a "${curto(mae.texto)}" for ${p.abre_com === 'negativa' ? 'não' : 'sim ou parcial'}` : '';
}

/** A lista do questionário. modo 'modelo' | 'projeto'. `roteiro` (grande provedor): sem forma nem condição. */
export function montarQuestionario(alvo, { id, modo, perguntas, editar, roteiro = false }) {
    const porId = new Map(perguntas.map((p) => [p.id, p]));
    const nivel = niveis(perguntas);
    const args = (...v) => escapeHTML(JSON.stringify(v));
    const acao = (p) => {
        if (!editar) return '';
        if (modo === 'projeto' && p.fonte === 'modelo') {
            return p.ativa ? `<button type="button" class="btn btn-ghost btn-sm" data-action="questionarioUsar" data-args='${args(p.id, !p.usada)}'>${p.usada ? 'Tirar deste projeto' : 'Usar neste projeto'}</button>` : '';
        }
        return `<button type="button" class="btn btn-ghost btn-sm" data-action="questionarioEditar" data-args='${args(id, p.id)}' aria-label="${escapeHTML(`Editar: ${p.texto}`)}">Editar</button>`;
    };
    const celulas = (p) => [
        escapeHTML(p.tema),
        `<div class="qe-nivel-${nivel.get(p.id)}">${escapeHTML(p.texto)}${p.depende_de ? `<div class="qe-condicao t-dim">${escapeHTML(frase(p, porId))}</div>` : ''}</div>`,
        ...(roteiro ? [] : [escapeHTML(rotuloDaForma(p.forma))]),
        situacoesDe(p, modo).map((s) => renderStatusBadge(...SELO[s])).join(' '),
        acao(p),
    ];
    const rotulos = ['Tema', roteiro ? 'Item' : 'Pergunta', ...(roteiro ? [] : ['Resposta']), 'Situação', ''];
    return montarLista(alvo, {
        id, linhas: perguntas, colunas: colunasDe(rotulos, celulas),
        busca: (p) => `${p.tema} ${p.texto}`, buscaDica: 'Tema ou texto da pergunta',
        filtros: [
            { chave: 'situacao', rotulo: 'Situação', valor: (p) => situacoesDe(p, modo), opcoes: OPCOES[modo], padrao: modo === 'projeto' ? 'usada' : 'ativa' },
            { chave: 'tema', rotulo: 'Tema', valor: (p) => p.tema, opcoes: [...new Set(perguntas.map((p) => p.tema))].map((t) => [t, t]) },
            ...(roteiro ? [] : [
                { chave: 'forma', rotulo: 'Resposta', valor: (p) => p.forma, opcoes: FORMAS },
                { chave: 'cond', rotulo: 'Condição', valor: (p) => (p.depende_de ? 'sim' : 'nao'), opcoes: [['sim', 'Só condicionais'], ['nao', 'Só sempre visíveis']] },
            ]),
        ],
        vazio: { titulo: 'Nenhuma pergunta neste questionário.' },
    });
}

let editor = null; // { pergunta, todas, salvar }

/** Janela de edição de uma pergunta (null = nova). `salvar(corpo, depoisDe)` grava; se rejeitar, a mensagem fica na janela. */
export function abrirEditor({ pergunta, todas, roteiro = false, titulo, salvar }) {
    editor = { pergunta, todas, salvar, roteiro };
    const p = pergunta || { tema: '', texto: '', forma: 'escolha', depende_de: null, abre_com: null, ativa: 1 };
    const proibidas = pergunta ? idsDescendentes(todas, pergunta.id) : new Set();
    const maes = todas.filter((x) => !proibidas.has(x.id) && x.forma === 'escolha');
    const temFilhas = pergunta && descendentes(todas, pergunta.id) > 0;
    const anterior = pergunta ? todas[todas.findIndex((x) => x.id === pergunta.id) - 1] : todas.at(-1);
    const forma = roteiro ? '' : `<fieldset class="form-group"><legend class="form-label">Resposta</legend>
        ${FORMAS.map(([v, r]) => `<label class="d-block"><input type="radio" name="qe-forma" id="qe-forma-${v}" value="${v}"${v === (p.forma || 'escolha') ? ' checked' : ''}${temFilhas && v !== 'escolha' ? ' disabled' : ''}> ${r}</label>`).join('')}
        ${temFilhas ? '<p class="t-dim">Esta pergunta tem perguntas que dependem dela: a resposta fica sim, não, parcial ou não se aplica.</p>' : ''}</fieldset>
        <fieldset class="form-group"><legend class="form-label">Quando mostrar</legend>
        <label class="d-block"><input type="radio" name="qe-quando" id="qe-quando-sempre" value="sempre"${p.depende_de ? '' : ' checked'}> Sempre</label>
        <label class="d-block"><input type="radio" name="qe-quando" id="qe-quando-condicao" value="condicao"${p.depende_de ? ' checked' : ''}> Só quando a resposta a</label>
        <select class="form-input" id="qe-mae" aria-label="Pergunta que decide">${maes.map((x) => `<option value="${escapeHTML(x.id)}"${x.id === p.depende_de ? ' selected' : ''}>${escapeHTML(curto(x.texto))}</option>`).join('')}</select>
        <label class="form-label" for="qe-abre">for</label>
        <select class="form-input" id="qe-abre">${ABRE_COM.map(([v]) => `<option value="${v}"${v === (p.abre_com || 'positiva') ? ' selected' : ''}>${v === 'negativa' ? 'não' : 'sim ou parcial'}</option>`).join('')}</select></fieldset>`;
    const outras = todas.filter((x) => !pergunta || x.id !== pergunta.id);
    openModal(`<h2 class="modal-title">${escapeHTML(titulo)}</h2>
        <div class="form-group"><label class="form-label" for="qe-tema">Tema</label><input class="form-input" id="qe-tema" maxlength="80" value="${escapeHTML(p.tema)}"></div>
        <div class="form-group"><label class="form-label" for="qe-texto">${roteiro ? 'Item' : 'Pergunta'}</label><textarea class="form-input" id="qe-texto" maxlength="500" rows="3">${escapeHTML(p.texto)}</textarea></div>
        ${forma}
        <div class="form-group"><label class="form-label" for="qe-depois">Posição</label><select class="form-input" id="qe-depois">
            <option value="">No início</option>${outras.map((x) => `<option value="${escapeHTML(x.id)}"${anterior && x.id === anterior.id ? ' selected' : ''}>Depois de: ${escapeHTML(curto(x.texto))}</option>`).join('')}</select></div>
        <label class="d-block mb-4"><input type="checkbox" id="qe-ativa"${p.ativa ? ' checked' : ''}> Usar no questionário</label>
        <p class="t-erro" id="qe-erro" role="alert"></p>
        <div class="d-flex gap-3"><button type="button" class="btn btn-primary" data-action="questionarioSalvarEditor">Salvar</button>
        <button type="button" class="btn" data-action="closeModal">Cancelar</button></div>`, 'modal-large');
}

window.questionarioSalvarEditor = async function () {
    if (!editor) return;
    const v = (id) => document.getElementById(id);
    const tema = v('qe-tema').value.trim();
    const texto = v('qe-texto').value.trim();
    if (!tema || !texto) { v('qe-erro').textContent = 'Informe o tema e o texto.'; return; }
    const corpo = { tema, texto, ativa: v('qe-ativa').checked };
    if (!editor.roteiro) {
        corpo.forma = document.querySelector('input[name="qe-forma"]:checked').value;
        const cond = v('qe-quando-condicao').checked && v('qe-mae').value;
        Object.assign(corpo, cond ? { depende_de: v('qe-mae').value, abre_com: v('qe-abre').value } : { depende_de: null, abre_com: null });
    }
    // desligar uma mãe que ainda está ligada tira as filhas do questionário: confirma com a contagem
    const p = editor.pergunta;
    const filhas = p && p.ativa && !corpo.ativa ? descendentes(editor.todas.filter((x) => x.ativa), p.id) : 0;
    if (filhas && !(await window.confirmar(`${filhas === 1 ? 'Uma pergunta depende' : `${filhas} perguntas dependem`} desta e ${filhas === 1 ? 'sai' : 'saem'} do questionário junto.`,
        { titulo: 'Desativar a pergunta', rotulo: 'Desativar' }))) return;
    try { await editor.salvar(corpo, v('qe-depois').value || null); }
    catch (e) { v('qe-erro').textContent = (e && e.message) || 'Não foi possível salvar.'; return; }
    editor = null;
    forceCloseModal();
};
```

Acertos depois de escrever, antes de rodar:
- Depois de salvar, fecha com `forceCloseModal` (o `closeModal` perguntaria se descarta o que foi digitado).
- `.t-erro`, `.d-block`, `.mb-4`, `.gap-3`, `.d-flex` — conferir que existem em `style.css` (`grep -n "^\.t-erro\|^\.d-block" frontend/src/style.css`); o que faltar entra no Passo 5.
- O teste espera `contagem(P,'modelo')` = `3 ativas · 1 desativada · 1 condicional · 1 pede anexo`: com `P`, ativas m/f/z = 3, condicional ligada só `f` = 1, anexo `f` = 1. Confere.

- [ ] **Passo 5: CSS** (fim de `frontend/src/style.css`)

```css
/* Questionário de fornecedor (spec 2026-12-02): recuo da pergunta condicionada, por nível da cadeia (até 5). */
.qe-nivel-1 { padding-left: 24px; border-left: 2px solid var(--border); }
.qe-nivel-2 { padding-left: 48px; border-left: 2px solid var(--border); }
.qe-nivel-3 { padding-left: 72px; border-left: 2px solid var(--border); }
.qe-nivel-4 { padding-left: 96px; border-left: 2px solid var(--border); }
.qe-nivel-5 { padding-left: 120px; border-left: 2px solid var(--border); }
.qe-condicao { font-size: var(--fs-xs); margin-top: 4px; }
.qe-topo { display: flex; flex-wrap: wrap; gap: 12px 16px; align-items: center; margin: 0 0 12px; }
```

- [ ] **Passo 6:** `cd frontend && npx vitest run test/questionario-editor.test.js test/catracas-visuais.test.js` → PASSA.

- [ ] **Passo 7: commit**

```bash
git add frontend/src frontend/test
git commit -m "feat: lista e janela de edição comuns do questionário de fornecedor"
```

### Tarefa 5: Tela de Modelos sobre o módulo comum

**Arquivos:** Modificar `frontend/src/views/modelos-fornecedor.js`; Teste `frontend/test/questionarios-fornecedor-view.test.js` (bloco "Modelos").

**Interfaces:**
- Consome: `montarQuestionario`, `contagem`, `abrirEditor` (Tarefa 4); rotas `PUT|POST /api/v1/fornecedor-modelos/:tipo/perguntas[/:id]`, `POST .../:id/mover` (Tarefa 1).
- Produz: `window.renderModelosFornecedor` (mesmo nome); `window.questionarioEditar(listaId, perguntaId)` despacha pela lista (`mf-lista` → Modelos, `qf-lista` → Questionários); `#mf-nova`, `#mf-previa` (o botão da Tarefa 7 liga a ação).

- [ ] **Passo 1: testes** — substituir o `describe('Modelos de avaliação de fornecedor (Conta e acessos)')` inteiro por:

```js
describe('Modelos de avaliação de fornecedor (Conta e acessos)', () => {
    it('lista legível: texto inteiro escapado, contagem, aviso de não revisadas que filtra', async () => {
        await window.renderModelosFornecedor(...tela());
        expect(el('h').textContent).toBe('Modelos de avaliação de fornecedor');
        expect([...document.querySelectorAll('[role="tab"]')].map((b) => b.textContent)).toEqual(['Crítico', 'Médio', 'Pequeno', 'Grande provedor']);
        expect(el('content').querySelector('b')).toBeNull();
        expect(el('content').textContent).toContain('1 ativa · 0 desativadas');
        expect(el('content').textContent).toContain('1 pergunta ainda não revisada');
        el('mf-ver-nao-revisadas').click();
        expect(el('mf-lista-f-situacao').value).toBe('nao_revisada');
        expect(el('content').querySelectorAll('input.form-input[id^="mf-texto-"]').length).toBe(0); // sem campos na lista
        expect(el('content').querySelectorAll('.btn-primary').length).toBe(1);
    });

    it('Editar abre a janela; Salvar grava pelo PUT e move quando a posição mudou', async () => {
        await window.renderModelosFornecedor(...tela());
        window.questionarioEditar('mf-lista', 'c1');
        expect(el('modal-content').textContent).toContain('Editar pergunta');
        el('qe-texto').value = 'Texto novo';
        el('qe-depois').value = '';
        await window.questionarioSalvarEditor();
        expect(apiMock).toHaveBeenCalledWith('PUT', '/api/v1/fornecedor-modelos/critico/perguntas/c1', expect.objectContaining({ texto: 'Texto novo' }));
        expect(apiMock).not.toHaveBeenCalledWith('POST', '/api/v1/fornecedor-modelos/critico/perguntas/c1/mover', expect.anything()); // já era a primeira
    });

    it('Nova pergunta cria e depois move para a posição escolhida', async () => {
        apiMock.mockImplementation(async (metodo, caminho) => {
            if (metodo === 'GET') return MODELOS;
            if (metodo === 'POST' && caminho.endsWith('/perguntas')) return { id: 'novo' };
            return { ok: true };
        });
        await window.renderModelosFornecedor(...tela());
        el('mf-nova').click();
        el('qe-tema').value = 'Auditoria';
        el('qe-texto').value = 'Há relatório?';
        el('qe-depois').value = '';
        await window.questionarioSalvarEditor();
        expect(apiMock).toHaveBeenCalledWith('POST', '/api/v1/fornecedor-modelos/critico/perguntas', expect.objectContaining({ tema: 'Auditoria', texto: 'Há relatório?' }));
        expect(apiMock).toHaveBeenCalledWith('POST', '/api/v1/fornecedor-modelos/critico/perguntas/novo/mover', { depois_de: null });
    });

    it('o consultor só lê: sem Editar nem Nova pergunta; o prazo aparece em texto', async () => {
        apiMock.mockImplementation(async () => ({ ...MODELOS, pode_editar: false }));
        await window.renderModelosFornecedor(...tela());
        expect(el('mf-nova')).toBeNull();
        expect(el('content').querySelector('[data-action="questionarioEditar"]')).toBeNull();
        expect(el('content').textContent).toContain('Validade máxima da avaliação: 12 meses');
    });

    it('o grande provedor é roteiro: sem coluna Resposta', async () => {
        await window.renderModelosFornecedor(...tela());
        window.modelosFornecedorAba(null, 'grande_provedor');
        expect(el('content').textContent).toContain('Não vai ao fornecedor');
        expect([...el('content').querySelectorAll('th')].map((t) => t.textContent)).not.toContain('Resposta');
    });
});
```

No `beforeEach` do arquivo, garantir o modal: `document.body.innerHTML = '<h1 id="h"></h1><div id="a"></div><div id="content"></div><div id="modal-overlay"><div id="modal"><div id="modal-content"></div></div></div>';`.
Na fixture `pergunta()`, acrescentar `forma: 'escolha', depende_de: null, abre_com: null`.

- [ ] **Passo 2:** `cd frontend && npx vitest run test/questionarios-fornecedor-view.test.js` → FALHA.

- [ ] **Passo 3: reescrever o `painel` e as ações** em `frontend/src/views/modelos-fornecedor.js`. Mantêm-se: `TIPOS_MODELO`, `estado`, `desenhar` (abas), `carregar`, `renderModelosFornecedor`, `redesenhar`, `irParaAba`, as duas funções de aba e `salvarPrazoModelo`. Saem: `ORIGEM`, as funções `salvarPerguntaModelo` e `criarPerguntaModelo`, o import de `camposDaCondicao`, `condicaoLida`, `textoDaCondicao`, `seletorDeForma`, `rotuloDaForma`. Novo `painel`:

```js
import { montarQuestionario, contagem, abrirEditor } from '../questionario-editor.js';

function painel(m, editar) {
    const roteiro = m.tipo === 'grande_provedor';
    const naoRevisadas = m.perguntas.filter((p) => p.ativa && p.origem === 'padrao').length;
    const prazo = editar
        ? `<div class="d-flex flex-wrap items-end gap-3 mb-4"><div class="form-group"><label class="form-label" for="mf-prazo">Validade máxima da avaliação (meses)</label>
            <input class="form-input" id="mf-prazo" type="number" min="1" max="60" value="${escapeHTML(String(m.prazo_meses))}"></div>
            <button class="btn btn-sm" data-action="salvarPrazoModelo" data-args='${args(m.tipo)}'>Salvar prazo</button></div>`
        : `<p>Validade máxima da avaliação: ${escapeHTML(String(m.prazo_meses))} meses.</p>`;
    return `<p class="t-dim">${roteiro ? 'Roteiro que a equipe confere no trust center do grande provedor. Não vai ao fornecedor.'
        : 'O fornecedor deste tipo recebe este questionário. Um envio já feito guarda as perguntas da época.'}</p>
        ${prazo}
        ${naoRevisadas ? `<p class="t-aviso">${naoRevisadas === 1 ? '1 pergunta ainda não revisada' : `${naoRevisadas} perguntas ainda não revisadas`}.
            <button type="button" class="btn btn-ghost btn-sm" id="mf-ver-nao-revisadas" data-action="mfVerNaoRevisadas">Ver quais</button></p>` : ''}
        <div class="qe-topo"><span>${escapeHTML(contagem(m.perguntas, 'modelo'))}</span>
            ${editar ? `<button type="button" class="btn btn-sm" id="mf-nova" data-action="mfNovaPergunta">${roteiro ? 'Novo item' : 'Nova pergunta'}</button>` : ''}
            ${roteiro ? '' : '<button type="button" class="btn btn-primary btn-sm" id="mf-previa" data-action="mfPrevia">Ver como o fornecedor</button>'}</div>
        <div id="mf-lista-alvo"></div>`;
}
```

Em `desenhar`, depois de `c.innerHTML = …`, montar a lista:

```js
    montarQuestionario(el('mf-lista-alvo'), { id: 'mf-lista', modo: 'modelo', perguntas: m.perguntas, editar: !!dados.pode_editar, roteiro: m.tipo === 'grande_provedor' });
```

Trocar o parágrafo de abertura de `desenhar` por: `O tipo do fornecedor escolhe o modelo. Cada projeto herda o modelo e pode desligar perguntas ou acrescentar as próprias, em Fornecedores &gt; Questionários.` (o texto atual já é esse; manter).

Ações novas:

```js
const modeloAtual = () => estado.dados.modelos.find((x) => x.tipo === estado.aba) || estado.dados.modelos[0];

window.mfVerNaoRevisadas = () => {
    const sel = el('mf-lista-f-situacao');
    sel.value = 'nao_revisada';
    window.listaFiltrar('mf-lista', 'situacao', 'nao_revisada');
};

/** Grava os campos e, se a posição mudou, move. Erro sobe para a janela (`abrirEditor` mostra a mensagem). */
async function gravarModelo(m, pergunta, corpo, depoisDe) {
    const base = `/api/v1/fornecedor-modelos/${m.tipo}/perguntas`;
    const id = pergunta ? pergunta.id : (await api('POST', base, corpo)).id;
    if (pergunta) await api('PUT', `${base}/${id}`, corpo);
    const i = m.perguntas.findIndex((x) => x.id === id);
    const antes = pergunta ? (m.perguntas[i - 1] || null) : null;
    if (!pergunta || (antes ? antes.id : null) !== depoisDe) await api('POST', `${base}/${id}/mover`, { depois_de: depoisDe });
    showToast(pergunta ? 'Pergunta salva.' : 'Pergunta adicionada.', 'success');
    await redesenhar();
}

window.mfNovaPergunta = () => {
    const m = modeloAtual();
    abrirEditor({ pergunta: null, todas: m.perguntas, roteiro: m.tipo === 'grande_provedor', titulo: m.tipo === 'grande_provedor' ? 'Novo item' : 'Nova pergunta',
        salvar: (corpo, depoisDe) => gravarModelo(m, null, corpo, depoisDe) });
};

// "Editar" da linha: a lista é a mesma das duas telas, então a ação despacha pelo id da lista.
const editores = (window.__editoresQuestionario ||= {});
editores['mf-lista'] = (id) => {
    const m = modeloAtual();
    const p = m.perguntas.find((x) => x.id === id);
    if (!p) return;
    abrirEditor({ pergunta: p, todas: m.perguntas, roteiro: m.tipo === 'grande_provedor', titulo: m.tipo === 'grande_provedor' ? 'Editar item' : 'Editar pergunta',
        salvar: (corpo, depoisDe) => gravarModelo(m, p, corpo, depoisDe) });
};
window.questionarioEditar = (lista, id) => (window.__editoresQuestionario[lista] || (() => {}))(id);
```

Notas:
- Nova pergunta sem posição escolhida = "No início" (`depois_de: null`) só se a pessoa escolher; o padrão do seletor para pergunta nova é a última (`todas.at(-1)`), então o `mover` vai para o fim, que é onde o servidor já a pôs (inofensivo).
- O roteiro do grande provedor: `abrirEditor` com `roteiro: true` não manda `forma` nem condição (o servidor recusa condição no roteiro).

- [ ] **Passo 4:** rodar → PASSA. Rodar também `npx vitest run test/catracas-visuais.test.js test/papeis-admin.test.js test/n360-entrada.test.js`.

- [ ] **Passo 5: commit** `git commit -am "feat: tela de modelos de fornecedor com lista legível e janela de edição"`

### Tarefa 6: Tela de Questionários do projeto sobre o módulo comum

**Arquivos:** Modificar `frontend/src/views/questionarios-fornecedor.js`; Teste `frontend/test/questionarios-fornecedor-view.test.js` (bloco "Questionários").

**Interfaces:**
- Consome: `montarQuestionario`, `contagem`, `abrirEditor`, `descendentes` (Tarefa 4); rotas `PUT .../perguntas/modelo/:id`, `POST|PUT .../perguntas[/:id]`, `POST .../perguntas/:id/mover`.
- Produz: `window.renderQuestionariosFornecedor` (mesmo nome); `window.questionarioUsar(id, usar)`; editor registrado como `editores['qf-lista']`; `#qf-nova`, `#qf-previa`.

- [ ] **Passo 1: testes** — substituir o `describe` dos Questionários por:

```js
describe('Questionários do projeto (n.privacy)', () => {
    it('uma lista só: do modelo e do projeto, com selos; por padrão só as usadas', async () => {
        await window.renderQuestionariosFornecedor(...tela());
        expect(el('h').textContent).toBe('Questionários');
        const corpo = el('qf-lista-corpo').textContent;
        expect(corpo).toContain('Do modelo');
        expect(corpo).toContain('Do projeto');
        expect(corpo).not.toContain('m2'); // m2 não é usada
        expect(el('content').querySelector('i')).toBeNull();
    });

    it('pergunta do modelo: Tirar deste projeto confirma as filhas e chama o ajuste', async () => {
        await window.renderQuestionariosFornecedor(...tela());
        await window.questionarioUsar('m1', false);
        expect(apiMock).toHaveBeenCalledWith('PUT', '/api/v1/projects/p1/homologacoes/perguntas/modelo/m1', { ativa: false });
    });

    it('pergunta própria: Editar abre a janela e grava pela rota do projeto', async () => {
        await window.renderQuestionariosFornecedor(...tela());
        window.questionarioEditar('qf-lista', 'q9');
        el('qe-texto').value = 'Outro texto';
        await window.questionarioSalvarEditor();
        expect(apiMock).toHaveBeenCalledWith('PUT', '/api/v1/projects/p1/homologacoes/perguntas/q9', expect.objectContaining({ texto: 'Outro texto' }));
    });

    it('o cliente só lê', async () => {
        S.user = { id: 'u2', role: 'org_admin' };
        await window.renderQuestionariosFornecedor(...tela());
        expect(el('qf-nova')).toBeNull();
        expect(el('content').querySelector('[data-action="questionarioEditar"], [data-action="questionarioUsar"]')).toBeNull();
    });
});
```

Na fixture `QUESTIONARIO`, acrescentar `forma: 'escolha', depende_de: null, abre_com: null` em cada pergunta.

- [ ] **Passo 2:** rodar → FALHA.

- [ ] **Passo 3: reescrever** `questionarios-fornecedor.js`. Mantêm-se: `TIPOS`, `podeEditar`, `projetoAtivo`, `args`, `el`, `falha`, `estado`, `carregar`, `redesenhar`, `renderQuestionariosFornecedor`, `irParaAba` e as funções de aba. Saem: `descendentes` local (vem do módulo), `blocoModelo`, `blocoProjeto`, `salvarPerguntaProjeto`, `criarPerguntaProjeto`, `usarPerguntaModelo` e os imports de `pergunta-condicao.js`. Novo `desenhar`:

```js
import { montarQuestionario, contagem, abrirEditor, descendentes } from '../questionario-editor.js';

function desenhar(c) {
    const { dados, aba } = estado;
    const editar = podeEditar();
    c.innerHTML = `<p class="t-dim mb-4">O tipo do fornecedor escolhe o questionário. As perguntas do modelo vêm da consultoria; aqui você escolhe
        se usa cada uma neste projeto e acrescenta as próprias. Um envio já feito guarda as perguntas da época.</p>
        <div class="at-abas" role="tablist" aria-label="Tipos de fornecedor">${TIPOS.map(([id, r]) =>
            `<button type="button" role="tab" class="at-aba" id="qf-aba-${id}" aria-controls="qf-painel" aria-selected="${id === aba}" tabindex="${id === aba ? 0 : -1}"
                data-action="questionariosAba" data-action-keydown="questionariosTecla" data-arg-event data-args='${args(id)}'>${escapeHTML(r)}</button>`).join('')}</div>
        <div role="tabpanel" id="qf-painel" aria-labelledby="qf-aba-${aba}" tabindex="0">
            <p>Validade máxima da avaliação deste tipo: ${escapeHTML(String(dados.prazo_meses))} meses.</p>
            <div class="qe-topo"><span>${escapeHTML(contagem(dados.perguntas, 'projeto'))}</span>
                ${editar ? '<button type="button" class="btn btn-sm" id="qf-nova" data-action="qfNovaPergunta">Nova pergunta deste projeto</button>' : ''}
                <button type="button" class="btn btn-primary btn-sm" id="qf-previa" data-action="qfPrevia">Ver como o fornecedor</button></div>
            <div id="qf-lista-alvo"></div>
        </div>`;
    montarQuestionario(el('qf-lista-alvo'), { id: 'qf-lista', modo: 'projeto', perguntas: dados.perguntas, editar });
}
```

Ações:

```js
const proprias = () => estado.dados.perguntas.filter((p) => p.fonte === 'projeto');
const avisoDeFilhas = (n) => `${n === 1 ? 'Uma pergunta depende' : `${n} perguntas dependem`} desta e ${n === 1 ? 'sai' : 'saem'} do questionário junto.`;

window.questionarioUsar = async function (id, usar) {
    const usadas = estado.dados.perguntas.filter((x) => x.fonte === 'modelo' && x.usada);
    const filhas = usar ? 0 : descendentes(usadas, id);
    if (filhas && !(await window.confirmar(avisoDeFilhas(filhas), { titulo: 'Tirar a pergunta deste projeto', rotulo: 'Tirar' }))) return;
    try { await api('PUT', `/api/v1/projects/${estado.projeto}/homologacoes/perguntas/modelo/${id}`, { ativa: usar }); }
    catch (e) { falha(e, 'Não foi possível ajustar a pergunta'); return; }
    showToast(usar ? 'Pergunta usada neste projeto.' : 'Pergunta fora deste projeto.', 'success');
    await redesenhar();
};

// Pergunta própria: os campos e, se a posição mudou entre as próprias, o mover. A posição só ordena entre as próprias (o modelo vem antes no envio).
async function gravarPropria(pergunta, corpo, depoisDe) {
    const base = `/api/v1/projects/${estado.projeto}/homologacoes/perguntas`;
    const lista = proprias();
    const id = pergunta ? pergunta.id : (await api('POST', base, { ...corpo, tipo: estado.aba })).id;
    if (pergunta) await api('PUT', `${base}/${id}`, corpo);
    const i = lista.findIndex((x) => x.id === id);
    const antes = pergunta ? (lista[i - 1] || null) : null;
    if (!pergunta || (antes ? antes.id : null) !== depoisDe) await api('POST', `${base}/${id}/mover`, { depois_de: depoisDe });
    showToast(pergunta ? 'Pergunta salva.' : 'Pergunta adicionada.', 'success');
    await redesenhar();
}

window.qfNovaPergunta = () => abrirEditor({ pergunta: null, todas: proprias(), titulo: 'Nova pergunta deste projeto', salvar: (corpo, d) => gravarPropria(null, corpo, d) });
const editores = (window.__editoresQuestionario ||= {});
editores['qf-lista'] = (id) => {
    const p = proprias().find((x) => x.id === id);
    if (p) abrirEditor({ pergunta: p, todas: proprias(), titulo: 'Editar pergunta deste projeto', salvar: (corpo, d) => gravarPropria(p, corpo, d) });
};
window.questionarioEditar = (lista, id) => (window.__editoresQuestionario[lista] || (() => {}))(id);
```

Notas:
- A pergunta própria nova vale para o tipo da aba (`tipo: estado.aba`). A escolha "todos os tipos" sai da tela nesta versão; o servidor continua aceitando `tipo: null` (o agente usa). Se o dono pedir, volta como campo da janela.
- O ajuste da pergunta própria só tem mãe entre as próprias (`todas: proprias()`), a regra que o servidor já aplica.
- `window.questionarioEditar` é definido igual nas duas telas (mesmo corpo); o último import vence sem efeito.

- [ ] **Passo 4:** `cd frontend && npx vitest run test/questionarios-fornecedor-view.test.js test/catracas-visuais.test.js test/casca-menu.test.js test/produto.test.js` → PASSA.

- [ ] **Passo 5: commit** `git commit -am "feat: questionários do projeto com lista legível e janela de edição"`

### Tarefa 7: "Ver como o fornecedor"

**Arquivos:**
- Criar: `frontend/src/homologacao-visiveis.js`, `frontend/src/questionario-previa.js`, `frontend/test/questionario-previa.test.js`
- Modificar: `frontend/src/views/modelos-fornecedor.js`, `frontend/src/views/questionarios-fornecedor.js`, `src/services/homologacao-condicao.ts` e `frontend/public/homologacao.js` (só o comentário que lista as cópias)

**Interfaces:**
- Consome: `GET /api/v1/fornecedor-modelos/:tipo/previa`, `GET /api/v1/projects/:id/homologacoes/perguntas/previa?tipo=` (Tarefa 2).
- Produz: `visiveis(perguntas, respostas): Set<string>`; `abrirPrevia(perguntas): void`; `window.mfPrevia()`, `window.qfPrevia()`.

- [ ] **Passo 1: testes** (`frontend/test/questionario-previa.test.js`)

```js
import { describe, it, expect, beforeEach } from 'vitest';
import casos from '../../test/fixtures/homologacao-visiveis.json';
import '../src/globals.js';
import { visiveis } from '../src/homologacao-visiveis.js';
import { abrirPrevia } from '../src/questionario-previa.js';

describe('visiveis (terceira cópia)', () => {
    it.each(casos)('$nome', ({ perguntas, respostas, visiveis: esperado }) => {
        expect([...visiveis(perguntas, respostas)].sort()).toEqual([...esperado].sort());
    });
});

describe('pré-visualização', () => {
    beforeEach(() => { document.body.innerHTML = '<div id="modal-overlay"><div id="modal"><div id="modal-content"></div></div></div>'; });
    const P = [
        { id: 'm', tema: 'Nuvem', texto: 'Usa <b>nuvem</b>?', forma: 'escolha', depende_de: null, abre_com: null },
        { id: 'f', tema: 'Nuvem', texto: 'Tem contrato?', forma: 'documento', depende_de: 'm', abre_com: 'positiva' },
        { id: 't', tema: 'Outros', texto: 'Descreva', forma: 'texto', depende_de: null, abre_com: null },
    ];
    const marcar = (id, v) => {
        const r = document.querySelector(`[data-previa="${id}"] input[value="${v}"]`);
        r.checked = true;
        r.dispatchEvent(new Event('change', { bubbles: true }));
    };
    it('mostra as perguntas escapadas, abre e fecha a filha, conta as visíveis', () => {
        abrirPrevia(P);
        const c = document.getElementById('modal-content');
        expect(c.querySelector('b')).toBeNull();
        expect(c.querySelector('[data-previa="f"]').hidden).toBe(true);
        expect(document.getElementById('qp-contagem').textContent).toBe('2 perguntas visíveis');
        marcar('m', 'sim');
        expect(c.querySelector('[data-previa="f"]').hidden).toBe(false);
        expect(document.getElementById('qp-contagem').textContent).toBe('3 perguntas visíveis');
        expect(c.querySelector('[data-previa="f"] input[type="file"]').disabled).toBe(true);
        marcar('m', 'na');
        expect(c.querySelector('[data-previa="f"]').hidden).toBe(true);
    });
});
```

- [ ] **Passo 2:** rodar → FALHA.

- [ ] **Passo 3: `frontend/src/homologacao-visiveis.js`**

```js
// Terceira cópia de `visiveis` (as outras: src/services/homologacao-condicao.ts e frontend/public/homologacao.js). As três são conferidas
// com os mesmos casos (test/fixtures/homologacao-visiveis.json): mudar a regra é mudar as três.
const ABRE = { positiva: ['sim', 'parcial'], negativa: ['nao'] };
const MAX_NIVEIS = 5;

export function visiveis(perguntas, respostas) {
    const porId = new Map(perguntas.map((p) => [p.id, p]));
    const ve = (p, nivel) => {
        if (!p.depende_de || !p.abre_com) return true;
        if (nivel >= MAX_NIVEIS) return false;
        const mae = porId.get(p.depende_de);
        return !!mae && (ABRE[p.abre_com] || []).includes((respostas[mae.id] || {}).resposta || '') && ve(mae, nivel + 1);
    };
    return new Set(perguntas.filter((p) => ve(p, 0)).map((p) => p.id));
}
```

Atualizar os comentários do espelho em `src/services/homologacao-condicao.ts` (cabeçalho) e em `frontend/public/homologacao.js` (linha 13) para citar as três cópias.

- [ ] **Passo 4: `frontend/src/questionario-previa.js`**

```js
import { escapeHTML, openModal } from './ui.js';
import { visiveis } from './homologacao-visiveis.js';

// "Ver como o fornecedor" (spec 2026-12-02): o questionário montado como no envio, com respostas que só abrem e fecham perguntas.
// Nada é gravado; fechar descarta. A lista vem do servidor (as rotas `previa`), então é a mesma que o envio congelaria.
const OPCOES = [['sim', 'Sim'], ['nao', 'Não'], ['parcial', 'Parcial'], ['na', 'Não se aplica']];
let perguntas = [];

function controle(p) {
    if (p.forma === 'texto') return `<textarea class="form-input" rows="2" aria-label="${escapeHTML(p.texto)}"></textarea>`;
    if (p.forma === 'documento') return `<input type="file" disabled aria-label="${escapeHTML(p.texto)}"><p class="t-dim">Na página real o fornecedor anexa o arquivo aqui.</p>`;
    return OPCOES.map(([v, r]) => `<label class="d-block"><input type="radio" name="qp-${escapeHTML(p.id)}" value="${v}" data-action-change="questionarioPreviaMudou"> ${r}</label>`).join('');
}

function atualizar() {
    const respostas = {};
    for (const p of perguntas) {
        const marcada = document.querySelector(`input[name="qp-${CSS.escape(p.id)}"]:checked`);
        if (marcada) respostas[p.id] = { resposta: marcada.value };
    }
    const ve = visiveis(perguntas, respostas);
    for (const p of perguntas) document.querySelector(`[data-previa="${CSS.escape(p.id)}"]`).hidden = !ve.has(p.id);
    document.getElementById('qp-contagem').textContent = `${ve.size} ${ve.size === 1 ? 'pergunta visível' : 'perguntas visíveis'}`;
}

export function abrirPrevia(lista) {
    perguntas = lista;
    openModal(`<h2 class="modal-title">Como o fornecedor vê</h2>
        <p class="t-dim">Responda para ver as perguntas que abrem e fecham. Nada é gravado.</p>
        <p id="qp-contagem" role="status"></p>
        ${lista.map((p) => `<fieldset class="form-group" data-previa="${escapeHTML(p.id)}"><legend class="form-label">${escapeHTML(p.tema)}: ${escapeHTML(p.texto)}</legend>${controle(p)}</fieldset>`).join('')}`, 'modal-large');
    atualizar();
}

window.questionarioPreviaMudou = () => atualizar();
```

Conferir como a delegação chama `data-action-change` (`grep -n "data-action-change" frontend/src/main.js frontend/src/globals.js | head -3`): o teste dispara `change` com `bubbles: true`; se a delegação não estiver montada no jsdom do teste, troque no teste o `dispatchEvent` por `window.questionarioPreviaMudou()` depois de marcar. O `CSS.escape` existe no jsdom; se não existir, use os ids direto (são ids gerados pelo servidor, sem aspas).

- [ ] **Passo 5: ligar nas telas.**

Em `modelos-fornecedor.js`:

```js
import { abrirPrevia } from '../questionario-previa.js';
window.mfPrevia = async () => {
    try { abrirPrevia((await api('GET', `/api/v1/fornecedor-modelos/${modeloAtual().tipo}/previa`)).perguntas); }
    catch (e) { falha(e, 'Não foi possível montar a pré-visualização'); }
};
```

Em `questionarios-fornecedor.js`:

```js
import { abrirPrevia } from '../questionario-previa.js';
window.qfPrevia = async () => {
    try { abrirPrevia((await api('GET', `/api/v1/projects/${estado.projeto}/homologacoes/perguntas/previa?tipo=${estado.aba}`)).perguntas); }
    catch (e) { falha(e, 'Não foi possível montar a pré-visualização'); }
};
```

E um caso em cada `describe` da view (`frontend/test/questionarios-fornecedor-view.test.js`), com o mock devolvendo `{ perguntas: [] }` para caminhos que terminam em `/previa` ou contêm `/previa?`:

```js
    it('Ver como o fornecedor pede a prévia ao servidor', async () => {
        await window.renderModelosFornecedor(...tela());
        await window.mfPrevia();
        expect(apiMock).toHaveBeenCalledWith('GET', '/api/v1/fornecedor-modelos/critico/previa');
        expect(el('modal-content').textContent).toContain('Como o fornecedor vê');
    });
```

(e o equivalente com `qfPrevia` e `/api/v1/projects/p1/homologacoes/perguntas/previa?tipo=medio`.)

- [ ] **Passo 6:** `cd frontend && npx vitest run test/questionario-previa.test.js test/questionarios-fornecedor-view.test.js test/homologacao-condicao.test.js` e `npx vitest run test/homologacao-condicao.test.ts` na raiz → PASSA.

- [ ] **Passo 7: commit** `git commit -am "feat: ver o questionário como o fornecedor"`

### Tarefa 8: E2E, documentação e portão

**Arquivos:** Criar `frontend/e2e/questionario-editor.spec.js`; Modificar `AGENTS.md`, `CHANGELOG.md`, `docs/superpowers/INDEX.md`.

- [ ] **Passo 1: E2E** (`frontend/e2e/questionario-editor.spec.js`; molde de `frontend/e2e/fornecedores.spec.js`)

```js
import { test, expect } from '@playwright/test';
import { servirShell, aguardarBoot } from './shell.js';

// Modelos de fornecedor (spec 2026-12-02): filtrar, editar pela janela, mover e ver como o fornecedor. API mockada com estado; dados fictícios.
const USER = { id: 'u1', email: 'admin@ness.io', name: 'Admin', role: 'consultoria_admin' };

async function mockApi(page) {
  await servirShell(page);
  const perguntas = [
    { id: 'm', tema: 'Nuvem', texto: 'Usa nuvem?', ordem: 10, ativa: 1, origem: 'padrao', forma: 'escolha', depende_de: null, abre_com: null },
    { id: 'f', tema: 'Nuvem', texto: 'Tem contrato de nuvem?', ordem: 20, ativa: 1, origem: 'padrao', forma: 'escolha', depende_de: 'm', abre_com: 'positiva' },
    { id: 'z', tema: 'Seguro', texto: 'Tem seguro?', ordem: 30, ativa: 1, origem: 'padrao', forma: 'escolha', depende_de: null, abre_com: null },
  ];
  const modelo = (tipo) => ({ tipo, prazo_meses: 12, origem: 'padrao', a_validar: true, perguntas: tipo === 'critico' ? perguntas : [] });
  await page.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    const method = route.request().method();
    const json = (o, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(o) });
    if (path === '/api/v1/auth/login') return json({ token: 'e2e-fake-token', user: USER });
    if (path === '/api/v1/auth/me') return json({ user: USER });
    if (path === '/api/v1/fornecedor-modelos' && method === 'GET') return json({ pode_editar: true, modelos: ['critico', 'medio', 'pequeno', 'grande_provedor'].map(modelo) });
    if (path === '/api/v1/fornecedor-modelos/critico/previa') return json({ perguntas: perguntas.filter((p) => p.ativa) });
    const editar = path.match(/^\/api\/v1\/fornecedor-modelos\/critico\/perguntas\/([^/]+)$/);
    if (editar && method === 'PUT') { Object.assign(perguntas.find((p) => p.id === editar[1]), route.request().postDataJSON(), { origem: 'consultoria' }); return json({ ok: true }); }
    const mover = path.match(/^\/api\/v1\/fornecedor-modelos\/critico\/perguntas\/([^/]+)\/mover$/);
    if (mover) {
      const { depois_de } = route.request().postDataJSON();
      const p = perguntas.splice(perguntas.findIndex((x) => x.id === mover[1]), 1)[0];
      perguntas.splice(depois_de ? perguntas.findIndex((x) => x.id === depois_de) + 1 : 0, 0, p);
      return json({ ok: true });
    }
    return json(method === 'GET' ? [] : { ok: true });
  });
}

test('filtrar, editar pela janela, mover e ver como o fornecedor', async ({ page }) => {
  await mockApi(page);
  await page.goto('/');
  await page.fill('#login-email', USER.email);
  await page.fill('#login-password', 'senha-e2e');
  await page.click('#login-submit');
  await aguardarBoot(page);
  await page.goto('/?tela=modelos-fornecedor');
  await aguardarBoot(page);
  await expect(page.locator('#header-title')).toHaveText('Modelos de avaliação de fornecedor');

  await page.selectOption('#mf-lista-f-tema', 'Seguro');
  await expect(page.locator('#mf-lista-corpo tbody tr')).toHaveCount(1);
  await page.selectOption('#mf-lista-f-tema', '');

  await page.locator('#mf-lista-corpo tr', { hasText: 'Tem seguro?' }).getByRole('button', { name: /Editar/ }).click();
  await page.fill('#qe-texto', 'Tem seguro de responsabilidade?');
  await page.selectOption('#qe-depois', '');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.locator('#mf-lista-corpo tbody tr').first()).toContainText('Tem seguro de responsabilidade?');

  await page.click('#mf-previa');
  await expect(page.locator('[data-previa="f"]')).toBeHidden();
  await page.locator('[data-previa="m"] input[value="sim"]').check();
  await expect(page.locator('[data-previa="f"]')).toBeVisible();
});
```

Se o boot do n.360 não abrir a tela pelo `?tela=` depois do login (o `telaPedida` só lê no boot), entre direto com `page.goto('/?tela=modelos-fornecedor')` antes do login e confira o comportamento em `frontend/e2e/n360.spec.js` (`grep -n "tela=" frontend/e2e/n360.spec.js`).

- [ ] **Passo 2:** `cd frontend && npm run build && npx playwright test e2e/questionario-editor.spec.js --trace off` (com `PW_EXECUTABLE_PATH=/opt/pw-browsers/chromium` na nuvem, como no `gate-nuvem.sh`) → PASSA.

- [ ] **Passo 3: documentação.**
  - `AGENTS.md`, no parágrafo "Modelos da consultoria (migration 0106 …)": trocar "Telas: … (`views/modelos-fornecedor.js`) e Fornecedores > Questionários … (`views/questionarios-fornecedor.js`)" por um trecho que diga: as duas telas usam `frontend/src/questionario-editor.js` (lista por `montarLista`, edição numa janela, posição pela rota `POST …/perguntas/:id/mover`, que renumera o conjunto de 10 em 10 sem mudar a origem) e "Ver como o fornecedor" (`frontend/src/questionario-previa.js`, sobre `GET /fornecedor-modelos/:tipo/previa` e `GET …/homologacoes/perguntas/previa?tipo=`, que devolvem o que o envio congelaria, sem as perguntas de OT); e que `visiveis` agora tem TRÊS cópias (`frontend/src/homologacao-visiveis.js` é a terceira), conferidas pela mesma fixture.
  - `CHANGELOG.md`: entrada do dia, curta.
  - `docs/superpowers/INDEX.md`: a linha da spec de 2026-12-02 passa a "construída", com o PR e este plano.
  - Mover este plano para `docs/arquivo/planos/` no PR final, como os anteriores.

- [ ] **Passo 4: portão completo.** Na nuvem: `GATE_SEM_STATUS=1 PW_EXECUTABLE_PATH=/opt/pw-browsers/chromium bash <scratchpad>/gate-nuvem.sh` sem mexer na árvore durante a execução; colar o fim da saída. Depois o dono grava `gate/local` e faz o merge.

- [ ] **Passo 5: commit** `git commit -am "docs: editor do questionário de fornecedor"`

---

## Autoconferência

- Spec §1 (lista): Tarefas 3, 4, 5, 6. §2 (janela): Tarefa 4, ligada em 5 e 6. §3 (mover): Tarefa 1. §4 (prévia): Tarefas 2 e 7. §5 (fora): nada.
  §6 (testes): cada tarefa. §7 (fatias): Tarefa 1+2 = fatia 1; 3+4+5 = fatia 2; 6 = fatia 3; 7 = fatia 4.
- Diferença assumida da spec: a pergunta própria nova vale para o tipo da aba (a escolha "todos os tipos" sai da tela; o servidor e o agente seguem aceitando `tipo: null`). Avisar o dono no PR.
- Nomes usados entre tarefas: `reordenar`, `moverPerguntaModelo`, `moverPergunta`, `perguntaMoverSchema`, `previaDoModelo`, `perguntasParaEnvio`,
  `montarQuestionario`, `contagem`, `abrirEditor`, `descendentes`, `niveis`, `situacoesDe`, `visiveis`, `abrirPrevia`, ids `mf-lista`/`qf-lista`,
  `qe-*` na janela, `qp-contagem` e `data-previa` na prévia.
