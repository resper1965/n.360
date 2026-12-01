# Questionário do fornecedor: condição, formas e anexo — Plano de implementação

> **Para quem executa (agente):** SUB-SKILL OBRIGATÓRIA: use `subagent-driven-development` (recomendado) ou `executing-plans` para
> executar tarefa a tarefa. Os passos usam caixas (`- [ ]`) para acompanhar.

**Objetivo:** o questionário de homologação do fornecedor passa a ter pergunta condicionada, três formas de resposta (escolha, texto,
documento com anexo) e o catálogo da planilha de sugestão como modelo padrão.

**Arquitetura:** a condição mora em duas colunas da pergunta (`depende_de`, `abre_com`) e vai congelada no envio. Uma função pura,
`visiveis`, decide o que aparece; servidor e página pública usam a mesma regra, conferida por teste com os mesmos casos. O anexo é
uma tabela nova com arquivo no R2, gravada pelo link público e imutável depois do envio.

**Stack:** Cloudflare Workers (Hono), D1, R2, zod, Vitest com `cloudflare:test` (D1 real), frontend Vanilla JS com jsdom.

**Spec:** `docs/superpowers/specs/2026-11-30-questionario-condicionado-e-anexo-design.md`. Leia antes de começar; o plano parte dela.

**Dados:** `docs/superpowers/plans/2026-11-30-questionario-condicionado-perguntas.json` (as 167 perguntas da seção 9 da spec, com o
texto inteiro; usado na Parte 3).

## Restrições globais

- Três PRs, nesta ordem: Parte 1 (condição), Parte 2 (formas e anexo), Parte 3 (conteúdo). Cada um passa o portão sozinho.
- Uma migration só, a **0123**, na Parte 1. Antes de numerar, confira a `main`: `git ls-tree --name-only origin/main migrations/ | tail -2`.
  Se a 0123 já existir, use o próximo número e troque-o em todo o plano.
- Schema muda em dois lugares: `schema.sql` (índice e gatilho depois da tabela) e a migration.
- Teste de banco usa o D1 real (`applySchema` de `test/helpers/d1.ts`). Nada de dublê do D1.
- Produto em PT-BR: mensagem de erro, comentário e texto de tela em português. Sem ícone, sem itálico, sem `onclick=` nem `<script>` inline.
- Token do fornecedor só no CORPO da requisição. Token inválido, vencido, enviado ou cancelado: o mesmo 404 `{ error: 'Link inválido ou expirado' }`.
- Condição: `positiva` abre com `sim` ou `parcial`; `negativa` abre com `nao`; `na` nunca abre.
- Anexo: PDF, DOC, DOCX, PNG, JPG; 10 MB por arquivo; 3 por pergunta; 100 arquivos e 300 MB por homologação.
- `tema` até 80 caracteres, `texto` até 500. Pergunta não se apaga: desativa.
- Não subir o número de `any` (`test/any-catraca.test.ts`). Tipar o que tocar.
- Commits pequenos, um por tarefa, terminando com as linhas de atribuição da sessão.
- Verificação antes de cada PR: `npx tsc --noEmit`, `npm test -- --run`, `cd frontend && npm test && npm run build`.

## Mapa de arquivos

| Arquivo | Papel |
|---|---|
| `migrations/0123_questionario_condicao_anexo.sql` (novo) | colunas, tabela de anexos, gatilhos |
| `schema.sql` | o mesmo, para banco novo |
| `src/services/homologacao-condicao.ts` (novo) | funções puras: `visiveis`, `respondida`, `semOrfas`, `recusaDaCondicao` |
| `src/services/homologacao.ts` | congelar a condição, percentual sobre visíveis, descartar escondidas no envio |
| `src/services/fornecedor-modelos.ts` | condição e forma nas perguntas do modelo; semeio da versão 2 (Parte 3) |
| `src/services/homologacao-anexos.ts` (novo, Parte 2) | anexar, remover, listar, baixar |
| `src/services/ropa-abas/anexos.ts` | `tipoDoArquivo` com PNG e JPG (Parte 2) |
| `src/routes/public-homologacao.ts`, `src/routes/homologacoes.ts`, `src/routes/fornecedor-modelos.ts` | rotas |
| `src/schemas/nucleo.ts` | esquemas das perguntas e das respostas |
| `src/data/fornecedor-perguntas.ts` (novo, Parte 3) | o catálogo |
| `frontend/public/homologacao.{js,html,css}` | página do fornecedor |
| `frontend/src/views/{modelos-fornecedor,questionarios-fornecedor,terceiros}.js` | editor e ficha |
| `test/fixtures/homologacao-visiveis.json` (novo) | casos de visibilidade usados pelo servidor e pela página |

---

# Parte 1 — Condição (PR 1)

### Tarefa 1: migration 0123 e `schema.sql`

**Arquivos:**
- Criar: `migrations/0123_questionario_condicao_anexo.sql`
- Modificar: `schema.sql` (tabelas `homologacao_perguntas`, `fornecedor_modelos`, `fornecedor_modelo_perguntas`; bloco novo depois de `homologacao_email_some`)
- Modificar: `migrations/README.md` (linha "Última migration" e seção nova no topo das seções)
- Teste: `test/homologacao-esquema-0123.test.ts`

**Interfaces:**
- Produz: colunas `forma`, `depende_de`, `abre_com` em `fornecedor_modelo_perguntas` e `homologacao_perguntas`; `fornecedor_modelos.catalogo_versao`;
  tabela `homologacao_anexos (id, project_id, homologacao_id, pergunta_id, file_name, r2_key, file_hash, file_type, file_size, created_at)`;
  gatilhos `homologacao_anexo_so_aberta`, `homologacao_anexo_imutavel`, `homologacao_anexo_fica`.

- [ ] **Passo 1: escrever o teste que falha**

```ts
// test/homologacao-esquema-0123.test.ts
import { describe, it, expect, beforeAll } from 'vitest';
import { env } from 'cloudflare:test';
import { applySchema } from './helpers/d1';

/** Migration 0123: condição e forma na pergunta, e os anexos do questionário com os gatilhos. */
const P = 'e123-proj';
const colunas = async (t: string) => (await env.DB.prepare(`PRAGMA table_info(${t})`).all<{ name: string }>()).results.map((c) => c.name);
const anexo = (id: string, homologacao: string) => env.DB.prepare(
  `INSERT INTO homologacao_anexos (id, project_id, homologacao_id, pergunta_id, file_name, r2_key, file_hash, file_type, file_size)
   VALUES (?, ?, ?, 'q1', 'a.pdf', ?, 'h', 'pdf', 10)`).bind(id, P, homologacao, `k/${id}`).run();

beforeAll(async () => {
  await applySchema();
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO projects (id, client_name, standards, org_role, status, org_id) VALUES (?, 'Cliente', 'LGPD', 'Controller', 'Active', 'org_ness')`).bind(P),
    env.DB.prepare(`INSERT INTO partes (id, project_id, tipo, nome, terceiro_tipo) VALUES ('e123-f', ?, 'organizacao', 'Fornecedor', 'medio')`).bind(P),
    env.DB.prepare(`INSERT INTO homologacoes (id, project_id, parte_id, token_hash, expira_em, perguntas_json) VALUES
      ('e123-aberta', ?1, 'e123-f', 't1', datetime('now', '+5 days'), '[]'), ('e123-enviada', ?1, 'e123-f', 't2', datetime('now', '+5 days'), '[]'),
      ('e123-cancelada', ?1, 'e123-f', 't3', datetime('now', '+5 days'), '[]')`).bind(P),
  ]);
});

describe('migration 0123', () => {
  it('as perguntas têm forma, depende_de e abre_com; o modelo tem catalogo_versao', async () => {
    for (const t of ['fornecedor_modelo_perguntas', 'homologacao_perguntas']) {
      expect(await colunas(t)).toEqual(expect.arrayContaining(['forma', 'depende_de', 'abre_com']));
    }
    expect(await colunas('fornecedor_modelos')).toContain('catalogo_versao');
  });

  it('forma e abre_com só aceitam os valores da lista', async () => {
    const ins = (forma: string, abre: string | null) => env.DB.prepare(
      `INSERT INTO homologacao_perguntas (id, project_id, tema, texto, forma, abre_com) VALUES (?, ?, 'T', 'X', ?, ?)`).bind(`e123-${forma}-${abre}`, P, forma, abre).run();
    await expect(ins('planilha', null)).rejects.toThrow();
    await expect(ins('escolha', 'talvez')).rejects.toThrow();
    await ins('documento', 'negativa');
  });

  it('anexo só entra em homologação aberta e nunca é alterado', async () => {
    await anexo('e123-a1', 'e123-aberta');
    await env.DB.prepare(`UPDATE homologacoes SET status = 'respondida', enviada_em = CURRENT_TIMESTAMP WHERE id = 'e123-enviada'`).run();
    await expect(anexo('e123-a2', 'e123-enviada')).rejects.toThrow(/anexo/);
    await expect(env.DB.prepare(`UPDATE homologacao_anexos SET file_name = 'b.pdf' WHERE id = 'e123-a1'`).run()).rejects.toThrow(/anexo/);
  });

  it('anexo de questionário enviado não se apaga; de aberto ou cancelado, sim', async () => {
    await anexo('e123-a3', 'e123-aberta');
    await anexo('e123-a4', 'e123-cancelada');
    await env.DB.prepare(`UPDATE homologacoes SET status = 'cancelada' WHERE id = 'e123-cancelada'`).run();
    await env.DB.prepare(`DELETE FROM homologacao_anexos WHERE id IN ('e123-a3', 'e123-a4')`).run();
    await env.DB.prepare(`UPDATE homologacoes SET status = 'respondida', enviada_em = CURRENT_TIMESTAMP WHERE id = 'e123-aberta'`).run();
    await expect(env.DB.prepare(`DELETE FROM homologacao_anexos WHERE id = 'e123-a1'`).run()).rejects.toThrow(/anexo/);
  });
});
```

- [ ] **Passo 2: rodar e ver falhar**

Rodar: `npm test -- --run test/homologacao-esquema-0123.test.ts`
Esperado: FALHA (`no such table: homologacao_anexos` ou coluna ausente).

- [ ] **Passo 3: escrever a migration**

```sql
-- migrations/0123_questionario_condicao_anexo.sql
-- 0123 — questionário do fornecedor: pergunta condicionada, forma de resposta e anexo (spec 2026-11-30-questionario-condicionado-e-anexo-design).
-- Aditiva: sete colunas com padrão, uma tabela, um índice e três gatilhos. Não altera linha existente: toda pergunta fica 'escolha',
-- sem condição, e todo modelo fica na versão 1 do catálogo (o código da fatia 3 leva à versão 2).
--
-- ANTES de aplicar: `npm run db:backup`.
-- DEPOIS: `PRAGMA table_info(fornecedor_modelo_perguntas)` mostra forma, depende_de e abre_com; `PRAGMA table_info(homologacao_anexos)`
-- lista 10 colunas; `SELECT count(*) FROM fornecedor_modelo_perguntas WHERE forma <> 'escolha' OR depende_de IS NOT NULL` devolve 0.
ALTER TABLE fornecedor_modelo_perguntas ADD COLUMN forma TEXT NOT NULL DEFAULT 'escolha' CHECK (forma IN ('escolha', 'texto', 'documento'));
ALTER TABLE fornecedor_modelo_perguntas ADD COLUMN depende_de TEXT;
ALTER TABLE fornecedor_modelo_perguntas ADD COLUMN abre_com TEXT CHECK (abre_com IS NULL OR abre_com IN ('positiva', 'negativa'));
ALTER TABLE homologacao_perguntas ADD COLUMN forma TEXT NOT NULL DEFAULT 'escolha' CHECK (forma IN ('escolha', 'texto', 'documento'));
ALTER TABLE homologacao_perguntas ADD COLUMN depende_de TEXT;
ALTER TABLE homologacao_perguntas ADD COLUMN abre_com TEXT CHECK (abre_com IS NULL OR abre_com IN ('positiva', 'negativa'));
ALTER TABLE fornecedor_modelos ADD COLUMN catalogo_versao INTEGER NOT NULL DEFAULT 1;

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

-- O anexo é do fornecedor e só existe enquanto ele responde: entra só em homologação ABERTA do mesmo projeto.
CREATE TRIGGER IF NOT EXISTS homologacao_anexo_so_aberta
BEFORE INSERT ON homologacao_anexos
WHEN NOT EXISTS (SELECT 1 FROM homologacoes h WHERE h.id = NEW.homologacao_id AND h.project_id IS NEW.project_id AND h.status = 'aberta')
BEGIN
    SELECT RAISE(ABORT, 'homologacao: anexo so entra em questionario aberto');
END;
CREATE TRIGGER IF NOT EXISTS homologacao_anexo_imutavel
BEFORE UPDATE ON homologacao_anexos
BEGIN
    SELECT RAISE(ABORT, 'homologacao: anexo nao se altera');
END;
-- Depois do envio o anexo é evidência: não se apaga. Aberta (o fornecedor remove) e cancelada (a manutenção purga) deixam apagar.
CREATE TRIGGER IF NOT EXISTS homologacao_anexo_fica
BEFORE DELETE ON homologacao_anexos
WHEN EXISTS (SELECT 1 FROM homologacoes h WHERE h.id = OLD.homologacao_id AND h.status IN ('respondida', 'concluida'))
BEGIN
    SELECT RAISE(ABORT, 'homologacao: anexo de questionario enviado nao se apaga');
END;
```

A spec fala em dois gatilhos; o SQLite pede um por evento, então são três. O comportamento é o da spec.

- [ ] **Passo 4: espelhar no `schema.sql`**

Em `CREATE TABLE IF NOT EXISTS homologacao_perguntas`, depois da linha do `tipo`, acrescente (vírgula na linha do `tipo`):

```sql
    -- 0123: forma de resposta e condição (a mãe é outra pergunta própria do mesmo projeto; a coerência é do servidor)
    forma TEXT NOT NULL DEFAULT 'escolha' CHECK (forma IN ('escolha', 'texto', 'documento')),
    depende_de TEXT,
    abre_com TEXT CHECK (abre_com IS NULL OR abre_com IN ('positiva', 'negativa'))
```

Em `CREATE TABLE IF NOT EXISTS fornecedor_modelo_perguntas`, depois de `updated_at` (vírgula nela), as mesmas três linhas com o
comentário `-- 0123: forma de resposta e condição (a mãe é outra pergunta do mesmo modelo)`.

Em `CREATE TABLE IF NOT EXISTS fornecedor_modelos`, como última coluna:

```sql
    -- 0123: versão do catálogo padrão já semeada neste modelo (1 = as 12 perguntas de 2026-11; 2 = o catálogo da planilha)
    catalogo_versao INTEGER NOT NULL DEFAULT 1
```

Depois do gatilho `homologacao_email_some`, cole a tabela `homologacao_anexos`, o índice e os três gatilhos da migration, com o comentário
`-- Anexos do questionário do fornecedor (migration 0123): entram só com a homologação aberta; depois do envio são imutáveis.`

- [ ] **Passo 5: rodar e ver passar**

Rodar: `npm test -- --run test/homologacao-esquema-0123.test.ts test/migrations-consistencia.test.ts test/schema-contract.test.ts`
Esperado: PASSA. Se `schema-contract` listar tabela ou coluna nova não declarada, acrescente-a na lista que o teste mostra.

- [ ] **Passo 6: `migrations/README.md`**

Troque "Última migration no repositório: **0122**" por **0123** e "São 123 arquivos" por 124. No topo das seções por número, acrescente:

```markdown
## 0123 — questionário do fornecedor: condição, forma e anexo (2026-11-30)

Aditiva. `forma`, `depende_de` e `abre_com` em `fornecedor_modelo_perguntas` e `homologacao_perguntas`; `fornecedor_modelos.catalogo_versao`; tabela `homologacao_anexos` com um índice e três gatilhos (`homologacao_anexo_so_aberta`, `homologacao_anexo_imutavel`, `homologacao_anexo_fica`). Nenhuma linha existente muda. **Antes de aplicar**: `npm run db:backup`. **Depois**: `PRAGMA table_info(homologacao_anexos)` lista 10 colunas e `SELECT count(*) FROM fornecedor_modelo_perguntas WHERE forma <> 'escolha' OR depende_de IS NOT NULL` devolve 0. O código da fatia 1 lê as colunas novas em toda leitura de modelo: sem a migration, Fornecedores e o envio do questionário dão 500, então aplique antes de publicar. **Status: NÃO aplicada.**
```

- [ ] **Passo 7: commit**

```bash
git add migrations/0123_questionario_condicao_anexo.sql schema.sql migrations/README.md test/homologacao-esquema-0123.test.ts
git commit -m "feat(db): migration 0123, condição e forma na pergunta e anexos do questionário"
```

---

### Tarefa 2: funções puras de visibilidade

**Arquivos:**
- Criar: `src/services/homologacao-condicao.ts`
- Criar: `test/fixtures/homologacao-visiveis.json`
- Teste: `test/homologacao-condicao.test.ts`

**Interfaces:**
- Produz:
  - `type Forma = 'escolha' | 'texto' | 'documento'`; `type AbreCom = 'positiva' | 'negativa'`
  - `type PerguntaCondicionada = { id: string; forma?: Forma; depende_de?: string | null; abre_com?: AbreCom | null }`
  - `type RespostaDada = { resposta?: string; justificativa?: string | null }`
  - `visiveis(perguntas: PerguntaCondicionada[], respostas: Record<string, RespostaDada>): Set<string>`
  - `respondida(p: PerguntaCondicionada, r: RespostaDada | undefined, anexos: number): boolean`
  - `semOrfas<T extends PerguntaCondicionada>(perguntas: T[]): T[]`

- [ ] **Passo 1: os casos compartilhados**

```json
[
  { "nome": "sem condição, tudo visível",
    "perguntas": [{ "id": "a" }, { "id": "b" }], "respostas": {}, "visiveis": ["a", "b"] },
  { "nome": "filha positiva escondida enquanto a mãe não responde",
    "perguntas": [{ "id": "m" }, { "id": "f", "depende_de": "m", "abre_com": "positiva" }], "respostas": {}, "visiveis": ["m"] },
  { "nome": "sim abre a positiva",
    "perguntas": [{ "id": "m" }, { "id": "f", "depende_de": "m", "abre_com": "positiva" }], "respostas": { "m": { "resposta": "sim" } }, "visiveis": ["m", "f"] },
  { "nome": "parcial abre a positiva",
    "perguntas": [{ "id": "m" }, { "id": "f", "depende_de": "m", "abre_com": "positiva" }], "respostas": { "m": { "resposta": "parcial" } }, "visiveis": ["m", "f"] },
  { "nome": "não e não se aplica não abrem a positiva",
    "perguntas": [{ "id": "m" }, { "id": "n" }, { "id": "f", "depende_de": "m", "abre_com": "positiva" }, { "id": "g", "depende_de": "n", "abre_com": "positiva" }],
    "respostas": { "m": { "resposta": "nao" }, "n": { "resposta": "na" } }, "visiveis": ["m", "n"] },
  { "nome": "só não abre a negativa",
    "perguntas": [{ "id": "m" }, { "id": "n" }, { "id": "f", "depende_de": "m", "abre_com": "negativa" }, { "id": "g", "depende_de": "n", "abre_com": "negativa" }],
    "respostas": { "m": { "resposta": "nao" }, "n": { "resposta": "parcial" } }, "visiveis": ["m", "n", "f"] },
  { "nome": "cadeia de três: a neta só aparece com as duas de cima abertas",
    "perguntas": [{ "id": "a" }, { "id": "b", "depende_de": "a", "abre_com": "positiva" }, { "id": "c", "depende_de": "b", "abre_com": "positiva" }],
    "respostas": { "a": { "resposta": "sim" }, "b": { "resposta": "sim" } }, "visiveis": ["a", "b", "c"] },
  { "nome": "cadeia: resposta guardada da filha não abre a neta quando a avó fecha",
    "perguntas": [{ "id": "a" }, { "id": "b", "depende_de": "a", "abre_com": "positiva" }, { "id": "c", "depende_de": "b", "abre_com": "positiva" }],
    "respostas": { "a": { "resposta": "nao" }, "b": { "resposta": "sim" } }, "visiveis": ["a"] },
  { "nome": "mãe que não está na lista: a filha fica escondida",
    "perguntas": [{ "id": "f", "depende_de": "sumiu", "abre_com": "positiva" }], "respostas": {}, "visiveis": [] },
  { "nome": "ciclo não trava e esconde as duas",
    "perguntas": [{ "id": "a", "depende_de": "b", "abre_com": "positiva" }, { "id": "b", "depende_de": "a", "abre_com": "positiva" }],
    "respostas": { "a": { "resposta": "sim" }, "b": { "resposta": "sim" } }, "visiveis": [] }
]
```

- [ ] **Passo 2: escrever o teste que falha**

```ts
// test/homologacao-condicao.test.ts
import { describe, it, expect } from 'vitest';
import casos from './fixtures/homologacao-visiveis.json';
import { visiveis, respondida, semOrfas, type PerguntaCondicionada, type RespostaDada } from '../src/services/homologacao-condicao';

type Caso = { nome: string; perguntas: PerguntaCondicionada[]; respostas: Record<string, RespostaDada>; visiveis: string[] };

describe('visiveis', () => {
  it.each(casos as Caso[])('$nome', (c) => {
    expect([...visiveis(c.perguntas, c.respostas)].sort()).toEqual([...c.visiveis].sort());
  });
});

describe('respondida', () => {
  it('escolha: uma das quatro respostas; a justificativa sozinha não conta', () => {
    expect(respondida({ id: 'a' }, { resposta: 'na' }, 0)).toBe(true);
    expect(respondida({ id: 'a' }, { justificativa: 'texto' }, 0)).toBe(false);
    expect(respondida({ id: 'a' }, { resposta: 'talvez' }, 0)).toBe(false);
    expect(respondida({ id: 'a' }, undefined, 3)).toBe(false);
  });
  it('texto: justificativa que não é só espaço', () => {
    expect(respondida({ id: 'a', forma: 'texto' }, { justificativa: ' AES-256 ' }, 0)).toBe(true);
    expect(respondida({ id: 'a', forma: 'texto' }, { justificativa: '   ' }, 0)).toBe(false);
  });
  it('documento: ao menos um anexo; a observação sozinha não conta', () => {
    expect(respondida({ id: 'a', forma: 'documento' }, undefined, 1)).toBe(true);
    expect(respondida({ id: 'a', forma: 'documento' }, { justificativa: 'segue' }, 0)).toBe(false);
  });
});

describe('semOrfas', () => {
  it('tira a filha sem mãe e, em cadeia, a neta', () => {
    const p: PerguntaCondicionada[] = [
      { id: 'a' }, { id: 'b', depende_de: 'fora', abre_com: 'positiva' }, { id: 'c', depende_de: 'b', abre_com: 'positiva' },
      { id: 'd', depende_de: 'a', abre_com: 'negativa' },
    ];
    expect(semOrfas(p).map((x) => x.id)).toEqual(['a', 'd']);
  });
});
```

- [ ] **Passo 3: rodar e ver falhar**

Rodar: `npm test -- --run test/homologacao-condicao.test.ts`
Esperado: FALHA (módulo `homologacao-condicao` não existe).

- [ ] **Passo 4: implementar**

```ts
// src/services/homologacao-condicao.ts
/**
 * Pergunta condicionada do questionário do fornecedor (spec 2026-11-30-questionario-condicionado-e-anexo-design). Funções puras, sem
 * banco: o servidor decide com elas o que o fornecedor vê e o que conta; `frontend/public/homologacao.js` tem o espelho de `visiveis`,
 * conferido com os mesmos casos (`test/fixtures/homologacao-visiveis.json`).
 */
export type Forma = 'escolha' | 'texto' | 'documento';
export type AbreCom = 'positiva' | 'negativa';
export type PerguntaCondicionada = { id: string; forma?: Forma; depende_de?: string | null; abre_com?: AbreCom | null };
export type RespostaDada = { resposta?: string; justificativa?: string | null };

/** Quem diz que atende em parte também mostra o que tem; "não se aplica" nunca abre. */
export const ABRE: Record<AbreCom, readonly string[]> = { positiva: ['sim', 'parcial'], negativa: ['nao'] };
const ESCOLHAS: readonly string[] = ['sim', 'nao', 'parcial', 'na'];
/** Cadeia mais funda que isto é dado estragado (o editor recusa ciclo): a pergunta fica escondida. */
export const MAX_NIVEIS = 5;

/** Ids das perguntas que o fornecedor vê com estas respostas. Filha de mãe escondida fica escondida, mesmo com resposta guardada. */
export function visiveis(perguntas: PerguntaCondicionada[], respostas: Record<string, RespostaDada>): Set<string> {
  const porId = new Map(perguntas.map((p) => [p.id, p]));
  const ve = (p: PerguntaCondicionada, nivel: number): boolean => {
    if (!p.depende_de || !p.abre_com) return true;
    if (nivel >= MAX_NIVEIS) return false;
    const mae = porId.get(p.depende_de);
    return !!mae && (ABRE[p.abre_com] ?? []).includes(respostas[mae.id]?.resposta ?? '') && ve(mae, nivel + 1);
  };
  return new Set(perguntas.filter((p) => ve(p, 0)).map((p) => p.id));
}

/** Conta como respondida: escolha com uma das quatro respostas, texto com texto, documento com ao menos um anexo. */
export function respondida(p: PerguntaCondicionada, r: RespostaDada | undefined, anexos: number): boolean {
  const forma = p.forma ?? 'escolha';
  if (forma === 'documento') return anexos > 0;
  if (forma === 'texto') return !!r?.justificativa?.trim();
  return ESCOLHAS.includes(r?.resposta ?? '');
}

/** O envio não leva filha cuja mãe ficou de fora (inativa, desligada no projeto, filtrada). Repete até estabilizar, por causa da cadeia. */
export function semOrfas<T extends PerguntaCondicionada>(perguntas: T[]): T[] {
  let atual = perguntas;
  for (;;) {
    const ids = new Set(atual.map((p) => p.id));
    const proxima = atual.filter((p) => !p.depende_de || ids.has(p.depende_de));
    if (proxima.length === atual.length) return proxima;
    atual = proxima;
  }
}
```

- [ ] **Passo 5: rodar e ver passar**

Rodar: `npm test -- --run test/homologacao-condicao.test.ts`
Esperado: PASSA (10 casos de `visiveis`, 3 de `respondida`, 1 de `semOrfas`).

- [ ] **Passo 6: commit**

```bash
git add src/services/homologacao-condicao.ts test/homologacao-condicao.test.ts test/fixtures/homologacao-visiveis.json
git commit -m "feat(fornecedores): funções puras da pergunta condicionada"
```

---

### Tarefa 3: regras da condição ao gravar pergunta (modelo e projeto)

**Arquivos:**
- Modificar: `src/services/homologacao-condicao.ts` (acrescenta `recusaDaCondicao`)
- Modificar: `src/schemas/nucleo.ts` (os quatro esquemas de pergunta)
- Modificar: `src/services/fornecedor-modelos.ts` (`criarPerguntaModelo`, `atualizarPerguntaModelo`)
- Modificar: `src/services/homologacao.ts` (`criarPergunta`, `atualizarPergunta`)
- Modificar: `src/routes/fornecedor-modelos.ts`, `src/routes/homologacoes.ts`
- Teste: `test/homologacao-condicao.test.ts` (regra pura) e `test/pergunta-condicao-rotas.test.ts`

**Interfaces:**
- Consome: `Forma`, `AbreCom` (Tarefa 2).
- Produz:
  - `type LinhaCondicao = { id: string; forma: Forma; depende_de: string | null; abre_com: AbreCom | null }`
  - `type MudancaCondicao = { forma?: Forma; depende_de?: string | null; abre_com?: AbreCom | null }`
  - `type Recusa = { ok: false; status: 400 | 409; error: string }`
  - `recusaDaCondicao(irmas: LinhaCondicao[], id: string | null, d: MudancaCondicao): Recusa | null`
  - `criarPerguntaModelo(...)` devolve `Recusa | { ok: true; id: string }`; `atualizarPerguntaModelo(...)` devolve `Recusa | { ok: true } | null` (`null` = não achou)
  - `criarPergunta(...)` e `atualizarPergunta(...)` de `homologacao.ts`, com os mesmos retornos

- [ ] **Passo 1: teste da regra pura (acrescente ao fim de `test/homologacao-condicao.test.ts`)**

```ts
import { recusaDaCondicao, type LinhaCondicao } from '../src/services/homologacao-condicao';

describe('recusaDaCondicao', () => {
  const l = (id: string, extra: Partial<LinhaCondicao> = {}): LinhaCondicao => ({ id, forma: 'escolha', depende_de: null, abre_com: null, ...extra });
  const irmas = [l('a'), l('b', { depende_de: 'a', abre_com: 'positiva' }), l('c', { depende_de: 'b', abre_com: 'positiva' }), l('t', { forma: 'texto' })];

  it('sem condição e condição válida passam', () => {
    expect(recusaDaCondicao(irmas, null, {})).toBeNull();
    expect(recusaDaCondicao(irmas, null, { depende_de: 'a', abre_com: 'negativa' })).toBeNull();
    expect(recusaDaCondicao(irmas, 'c', { depende_de: null, abre_com: null })).toBeNull();
  });
  it('mãe e resposta que abre andam juntas', () => {
    expect(recusaDaCondicao(irmas, null, { depende_de: 'a' })?.status).toBe(400);
    expect(recusaDaCondicao(irmas, null, { abre_com: 'positiva' })?.status).toBe(400);
    expect(recusaDaCondicao(irmas, 'b', { depende_de: null })?.status).toBe(400); // sobraria o abre_com gravado
  });
  it('a mãe é do mesmo questionário, não é a própria pergunta e é de escolha', () => {
    expect(recusaDaCondicao(irmas, null, { depende_de: 'fora', abre_com: 'positiva' })?.error).toMatch(/mesmo questionário/);
    expect(recusaDaCondicao(irmas, 'a', { depende_de: 'a', abre_com: 'positiva' })?.error).toMatch(/dela mesma/);
    expect(recusaDaCondicao(irmas, null, { depende_de: 't', abre_com: 'positiva' })?.error).toMatch(/escolha/);
  });
  it('ciclo é recusado', () => {
    expect(recusaDaCondicao(irmas, 'a', { depende_de: 'c', abre_com: 'positiva' })?.error).toMatch(/ciclo/);
  });
  it('mãe de outra pergunta não deixa de ser escolha (409 com a contagem)', () => {
    const r = recusaDaCondicao(irmas, 'a', { forma: 'documento' });
    expect(r?.status).toBe(409);
    expect(r?.error).toContain('1');
    expect(recusaDaCondicao(irmas, 'c', { forma: 'documento' })).toBeNull();
  });
});
```

- [ ] **Passo 2: rodar e ver falhar**

Rodar: `npm test -- --run test/homologacao-condicao.test.ts`
Esperado: FALHA (`recusaDaCondicao` não exportada).

- [ ] **Passo 3: implementar a regra (ao fim de `src/services/homologacao-condicao.ts`)**

```ts
export type LinhaCondicao = { id: string; forma: Forma; depende_de: string | null; abre_com: AbreCom | null };
export type MudancaCondicao = { forma?: Forma; depende_de?: string | null; abre_com?: AbreCom | null };
export type Recusa = { ok: false; status: 400 | 409; error: string };
const recusa = (status: Recusa['status'], error: string): Recusa => ({ ok: false, status, error });

/**
 * A condição que ficaria gravada vale? `irmas` são as perguntas do mesmo questionário (o modelo, ou as próprias do projeto), com a
 * pergunta em edição dentro; `id` nulo = pergunta nova. Campo ausente em `d` mantém o gravado.
 */
export function recusaDaCondicao(irmas: LinhaCondicao[], id: string | null, d: MudancaCondicao): Recusa | null {
  const atual = id ? irmas.find((p) => p.id === id) : undefined;
  const forma = d.forma ?? atual?.forma ?? 'escolha';
  const mae = d.depende_de !== undefined ? d.depende_de : atual?.depende_de ?? null;
  const abre = d.abre_com !== undefined ? d.abre_com : atual?.abre_com ?? null;
  if ((mae === null) !== (abre === null)) return recusa(400, 'Informe a pergunta-mãe e a resposta que abre, ou nenhuma das duas');
  if (mae !== null) {
    if (mae === id) return recusa(400, 'A pergunta não pode depender dela mesma');
    const porId = new Map(irmas.map((p) => [p.id, p]));
    const linhaMae = porId.get(mae);
    if (!linhaMae) return recusa(400, 'A pergunta-mãe precisa ser do mesmo questionário');
    if (linhaMae.forma !== 'escolha') return recusa(400, 'Só pergunta de escolha (sim, não, parcial) pode ser mãe');
    let acima: LinhaCondicao | undefined = linhaMae;
    for (let nivel = 1; acima?.depende_de; nivel++) {
      if (acima.depende_de === id) return recusa(400, 'Esta condição fecha um ciclo: a pergunta-mãe já depende desta pergunta');
      if (nivel >= MAX_NIVEIS) return recusa(400, `A cadeia de perguntas condicionadas passa de ${MAX_NIVEIS} níveis`);
      acima = porId.get(acima.depende_de);
    }
  }
  if (id && forma !== 'escolha') {
    const filhas = irmas.filter((p) => p.depende_de === id).length;
    if (filhas) return recusa(409, `Esta pergunta abre ${filhas} ${filhas === 1 ? 'outra' : 'outras'}: só pergunta de escolha pode ser mãe`);
  }
  return null;
}
```

- [ ] **Passo 4: rodar e ver passar**

Rodar: `npm test -- --run test/homologacao-condicao.test.ts`
Esperado: PASSA.

- [ ] **Passo 5: esquemas (`src/schemas/nucleo.ts`)**

Logo depois de `const textoPergunta = …`, acrescente:

```ts
/** Condição da pergunta (0123): a mãe e a resposta que abre andam juntas (a regra completa é `recusaDaCondicao`). */
const condicaoPergunta = {
  depende_de: z.string().trim().min(1).max(100).nullable().optional(),
  abre_com: z.enum(['positiva', 'negativa']).nullable().optional(),
};
```

E espalhe `...condicaoPergunta` dentro do `z.object({ … })` de `homologacaoPerguntaCriarSchema`, `fornecedorModeloPerguntaSchema`,
`fornecedorModeloPerguntaAtualizarSchema` e `homologacaoPerguntaAtualizarSchema`. Exemplo do primeiro:

```ts
export const fornecedorModeloPerguntaSchema = z.object({ tema: temaPergunta, texto: textoPergunta, ...condicaoPergunta }).strict();
```

- [ ] **Passo 6: teste de rota que falha**

```ts
// test/pergunta-condicao-rotas.test.ts
import { describe, it, expect, beforeAll } from 'vitest';
import { env } from 'cloudflare:test';
import app from '../src/index';
import { applySchema, sessionFor, workerEnv, habilitarPrivacy } from './helpers/d1';

/** Condição ao gravar pergunta: no modelo da consultoria e na pergunta própria do projeto. Dados fictícios. */
const P = 'pc-proj';
const chamar = (h: Record<string, string>, metodo: string, caminho: string, corpo?: unknown) =>
  app.fetch(new Request('http://localhost' + caminho, { method: metodo, headers: { 'Content-Type': 'application/json', ...h }, body: metodo === 'GET' ? undefined : JSON.stringify(corpo ?? {}) }), workerEnv());
const json = async <T>(r: Response) => (await r.json()) as T;
let admin: Record<string, string>;
const M = '/api/v1/fornecedor-modelos';
const Q = `/api/v1/projects/${P}/homologacoes/perguntas`;

beforeAll(async () => {
  await applySchema();
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO projects (id, client_name, standards, org_role, status, org_id) VALUES (?, 'Cliente', 'LGPD', 'Controller', 'Active', 'org_ness')`).bind(P),
    env.DB.prepare(`INSERT INTO users (id, email, password_hash, name, role, org_id) VALUES ('pc-adm', 'adm@pc.lat', 'x', 'Adm', 'consultoria_admin', 'org_ness')`),
  ]);
  await habilitarPrivacy(P);
  admin = await sessionFor({ id: 'pc-adm', email: 'adm@pc.lat', role: 'consultoria_admin', org_id: 'org_ness' });
});

describe('condição na pergunta do modelo', () => {
  let mae = '', filha = '';
  it('cria a mãe e a filha; a leitura traz depende_de e abre_com', async () => {
    mae = (await json<{ id: string }>(await chamar(admin, 'POST', `${M}/medio/perguntas`, { tema: 'T', texto: 'Tem política?' }))).id;
    const r = await chamar(admin, 'POST', `${M}/medio/perguntas`, { tema: 'T', texto: 'Envie a política', depende_de: mae, abre_com: 'positiva' });
    expect(r.status).toBe(201);
    filha = (await json<{ id: string }>(r)).id;
    type Lido = { modelos: { tipo: string; perguntas: { id: string; depende_de: string | null; abre_com: string | null; forma: string }[] }[] };
    const medio = (await json<Lido>(await chamar(admin, 'GET', M))).modelos.find((m) => m.tipo === 'medio')!;
    expect(medio.perguntas.find((p) => p.id === filha)).toMatchObject({ depende_de: mae, abre_com: 'positiva', forma: 'escolha' });
  });
  it('mãe de outro modelo é 400; metade da condição é 400; ciclo é 400', async () => {
    const critica = (await json<{ id: string }>(await chamar(admin, 'POST', `${M}/critico/perguntas`, { tema: 'T', texto: 'De outro modelo' }))).id;
    expect((await chamar(admin, 'POST', `${M}/medio/perguntas`, { tema: 'T', texto: 'X', depende_de: critica, abre_com: 'positiva' })).status).toBe(400);
    expect((await chamar(admin, 'POST', `${M}/medio/perguntas`, { tema: 'T', texto: 'X', depende_de: mae })).status).toBe(400);
    expect((await chamar(admin, 'PUT', `${M}/medio/perguntas/${mae}`, { depende_de: filha, abre_com: 'positiva' })).status).toBe(400);
  });
  it('tirar a condição grava nulo nos dois campos e a pergunta deixa de ser padrão', async () => {
    expect((await chamar(admin, 'PUT', `${M}/medio/perguntas/${filha}`, { depende_de: null, abre_com: null })).status).toBe(200);
    const l = await env.DB.prepare('SELECT depende_de, abre_com, origem FROM fornecedor_modelo_perguntas WHERE id = ?').bind(filha).first();
    expect(l).toEqual({ depende_de: null, abre_com: null, origem: 'consultoria' });
  });
  it('o roteiro do grande provedor não tem condição', async () => {
    const item = (await json<{ id: string }>(await chamar(admin, 'POST', `${M}/grande_provedor/perguntas`, { tema: 'T', texto: 'Conferir' }))).id;
    expect((await chamar(admin, 'POST', `${M}/grande_provedor/perguntas`, { tema: 'T', texto: 'X', depende_de: item, abre_com: 'positiva' })).status).toBe(400);
  });
  it('pergunta de outra organização ou inexistente: 404', async () => {
    expect((await chamar(admin, 'PUT', `${M}/medio/perguntas/nao-existe`, { depende_de: null, abre_com: null })).status).toBe(404);
  });
});

describe('condição na pergunta própria do projeto', () => {
  it('a mãe é pergunta própria do mesmo projeto; do modelo, 400', async () => {
    const mae = (await json<{ id: string }>(await chamar(admin, 'POST', Q, { tema: 'T', texto: 'Usa nuvem?' }))).id;
    const ok = await chamar(admin, 'POST', Q, { tema: 'T', texto: 'Qual provedor?', depende_de: mae, abre_com: 'positiva' });
    expect(ok.status).toBe(201);
    const doModelo = await env.DB.prepare(`SELECT p.id FROM fornecedor_modelo_perguntas p JOIN fornecedor_modelos m ON m.id = p.modelo_id WHERE m.org_id = 'org_ness' AND m.tipo = 'medio' LIMIT 1`).first<string>('id');
    expect((await chamar(admin, 'POST', Q, { tema: 'T', texto: 'X', depende_de: doModelo, abre_com: 'positiva' })).status).toBe(400);
    const filha = (await json<{ id: string }>(ok)).id;
    expect((await chamar(admin, 'PUT', `${Q}/${mae}`, { depende_de: filha, abre_com: 'positiva' })).status).toBe(400);
  });
});
```

Rodar: `npm test -- --run test/pergunta-condicao-rotas.test.ts` — Esperado: FALHA (a condição é ignorada ou a leitura não traz os campos).

- [ ] **Passo 7: `src/services/fornecedor-modelos.ts`**

Importe no topo:

```ts
import { recusaDaCondicao, type AbreCom, type Forma, type LinhaCondicao, type MudancaCondicao, type Recusa } from './homologacao-condicao';
```

Troque o tipo e a leitura das perguntas do modelo:

```ts
export type PerguntaModelo = {
  id: string; tema: string; texto: string; ordem: number; ativa: number; origem: 'padrao' | 'consultoria';
  forma: Forma; depende_de: string | null; abre_com: AbreCom | null;
};
```

Em `lerModelos`, a consulta das perguntas passa a selecionar `p.forma, p.depende_de, p.abre_com` (depois de `p.origem`).

Substitua `criarPerguntaModelo` e `atualizarPerguntaModelo` inteiras por:

```ts
const irmasDoModelo = async (db: D1Database, modeloId: string) =>
  (await db.prepare('SELECT id, forma, depende_de, abre_com FROM fornecedor_modelo_perguntas WHERE modelo_id = ?').bind(modeloId).all<LinhaCondicao>()).results;
const ROTEIRO_SEM_CONDICAO: Recusa = { ok: false, status: 400, error: 'O roteiro do grande provedor é conferência da equipe: não tem condição nem forma' };
const temCondicao = (d: MudancaCondicao) => d.forma !== undefined || d.depende_de != null || d.abre_com != null;

export async function criarPerguntaModelo(db: D1Database, orgId: string, tipo: TipoModelo, ator: string,
  d: { tema: string; texto: string } & MudancaCondicao): Promise<Recusa | { ok: true; id: string }> {
  await semearModelos(db, orgId);
  if (tipo === 'grande_provedor' && temCondicao(d)) return ROTEIRO_SEM_CONDICAO;
  const mid = await idModelo(orgId, tipo);
  const recusa = recusaDaCondicao(await irmasDoModelo(db, mid), null, d);
  if (recusa) return recusa;
  const id = genId();
  const ordem = (await db.prepare('SELECT COALESCE(MAX(ordem), 0) + 10 AS o FROM fornecedor_modelo_perguntas WHERE modelo_id = ?').bind(mid).first<number>('o')) ?? 10;
  await db.prepare(`INSERT INTO fornecedor_modelo_perguntas (id, modelo_id, tema, texto, ordem, forma, depende_de, abre_com) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(id, mid, d.tema, d.texto, ordem, d.forma ?? 'escolha', d.depende_de ?? null, d.abre_com ?? null).run();
  await logAudit(db, 'fornecedor_modelo.pergunta', ator, `Pergunta ${id} criada no modelo ${tipo} da organização ${orgId}`, '', '');
  return { ok: true, id };
}

/** null = a pergunta não é de um modelo desta organização (a rota dá 404). Texto, tema, forma ou condição editados deixam de ser o padrão. */
export async function atualizarPerguntaModelo(db: D1Database, orgId: string, id: string, ator: string,
  d: { tema?: string; texto?: string; ordem?: number; ativa?: boolean } & MudancaCondicao): Promise<Recusa | { ok: true } | null> {
  const linha = await db.prepare(`SELECT p.modelo_id, m.tipo FROM fornecedor_modelo_perguntas p JOIN fornecedor_modelos m ON m.id = p.modelo_id WHERE p.id = ? AND m.org_id = ?`)
    .bind(id, orgId).first<{ modelo_id: string; tipo: TipoModelo }>();
  if (!linha) return null;
  const mexeNaCondicao = d.forma !== undefined || d.depende_de !== undefined || d.abre_com !== undefined;
  if (mexeNaCondicao) {
    if (linha.tipo === 'grande_provedor' && temCondicao(d)) return ROTEIRO_SEM_CONDICAO;
    const recusa = recusaDaCondicao(await irmasDoModelo(db, linha.modelo_id), id, d);
    if (recusa) return recusa;
  }
  const sets: string[] = [];
  const vals: unknown[] = [];
  if (d.tema !== undefined) { sets.push('tema = ?'); vals.push(d.tema); }
  if (d.texto !== undefined) { sets.push('texto = ?'); vals.push(d.texto); }
  if (d.ordem !== undefined) { sets.push('ordem = ?'); vals.push(d.ordem); }
  if (d.ativa !== undefined) { sets.push('ativa = ?'); vals.push(d.ativa ? 1 : 0); }
  if (d.forma !== undefined) { sets.push('forma = ?'); vals.push(d.forma); }
  if (d.depende_de !== undefined) { sets.push('depende_de = ?'); vals.push(d.depende_de); }
  if (d.abre_com !== undefined) { sets.push('abre_com = ?'); vals.push(d.abre_com); }
  if (d.tema !== undefined || d.texto !== undefined || mexeNaCondicao) sets.push(`origem = 'consultoria'`);
  await db.prepare(`UPDATE fornecedor_modelo_perguntas SET ${[...sets, 'updated_at = CURRENT_TIMESTAMP'].join(', ')} WHERE id = ?`).bind(...vals, id).run();
  await logAudit(db, 'fornecedor_modelo.pergunta', ator, `Pergunta ${id} alterada no modelo da organização ${orgId} (${Object.keys(d).join(', ')})`, '', '');
  return { ok: true };
}
```

Em `perguntasDoProjeto`: o tipo `PerguntaDoProjeto` ganha `forma: Forma; depende_de: string | null; abre_com: AbreCom | null;`; a consulta das
próprias seleciona também `forma, depende_de, abre_com`, e o tipo do `as` logo abaixo ganha os três campos.

- [ ] **Passo 8: `src/routes/fornecedor-modelos.ts`**

No `POST /:tipo/perguntas`, troque o `return` final por:

```ts
    const r = await criarPerguntaModelo(c.env.DB, c.get('orgId'), tipo, c.get('user').email, v.data);
    return r.ok ? c.json({ id: r.id }, 201) : c.json({ error: r.error }, r.status);
```

No `PUT /:tipo/perguntas/:perguntaId`, troque as duas últimas linhas do `try` por:

```ts
    const r = await atualizarPerguntaModelo(c.env.DB, c.get('orgId'), c.req.param('perguntaId'), c.get('user').email, v.data);
    if (!r) return c.json({ error: 'Pergunta não encontrada' }, 404);
    return r.ok ? c.json({ ok: true }) : c.json({ error: r.error }, r.status);
```

- [ ] **Passo 9: `src/services/homologacao.ts` (pergunta própria do projeto)**

Importe `recusaDaCondicao, type LinhaCondicao, type MudancaCondicao, type Recusa` de `./homologacao-condicao`. Substitua `criarPergunta` e
`atualizarPergunta` por:

```ts
const irmasDoProjeto = async (db: D1Database, projectId: string) =>
  (await db.prepare(`SELECT id, forma, depende_de, abre_com FROM homologacao_perguntas WHERE project_id = ? AND origem = 'projeto'`).bind(projectId).all<LinhaCondicao>()).results;

/** Pergunta PRÓPRIA do projeto: `tipo` nulo vale para todos os tipos que recebem questionário. A mãe, se houver, é outra pergunta própria do projeto. */
export async function criarPergunta(db: D1Database, projectId: string, ator: string,
  d: { tema: string; texto: string; ordem?: number; tipo?: TipoQuestionario | null } & MudancaCondicao): Promise<Recusa | { ok: true; id: string }> {
  const recusa = recusaDaCondicao(await irmasDoProjeto(db, projectId), null, d);
  if (recusa) return recusa;
  const id = genId();
  const ordem = d.ordem ?? ((await db.prepare(`SELECT COALESCE(MAX(ordem), 0) + 10 AS o FROM homologacao_perguntas WHERE project_id = ? AND origem = 'projeto'`).bind(projectId).first<number>('o')) ?? 10);
  await db.prepare(`INSERT INTO homologacao_perguntas (id, project_id, tema, texto, ordem, tipo, forma, depende_de, abre_com) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(id, projectId, d.tema, d.texto, ordem, d.tipo ?? null, d.forma ?? 'escolha', d.depende_de ?? null, d.abre_com ?? null).run();
  await logAudit(db, 'homologacao.perguntas', ator, `Pergunta ${id} criada no questionário de homologação`, '', '', projectId);
  return { ok: true, id };
}

/** null = não é pergunta própria deste projeto. A do modelo se liga e desliga pelo ajuste (`ajustarPerguntaDoModelo`). */
export async function atualizarPergunta(db: D1Database, projectId: string, perguntaId: string, ator: string,
  d: { tema?: string; texto?: string; ordem?: number; ativa?: boolean } & MudancaCondicao): Promise<Recusa | { ok: true } | null> {
  const irmas = await irmasDoProjeto(db, projectId);
  if (!irmas.some((p) => p.id === perguntaId)) return null;
  if (d.forma !== undefined || d.depende_de !== undefined || d.abre_com !== undefined) {
    const recusa = recusaDaCondicao(irmas, perguntaId, d);
    if (recusa) return recusa;
  }
  const sets: string[] = [];
  const vals: unknown[] = [];
  if (d.tema !== undefined) { sets.push('tema = ?'); vals.push(d.tema); }
  if (d.texto !== undefined) { sets.push('texto = ?'); vals.push(d.texto); }
  if (d.ordem !== undefined) { sets.push('ordem = ?'); vals.push(d.ordem); }
  if (d.ativa !== undefined) { sets.push('ativa = ?'); vals.push(d.ativa ? 1 : 0); }
  if (d.forma !== undefined) { sets.push('forma = ?'); vals.push(d.forma); }
  if (d.depende_de !== undefined) { sets.push('depende_de = ?'); vals.push(d.depende_de); }
  if (d.abre_com !== undefined) { sets.push('abre_com = ?'); vals.push(d.abre_com); }
  await db.prepare(`UPDATE homologacao_perguntas SET ${[...sets, 'updated_at = CURRENT_TIMESTAMP'].join(', ')} WHERE id = ? AND project_id = ? AND origem = 'projeto'`)
    .bind(...vals, perguntaId, projectId).run();
  await logAudit(db, 'homologacao.perguntas', ator, `Pergunta ${perguntaId} alterada (${Object.keys(d).join(', ')})`, '', '', projectId);
  return { ok: true };
}
```

- [ ] **Passo 10: `src/routes/homologacoes.ts`**

No `POST /perguntas`:

```ts
    const r = await criarPergunta(c.env.DB, pid(c), c.get('user').email, v.data);
    return r.ok ? c.json({ id: r.id }, 201) : c.json({ error: r.error }, r.status);
```

No `PUT /perguntas/:perguntaId`:

```ts
    const r = await atualizarPergunta(c.env.DB, pid(c), c.req.param('perguntaId'), c.get('user').email, v.data);
    if (!r) return c.json({ error: 'Pergunta não encontrada' }, 404);
    return r.ok ? c.json({ ok: true }) : c.json({ error: r.error }, r.status);
```

- [ ] **Passo 11: consertar quem chamava com o retorno antigo**

Rodar: `npx tsc --noEmit`
Esperado: erros só em testes que usam o retorno antigo (`test/fornecedor-modelos.test.ts` e quem mais chamar `criarPerguntaModelo`,
`atualizarPerguntaModelo`, `criarPergunta`, `atualizarPergunta` direto). Em cada um: onde lia `.id` de `criarPerguntaModelo`, leia de
`r.ok && r.id` (ou afirme `expect(r.ok).toBe(true)` antes); onde comparava `atualizarPerguntaModelo(...)` com `true`/`false`, compare com
`{ ok: true }`/`null`. Ache todos com:

```bash
git grep -n "criarPerguntaModelo\|atualizarPerguntaModelo\|criarPergunta(\|atualizarPergunta(" -- test src
```

- [ ] **Passo 12: rodar e ver passar**

Rodar: `npx tsc --noEmit && npm test -- --run test/pergunta-condicao-rotas.test.ts test/homologacao-condicao.test.ts test/fornecedor-modelos.test.ts test/fornecedor-modelos-rotas.test.ts test/homologacao.test.ts`
Esperado: PASSA.

- [ ] **Passo 13: commit**

```bash
git add src test
git commit -m "feat(fornecedores): condição ao gravar pergunta do modelo e do projeto"
```

---

### Tarefa 4: o envio congela a condição e o servidor conta só o visível

**Arquivos:**
- Modificar: `src/services/fornecedor-modelos.ts` (`perguntasDoEnvio`)
- Modificar: `src/services/homologacao.ts` (`PerguntaCongelada`, `percentual`, `criarHomologacao`, `gravarRespostas`, `lerHomologacao`)
- Teste: `test/homologacao-condicao-envio.test.ts`; ajuste em `test/homologacao.test.ts` (o teste de `percentual`)

**Interfaces:**
- Consome: `visiveis`, `respondida`, `semOrfas` (Tarefa 2).
- Produz:
  - `PerguntaCongelada = { id: string; tema: string; texto: string; forma?: Forma; depende_de?: string | null; abre_com?: AbreCom | null }` (exportada)
  - `percentual(perguntas: PerguntaCongelada[] | { id: string }[], respostas: Respostas, anexos?: Record<string, number>)` → `{ respondidas, total, percentual }`, sobre as visíveis
  - `lerHomologacao` devolve em cada pergunta `exibida: boolean`
  - `perguntasDoEnvio` devolve `{ id, tema, texto, forma, depende_de, abre_com }[]`

- [ ] **Passo 1: escrever o teste que falha**

```ts
// test/homologacao-condicao-envio.test.ts
import { describe, it, expect, beforeAll } from 'vitest';
import { env } from 'cloudflare:test';
import app from '../src/index';
import { applySchema, sessionFor, workerEnv, habilitarPrivacy } from './helpers/d1';
import { percentual } from '../src/services/homologacao';

/** O envio congela a condição; a filha só conta e só fica gravada quando a mãe abre. Dados fictícios. */
const P = 'ce-proj';
const chamar = (h: Record<string, string>, metodo: string, caminho: string, corpo?: unknown) =>
  app.fetch(new Request('http://localhost' + caminho, { method: metodo, headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.9', ...h }, body: metodo === 'GET' ? undefined : JSON.stringify(corpo ?? {}) }), workerEnv());
const json = async <T>(r: Response) => (await r.json()) as T;
const publico = (acao: string, corpo: unknown) => chamar({}, 'POST', `/api/v1/public/homologacao/${acao}`, corpo);
const base = `/api/v1/projects/${P}/homologacoes`;
let consultor: Record<string, string>;
type Ver = { total: number; respondidas: number; perguntas: { id: string; depende_de?: string; abre_com?: string }[] };
const novoEnvio = async () => {
  const r = await json<{ id: string; url: string }>(await chamar(consultor, 'POST', base, { parte_id: 'ce-f' }));
  return { id: r.id, token: r.url.split('#')[1] };
};

beforeAll(async () => {
  await applySchema();
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO projects (id, client_name, standards, org_role, status, org_id) VALUES (?, 'Cliente', 'LGPD', 'Controller', 'Active', 'org_ness')`).bind(P),
    env.DB.prepare(`INSERT INTO users (id, email, password_hash, name, role, org_id) VALUES ('ce-cons', 'cons@ce.lat', 'x', 'Cons', 'consultor', 'org_ness')`),
    env.DB.prepare(`INSERT INTO project_governance (id, project_id, name, email, role_category, job_title) VALUES ('ce-g', ?, 'Cons', 'cons@ce.lat', 'consultor', 'Consultor')`).bind(P),
    env.DB.prepare(`INSERT INTO partes (id, project_id, tipo, nome, terceiro_tipo) VALUES ('ce-f', ?, 'organizacao', 'Fornecedor', 'medio')`).bind(P),
    // mãe, filha positiva, neta positiva e uma filha negativa, todas próprias do projeto
    env.DB.prepare(`INSERT INTO homologacao_perguntas (id, project_id, tema, texto, ordem, depende_de, abre_com) VALUES
      ('ce-mae', ?1, 'Nuvem', 'Usa nuvem?', 10, NULL, NULL), ('ce-filha', ?1, 'Nuvem', 'Tem contrato?', 20, 'ce-mae', 'positiva'),
      ('ce-neta', ?1, 'Nuvem', 'O contrato tem DPA?', 30, 'ce-filha', 'positiva'), ('ce-neg', ?1, 'Nuvem', 'Onde ficam os dados?', 40, 'ce-mae', 'negativa')`).bind(P),
  ]);
  await habilitarPrivacy(P);
  consultor = await sessionFor({ id: 'ce-cons', email: 'cons@ce.lat', role: 'consultor', org_id: 'org_ness' });
});

describe('percentual sobre as visíveis', () => {
  it('a filha fechada não entra no total; aberta, entra', () => {
    const p = [{ id: 'm', tema: 'T', texto: 'M' }, { id: 'f', tema: 'T', texto: 'F', depende_de: 'm', abre_com: 'positiva' as const }];
    expect(percentual(p, {})).toEqual({ respondidas: 0, total: 1, percentual: 0 });
    expect(percentual(p, { m: { resposta: 'sim' } })).toEqual({ respondidas: 1, total: 2, percentual: 50 });
    expect(percentual(p, { m: { resposta: 'nao' }, f: { resposta: 'sim' } })).toEqual({ respondidas: 1, total: 1, percentual: 100 });
  });
});

describe('envio com condição', () => {
  it('congela depende_de e abre_com; o fornecedor recebe a condição e o total só das visíveis', async () => {
    const { token } = await novoEnvio();
    const v = await json<Ver>(await publico('ver', { token }));
    expect(v.perguntas.find((p) => p.id === 'ce-filha')).toMatchObject({ depende_de: 'ce-mae', abre_com: 'positiva' });
    const semCondicao = v.perguntas.filter((p) => !p.depende_de).length;
    expect(v.total).toBe(semCondicao);
    const salvo = await json<Ver>(await publico('salvar', { token, respostas: { 'ce-mae': { resposta: 'parcial' } } }));
    expect(salvo.total).toBe(semCondicao + 1); // abriu a filha; a neta e a negativa seguem fechadas
    expect(salvo.respondidas).toBe(1);
  });

  it('ao enviar, a resposta de pergunta escondida é descartada; a ficha mostra exibida: false', async () => {
    const { id, token } = await novoEnvio();
    await publico('salvar', { token, respostas: { 'ce-mae': { resposta: 'sim' }, 'ce-filha': { resposta: 'sim' }, 'ce-neta': { resposta: 'nao' } } });
    const r = await publico('enviar', { token, respostas: { 'ce-mae': { resposta: 'nao' }, 'ce-neg': { resposta: 'sim' } } });
    expect(r.status).toBe(200);
    const gravado = JSON.parse((await env.DB.prepare('SELECT respostas_json FROM homologacoes WHERE id = ?').bind(id).first<string>('respostas_json'))!);
    expect(Object.keys(gravado).sort()).toEqual(['ce-mae', 'ce-neg']);
    const ficha = await json<{ perguntas: { id: string; exibida: boolean; resposta: string | null }[] }>(await chamar(consultor, 'GET', `${base}/${id}`));
    expect(ficha.perguntas.find((p) => p.id === 'ce-filha')).toMatchObject({ exibida: false, resposta: null });
    expect(ficha.perguntas.find((p) => p.id === 'ce-neg')).toMatchObject({ exibida: true, resposta: 'sim' });
  });

  it('filha cuja mãe está inativa não vai no envio, nem a neta', async () => {
    await env.DB.prepare(`UPDATE homologacao_perguntas SET ativa = 0 WHERE id = 'ce-mae'`).run();
    const { token } = await novoEnvio();
    const ids = (await json<Ver>(await publico('ver', { token }))).perguntas.map((p) => p.id);
    expect(ids).not.toEqual(expect.arrayContaining(['ce-mae']));
    expect(ids.filter((i) => i.startsWith('ce-'))).toEqual([]);
    await env.DB.prepare(`UPDATE homologacao_perguntas SET ativa = 1 WHERE id = 'ce-mae'`).run();
  });

  it('envio antigo (array, sem forma nem condição) segue lido como antes', async () => {
    await env.DB.prepare(`INSERT INTO homologacoes (id, project_id, parte_id, token_hash, expira_em, perguntas_json, respostas_json, status, enviada_em)
      VALUES ('ce-antiga', ?, 'ce-f', 'th-antiga', datetime('now', '+5 days'), ?, ?, 'respondida', CURRENT_TIMESTAMP)`)
      .bind(P, JSON.stringify([{ id: 'x1', tema: 'T', texto: 'Antiga?' }]), JSON.stringify({ x1: { resposta: 'sim' } })).run();
    const ficha = await json<{ total: number; respondidas: number; perguntas: { exibida: boolean }[] }>(await chamar(consultor, 'GET', `${base}/ce-antiga`));
    expect(ficha).toMatchObject({ total: 1, respondidas: 1 });
    expect(ficha.perguntas[0].exibida).toBe(true);
  });
});
```

- [ ] **Passo 2: rodar e ver falhar**

Rodar: `npm test -- --run test/homologacao-condicao-envio.test.ts`
Esperado: FALHA (o total conta todas as perguntas; `exibida` não existe).

- [ ] **Passo 3: `perguntasDoEnvio` (`src/services/fornecedor-modelos.ts`)**

```ts
/** O que o envio congela: só as perguntas usadas, na ordem do modelo e depois as do projeto, com a forma e a condição. */
export async function perguntasDoEnvio(db: D1Database, projectId: string, tipo: TipoQuestionario):
  Promise<{ id: string; tema: string; texto: string; forma: Forma; depende_de: string | null; abre_com: AbreCom | null }[]> {
  return (await perguntasDoProjeto(db, projectId, tipo)).perguntas.filter((p) => p.usada)
    .map(({ id, tema, texto, forma, depende_de, abre_com }) => ({ id, tema, texto, forma, depende_de, abre_com }));
}
```

- [ ] **Passo 4: `src/services/homologacao.ts`**

Importe `visiveis, respondida, semOrfas, type Forma, type AbreCom` de `./homologacao-condicao`.

Tipos (substitua os atuais):

```ts
export type Resposta = { resposta?: (typeof RESPOSTAS)[number]; justificativa?: string | null };
export type Respostas = Record<string, Resposta>;
export type PerguntaCongelada = { id: string; tema: string; texto: string; forma?: Forma; depende_de?: string | null; abre_com?: AbreCom | null };
```

`percentual` (substitua a função inteira):

```ts
/** % respondido: perguntas VISÍVEIS com resposta válida para a sua forma, sobre as visíveis. `anexos` = quantos arquivos por pergunta. */
export function percentual(perguntas: { id: string; forma?: Forma; depende_de?: string | null; abre_com?: AbreCom | null }[], respostas: Respostas,
  anexos: Record<string, number> = {}): { respondidas: number; total: number; percentual: number } {
  const ve = visiveis(perguntas, respostas);
  const exibidas = perguntas.filter((p) => ve.has(p.id));
  const total = exibidas.length;
  const respondidas = exibidas.filter((p) => respondida(p, respostas[p.id], anexos[p.id] ?? 0)).length;
  return { respondidas, total, percentual: total ? Math.round((respondidas / total) * 100) : 0 };
}
```

Em `lerHomologacao`, troque o `return` por:

```ts
  const ve = visiveis(_perguntas, _respostas);
  return { ...r, perguntas: _perguntas.map((p) => {
    const exibida = ve.has(p.id);
    // resposta de pergunta escondida só existe em rascunho; a ficha não a mostra como resposta dada
    return { ...p, exibida, resposta: exibida ? _respostas[p.id]?.resposta ?? null : null, justificativa: exibida ? _respostas[p.id]?.justificativa ?? null : null };
  }) };
```

Em `criarHomologacao`, troque a linha do `const ativas` por:

```ts
  // filha cuja mãe ficou de fora (inativa, desligada no projeto, ou de OT filtrada) sai junto
  const ativas: PerguntaCongelada[] = semOrfas((await perguntasDoEnvio(db, projectId, tipo)).filter((p) => !deOt.has(p.id)));
```

Em `gravarRespostas`, troque a linha do `const respostas = { … }` por:

```ts
  let respostas: Respostas = { ...lerJson<Respostas>(h.respostas_json, {}), ...novas };
  if (enviar) {
    // o que fica gravado é o que o fornecedor via ao enviar: a resposta de pergunta escondida sai (em rascunho ela fica, para ele poder voltar atrás na mãe)
    const ve = visiveis(perguntas, respostas);
    respostas = Object.fromEntries(Object.entries(respostas).filter(([id]) => ve.has(id)));
  }
```

- [ ] **Passo 5: ajustar o teste antigo de `percentual`**

Em `test/homologacao.test.ts`, o teste "conta só resposta válida de pergunta congelada" continua valendo sem mudança (perguntas sem
condição). Rode-o junto para confirmar.

- [ ] **Passo 6: rodar e ver passar**

Rodar: `npx tsc --noEmit && npm test -- --run test/homologacao-condicao-envio.test.ts test/homologacao.test.ts test/homologacao-ciclo-link.test.ts`
Esperado: PASSA.

- [ ] **Passo 7: commit**

```bash
git add src test
git commit -m "feat(fornecedores): o envio congela a condição e o percentual conta só o visível"
```

---

### Tarefa 5: página do fornecedor mostra e esconde a filha

**Arquivos:**
- Modificar: `frontend/public/homologacao.js`
- Modificar: `frontend/public/homologacao.css`
- Teste: `frontend/test/homologacao-condicao.test.js`

**Interfaces:**
- Consome: `/ver` com `perguntas[].depende_de` e `abre_com` (Tarefa 4); os casos de `test/fixtures/homologacao-visiveis.json`.
- Produz: `window.homologacaoPublica.visiveis(perguntas, respostas)` devolve `Set` de ids (o espelho de `visiveis` do servidor).

- [ ] **Passo 1: escrever o teste que falha**

```js
// frontend/test/homologacao-condicao.test.js
// Pergunta condicionada na página pública: (1) o espelho de `visiveis` dá o mesmo que o servidor nos mesmos casos;
// (2) a filha aparece quando a mãe abre e some quando fecha; (3) o progresso e a confirmação contam só o que está à vista.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import casos from '../../test/fixtures/homologacao-visiveis.json';
import { visiveis as doServidor } from '../../src/services/homologacao-condicao.ts';

const HTML = Object.values(import.meta.glob('../public/homologacao.html', { query: '?raw', import: 'default', eager: true }))[0];
const VER = {
    cliente: 'Cliente Alfa', fornecedor: 'Beta', expira_em: '2026-12-20 12:00:00',
    perguntas: [
        { id: 'm', tema: 'Nuvem', texto: 'Usa nuvem?' },
        { id: 'f', tema: 'Nuvem', texto: 'Tem contrato?', depende_de: 'm', abre_com: 'positiva' },
        { id: 'n', tema: 'Nuvem', texto: 'Onde ficam os dados?', depende_de: 'm', abre_com: 'negativa' },
        { id: 'z', tema: 'Outros', texto: 'Tem seguro?' },
    ],
    respostas: {}, respondidas: 0, total: 2, percentual: 0,
};
const json = (corpo, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { 'content-type': 'application/json' } });
const espera = () => new Promise((r) => setTimeout(r, 20));
const $ = (id) => document.getElementById(id);
const campo = (id) => document.querySelector(`fieldset[data-pergunta="${id}"]`);
const marcar = (id, valor) => {
    const r = campo(id).querySelector(`input[value="${valor}"]`);
    r.checked = true;
    r.dispatchEvent(new Event('change', { bubbles: true }));
};

beforeEach(async () => {
    await import('../public/homologacao.js');
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => json(VER));
    document.body.innerHTML = new DOMParser().parseFromString(HTML, 'text/html').body.innerHTML;
    history.replaceState(null, '', '/homologacao#' + 'c'.repeat(64));
    window.homologacaoPublica.iniciar();
    await espera();
});
afterEach(() => { vi.restoreAllMocks(); });

describe('espelho de visiveis', () => {
    it.each(casos)('$nome', (c) => {
        const daPagina = [...window.homologacaoPublica.visiveis(c.perguntas, c.respostas)].sort();
        expect(daPagina).toEqual([...doServidor(c.perguntas, c.respostas)].sort());
        expect(daPagina).toEqual([...c.visiveis].sort());
    });
});

describe('a filha acompanha a mãe', () => {
    it('nasce escondida; sim abre a positiva; não fecha a positiva e abre a negativa', () => {
        expect(campo('f').hidden).toBe(true);
        expect(campo('n').hidden).toBe(true);
        marcar('m', 'sim');
        expect(campo('f').hidden).toBe(false);
        expect(campo('n').hidden).toBe(true);
        marcar('m', 'nao');
        expect(campo('f').hidden).toBe(true);
        expect(campo('n').hidden).toBe(false);
    });
    it('a numeração segue só as visíveis, sem pular número', () => {
        marcar('m', 'sim');
        const numeros = [...document.querySelectorAll('fieldset[data-pergunta]:not([hidden]) .hq-num')].map((e) => e.textContent);
        expect(numeros).toEqual(['1.', '2.', '3.']);
    });
    it('progresso e confirmação contam só o que está à vista', () => {
        expect($('hq-progresso').textContent).toBe('0 de 2 respondidas');
        marcar('m', 'sim');
        expect($('hq-progresso').textContent).toBe('1 de 3 respondidas');
        $('hq-enviar').click();
        expect($('hq-confirma-titulo').textContent).toBe('Faltam 2 perguntas sem resposta');
    });
});
```

- [ ] **Passo 2: rodar e ver falhar**

Rodar: `cd frontend && npx vitest run test/homologacao-condicao.test.js`
Esperado: FALHA (`visiveis` não existe em `window.homologacaoPublica`).

- [ ] **Passo 3: implementar em `frontend/public/homologacao.js`**

Depois de `const OPCOES = …`, acrescente o espelho:

```js
    // Espelho de `visiveis` (src/services/homologacao-condicao.ts). Os dois são conferidos com os mesmos casos
    // (test/fixtures/homologacao-visiveis.json): mudar a regra é mudar os dois.
    const ABRE = { positiva: ['sim', 'parcial'], negativa: ['nao'] };
    const MAX_NIVEIS = 5;
    function visiveis(perguntas, dadas) {
        const porId = new Map(perguntas.map((p) => [p.id, p]));
        const ve = (p, nivel) => {
            if (!p.depende_de || !p.abre_com) return true;
            if (nivel >= MAX_NIVEIS) return false;
            const mae = porId.get(p.depende_de);
            return !!mae && (ABRE[p.abre_com] || []).includes((dadas[mae.id] && dadas[mae.id].resposta) || '') && ve(mae, nivel + 1);
        };
        return new Set(perguntas.filter((p) => ve(p, 0)).map((p) => p.id));
    }
    let perguntasDoEnvio = [];
```

Em `progressoNaTela`, conte só o que está à vista:

```js
    function progressoNaTela() {
        const campos = [...document.querySelectorAll('fieldset[data-pergunta]:not([hidden])')];
        const respondidas = campos.filter((f) => f.querySelector('input[type="radio"]:checked')).length;
        return { total: campos.length, respondidas, percentual: campos.length ? Math.round((100 * respondidas) / campos.length) : 0, campos };
    }

    /** Esconde a filha cuja mãe não abre, renumera as que ficaram e atualiza o progresso (que é aria-live: o total novo é anunciado). */
    function aplicarVisibilidade() {
        const ve = visiveis(perguntasDoEnvio, respostas());
        let n = 0;
        for (const f of document.querySelectorAll('fieldset[data-pergunta]')) {
            f.hidden = !ve.has(f.dataset.pergunta);
            if (!f.hidden) f.querySelector('.hq-num').textContent = `${++n}.`;
        }
        // tema sem nenhuma pergunta à vista não mostra o título solto
        for (const s of document.querySelectorAll('.hq-tema')) s.hidden = !s.querySelector('fieldset[data-pergunta]:not([hidden])');
        mostrarPercentual(progressoNaTela());
    }
```

Em `mostrar(d)`: guarde `perguntasDoEnvio = d.perguntas || [];` no começo, e troque a chamada `mostrarPercentual(d);` por uma chamada a
`aplicarVisibilidade();` logo DEPOIS de preencher `$('hq-perguntas').innerHTML` (o progresso passa a sair do que está na tela).

Em `pedirConfirmacao`, a lista de faltantes usa o número que a pessoa vê. Troque as duas linhas que montam `faltam` e a do `innerHTML`:

```js
        const faltam = campos.filter((f) => !f.querySelector('input[type="radio"]:checked'));
        // …
        $('hq-faltam').innerHTML = faltam.map((f) => `<li><button type="button" class="pub-link" data-ir="${esc(f.id)}">Pergunta ${esc(f.querySelector('.hq-num').textContent.replace('.', ''))}</button></li>`).join('');
```

`irPara` passa a receber o id do `fieldset`:

```js
    function irPara(id) {
        fecharConfirmacao();
        const f = $(id);
        if (!f) return;
        f.scrollIntoView?.({ block: 'center' });
        f.querySelector('input')?.focus({ preventScroll: true });
    }
```

Em `iniciar`, o clique passa `b.dataset.ir` (sem `Number`), e o `change` das perguntas chama `aplicarVisibilidade`:

```js
            if (b) irPara(b.dataset.ir);
        // …
        $('hq-perguntas').addEventListener('change', aplicarVisibilidade);
```

E exponha o espelho: `window.homologacaoPublica = { iniciar, visiveis };`

`respostas()` não muda: manda também a resposta de pergunta escondida, que o servidor guarda no rascunho e descarta no envio.

- [ ] **Passo 4: CSS (`frontend/public/homologacao.css`)**

Acrescente (o `hidden` nativo perde para `display` de classe em alguns navegadores):

```css
.hq-pergunta[hidden], .hq-tema[hidden] { display: none; }
```

- [ ] **Passo 5: rodar e ver passar**

Rodar: `cd frontend && npx vitest run test/homologacao-condicao.test.js test/homologacao-publica.test.js test/publico-css.test.js`
Esperado: PASSA. Se `homologacao-publica.test.js` reprovar em asserção de `data-ir` numérico ou de "Pergunta N", ajuste a asserção para o
id do `fieldset` (`hq-p-<i>`) e para o número visível; o comportamento esperado é o deste passo.

- [ ] **Passo 6: commit**

```bash
git add frontend/public/homologacao.js frontend/public/homologacao.css frontend/test/homologacao-condicao.test.js frontend/test/homologacao-publica.test.js
git commit -m "feat(fornecedores): a página do fornecedor mostra a pergunta condicionada quando a mãe abre"
```

---

### Tarefa 6: editor da condição (modelos da consultoria e perguntas do projeto)

**Arquivos:**
- Modificar: `frontend/src/views/modelos-fornecedor.js`
- Modificar: `frontend/src/views/questionarios-fornecedor.js`
- Teste: `frontend/test/questionarios-fornecedor-view.test.js` (o arquivo já cobre as duas telas; ganha um `describe`)

**Interfaces:**
- Consome: `GET /api/v1/fornecedor-modelos` e `GET …/homologacoes/perguntas?tipo=` com `forma`, `depende_de`, `abre_com` em cada pergunta
  (Tarefa 3); `POST`/`PUT` aceitando `depende_de` e `abre_com`.

- [ ] **Passo 1: escrever o teste que falha**

Ao fim de `frontend/test/questionarios-fornecedor-view.test.js`, acrescente (o arquivo já tem `apiMock`, `el`, `tela` e o `beforeEach`):

```js
describe('pergunta condicionada no editor (migration 0123)', () => {
    const p = (id, texto, extra = {}) => ({ id, tema: 'T', texto, ordem: 10, ativa: 1, origem: 'consultoria', forma: 'escolha', depende_de: null, abre_com: null, ...extra });
    const COM_CONDICAO = { pode_editar: true, modelos: [
        { tipo: 'critico', prazo_meses: 12, origem: 'consultoria', a_validar: false, perguntas: [
            p('m', 'Tem política?'), p('f', 'Envie a política', { depende_de: 'm', abre_com: 'positiva' }), p('t', 'Quais algoritmos?', { forma: 'texto' }),
        ] },
        { tipo: 'medio', prazo_meses: 24, origem: 'padrao', a_validar: true, perguntas: [] },
        { tipo: 'pequeno', prazo_meses: 36, origem: 'padrao', a_validar: true, perguntas: [] },
        { tipo: 'grande_provedor', prazo_meses: 12, origem: 'padrao', a_validar: true, perguntas: [p('r', 'Conferir certificações')] },
    ] };
    const DO_PROJETO = { prazo_meses: 24, a_validar: false, perguntas: [
        { ...p('m', 'Tem política?'), fonte: 'modelo', usada: true, tipo: 'medio' },
        { ...p('f', 'Envie a política', { depende_de: 'm', abre_com: 'positiva' }), fonte: 'modelo', usada: true, tipo: 'medio' },
        { ...p('q1', 'Usa nuvem?'), fonte: 'projeto', usada: true, tipo: null, origem: 'projeto' },
        { ...p('q2', 'Qual provedor?', { depende_de: 'q1', abre_com: 'negativa' }), fonte: 'projeto', usada: true, tipo: null, origem: 'projeto' },
    ] };
    beforeEach(() => {
        apiMock.mockImplementation(async (metodo, caminho) => {
            if (metodo === 'GET' && caminho === '/api/v1/fornecedor-modelos') return COM_CONDICAO;
            if (metodo === 'GET' && caminho.startsWith('/api/v1/projects/p1/homologacoes/perguntas?tipo=')) return DO_PROJETO;
            return { ok: true };
        });
    });

    it('modelo: o seletor vem com a mãe escolhida e só oferece pergunta de escolha, nunca ela mesma', async () => {
        await window.renderModelosFornecedor(...tela());
        window.modelosFornecedorAba(null, 'critico');
        expect(el('mf-mae-f').value).toBe('m');
        expect([...el('mf-mae-f').options].map((o) => o.value)).toEqual(['', 'm']);
        expect(el('mf-abre-f').value).toBe('positiva');
        expect([...el('mf-mae-m').options].map((o) => o.value)).toEqual(['', 'f']);
    });

    it('modelo: salvar manda a condição; "Nenhuma" manda os dois nulos; o roteiro não tem os campos', async () => {
        await window.renderModelosFornecedor(...tela());
        window.modelosFornecedorAba(null, 'critico');
        el('mf-mae-f').value = '';
        await window.salvarPerguntaModelo('critico', 'f');
        expect(apiMock).toHaveBeenCalledWith('PUT', '/api/v1/fornecedor-modelos/critico/perguntas/f', expect.objectContaining({ depende_de: null, abre_com: null }));
        el('mf-mae-t').value = 'm';
        el('mf-abre-t').value = 'negativa';
        await window.salvarPerguntaModelo('critico', 't');
        expect(apiMock).toHaveBeenCalledWith('PUT', '/api/v1/fornecedor-modelos/critico/perguntas/t', expect.objectContaining({ depende_de: 'm', abre_com: 'negativa' }));
        window.modelosFornecedorAba(null, 'grande_provedor');
        expect(el('mf-mae-r')).toBeNull();
    });

    it('projeto: a filha do modelo diz de quem depende; a própria do projeto tem os seletores e salva a condição', async () => {
        await window.renderQuestionariosFornecedor(...tela());
        expect(el('qf-modelo').textContent).toContain('Abre com sim ou parcial em: Tem política?');
        expect(el('qf-mae-q2').value).toBe('q1');
        expect(el('qf-abre-q2').value).toBe('negativa');
        await window.salvarPerguntaProjeto('q2');
        expect(apiMock).toHaveBeenCalledWith('PUT', '/api/v1/projects/p1/homologacoes/perguntas/q2', expect.objectContaining({ depende_de: 'q1', abre_com: 'negativa' }));
    });

    it('projeto: desligar uma mãe pede confirmação com o número de filhas; recusar mantém a caixa marcada e não chama a API', async () => {
        await window.renderQuestionariosFornecedor(...tela());
        window.confirmar = vi.fn(async () => false);
        const caixa = el('qf-usar-m');
        expect(JSON.parse(caixa.dataset.args)).toEqual(['m', 1]);
        caixa.checked = false;
        apiMock.mockClear();
        await window.usarPerguntaModelo('m', 1);
        expect(window.confirmar).toHaveBeenCalledWith(expect.stringContaining('Uma pergunta depende'), expect.anything());
        expect(caixa.checked).toBe(true);
        expect(apiMock).not.toHaveBeenCalled();
    });
});
```

- [ ] **Passo 2: rodar e ver falhar**

Rodar: `cd frontend && npx vitest run test/questionarios-fornecedor-view.test.js`
Esperado: FALHA nos quatro testes novos (`mf-mae-f` não existe); os antigos passam.

- [ ] **Passo 3: `frontend/src/views/modelos-fornecedor.js`**

Depois de `const falha = …`, acrescente os dois auxiliares (iguais nas duas telas; o prefixo do id muda):

```js
const ABRE_COM = [['positiva', 'Resposta positiva (sim ou parcial)'], ['negativa', 'Resposta negativa (não)']];
const curto = (t) => (t.length > 60 ? `${t.slice(0, 60)}…` : t);
/** Seletores "Depende de" e "Abre com" de uma pergunta. Só pergunta de escolha pode ser mãe, e nunca a própria. */
function camposDaCondicao(prefixo, p, todas) {
    const maes = todas.filter((x) => x.id !== p.id && x.forma === 'escolha');
    return `<td><select class="form-input" id="${prefixo}-mae-${escapeHTML(p.id)}" aria-label="${escapeHTML(`Depende de: ${p.texto}`)}">
            <option value="">Nenhuma</option>${maes.map((x) => `<option value="${escapeHTML(x.id)}"${x.id === p.depende_de ? ' selected' : ''}>${escapeHTML(curto(x.texto))}</option>`).join('')}</select></td>
        <td><select class="form-input" id="${prefixo}-abre-${escapeHTML(p.id)}" aria-label="${escapeHTML(`Abre com: ${p.texto}`)}">
            ${ABRE_COM.map(([v, r]) => `<option value="${v}"${v === (p.abre_com || 'positiva') ? ' selected' : ''}>${r}</option>`).join('')}</select></td>`;
}
/** O que o seletor diz: sem mãe, os dois nulos; com mãe, a mãe e a resposta que abre. */
function condicaoLida(prefixo, id) {
    const mae = el(`${prefixo}-mae-${id}`);
    if (!mae) return {};
    return mae.value ? { depende_de: mae.value, abre_com: el(`${prefixo}-abre-${id}`).value } : { depende_de: null, abre_com: null };
}
const textoDaCondicao = (p, todas) => {
    const mae = todas.find((x) => x.id === p.depende_de);
    return mae ? `Abre com ${p.abre_com === 'negativa' ? 'não' : 'sim ou parcial'} em: ${curto(mae.texto)}` : '';
};
```

Em `painel(m, editar)`:

- na linha editável, depois da célula do texto, insira `${roteiro ? '' : camposDaCondicao('mf', p, m.perguntas)}`;
- na linha só de leitura, depois da célula do texto, insira `${roteiro ? '' : `<td colspan="2">${escapeHTML(textoDaCondicao(p, m.perguntas))}</td>`}`;
- no cabeçalho da tabela, depois da coluna do texto, insira `${roteiro ? '' : '<th>Depende de</th><th>Abre com</th>'}`;
- no parágrafo de explicação do questionário (o ramo que não é roteiro), acrescente ao fim do texto:
  ` Pergunta com "Depende de" só aparece ao fornecedor quando a resposta da outra a abre; se a outra sair do questionário, ela sai junto.`

Em `window.salvarPerguntaModelo`, acrescente a condição ao corpo:

```js
    const corpo = { tema: el(`mf-tema-${id}`).value.trim(), texto: el(`mf-texto-${id}`).value.trim(), ativa: el(`mf-ativa-${id}`).checked, ordem: Number(el(`mf-ordem-${id}`).value), ...condicaoLida('mf', id) };
```

A pergunta nova nasce sem condição (a pessoa a liga depois de criada, na linha); o formulário de "Nova pergunta" não muda.

- [ ] **Passo 4: `frontend/src/views/questionarios-fornecedor.js`**

Cole os mesmos `ABRE_COM`, `curto`, `camposDaCondicao`, `condicaoLida` e `textoDaCondicao` depois de `const falha = …`.

Em `blocoModelo(perguntas, editar)`: a célula do texto passa a mostrar a condição abaixo, e a caixa leva o número de filhas:

```js
function blocoModelo(perguntas, editar) {
    const filhasDe = (id) => perguntas.filter((x) => x.depende_de === id && x.usada).length;
    const linhas = perguntas.map((p) => `<tr><td>${escapeHTML(p.tema)}</td>
        <td>${escapeHTML(p.texto)}${p.depende_de ? `<div class="t-dim">${escapeHTML(textoDaCondicao(p, perguntas))}</div>` : ''}</td>
        <td>${!p.ativa ? 'Desativada no modelo' : editar
            ? `<input type="checkbox" id="qf-usar-${escapeHTML(p.id)}" ${p.usada ? 'checked' : ''} aria-label="${escapeHTML(`Usar neste projeto: ${p.texto}`)}"
                data-action="usarPerguntaModelo" data-args='${args(p.id, filhasDe(p.id))}'>`
            : (p.usada ? 'Sim' : 'Não')}</td></tr>`).join('');
    return `<h3>Do modelo da consultoria</h3>
        <table class="data-table" id="qf-modelo"><thead><tr><th>Tema</th><th>Pergunta</th><th>Usar neste projeto</th></tr></thead><tbody>${linhas}</tbody></table>`;
}
```

`window.usarPerguntaModelo` pede confirmação ao desligar uma mãe:

```js
window.usarPerguntaModelo = async function (id, filhas) {
    const caixa = el(`qf-usar-${id}`);
    if (!caixa) return;
    if (!caixa.checked && filhas) {
        const texto = `${filhas === 1 ? 'Uma pergunta depende' : `${filhas} perguntas dependem`} desta e ${filhas === 1 ? 'sai' : 'saem'} do questionário junto.`;
        if (!(await window.confirmar(texto, { titulo: 'Tirar a pergunta deste projeto', rotulo: 'Tirar' }))) { caixa.checked = true; return; }
    }
    try { await api('PUT', `/api/v1/projects/${estado.projeto}/homologacoes/perguntas/modelo/${id}`, { ativa: caixa.checked }); }
    catch (e) { caixa.checked = !caixa.checked; falha(e, 'Não foi possível ajustar a pergunta'); return; }
    showToast(caixa.checked ? 'Pergunta usada neste projeto.' : 'Pergunta fora deste projeto.', 'success');
};
```

Em `blocoProjeto(perguntas, editar, tipo)`: na linha editável, depois da célula do texto, `${camposDaCondicao('qf', p, perguntas)}`; na de
leitura, `<td colspan="2">${escapeHTML(textoDaCondicao(p, perguntas))}</td>`; no cabeçalho, `<th>Depende de</th><th>Abre com</th>` depois de
`<th>Pergunta</th>`. Em `window.salvarPerguntaProjeto`, o corpo ganha `...condicaoLida('qf', id)`.

- [ ] **Passo 5: os testes antigos do arquivo**

Não mudam: `usarPerguntaModelo('m2')` sem o segundo argumento não pede confirmação, e pergunta sem `depende_de` não mostra condição.

- [ ] **Passo 6: rodar e ver passar**

Rodar: `cd frontend && npx vitest run test/questionarios-fornecedor-view.test.js test/catracas-visuais.test.js`
Esperado: PASSA (nenhum `style=` novo foi criado; a catraca visual não sobe).

- [ ] **Passo 7: commit**

```bash
git add frontend/src/views/modelos-fornecedor.js frontend/src/views/questionarios-fornecedor.js frontend/test
git commit -m "feat(fornecedores): editor da condição nos modelos e nas perguntas do projeto"
```

---

### Tarefa 7: documentação e portão do PR 1

**Arquivos:**
- Modificar: `AGENTS.md`, `CHANGELOG.md`, `docs/superpowers/INDEX.md`

- [ ] **Passo 1: `AGENTS.md`**

No parágrafo "**Modelos da consultoria (migration 0106, …)**", acrescente ao fim (sem acentos, como o resto do arquivo):

```
  **Pergunta condicionada (migration 0123, spec `docs/superpowers/specs/2026-11-30-questionario-condicionado-e-anexo-design.md`, fatia 1):** a pergunta do modelo e a propria do projeto tem `depende_de` (outra pergunta do MESMO modelo, ou propria do mesmo projeto, de forma `escolha`) e `abre_com` (`positiva` = sim ou parcial; `negativa` = nao; nao se aplica nunca abre); `recusaDaCondicao` (`src/services/homologacao-condicao.ts`, pura) recusa metade da condicao, mae de fora, ciclo e cadeia acima de 5 niveis (400) e mae que deixaria de ser de escolha (409). O envio congela a condicao em `perguntas_json` e tira a filha cuja mae ficou de fora (`semOrfas`). `visiveis` decide o que o fornecedor ve: `percentual` conta so as visiveis, o envio descarta a resposta de pergunta escondida e a ficha traz `exibida`. A pagina publica tem o espelho de `visiveis`, conferido com os mesmos casos (`test/fixtures/homologacao-visiveis.json`): mudar a regra e mudar os dois.
```

Na seção Schema, atualize "ultima a **0122** em 123 arquivos" para **0123** em 124 e a data, rodando os dois comandos que a linha cita.
Atualize também a contagem de tabelas com o comando da própria linha (a `homologacao_anexos` entra).

- [ ] **Passo 2: `CHANGELOG.md` e `INDEX.md`**

No `CHANGELOG.md`, no topo, uma entrada no formato das vizinhas: "Questionário do fornecedor: pergunta condicionada (fatia 1 de 3;
migration 0123)", com três linhas: o que muda para a consultoria (editor), para o fornecedor (a pergunta aparece quando a outra abre) e a
ação de publicação (aplicar a 0123 antes do merge). No `docs/superpowers/INDEX.md`, a linha da spec de 30/11 passa a "fatia 1 construída",
e a tabela de planos ganha a linha deste plano com "Parte 1 construída".

- [ ] **Passo 3: portão**

```bash
npx tsc --noEmit
npm test -- --run
cd frontend && npm test && npm run build
```

Esperado: tudo PASSA. Testes que mais podem reagir: `test/contrato-tela-api.test.ts`, `test/any-catraca.test.ts`,
`test/migrations-consistencia.test.ts`, `frontend/test/catracas-visuais.test.js`.

- [ ] **Passo 4: commit e PR**

```bash
git add AGENTS.md CHANGELOG.md docs/superpowers/INDEX.md
git commit -m "docs: pergunta condicionada no questionário do fornecedor (fatia 1)"
```

Abra o PR com o modelo de `.github/pull_request_template.md`. Em "Banco de dados": toca schema, migration 0123. Em "Ações necessárias
após o merge": **antes** do merge, `npm run db:backup` e `npx wrangler d1 migrations apply niso-db --remote`; depois,
`PRAGMA table_info(homologacao_anexos)`. Sem a migration aplicada, Fornecedores dá 500.

---

# Parte 2 — Formas de resposta e anexo (PR 2)

Começa depois do merge da Parte 1 (a migration 0123 já está aplicada e traz a tabela de anexos).

### Tarefa 8: forma da pergunta e resposta por forma no servidor

**Arquivos:**
- Modificar: `src/schemas/nucleo.ts`
- Modificar: `src/services/homologacao.ts` (`gravarRespostas`)
- Teste: `test/homologacao-formas.test.ts`

**Interfaces:**
- Consome: `Forma`, `recusaDaCondicao` (Parte 1; a forma já é lida e gravada pelos serviços, falta só o esquema aceitar).
- Produz: `POST`/`PUT` de pergunta (modelo e projeto) aceitam `forma`; `/salvar` e `/enviar` aceitam `{ justificativa }` sem `resposta`;
  resposta fora da forma da pergunta é 400 `Resposta fora da forma da pergunta`.

- [ ] **Passo 1: escrever o teste que falha**

```ts
// test/homologacao-formas.test.ts
import { describe, it, expect, beforeAll } from 'vitest';
import { env } from 'cloudflare:test';
import app from '../src/index';
import { applySchema, sessionFor, workerEnv, habilitarPrivacy } from './helpers/d1';

/** Formas de pergunta: escolha, texto e documento. Dados fictícios. */
const P = 'fo-proj';
const chamar = (h: Record<string, string>, metodo: string, caminho: string, corpo?: unknown) =>
  app.fetch(new Request('http://localhost' + caminho, { method: metodo, headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.11', ...h }, body: metodo === 'GET' ? undefined : JSON.stringify(corpo ?? {}) }), workerEnv());
const json = async <T>(r: Response) => (await r.json()) as T;
const publico = (acao: string, corpo: unknown) => chamar({}, 'POST', `/api/v1/public/homologacao/${acao}`, corpo);
const base = `/api/v1/projects/${P}/homologacoes`;
let admin: Record<string, string>;
let token = '';

beforeAll(async () => {
  await applySchema();
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO projects (id, client_name, standards, org_role, status, org_id) VALUES (?, 'Cliente', 'LGPD', 'Controller', 'Active', 'org_ness')`).bind(P),
    env.DB.prepare(`INSERT INTO users (id, email, password_hash, name, role, org_id) VALUES ('fo-adm', 'adm@fo.lat', 'x', 'Adm', 'consultoria_admin', 'org_ness')`),
    env.DB.prepare(`INSERT INTO partes (id, project_id, tipo, nome, terceiro_tipo) VALUES ('fo-f', ?, 'organizacao', 'Fornecedor', 'medio')`).bind(P),
  ]);
  await habilitarPrivacy(P);
  admin = await sessionFor({ id: 'fo-adm', email: 'adm@fo.lat', role: 'consultoria_admin', org_id: 'org_ness' });
});

describe('forma ao gravar a pergunta', () => {
  it('a pergunta própria nasce com a forma pedida; forma fora da lista é 400', async () => {
    const q = `${base}/perguntas`;
    expect((await chamar(admin, 'POST', q, { tema: 'T', texto: 'Quais algoritmos?', forma: 'texto' })).status).toBe(201);
    expect((await chamar(admin, 'POST', q, { tema: 'T', texto: 'Envie a política', forma: 'documento' })).status).toBe(201);
    expect((await chamar(admin, 'POST', q, { tema: 'T', texto: 'X', forma: 'planilha' })).status).toBe(400);
    const formas = (await env.DB.prepare(`SELECT forma FROM homologacao_perguntas WHERE project_id = ? ORDER BY ordem`).bind(P).all<{ forma: string }>()).results.map((l) => l.forma);
    expect(formas).toEqual(['texto', 'documento']);
  });
  it('mãe não deixa de ser de escolha (409); pergunta de texto não pode ser mãe (400)', async () => {
    const q = `${base}/perguntas`;
    const mae = (await json<{ id: string }>(await chamar(admin, 'POST', q, { tema: 'T', texto: 'Usa nuvem?' }))).id;
    await chamar(admin, 'POST', q, { tema: 'T', texto: 'Qual?', forma: 'texto', depende_de: mae, abre_com: 'positiva' });
    expect((await chamar(admin, 'PUT', `${q}/${mae}`, { forma: 'documento' })).status).toBe(409);
    const texto = await env.DB.prepare(`SELECT id FROM homologacao_perguntas WHERE project_id = ? AND texto = 'Quais algoritmos?'`).bind(P).first<string>('id');
    expect((await chamar(admin, 'POST', q, { tema: 'T', texto: 'Y', depende_de: texto, abre_com: 'positiva' })).status).toBe(400);
  });
});

describe('resposta por forma', () => {
  const idDe = (texto: string) => env.DB.prepare(`SELECT id FROM homologacao_perguntas WHERE project_id = ? AND texto = ?`).bind(P, texto).first<string>('id');
  it('texto conta com a justificativa preenchida; escolha em pergunta de texto é 400; texto sem escolha em pergunta de escolha é 400', async () => {
    token = (await json<{ url: string }>(await chamar(admin, 'POST', base, { parte_id: 'fo-f' }))).url.split('#')[1];
    const texto = (await idDe('Quais algoritmos?'))!;
    const escolha = (await idDe('Usa nuvem?'))!;
    const antes = await json<{ respondidas: number }>(await publico('ver', { token }));
    const ok = await publico('salvar', { token, respostas: { [texto]: { justificativa: 'AES-256 e TLS 1.3' } } });
    expect(ok.status).toBe(200);
    expect((await json<{ respondidas: number }>(ok)).respondidas).toBe(antes.respondidas + 1);
    expect((await publico('salvar', { token, respostas: { [texto]: { resposta: 'sim' } } })).status).toBe(400);
    expect((await publico('salvar', { token, respostas: { [escolha]: { justificativa: 'só texto' } } })).status).toBe(400);
  });
  it('documento sem anexo não conta, mesmo com observação; o teto de respostas por gravação é 300', async () => {
    const doc = (await idDe('Envie a política'))!;
    const antes = await json<{ respondidas: number }>(await publico('ver', { token }));
    const r = await publico('salvar', { token, respostas: { [doc]: { justificativa: 'Segue em anexo' } } });
    expect(r.status).toBe(200);
    expect((await json<{ respondidas: number }>(r)).respondidas).toBe(antes.respondidas);
    const muitas = Object.fromEntries(Array.from({ length: 301 }, (_, i) => [`x${i}`, { resposta: 'sim' }]));
    expect((await publico('salvar', { token, respostas: muitas })).status).toBe(400);
  });
});
```

- [ ] **Passo 2: rodar e ver falhar**

Rodar: `npm test -- --run test/homologacao-formas.test.ts`
Esperado: FALHA (`forma` é campo desconhecido no esquema estrito: 400 onde se espera 201).

- [ ] **Passo 3: esquemas (`src/schemas/nucleo.ts`)**

Em `condicaoPergunta`, acrescente a forma:

```ts
const condicaoPergunta = {
  forma: z.enum(['escolha', 'texto', 'documento']).optional(),
  depende_de: z.string().trim().min(1).max(100).nullable().optional(),
  abre_com: z.enum(['positiva', 'negativa']).nullable().optional(),
};
```

E troque `respostasHomologacao` por:

```ts
// `resposta` é da pergunta de escolha; a de texto leva só `justificativa` (o texto) e a de documento, a observação (o arquivo vai pela rota de anexo).
const respostasHomologacao = z.record(z.string().min(1).max(200), z.object({
  resposta: z.enum(['sim', 'nao', 'parcial', 'na']).optional(),
  justificativa: z.string().trim().max(2000).nullish(),
}).strict()).refine((r) => Object.keys(r).length <= 300, 'No máximo 300 respostas');
```

- [ ] **Passo 4: `gravarRespostas` (`src/services/homologacao.ts`)**

Logo depois da checagem "Resposta para pergunta que não está neste questionário", acrescente:

```ts
  const formaDe = new Map(perguntas.map((p) => [p.id, p.forma ?? 'escolha']));
  // escolha exige uma das quatro respostas; texto e documento não têm escolha (a de documento se responde com o anexo)
  if (Object.entries(novas).some(([id, r]) => (formaDe.get(id) === 'escolha') !== !!r.resposta)) return falha(400, 'Resposta fora da forma da pergunta');
```

- [ ] **Passo 5: rodar e ver passar**

Rodar: `npx tsc --noEmit && npm test -- --run test/homologacao-formas.test.ts test/homologacao.test.ts test/pergunta-condicao-rotas.test.ts`
Esperado: PASSA. Se `test/homologacao.test.ts` tiver asserção do teto antigo ("No máximo 100 respostas" ou 101 respostas → 400), troque por 301.

- [ ] **Passo 6: commit**

```bash
git add src test
git commit -m "feat(fornecedores): forma da pergunta (escolha, texto, documento) e resposta por forma"
```

---

### Tarefa 9: tipo de arquivo com imagem

**Arquivos:**
- Modificar: `src/services/ropa-abas/anexos.ts`
- Teste: `test/tipo-do-arquivo.test.ts`

**Interfaces:**
- Produz: `type TipoArquivo = 'pdf' | 'doc' | 'docx' | 'png' | 'jpg'`;
  `tipoDoArquivo(nome: string, bytes: Uint8Array, aceitos: readonly TipoArquivo[]): TipoArquivo | null`;
  `MIME_ANEXO: Record<TipoArquivo, string>`. `tipoDoAnexo(nome, bytes): TipoAnexo | null` continua igual para quem já usa (só PDF e Word).

- [ ] **Passo 1: escrever o teste que falha**

```ts
// test/tipo-do-arquivo.test.ts
import { describe, it, expect } from 'vitest';
import { tipoDoAnexo, tipoDoArquivo, MIME_ANEXO } from '../src/services/ropa-abas/anexos';

const com = (...b: number[]) => { const u = new Uint8Array(8); u.set(b); return u; };
const PDF = com(0x25, 0x50, 0x44, 0x46), PNG = com(0x89, 0x50, 0x4e, 0x47), JPG = com(0xff, 0xd8, 0xff, 0xe0), EXE = com(0x4d, 0x5a);
const TODOS = ['pdf', 'doc', 'docx', 'png', 'jpg'] as const;

describe('tipoDoArquivo', () => {
  it('confere a extensão com o conteúdo; .jpeg é jpg', () => {
    expect(tipoDoArquivo('a.PNG', PNG, TODOS)).toBe('png');
    expect(tipoDoArquivo('foto.jpeg', JPG, TODOS)).toBe('jpg');
    expect(tipoDoArquivo('foto.jpg', JPG, TODOS)).toBe('jpg');
    expect(tipoDoArquivo('a.pdf', PDF, TODOS)).toBe('pdf');
  });
  it('executável renomeado, extensão trocada e tipo fora dos aceitos são recusados', () => {
    expect(tipoDoArquivo('a.pdf', EXE, TODOS)).toBeNull();
    expect(tipoDoArquivo('a.png', JPG, TODOS)).toBeNull();
    expect(tipoDoArquivo('a.png', PNG, ['pdf'])).toBeNull();
    expect(tipoDoArquivo('sem-extensao', PDF, TODOS)).toBeNull();
  });
  it('os outros anexos do sistema seguem só com PDF e Word', () => {
    expect(tipoDoAnexo('a.png', PNG)).toBeNull();
    expect(tipoDoAnexo('a.pdf', PDF)).toBe('pdf');
    expect(MIME_ANEXO.jpg).toBe('image/jpeg');
  });
});
```

- [ ] **Passo 2: rodar e ver falhar**

Rodar: `npm test -- --run test/tipo-do-arquivo.test.ts` — Esperado: FALHA (`tipoDoArquivo` não existe).

- [ ] **Passo 3: implementar**

Em `src/services/ropa-abas/anexos.ts`, substitua do `export type TipoAnexo` até o fim de `tipoDoAnexo` por:

```ts
export type TipoAnexo = 'pdf' | 'doc' | 'docx';
/** Os anexos do questionário do fornecedor aceitam também imagem (print de tela como evidência). */
export type TipoArquivo = TipoAnexo | 'png' | 'jpg';
const MAGIA: Record<TipoArquivo, number[]> = {
  pdf: [0x25, 0x50, 0x44, 0x46], doc: [0xd0, 0xcf, 0x11, 0xe0], docx: [0x50, 0x4b, 0x03, 0x04], png: [0x89, 0x50, 0x4e, 0x47], jpg: [0xff, 0xd8, 0xff],
};
export const MIME_ANEXO: Record<TipoArquivo, string> = {
  pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  png: 'image/png', jpg: 'image/jpeg',
};
const SO_DOCUMENTO: readonly TipoAnexo[] = ['pdf', 'doc', 'docx'];

/** O tipo pelo CONTEÚDO (os primeiros bytes), conferido com a extensão: renomear um executável para .pdf não passa. Só os tipos de `aceitos`. */
export function tipoDoArquivo(nome: string, bytes: Uint8Array, aceitos: readonly TipoArquivo[]): TipoArquivo | null {
  const bruta = nome.toLowerCase().split('.').pop() ?? '';
  const ext = (bruta === 'jpeg' ? 'jpg' : bruta) as TipoArquivo;
  if (!aceitos.includes(ext)) return null;
  return MAGIA[ext].every((b, i) => bytes[i] === b) ? ext : null;
}

/** PDF e Word: os anexos de gap, ação, incidente e documento em arquivo. */
export function tipoDoAnexo(nome: string, bytes: Uint8Array): TipoAnexo | null {
  return tipoDoArquivo(nome, bytes, SO_DOCUMENTO) as TipoAnexo | null;
}
```

O `type Tipo = TipoAnexo;` que existia logo abaixo continua (o resto do arquivo o usa).

- [ ] **Passo 4: rodar e ver passar**

Rodar: `npx tsc --noEmit && npm test -- --run test/tipo-do-arquivo.test.ts test/documentos-arquivo.test.ts`
Esperado: PASSA.

- [ ] **Passo 5: commit**

```bash
git add src/services/ropa-abas/anexos.ts test/tipo-do-arquivo.test.ts
git commit -m "feat(anexos): tipoDoArquivo aceita PNG e JPG para quem pedir"
```

---

### Tarefa 10: anexo pelo link público

**Arquivos:**
- Criar: `src/services/homologacao-anexos.ts`
- Modificar: `src/routes/public-homologacao.ts` (rotas `/anexar` e `/anexo/remover`; `/ver`, `/salvar` e `/enviar` com anexos)
- Modificar: `src/services/homologacao.ts` (`gravarRespostas`, `visaoDoFornecedor`, `listarHomologacoes`, `lerHomologacao`)
- Modificar: `src/schemas/nucleo.ts` (`homologacaoAnexoRemoverSchema`)
- Teste: `test/homologacao-anexos.test.ts`

**Interfaces:**
- Consome: `tipoDoArquivo`, `MIME_ANEXO`, `sha256Bytes` (Tarefa 9); `homologacaoDoToken`, `lerCongelado`, `visiveis`.
- Produz, em `src/services/homologacao-anexos.ts`:
  - `MAX_ANEXO_HOMOLOGACAO = 10 * 1024 * 1024`, `MAX_POR_PERGUNTA = 3`, `MAX_ARQUIVOS = 100`, `MAX_BYTES = 300 * 1024 * 1024`
  - `type AnexoLido = { id: string; pergunta_id: string; file_name: string; file_type: TipoArquivo; file_size: number }`
  - `anexar(env, h: { id; project_id; perguntas_json }, perguntaId: string, arq: { name: string; bytes: ArrayBuffer }): Promise<{ ok: false; status: 400 | 404; error: string } | { ok: true; id: string; file_name: string; file_size: number }>`
  - `removerAnexo(env, homologacaoId: string, anexoId: string): Promise<boolean>`
  - `anexosDaHomologacao(db, homologacaoId: string): Promise<AnexoLido[]>`
  - `contagemPorPergunta(anexos: { pergunta_id: string }[]): Record<string, number>`
  - `apagarObjetos(env, chaves: string[], homologacaoId: string): Promise<void>`
- `gravarRespostas` passa a devolver também `chaves_orfas: string[]` (os objetos do R2 a apagar depois do envio); a rota não o devolve ao cliente.
- `/ver` devolve `anexos: Record<perguntaId, { id, file_name, file_size }[]>`.

- [ ] **Passo 1: escrever o teste que falha**

```ts
// test/homologacao-anexos.test.ts
import { describe, it, expect, beforeAll } from 'vitest';
import { env } from 'cloudflare:test';
import app from '../src/index';
import { applySchema, sessionFor, workerEnv, habilitarPrivacy } from './helpers/d1';

/** Anexo do fornecedor pelo link público: tipos, limites, imutabilidade depois do envio e limpeza do que ficou escondido. Dados fictícios. */
const P = 'ax-proj';
const IP = { 'CF-Connecting-IP': '203.0.113.12' };
const chamar = (h: Record<string, string>, metodo: string, caminho: string, corpo?: unknown) =>
  app.fetch(new Request('http://localhost' + caminho, { method: metodo, headers: { 'Content-Type': 'application/json', ...IP, ...h }, body: metodo === 'GET' ? undefined : JSON.stringify(corpo ?? {}) }), workerEnv());
const json = async <T>(r: Response) => (await r.json()) as T;
const publico = (acao: string, corpo: unknown) => chamar({}, 'POST', `/api/v1/public/homologacao/${acao}`, corpo);
const arquivo = (magia: number[], n = 2048) => { const b = new Uint8Array(n); b.set(magia); return b; };
const PDF = [0x25, 0x50, 0x44, 0x46], PNG = [0x89, 0x50, 0x4e, 0x47], EXE = [0x4d, 0x5a];
const anexar = (token: string, pergunta: string, nome: string, bytes: Uint8Array) => {
  const f = new FormData();
  f.append('token', token);
  f.append('pergunta_id', pergunta);
  f.append('arquivo', new File([bytes], nome));
  return app.fetch(new Request('http://localhost/api/v1/public/homologacao/anexar', { method: 'POST', headers: IP, body: f }), workerEnv());
};
const base = `/api/v1/projects/${P}/homologacoes`;
let admin: Record<string, string>;
const novoEnvio = async () => {
  const r = await json<{ id: string; url: string }>(await chamar(admin, 'POST', base, { parte_id: 'ax-f' }));
  return { id: r.id, token: r.url.split('#')[1] };
};
type Ver = { respondidas: number; anexos: Record<string, { id: string; file_name: string; file_size: number }[]> };

beforeAll(async () => {
  await applySchema();
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO projects (id, client_name, standards, org_role, status, org_id) VALUES (?, 'Cliente', 'LGPD', 'Controller', 'Active', 'org_ness')`).bind(P),
    env.DB.prepare(`INSERT INTO users (id, email, password_hash, name, role, org_id) VALUES ('ax-adm', 'adm@ax.lat', 'x', 'Adm', 'consultoria_admin', 'org_ness')`),
    env.DB.prepare(`INSERT INTO partes (id, project_id, tipo, nome, terceiro_tipo) VALUES ('ax-f', ?, 'organizacao', 'Fornecedor', 'medio')`).bind(P),
    env.DB.prepare(`INSERT INTO homologacao_perguntas (id, project_id, tema, texto, ordem, forma, depende_de, abre_com) VALUES
      ('ax-mae', ?1, 'Política', 'Tem política?', 10, 'escolha', NULL, NULL), ('ax-doc', ?1, 'Política', 'Envie a política', 20, 'documento', 'ax-mae', 'positiva'),
      ('ax-solto', ?1, 'Política', 'Envie o organograma', 30, 'documento', NULL, NULL)`).bind(P),
  ]);
  await habilitarPrivacy(P);
  admin = await sessionFor({ id: 'ax-adm', email: 'adm@ax.lat', role: 'consultoria_admin', org_id: 'org_ness' });
});

describe('anexar', () => {
  it('PDF e PNG entram, contam a pergunta como respondida e aparecem no /ver só com id, nome e tamanho', async () => {
    const { token } = await novoEnvio();
    const antes = await json<Ver>(await publico('ver', { token }));
    const r = await anexar(token, 'ax-solto', 'organograma.pdf', arquivo(PDF));
    expect(r.status).toBe(201);
    expect(await json(r)).toMatchObject({ ok: true, file_name: 'organograma.pdf', file_size: 2048 });
    expect((await anexar(token, 'ax-solto', 'tela.png', arquivo(PNG))).status).toBe(201);
    const depois = await json<Ver>(await publico('ver', { token }));
    expect(depois.respondidas).toBe(antes.respondidas + 1);
    expect(depois.anexos['ax-solto'].map((a) => Object.keys(a).sort())).toEqual([['file_name', 'file_size', 'id'], ['file_name', 'file_size', 'id']]);
    const linha = await env.DB.prepare(`SELECT r2_key, file_type FROM homologacao_anexos WHERE file_name = 'organograma.pdf'`).first<{ r2_key: string; file_type: string }>();
    expect(linha!.file_type).toBe('pdf');
    expect(await env.STORAGE.head(linha!.r2_key)).not.toBeNull();
  });

  it('recusa executável renomeado, pergunta que não é de documento, pergunta de outro envio e o quarto arquivo da pergunta', async () => {
    const { token } = await novoEnvio();
    expect((await anexar(token, 'ax-solto', 'virus.pdf', arquivo(EXE))).status).toBe(400);
    expect((await anexar(token, 'ax-mae', 'a.pdf', arquivo(PDF))).status).toBe(400);
    expect((await anexar(token, 'nao-existe', 'a.pdf', arquivo(PDF))).status).toBe(400);
    for (const n of [1, 2, 3]) expect((await anexar(token, 'ax-solto', `a${n}.pdf`, arquivo(PDF))).status).toBe(201);
    const quarto = await anexar(token, 'ax-solto', 'a4.pdf', arquivo(PDF));
    expect(quarto.status).toBe(400);
    expect((await json<{ error: string }>(quarto)).error).toContain('3');
  });

  it('arquivo acima de 10 MB é 400 e nada fica no R2', async () => {
    const { id, token } = await novoEnvio();
    expect((await anexar(token, 'ax-solto', 'grande.pdf', arquivo(PDF, 10 * 1024 * 1024 + 1))).status).toBe(400);
    expect((await env.STORAGE.list({ prefix: `homologacoes/${P}/${id}/` })).objects).toHaveLength(0);
  });

  it('token inválido é o mesmo 404; sem arquivo é 400', async () => {
    const r = await anexar('x'.repeat(64), 'ax-solto', 'a.pdf', arquivo(PDF));
    expect(r.status).toBe(404);
    expect(await json(r)).toEqual({ error: 'Link inválido ou expirado' });
    const { token } = await novoEnvio();
    const f = new FormData();
    f.append('token', token);
    f.append('pergunta_id', 'ax-solto');
    expect((await app.fetch(new Request('http://localhost/api/v1/public/homologacao/anexar', { method: 'POST', headers: IP, body: f }), workerEnv())).status).toBe(400);
  });
});

describe('remover e enviar', () => {
  it('o fornecedor remove o próprio anexo; o de outro envio é 404', async () => {
    const a = await novoEnvio();
    const b = await novoEnvio();
    const { id } = await json<{ id: string }>(await anexar(a.token, 'ax-solto', 'a.pdf', arquivo(PDF)));
    expect((await publico('anexo/remover', { token: b.token, anexo_id: id })).status).toBe(404);
    const chave = await env.DB.prepare('SELECT r2_key FROM homologacao_anexos WHERE id = ?').bind(id).first<string>('r2_key');
    expect((await publico('anexo/remover', { token: a.token, anexo_id: id })).status).toBe(200);
    expect(await env.DB.prepare('SELECT 1 FROM homologacao_anexos WHERE id = ?').bind(id).first()).toBeNull();
    expect(await env.STORAGE.head(chave!)).toBeNull();
  });

  it('ao enviar, o anexo de pergunta escondida some (linha e objeto) e o da visível fica; depois do envio nada entra nem sai', async () => {
    const { id, token } = await novoEnvio();
    await publico('salvar', { token, respostas: { 'ax-mae': { resposta: 'sim' } } });
    const escondido = await json<{ id: string }>(await anexar(token, 'ax-doc', 'politica.pdf', arquivo(PDF)));
    const visivel = await json<{ id: string }>(await anexar(token, 'ax-solto', 'organograma.pdf', arquivo(PDF)));
    const chaveEscondida = await env.DB.prepare('SELECT r2_key FROM homologacao_anexos WHERE id = ?').bind(escondido.id).first<string>('r2_key');
    const r = await publico('enviar', { token, respostas: { 'ax-mae': { resposta: 'nao' } } });
    expect(r.status).toBe(200);
    expect(await json(r)).not.toHaveProperty('chaves_orfas');
    const restam = (await env.DB.prepare('SELECT id FROM homologacao_anexos WHERE homologacao_id = ?').bind(id).all<{ id: string }>()).results.map((l) => l.id);
    expect(restam).toEqual([visivel.id]);
    expect(await env.STORAGE.head(chaveEscondida!)).toBeNull();
    expect((await anexar(token, 'ax-solto', 'tarde.pdf', arquivo(PDF))).status).toBe(404);
    expect((await publico('anexo/remover', { token, anexo_id: visivel.id })).status).toBe(404);
  });

  it('a lista de homologações e a ficha contam o documento com anexo como respondido', async () => {
    const { id, token } = await novoEnvio();
    await anexar(token, 'ax-solto', 'organograma.pdf', arquivo(PDF));
    const ficha = await json<{ respondidas: number; perguntas: { id: string; anexos: { id: string; file_name: string }[] }[] }>(await chamar(admin, 'GET', `${base}/${id}`));
    expect(ficha.respondidas).toBe(1);
    expect(ficha.perguntas.find((p) => p.id === 'ax-solto')!.anexos.map((a) => a.file_name)).toEqual(['organograma.pdf']);
    const lista = await json<{ id: string; respondidas: number }[]>(await chamar(admin, 'GET', `${base}?parte_id=ax-f`));
    expect(lista.find((h) => h.id === id)!.respondidas).toBe(1);
  });
});
```

- [ ] **Passo 2: rodar e ver falhar**

Rodar: `npm test -- --run test/homologacao-anexos.test.ts` — Esperado: FALHA (rota `/anexar` não existe: 404 em tudo).

- [ ] **Passo 3: o serviço**

```ts
// src/services/homologacao-anexos.ts
import type { Bindings } from '../index';
import { genId } from '../helpers';
import { log } from '../observability';
import { MIME_ANEXO, sha256Bytes, tipoDoArquivo, type TipoArquivo } from './ropa-abas/anexos';
import { lerCongelado } from './homologacao';

/**
 * Anexos do questionário do fornecedor (migration 0123, spec 2026-11-30-questionario-condicionado-e-anexo-design). O arquivo vem da
 * internet, de quem tem o link: tipo conferido pelo conteúdo, tetos por arquivo, pergunta e homologação, e só enquanto a homologação
 * está aberta (o gatilho do banco recusa depois do envio). Não há antivírus: o arquivo só sai como download, nunca é aberto pelo servidor.
 */
export const MAX_ANEXO_HOMOLOGACAO = 10 * 1024 * 1024;
export const MAX_POR_PERGUNTA = 3;
export const MAX_ARQUIVOS = 100;
export const MAX_BYTES = 300 * 1024 * 1024;
const ACEITOS: readonly TipoArquivo[] = ['pdf', 'doc', 'docx', 'png', 'jpg'];

type Env = Pick<Bindings, 'DB' | 'STORAGE'>;
type Falha = { ok: false; status: 400 | 404; error: string };
const falha = (status: Falha['status'], error: string): Falha => ({ ok: false, status, error });
export type AnexoLido = { id: string; pergunta_id: string; file_name: string; file_type: TipoArquivo; file_size: number };

export async function anexar(env: Env, h: { id: string; project_id: string; perguntas_json: string }, perguntaId: string, arq: { name: string; bytes: ArrayBuffer }):
  Promise<Falha | { ok: true; id: string; file_name: string; file_size: number }> {
  if (arq.bytes.byteLength > MAX_ANEXO_HOMOLOGACAO) return falha(400, 'Máximo de 10 MB por arquivo');
  const pergunta = lerCongelado(h.perguntas_json).perguntas.find((p) => p.id === perguntaId);
  if (!pergunta || (pergunta.forma ?? 'escolha') !== 'documento') return falha(400, 'Esta pergunta não recebe arquivo');
  const tipo = tipoDoArquivo(arq.name, new Uint8Array(arq.bytes.slice(0, 8)), ACEITOS);
  if (!tipo) return falha(400, 'Envie um arquivo PDF, DOC, DOCX, PNG ou JPG válido');
  // shortcut: contar e depois inserir deixa dois envios simultâneos passarem um arquivo do teto; trocar por INSERT condicional se isso importar
  const t = await env.DB.prepare(`SELECT count(*) AS arquivos, COALESCE(sum(file_size), 0) AS bytes, COALESCE(sum(pergunta_id = ?2), 0) AS da_pergunta
     FROM homologacao_anexos WHERE homologacao_id = ?1`).bind(h.id, perguntaId).first<{ arquivos: number; bytes: number; da_pergunta: number }>();
  if ((t?.da_pergunta ?? 0) >= MAX_POR_PERGUNTA) return falha(400, `No máximo ${MAX_POR_PERGUNTA} arquivos por pergunta: remova um para enviar outro`);
  if ((t?.arquivos ?? 0) >= MAX_ARQUIVOS) return falha(400, `No máximo ${MAX_ARQUIVOS} arquivos por questionário`);
  if ((t?.bytes ?? 0) + arq.bytes.byteLength > MAX_BYTES) return falha(400, 'O questionário chegou ao limite de 300 MB de anexos');
  const id = genId();
  const chave = `homologacoes/${h.project_id}/${h.id}/${id}`;
  const nome = arq.name.slice(0, 255);
  await env.STORAGE.put(chave, arq.bytes, { httpMetadata: { contentType: MIME_ANEXO[tipo] } });
  try {
    await env.DB.prepare(`INSERT INTO homologacao_anexos (id, project_id, homologacao_id, pergunta_id, file_name, r2_key, file_hash, file_type, file_size) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(id, h.project_id, h.id, perguntaId, nome, chave, await sha256Bytes(arq.bytes), tipo, arq.bytes.byteLength).run();
  } catch (e) {
    await env.STORAGE.delete(chave).catch(() => undefined);
    // o gatilho recusou: o questionário foi enviado ou cancelado enquanto o arquivo subia
    if (e instanceof Error && e.message.includes('homologacao: anexo')) return falha(404, 'Link inválido ou expirado');
    throw e;
  }
  return { ok: true, id, file_name: nome, file_size: arq.bytes.byteLength };
}

/** false = o anexo não é desta homologação (a rota dá o mesmo 404 do link). */
export async function removerAnexo(env: Env, homologacaoId: string, anexoId: string): Promise<boolean> {
  const chave = await env.DB.prepare('SELECT r2_key FROM homologacao_anexos WHERE id = ? AND homologacao_id = ?').bind(anexoId, homologacaoId).first<string>('r2_key');
  if (!chave) return false;
  await env.DB.prepare('DELETE FROM homologacao_anexos WHERE id = ? AND homologacao_id = ?').bind(anexoId, homologacaoId).run();
  await apagarObjetos(env, [chave], homologacaoId);
  return true;
}

export async function anexosDaHomologacao(db: D1Database, homologacaoId: string): Promise<AnexoLido[]> {
  return (await db.prepare(`SELECT id, pergunta_id, file_name, file_type, file_size FROM homologacao_anexos WHERE homologacao_id = ? ORDER BY created_at, rowid`)
    .bind(homologacaoId).all<AnexoLido>()).results;
}

export function contagemPorPergunta(anexos: { pergunta_id: string }[]): Record<string, number> {
  const n: Record<string, number> = {};
  for (const a of anexos) n[a.pergunta_id] = (n[a.pergunta_id] ?? 0) + 1;
  return n;
}

/** Objeto que não apagou vira log (`homologacao_anexo_orfao`), nunca erro: a linha do banco já saiu. */
export async function apagarObjetos(env: Env, chaves: string[], homologacaoId: string): Promise<void> {
  for (const chave of chaves) {
    try { await env.STORAGE.delete(chave); } catch (e) {
      log('error', { msg: 'homologacao_anexo_orfao', homologacao_id: homologacaoId, chave, erro: e instanceof Error ? e.message : String(e) });
    }
  }
}
```

`src/services/homologacao.ts` importa deste arquivo e ele importa `lerCongelado` de lá: o ciclo é só entre funções chamadas em tempo de
requisição, sem uso no carregamento do módulo, então funciona. Se o `tsc` ou o bundler reclamar, mova `lerCongelado` e `lerJson` para
`src/services/homologacao-condicao.ts` e importe dos dois lados.

- [ ] **Passo 4: `src/services/homologacao.ts`**

Importe `anexosDaHomologacao, contagemPorPergunta, type AnexoLido` de `./homologacao-anexos`.

`visaoDoFornecedor` — troque as duas últimas linhas por:

```ts
  const respostas = lerJson<Respostas>(h.respostas_json, {});
  const anexos = await anexosDaHomologacao(db, h.id);
  const porPergunta: Record<string, { id: string; file_name: string; file_size: number }[]> = {};
  for (const a of anexos) (porPergunta[a.pergunta_id] ??= []).push({ id: a.id, file_name: a.file_name, file_size: a.file_size });
  return { cliente: projeto ?? '', fornecedor: parte ?? '', expira_em: h.expira_em, perguntas, respostas, anexos: porPergunta, ...percentual(perguntas, respostas, contagemPorPergunta(anexos)) };
```

`gravarRespostas` — substitua do `let respostas` até o fim da função por:

```ts
  let respostas: Respostas = { ...lerJson<Respostas>(h.respostas_json, {}), ...novas };
  let escondidas: string[] = [];
  if (enviar) {
    const ve = visiveis(perguntas, respostas);
    escondidas = perguntas.filter((p) => !ve.has(p.id)).map((p) => p.id);
    respostas = Object.fromEntries(Object.entries(respostas).filter(([id]) => ve.has(id)));
  }
  const atualizar = db.prepare(`UPDATE homologacoes SET respostas_json = ?, updated_at = CURRENT_TIMESTAMP
       ${enviar ? `, status = 'respondida', enviada_em = CURRENT_TIMESTAMP` : ''}
     WHERE id = ? AND status = 'aberta' AND datetime(expira_em) > datetime('now')`).bind(JSON.stringify(respostas), h.id);
  let chaves_orfas: string[] = [];
  let mudou = 0;
  if (escondidas.length) {
    // o anexo de pergunta escondida sai ANTES do UPDATE que fecha o envio: depois dele o gatilho não deixa apagar
    const [apagados, atualizado] = await db.batch([
      db.prepare(`DELETE FROM homologacao_anexos WHERE homologacao_id = ?1 AND pergunta_id IN (SELECT value FROM json_each(?2)) RETURNING r2_key`).bind(h.id, JSON.stringify(escondidas)),
      atualizar,
    ]);
    chaves_orfas = (apagados.results as { r2_key: string }[]).map((l) => l.r2_key);
    mudou = atualizado.meta.changes ?? 0;
  } else {
    mudou = (await atualizar.run()).meta.changes ?? 0;
  }
  if (!mudou) return null;
  const p = percentual(perguntas, respostas, contagemPorPergunta(await anexosDaHomologacao(db, h.id)));
  // rascunho não vai à trilha (seria uma linha por clique); o envio vai, só com as contagens
  if (enviar) {
    const anexos = await db.prepare('SELECT count(*) AS n FROM homologacao_anexos WHERE homologacao_id = ?').bind(h.id).first<number>('n');
    await logAudit(db, 'homologacao.enviada', `fornecedor:${h.id}`, `Homologação ${h.id} enviada: ${p.respondidas} de ${p.total} respondidas, ${anexos ?? 0} anexos`, '', '', h.project_id);
  }
  return { ok: true, ...p, chaves_orfas };
```

E o tipo de retorno da função vira `Promise<Falha | null | { ok: true; respondidas: number; total: number; percentual: number; chaves_orfas: string[] }>`.

`resumo(h)` passa a receber a contagem de anexos:

```ts
function resumo(h: Linha, anexos: Record<string, number> = {}) {
  const perguntas = lerCongelado(h.perguntas_json).perguntas;
  const respostas = lerJson<Respostas>(h.respostas_json, {});
  const { perguntas_json: _p, respostas_json: _r, expirada, ...resto } = h;
  return { ...resto, expirada: !!expirada && h.status === 'aberta', ...percentual(perguntas, respostas, anexos), _perguntas: perguntas, _respostas: respostas };
}
```

`listarHomologacoes` — uma consulta agrupada para o projeto inteiro, nunca uma por linha:

```ts
export async function listarHomologacoes(db: D1Database, projectId: string, parteId?: string) {
  const [lista, contagens] = await db.batch([
    db.prepare(`SELECT ${COLS} FROM homologacoes h JOIN partes pa ON pa.id = h.parte_id
     WHERE h.project_id = ?1 AND (?2 IS NULL OR h.parte_id = ?2) ORDER BY h.created_at DESC, h.rowid DESC`).bind(projectId, parteId ?? null),
    db.prepare(`SELECT homologacao_id, pergunta_id, count(*) AS n FROM homologacao_anexos WHERE project_id = ? GROUP BY homologacao_id, pergunta_id`).bind(projectId),
  ]);
  const porHomologacao = new Map<string, Record<string, number>>();
  for (const c of contagens.results as { homologacao_id: string; pergunta_id: string; n: number }[]) {
    porHomologacao.set(c.homologacao_id, { ...(porHomologacao.get(c.homologacao_id) ?? {}), [c.pergunta_id]: c.n });
  }
  return (lista.results as Linha[]).map((h) => { const { _perguntas, _respostas, ...r } = resumo(h, porHomologacao.get(h.id)); return r; });
}
```

`lerHomologacao` — com os anexos por pergunta:

```ts
export async function lerHomologacao(db: D1Database, projectId: string, id: string) {
  const h = await db.prepare(`SELECT ${COLS} FROM homologacoes h JOIN partes pa ON pa.id = h.parte_id WHERE h.id = ? AND h.project_id = ?`).bind(id, projectId).first<Linha>();
  if (!h) return null;
  const anexos = await anexosDaHomologacao(db, id);
  const { _perguntas, _respostas, ...r } = resumo(h, contagemPorPergunta(anexos));
  const ve = visiveis(_perguntas, _respostas);
  return { ...r, perguntas: _perguntas.map((p) => {
    const exibida = ve.has(p.id);
    return {
      ...p, exibida, resposta: exibida ? _respostas[p.id]?.resposta ?? null : null, justificativa: exibida ? _respostas[p.id]?.justificativa ?? null : null,
      anexos: anexos.filter((a: AnexoLido) => a.pergunta_id === p.id).map(({ id: anexoId, file_name, file_type, file_size }) => ({ id: anexoId, file_name, file_type, file_size })),
    };
  }) };
}
```

- [ ] **Passo 5: esquema e rotas públicas**

Em `src/schemas/nucleo.ts`, depois de `homologacaoEnviarSchema`:

```ts
export const homologacaoAnexoRemoverSchema = z.object({ token: tokenHomologacao, anexo_id: z.string().min(1).max(100) }).strict();
```

Em `src/routes/public-homologacao.ts`, importe `homologacaoAnexoRemoverSchema` de `../schemas` e
`anexar, apagarObjetos, removerAnexo, MAX_ANEXO_HOMOLOGACAO` de `../services/homologacao-anexos`.

No `/salvar`, troque `return r.ok ? c.json(r) : …` por:

```ts
    if (!r.ok) return c.json({ error: r.error }, r.status);
    const { chaves_orfas: _c, ...resposta } = r;
    return c.json(resposta);
```

No `/enviar`, depois de `if (!r.ok) return …` e antes do aviso à equipe:

```ts
    const { chaves_orfas, ...resposta } = r;
    // os objetos dos anexos de pergunta escondida; a linha do banco já saiu no mesmo batch do envio
    await apagarObjetos(c.env, chaves_orfas, h.id);
```

e o `return c.json(r);` final vira `return c.json(resposta);` (o `avisarEnvio(c.env, h, r)` continua recebendo `r`).

Rotas novas, ao fim do arquivo:

```ts
/**
 * Anexo de uma pergunta de documento. Multipart: `token`, `pergunta_id` e `arquivo` vão no CORPO. O bodyGuard isenta multipart, então o
 * teto é daqui: o Content-Length barra o grande antes de ler, e o tamanho real é conferido de novo no serviço.
 */
publicHomologacaoApp.post('/anexar', async (c) => {
  try {
    // 64 KiB de folga para os campos e as bordas do multipart
    if (Number(c.req.header('content-length') || 0) > MAX_ANEXO_HOMOLOGACAO + 64 * 1024) return c.json({ error: 'Máximo de 10 MB por arquivo' }, 400);
    const corpo = await c.req.parseBody().catch(() => ({} as Record<string, unknown>));
    const token = typeof corpo.token === 'string' ? corpo.token : '';
    const perguntaId = typeof corpo.pergunta_id === 'string' ? corpo.pergunta_id : '';
    const arquivo = corpo.arquivo;
    if (!token || token.length > 200 || !perguntaId || perguntaId.length > 200 || !(arquivo instanceof File)) return c.json({ error: 'Envie o arquivo e a pergunta' }, 400);
    if (arquivo.size > MAX_ANEXO_HOMOLOGACAO) return c.json({ error: 'Máximo de 10 MB por arquivo' }, 400);
    const h = await homologacaoDoToken(c.env.DB, token);
    if (!h) return c.json(INVALIDO, 404);
    const r = await anexar(c.env, h, perguntaId, { name: arquivo.name, bytes: await arquivo.arrayBuffer() });
    if (!r.ok) return c.json(r.status === 404 ? INVALIDO : { error: r.error }, r.status);
    return c.json(r, 201);
  } catch (e) { return erro500(c, 'Falha ao anexar o arquivo', e); }
});

publicHomologacaoApp.post('/anexo/remover', async (c) => {
  try {
    const v = await validateBody(c, homologacaoAnexoRemoverSchema);
    if (!v.success) return v.response;
    const h = await homologacaoDoToken(c.env.DB, v.data.token);
    if (!h) return c.json(INVALIDO, 404);
    return (await removerAnexo(c.env, h.id, v.data.anexo_id)) ? c.json({ ok: true }) : c.json(INVALIDO, 404);
  } catch (e) { return erro500(c, 'Falha ao remover o arquivo', e); }
});
```

- [ ] **Passo 6: rodar e ver passar**

Rodar: `npx tsc --noEmit && npm test -- --run test/homologacao-anexos.test.ts test/homologacao.test.ts test/homologacao-condicao-envio.test.ts test/homologacao-formas.test.ts`
Esperado: PASSA. Depois rode a suíte inteira (`npm test -- --run`): se um teste de contrato de rotas (procure por `ROTAS_COM_SCHEMA` no
nome do teste que falhar) cobrar a rota multipart `/anexar`, registre-a do mesmo jeito que a rota `…/documentos-arquivo/:id/arquivo` está
registrada naquele teste.

- [ ] **Passo 7: commit**

```bash
git add src test
git commit -m "feat(fornecedores): anexo do fornecedor pelo link público, imutável depois do envio"
```

---

### Tarefa 11: a equipe baixa o anexo

**Arquivos:**
- Modificar: `src/services/homologacao-anexos.ts` (`baixarAnexoDaHomologacao`)
- Modificar: `src/routes/homologacoes.ts` (`GET /:id/anexos/:anexoId`)
- Modificar: `src/middleware/agente.ts` (`FORA_DO_AGENTE`)
- Teste: `test/homologacao-anexos.test.ts` (acrescenta um `describe`)

**Interfaces:**
- Produz: `baixarAnexoDaHomologacao(env, projectId: string, homologacaoId: string, anexoId: string): Promise<Response | null>`;
  rota `GET /api/v1/projects/:projectId/homologacoes/:id/anexos/:anexoId`.

- [ ] **Passo 1: escrever o teste que falha (ao fim de `test/homologacao-anexos.test.ts`)**

```ts
describe('download pela equipe', () => {
  it('baixa como anexo, com nosniff e sem cache; de outro projeto ou inexistente é 404; grava a trilha só com ids', async () => {
    const { id, token } = await novoEnvio();
    const anexo = await json<{ id: string }>(await anexar(token, 'ax-solto', 'relatório final.pdf', arquivo(PDF)));
    const r = await chamar(admin, 'GET', `${base}/${id}/anexos/${anexo.id}`);
    expect(r.status).toBe(200);
    expect(r.headers.get('Content-Type')).toBe('application/pdf');
    expect(r.headers.get('Content-Disposition')).toBe(`attachment; filename*=UTF-8''${encodeURIComponent('relatório final.pdf')}`);
    expect(r.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(r.headers.get('Cache-Control')).toBe('private, no-store');
    expect((await r.arrayBuffer()).byteLength).toBe(2048);
    expect((await chamar(admin, 'GET', `${base}/${id}/anexos/nao-existe`)).status).toBe(404);
    const outro = await novoEnvio();
    expect((await chamar(admin, 'GET', `${base}/${outro.id}/anexos/${anexo.id}`)).status).toBe(404);
    const trilha = await env.DB.prepare(`SELECT details FROM audit_logs WHERE action = 'homologacao.anexo_baixado' ORDER BY rowid DESC LIMIT 1`).first<string>('details');
    expect(trilha).toContain(anexo.id);
    expect(trilha).not.toContain('relatório');
  });

  it('o agente não baixa anexo', async () => {
    const { FORA_DO_AGENTE_PARA_TESTE } = await import('../src/middleware/agente');
    const caminho = `/api/v1/projects/${P}/homologacoes/h1/anexos/a1`;
    expect(FORA_DO_AGENTE_PARA_TESTE.some(([re]) => re.test(caminho))).toBe(true);
  });
});
```

Antes de escrever o segundo teste, veja como os testes existentes conferem a lista: `git grep -n "FORA_DO_AGENTE" -- test | head`. Se já
existe um teste que monta uma requisição de agente contra uma rota de anexo (procure `gaps/[^/]+/anexos` ou `incidentes` nesses testes),
copie aquele formato para esta rota e NÃO exporte nada novo de `agente.ts`; só se não existir, exporte a lista com
`export const FORA_DO_AGENTE_PARA_TESTE = FORA_DO_AGENTE;` no fim de `src/middleware/agente.ts`.

- [ ] **Passo 2: rodar e ver falhar**

Rodar: `npm test -- --run test/homologacao-anexos.test.ts` — Esperado: FALHA (rota de download dá 404).

- [ ] **Passo 3: serviço (ao fim de `src/services/homologacao-anexos.ts`)**

```ts
/** null = o anexo não é desta homologação deste projeto, ou o objeto sumiu do R2. Sempre download, nunca aberto no navegador. */
export async function baixarAnexoDaHomologacao(env: Env, projectId: string, homologacaoId: string, anexoId: string): Promise<Response | null> {
  const l = await env.DB.prepare(`SELECT file_name, file_type, r2_key FROM homologacao_anexos WHERE id = ? AND homologacao_id = ? AND project_id = ?`)
    .bind(anexoId, homologacaoId, projectId).first<{ file_name: string; file_type: TipoArquivo; r2_key: string }>();
  if (!l) return null;
  const obj = await env.STORAGE.get(l.r2_key);
  if (!obj) return null;
  return new Response(obj.body, {
    headers: {
      'Content-Type': MIME_ANEXO[l.file_type] ?? 'application/octet-stream',
      'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(l.file_name)}`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    },
  });
}
```

- [ ] **Passo 4: rota (`src/routes/homologacoes.ts`)**

Importe `logAudit` de `../helpers` e `baixarAnexoDaHomologacao` de `../services/homologacao-anexos`. Depois do `GET /:id`:

```ts
/** O arquivo que o fornecedor anexou. Lê quem lê a homologação; sai sempre como download. Fora do agente (`FORA_DO_AGENTE`). */
homologacoesApp.get('/:id/anexos/:anexoId', async (c) => {
  try {
    const r = await baixarAnexoDaHomologacao(c.env, pid(c), c.req.param('id'), c.req.param('anexoId'));
    if (!r) return c.json({ error: 'Anexo não encontrado' }, 404);
    await logAudit(c.env.DB, 'homologacao.anexo_baixado', c.get('user').email, `Anexo ${c.req.param('anexoId')} da homologação ${c.req.param('id')} baixado`, '', '', pid(c));
    return r;
  } catch (e) { return erro500(c, 'Falha ao baixar o anexo', e); }
});
```

- [ ] **Passo 5: agente (`src/middleware/agente.ts`)**

Na lista `FORA_DO_AGENTE`, junto das outras linhas de anexo (perto da de `incidentes/[^/]+/anexos`):

```ts
  [/^\/api\/v1\/projects\/[^/]+\/homologacoes\/[^/]+\/anexos\/[^/]+$/, 'anexo do questionário é arquivo enviado pelo fornecedor: baixe pela interface'],
```

- [ ] **Passo 6: rodar e ver passar**

Rodar: `npx tsc --noEmit && npm test -- --run test/homologacao-anexos.test.ts test/modulos-produto.test.ts`
Esperado: PASSA (a rota nova está sob `homologacoes`, que já tem faixa `privacy`).

- [ ] **Passo 7: commit**

```bash
git add src test
git commit -m "feat(fornecedores): a equipe baixa o anexo do questionário; fora do agente"
```

---

### Tarefa 12: retenção dos anexos

**Arquivos:**
- Modificar: `src/manutencao.ts`
- Modificar: `docs/retencao.md`
- Teste: `test/homologacao-anexos-retencao.test.ts`

**Interfaces:**
- Produz: `manutencaoDiaria` preenche `resultado.retencao.homologacao_anexos` com quantos anexos purgou.

- [ ] **Passo 1: escrever o teste que falha**

```ts
// test/homologacao-anexos-retencao.test.ts
import { describe, it, expect, beforeAll } from 'vitest';
import { env } from 'cloudflare:test';
import { applySchema, workerEnv } from './helpers/d1';
import { manutencaoDiaria } from '../src/manutencao';
import type { Bindings } from '../src/index';

/** Retenção: anexo de homologação cancelada ou vencida sem resposta há mais de 30 dias sai; o da respondida e o recente ficam. */
const P = 'rt-proj';
const homologacao = (id: string, status: string, expira: string, atualizada: string) => env.DB.prepare(
  `INSERT INTO homologacoes (id, project_id, parte_id, token_hash, expira_em, perguntas_json, status, updated_at) VALUES (?, ?, 'rt-f', ?, datetime('now', ?), '[]', 'aberta', datetime('now', ?))`)
  .bind(id, P, `th-${id}`, expira, atualizada).run().then(() => status);
const comAnexo = async (id: string) => {
  await env.STORAGE.put(`homologacoes/${P}/${id}/a`, new Uint8Array([1, 2, 3]));
  await env.DB.prepare(`INSERT INTO homologacao_anexos (id, project_id, homologacao_id, pergunta_id, file_name, r2_key, file_hash, file_type, file_size)
    VALUES (?, ?, ?, 'q', 'a.pdf', ?, 'h', 'pdf', 3)`).bind(`ax-${id}`, P, id, `homologacoes/${P}/${id}/a`).run();
};

beforeAll(async () => {
  await applySchema();
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO projects (id, client_name, standards, org_role, status, org_id) VALUES (?, 'Cliente', 'LGPD', 'Controller', 'Active', 'org_ness')`).bind(P),
    env.DB.prepare(`INSERT INTO partes (id, project_id, tipo, nome, terceiro_tipo) VALUES ('rt-f', ?, 'organizacao', 'Fornecedor', 'medio')`).bind(P),
  ]);
  // (id, vencimento, última alteração): o anexo entra com a homologação aberta; o status final é posto depois
  await homologacao('rt-cancelada-velha', 'cancelada', '+5 days', '-40 days');
  await homologacao('rt-cancelada-nova', 'cancelada', '+5 days', '-2 days');
  await homologacao('rt-vencida-velha', 'aberta', '-40 days', '-60 days');
  await homologacao('rt-vencida-nova', 'aberta', '-3 days', '-10 days');
  await homologacao('rt-respondida', 'respondida', '-90 days', '-90 days');
  for (const id of ['rt-cancelada-velha', 'rt-cancelada-nova', 'rt-vencida-velha', 'rt-vencida-nova', 'rt-respondida']) await comAnexo(id);
  await env.DB.batch([
    env.DB.prepare(`UPDATE homologacoes SET status = 'cancelada', updated_at = datetime('now', '-40 days') WHERE id = 'rt-cancelada-velha'`),
    env.DB.prepare(`UPDATE homologacoes SET status = 'cancelada', updated_at = datetime('now', '-2 days') WHERE id = 'rt-cancelada-nova'`),
    env.DB.prepare(`UPDATE homologacoes SET status = 'respondida', enviada_em = datetime('now', '-90 days') WHERE id = 'rt-respondida'`),
  ]);
});

describe('retenção dos anexos do questionário', () => {
  it('purga linha e objeto da cancelada e da vencida há mais de 30 dias; guarda o resto', async () => {
    const r = await manutencaoDiaria(workerEnv() as unknown as Bindings);
    expect(r.retencao.homologacao_anexos).toBe(2);
    const restam = (await env.DB.prepare('SELECT homologacao_id FROM homologacao_anexos ORDER BY homologacao_id').all<{ homologacao_id: string }>()).results.map((l) => l.homologacao_id);
    expect(restam).toEqual(['rt-cancelada-nova', 'rt-respondida', 'rt-vencida-nova']);
    expect(await env.STORAGE.head(`homologacoes/${P}/rt-cancelada-velha/a`)).toBeNull();
    expect(await env.STORAGE.head(`homologacoes/${P}/rt-vencida-velha/a`)).toBeNull();
    expect(await env.STORAGE.head(`homologacoes/${P}/rt-respondida/a`)).not.toBeNull();
  });
});
```

- [ ] **Passo 2: rodar e ver falhar**

Rodar: `npm test -- --run test/homologacao-anexos-retencao.test.ts` — Esperado: FALHA (`homologacao_anexos` é `undefined` em `retencao`).

- [ ] **Passo 3: implementar em `src/manutencao.ts`**

Perto das outras constantes de prazo:

```ts
/** Anexo de questionário cancelado ou vencido sem resposta: 30 dias de carência (a equipe pode prorrogar o vencido nesse prazo). */
const CARENCIA_ANEXO_HOMOLOGACAO_DIAS = 30;
```

Dentro de `manutencaoDiaria`, junto dos outros blocos de `resultado.retencao.*`:

```ts
  try {
    // O respondido e o concluído guardam os anexos (são a evidência da avaliação; o gatilho nem deixa apagar). 500 por noite basta e limita a rodada.
    const { results } = await env.DB.prepare(`SELECT a.id, a.r2_key FROM homologacao_anexos a JOIN homologacoes h ON h.id = a.homologacao_id
       WHERE (h.status = 'cancelada' AND datetime(h.updated_at) <= datetime('now', ?1))
          OR (h.status = 'aberta' AND datetime(h.expira_em) <= datetime('now', ?1)) LIMIT 500`)
      .bind(`-${CARENCIA_ANEXO_HOMOLOGACAO_DIAS} days`).all<{ id: string; r2_key: string }>();
    for (const a of results) {
      // o objeto primeiro: se a linha saísse antes e o R2 falhasse, o arquivo ficaria sem dono para sempre
      await env.STORAGE.delete(a.r2_key);
      await env.DB.prepare('DELETE FROM homologacao_anexos WHERE id = ?').bind(a.id).run();
    }
    resultado.retencao.homologacao_anexos = results.length;
  } catch (e) {
    resultado.falhas.push(`retencao homologacao_anexos: ${e instanceof Error ? e.message : String(e)}`);
  }
```

- [ ] **Passo 4: `docs/retencao.md`**

Acrescente uma linha na tabela (ou lista) de prazos, no formato das vizinhas: "Anexos do questionário do fornecedor
(`homologacao_anexos` e os objetos `homologacoes/<projeto>/<homologação>/`): 30 dias depois do cancelamento, ou 30 dias depois do
vencimento do link sem resposta. Do questionário respondido ou concluído, não se apagam: são a evidência da avaliação."

- [ ] **Passo 5: rodar e ver passar**

Rodar: `npx tsc --noEmit && npm test -- --run test/homologacao-anexos-retencao.test.ts`
Esperado: PASSA.

- [ ] **Passo 6: commit**

```bash
git add src/manutencao.ts docs/retencao.md test/homologacao-anexos-retencao.test.ts
git commit -m "feat(manutencao): purga dos anexos de questionário cancelado ou vencido há 30 dias"
```

---

### Tarefa 13: página do fornecedor com texto e documento

**Arquivos:**
- Modificar: `frontend/public/homologacao.js`, `frontend/public/homologacao.html`, `frontend/public/homologacao.css`
- Modificar: `test/contrato-tela-api.test.ts` (a lista de chamadas da página)
- Teste: `frontend/test/homologacao-formas.test.js`

**Interfaces:**
- Consome: `/ver` com `perguntas[].forma` e `anexos`; `/anexar` (multipart) e `/anexo/remover` (Tarefa 10).

- [ ] **Passo 1: escrever o teste que falha**

```js
// frontend/test/homologacao-formas.test.js
// Formas na página pública: texto mostra só o campo de texto; documento mostra os anexos, envia o arquivo com o token NO CORPO
// (multipart) e remove; o progresso conta o texto preenchido e o documento com anexo.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

const HTML = Object.values(import.meta.glob('../public/homologacao.html', { query: '?raw', import: 'default', eager: true }))[0];
const TOKEN = 'd'.repeat(64);
const VER = {
    cliente: 'Cliente Alfa', fornecedor: 'Beta', expira_em: '2026-12-20 12:00:00',
    perguntas: [
        { id: 'e', tema: 'T', texto: 'Tem política?', forma: 'escolha' },
        { id: 't', tema: 'T', texto: 'Quais algoritmos?', forma: 'texto' },
        { id: 'd', tema: 'T', texto: 'Envie a política', forma: 'documento' },
    ],
    respostas: { t: { justificativa: 'AES-256' } },
    anexos: { d: [{ id: 'a1', file_name: 'politica <v2>.pdf', file_size: 2048 }] },
    respondidas: 2, total: 3, percentual: 67,
};
const json = (corpo, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { 'content-type': 'application/json' } });
const espera = () => new Promise((r) => setTimeout(r, 20));
const $ = (id) => document.getElementById(id);
const campo = (id) => document.querySelector(`fieldset[data-pergunta="${id}"]`);
let fetchMock;

beforeEach(async () => {
    await import('../public/homologacao.js');
    fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
        const caminho = String(url).replace(/^https?:\/\/[^/]+/, '');
        if (caminho.endsWith('/ver')) return json(VER);
        if (caminho.endsWith('/anexar')) return json({ ok: true, id: 'a2', file_name: 'tela.png', file_size: 100 }, 201);
        if (caminho.endsWith('/anexo/remover')) return json({ ok: true });
        return json({ ok: true, respondidas: 2, total: 3, percentual: 67 });
    });
    document.body.innerHTML = new DOMParser().parseFromString(HTML, 'text/html').body.innerHTML;
    history.replaceState(null, '', '/homologacao#' + TOKEN);
    window.homologacaoPublica.iniciar();
    await espera();
});
afterEach(() => {
    for (const [u] of fetchMock.mock.calls) expect(String(u)).not.toContain(TOKEN);
    vi.restoreAllMocks();
});

describe('formas de pergunta', () => {
    it('texto: só o campo de resposta, sem opções; documento: a lista de anexos escapada e o campo de arquivo', () => {
        expect(campo('t').querySelectorAll('input[type="radio"]')).toHaveLength(0);
        expect(campo('t').querySelector('textarea').value).toBe('AES-256');
        expect(campo('d').querySelectorAll('input[type="radio"]')).toHaveLength(0);
        expect(campo('d').querySelector('.hq-anexos').textContent).toContain('politica <v2>.pdf');
        expect(campo('d').querySelector('.hq-anexos b, .hq-anexos v2')).toBeNull();
        expect(campo('d').querySelector('input[type="file"]').accept).toBe('.pdf,.doc,.docx,.png,.jpg,.jpeg');
        expect(campo('e').querySelectorAll('input[type="radio"]')).toHaveLength(4);
    });
    it('o progresso conta o texto preenchido e o documento com anexo', () => {
        expect($('hq-progresso').textContent).toBe('2 de 3 respondidas');
    });
    it('salvar manda a escolha como antes e, do texto e do documento, só a justificativa', async () => {
        campo('e').querySelector('input[value="sim"]').checked = true;
        $('hq-salvar').click();
        await espera();
        const corpo = JSON.parse(fetchMock.mock.calls.find(([u]) => String(u).endsWith('/salvar'))[1].body);
        expect(corpo.respostas).toEqual({ e: { resposta: 'sim' }, t: { justificativa: 'AES-256' } });
    });
    it('escolher um arquivo o envia em multipart, com o token e a pergunta no corpo, e o anexo novo entra na lista', async () => {
        const entrada = campo('d').querySelector('input[type="file"]');
        Object.defineProperty(entrada, 'files', { value: [new File(['x'], 'tela.png', { type: 'image/png' })] });
        entrada.dispatchEvent(new Event('change', { bubbles: true }));
        await espera();
        const [, opcoes] = fetchMock.mock.calls.find(([u]) => String(u).endsWith('/anexar'));
        expect(opcoes.body).toBeInstanceOf(FormData);
        expect(opcoes.body.get('token')).toBe(TOKEN);
        expect(opcoes.body.get('pergunta_id')).toBe('d');
        expect(opcoes.body.get('arquivo').name).toBe('tela.png');
        expect(opcoes.headers).toBeUndefined();
        expect(campo('d').querySelector('.hq-anexos').textContent).toContain('tela.png');
    });
    it('arquivo acima de 10 MB nem sai do navegador: a mensagem aparece ao lado do campo', async () => {
        const entrada = campo('d').querySelector('input[type="file"]');
        const grande = new File(['x'], 'grande.pdf');
        Object.defineProperty(grande, 'size', { value: 10 * 1024 * 1024 + 1 });
        Object.defineProperty(entrada, 'files', { value: [grande] });
        entrada.dispatchEvent(new Event('change', { bubbles: true }));
        await espera();
        expect(fetchMock.mock.calls.some(([u]) => String(u).endsWith('/anexar'))).toBe(false);
        expect(campo('d').querySelector('.hq-anexo-erro').textContent).toContain('10 MB');
    });
    it('remover tira o anexo da lista e o documento deixa de contar', async () => {
        campo('d').querySelector('button[data-remover="a1"]').click();
        await espera();
        const corpo = JSON.parse(fetchMock.mock.calls.find(([u]) => String(u).endsWith('/anexo/remover'))[1].body);
        expect(corpo).toEqual({ token: TOKEN, anexo_id: 'a1' });
        expect(campo('d').querySelector('.hq-anexos').textContent).not.toContain('politica');
        expect($('hq-progresso').textContent).toBe('1 de 3 respondidas');
    });
});
```

- [ ] **Passo 2: rodar e ver falhar**

Rodar: `cd frontend && npx vitest run test/homologacao-formas.test.js` — Esperado: FALHA (a pergunta de texto tem opções de escolha).

- [ ] **Passo 3: `frontend/public/homologacao.js`**

`chamar` passa a aceitar `FormData` (o token entra no corpo do mesmo jeito):

```js
    async function chamar(caminho, extra) {
        const multipart = extra instanceof FormData;
        if (multipart) extra.append('token', token);
        try {
            return await fetch(caminho, {
                method: 'POST',
                // multipart: o navegador escreve o Content-Type com a borda; fixá-lo aqui quebraria o envio
                ...(multipart ? {} : { headers: { 'Content-Type': 'application/json' } }),
                body: multipart ? extra : JSON.stringify({ token, ...extra }),
                credentials: 'omit',
                cache: 'no-store',
            });
        } catch {
            return null;
        }
    }
```

Depois de `let perguntasDoEnvio = [];`:

```js
    const MAX_ARQUIVO = 10 * 1024 * 1024;
    const TIPOS_ACEITOS = '.pdf,.doc,.docx,.png,.jpg,.jpeg';
    let anexosDoEnvio = {};
    const tamanho = (n) => (n >= 1024 * 1024 ? `${(n / (1024 * 1024)).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
    const listaDeAnexos = (id) => (anexosDoEnvio[id] || []).map((a) => `<li>${esc(a.file_name)} <span class="hq-anexo-tam">(${esc(tamanho(a.file_size))})</span>
        <button type="button" class="pub-link" data-remover="${esc(a.id)}" aria-label="${esc(`Remover ${a.file_name}`)}">Remover</button></li>`).join('');
```

Substitua `pergunta(p, i, r)` por:

```js
    function pergunta(p, i, r) {
        const forma = p.forma || 'escolha';
        const nome = `hq-r-${i}`;
        const texto = esc((r && r.justificativa) || '');
        const cabeca = `<fieldset class="hq-pergunta" id="hq-p-${i}" data-pergunta="${esc(p.id)}" data-forma="${esc(forma)}">
            <legend class="hq-texto"><span class="hq-num">${i + 1}.</span> ${esc(p.texto)}</legend>`;
        if (forma === 'texto') {
            return `${cabeca}<label class="hq-just-rotulo" for="${nome}-j">Resposta</label>
                <textarea class="hq-just" id="${nome}-j" rows="3" maxlength="2000">${texto}</textarea></fieldset>`;
        }
        if (forma === 'documento') {
            return `${cabeca}<ul class="hq-anexos" id="${nome}-a">${listaDeAnexos(p.id)}</ul>
                <label class="hq-just-rotulo" for="${nome}-f">Anexar arquivo (PDF, Word, PNG ou JPG; até 10 MB; até 3 arquivos)</label>
                <input class="hq-arquivo" id="${nome}-f" type="file" accept="${TIPOS_ACEITOS}">
                <p class="hq-anexo-erro" role="alert"></p>
                <label class="hq-just-rotulo" for="${nome}-j">Observação (opcional)</label>
                <textarea class="hq-just" id="${nome}-j" rows="2" maxlength="2000">${texto}</textarea></fieldset>`;
        }
        const atual = (r && r.resposta) || '';
        return `${cabeca}<div class="hq-opcoes">${OPCOES.map(([v, rot]) => `<label class="hq-opcao"><input type="radio" name="${nome}" value="${v}"${atual === v ? ' checked' : ''}> ${rot}</label>`).join('')}</div>
            <label class="hq-just-rotulo" for="${nome}-j">Justificativa (opcional)</label>
            <textarea class="hq-just" id="${nome}-j" rows="2" maxlength="2000">${texto}</textarea></fieldset>`;
    }

    /** A pergunta está respondida na tela? Escolha marcada, texto escrito, documento com anexo. */
    function respondidaNaTela(f) {
        if (f.dataset.forma === 'documento') return (anexosDoEnvio[f.dataset.pergunta] || []).length > 0;
        if (f.dataset.forma === 'texto') return !!f.querySelector('textarea').value.trim();
        return !!f.querySelector('input[type="radio"]:checked');
    }
```

Em `progressoNaTela` e em `pedirConfirmacao`, troque `f.querySelector('input[type="radio"]:checked')` por `respondidaNaTela(f)` (duas
ocorrências; a do `pedirConfirmacao` fica `!respondidaNaTela(f)`).

Em `mostrar(d)`, guarde `anexosDoEnvio = d.anexos || {};` junto de `perguntasDoEnvio`.

Substitua `respostas()` por:

```js
    /** Escolha: só as marcadas. Texto e documento: só a justificativa, quando escrita. As em branco ficam como estavam no servidor. */
    function respostas() {
        const out = {};
        for (const f of document.querySelectorAll('fieldset[data-pergunta]')) {
            const just = f.querySelector('textarea').value.trim();
            if (f.dataset.forma === 'texto' || f.dataset.forma === 'documento') {
                if (just) out[f.dataset.pergunta] = { justificativa: just };
                continue;
            }
            const marcada = f.querySelector('input[type="radio"]:checked');
            if (!marcada) continue;
            out[f.dataset.pergunta] = just ? { resposta: marcada.value, justificativa: just } : { resposta: marcada.value };
        }
        return out;
    }
```

Anexar e remover (antes de `iniciar`):

```js
    function redesenharAnexos(f) {
        f.querySelector('.hq-anexos').innerHTML = listaDeAnexos(f.dataset.pergunta);
        mostrarPercentual(progressoNaTela());
    }

    async function anexarArquivo(entrada) {
        const f = entrada.closest('fieldset[data-pergunta]');
        const erro = f.querySelector('.hq-anexo-erro');
        const arquivo = entrada.files && entrada.files[0];
        erro.textContent = '';
        if (!arquivo) return;
        if (arquivo.size > MAX_ARQUIVO) { erro.textContent = 'O arquivo passa de 10 MB.'; entrada.value = ''; return; }
        const corpo = new FormData();
        corpo.append('pergunta_id', f.dataset.pergunta);
        corpo.append('arquivo', arquivo);
        entrada.disabled = true;
        try {
            const r = await chamar('/api/v1/public/homologacao/anexar', corpo);
            if (r && r.status === 404) return falhou(r);
            const d = r ? await lerJson(r) : {};
            if (!r || r.status !== 201) { erro.textContent = d.error || 'Não foi possível enviar o arquivo. Tente de novo.'; return; }
            (anexosDoEnvio[f.dataset.pergunta] ||= []).push({ id: d.id, file_name: d.file_name, file_size: d.file_size });
            redesenharAnexos(f);
        } finally {
            entrada.disabled = false;
            entrada.value = '';
        }
    }

    async function removerAnexo(botao) {
        const f = botao.closest('fieldset[data-pergunta]');
        const erro = f.querySelector('.hq-anexo-erro');
        erro.textContent = '';
        botao.disabled = true;
        const r = await chamar('/api/v1/public/homologacao/anexo/remover', { anexo_id: botao.dataset.remover });
        if (r && r.status === 404) return falhou(r);
        if (!r || r.status !== 200) { erro.textContent = 'Não foi possível remover o arquivo. Tente de novo.'; botao.disabled = false; return; }
        anexosDoEnvio[f.dataset.pergunta] = (anexosDoEnvio[f.dataset.pergunta] || []).filter((a) => a.id !== botao.dataset.remover);
        redesenharAnexos(f);
    }
```

Em `iniciar`, troque o ouvinte de `change` das perguntas e acrescente os de `input` e `click`:

```js
        $('hq-perguntas').addEventListener('change', (e) => {
            if (e.target.matches('input[type="file"]')) return anexarArquivo(e.target);
            aplicarVisibilidade();
        });
        // o texto conta enquanto a pessoa escreve
        $('hq-perguntas').addEventListener('input', (e) => { if (e.target.matches('textarea')) mostrarPercentual(progressoNaTela()); });
        $('hq-perguntas').addEventListener('click', (e) => {
            const b = e.target.closest('button[data-remover]');
            if (b) removerAnexo(b);
        });
```

- [ ] **Passo 4: HTML e CSS**

Em `frontend/public/homologacao.html`, troque o parágrafo `pub-texto` de instrução por:

```html
      <p class="pub-texto">Responda cada pergunta. As de escolha aceitam Sim, Não, Parcial ou Não se aplica; algumas pedem um texto ou um
        arquivo. Conforme a sua resposta, outras perguntas podem aparecer logo abaixo. Salve o rascunho para continuar depois pelo mesmo
        link. Depois de enviar, respostas e arquivos não podem mais ser alterados.</p>
```

Em `frontend/public/homologacao.css`:

```css
.hq-anexos { margin: 0 0 8px; padding: 0; list-style: none; }
.hq-anexos li { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; min-height: 44px; border-bottom: 1px solid var(--border); overflow-wrap: anywhere; }
.hq-anexo-tam { color: var(--text-dim); font-size: 13px; }
.hq-arquivo { display: block; width: 100%; min-height: 44px; padding: 8px 0; color: var(--text); font: 400 16px/1.5 var(--font-body); }
.hq-anexo-erro { margin: 4px 0; color: var(--danger); font-size: 13px; }
.hq-anexo-erro:empty { display: none; }
```

- [ ] **Passo 5: contrato tela-API (`test/contrato-tela-api.test.ts`)**

No teste "public/homologacao.js: chamar() recebe o caminho literal…", a lista esperada ganha as duas chamadas novas, na ordem em que
aparecem no arquivo, e o nome do teste troca "as três chamadas" por "as cinco chamadas":

```ts
      'POST /api/v1/public/homologacao/ver',
      'POST /api/v1/public/homologacao/salvar',
      'POST /api/v1/public/homologacao/enviar',
      'POST /api/v1/public/homologacao/anexar',
      'POST /api/v1/public/homologacao/anexo/remover',
```

Rode o teste: a ordem real é a do arquivo; se `anexar` e `remover` aparecerem antes de `enviar` no fonte, a lista segue o fonte.

- [ ] **Passo 6: rodar e ver passar**

Rodar: `cd frontend && npx vitest run test/homologacao-formas.test.js test/homologacao-condicao.test.js test/homologacao-publica.test.js test/publico-css.test.js && cd .. && npm test -- --run test/contrato-tela-api.test.ts`
Esperado: PASSA. O teste `homologacao-publica.test.js` confere que toda classe `hq-*` tem regra no CSS: as cinco novas têm.

- [ ] **Passo 7: commit**

```bash
git add frontend/public frontend/test test/contrato-tela-api.test.ts
git commit -m "feat(fornecedores): página do fornecedor com pergunta de texto e de documento"
```

---

### Tarefa 14: ficha da homologação e campo "Forma" no editor

**Arquivos:**
- Modificar: `frontend/src/views/terceiros.js` (`revisarHomologacao`)
- Modificar: `frontend/src/views/modelos-fornecedor.js`, `frontend/src/views/questionarios-fornecedor.js`
- Teste: `frontend/test/questionarios-fornecedor-view.test.js` (mais um `describe`) e `frontend/test/homologacao-ficha.test.js`

**Interfaces:**
- Consome: `GET …/homologacoes/:id` com `perguntas[].forma`, `exibida`, `anexos[]`; `baixarArquivo(caminho, nomePadrao)` de `frontend/src/api.js`
  (confira a assinatura com `git grep -n "export async function baixarArquivo" frontend/src/api.js` e siga-a).

- [ ] **Passo 1: escrever os testes que falham**

Em `frontend/test/questionarios-fornecedor-view.test.js`, dentro do `describe('pergunta condicionada no editor (migration 0123)')`:

```js
    it('modelo: a forma aparece e é salva; o seletor de mãe não oferece pergunta de texto', async () => {
        await window.renderModelosFornecedor(...tela());
        window.modelosFornecedorAba(null, 'critico');
        expect(el('mf-forma-t').value).toBe('texto');
        expect([...el('mf-forma-m').options].map((o) => o.value)).toEqual(['escolha', 'texto', 'documento']);
        el('mf-forma-f').value = 'documento';
        await window.salvarPerguntaModelo('critico', 'f');
        expect(apiMock).toHaveBeenCalledWith('PUT', '/api/v1/fornecedor-modelos/critico/perguntas/f', expect.objectContaining({ forma: 'documento' }));
    });
    it('projeto: a pergunta nova nasce com a forma escolhida', async () => {
        await window.renderQuestionariosFornecedor(...tela());
        el('qf-novo-tema').value = 'T';
        el('qf-novo-texto').value = 'Envie o contrato';
        el('qf-novo-forma').value = 'documento';
        await window.criarPerguntaProjeto();
        expect(apiMock).toHaveBeenCalledWith('POST', '/api/v1/projects/p1/homologacoes/perguntas', expect.objectContaining({ forma: 'documento' }));
    });
```

```js
// frontend/test/homologacao-ficha.test.js
// Ficha da homologação (revisarHomologacao em views/terceiros.js): a resposta por forma, os anexos para baixar e a pergunta que a
// condição escondeu marcada como não exibida.
import { describe, it, expect, vi, beforeEach } from 'vitest';

const { apiMock, baixarMock } = vi.hoisted(() => ({ apiMock: vi.fn(), baixarMock: vi.fn() }));
vi.mock('../src/api.js', () => ({ api: apiMock, baixarArquivo: baixarMock, API_BASE: 'http://api.test', cabecalhosAuth: () => ({}) }));
vi.mock('../src/router.js', () => ({ navigate: vi.fn(), render: vi.fn() }));

import '../src/globals.js';
import '../src/views/terceiros.js';

const H = {
    id: 'h1', parte_nome: 'Fornecedor Beta', status: 'respondida', expirada: false, percentual: 100, respondidas: 3, total: 3, enviada_em: '2026-12-01 12:00:00',
    perguntas: [
        { id: 'e', tema: 'T', texto: 'Tem política?', forma: 'escolha', exibida: true, resposta: 'sim', justificativa: null, anexos: [] },
        { id: 't', tema: 'T', texto: 'Quais algoritmos?', forma: 'texto', exibida: true, resposta: null, justificativa: 'AES-256', anexos: [] },
        { id: 'd', tema: 'T', texto: 'Envie a política', forma: 'documento', exibida: true, resposta: null, justificativa: 'Versão vigente',
          anexos: [{ id: 'a1', file_name: 'politica <b>.pdf', file_type: 'pdf', file_size: 2048 }] },
        { id: 'x', tema: 'T', texto: 'Explique a ausência', forma: 'texto', exibida: false, resposta: null, justificativa: null, anexos: [] },
    ],
};

beforeEach(() => {
    document.body.innerHTML = '<div id="modal-root"></div><div id="content"></div>';
    apiMock.mockReset();
    apiMock.mockResolvedValue(H);
    baixarMock.mockReset();
});

describe('ficha da homologação', () => {
    it('mostra a resposta de cada forma, o anexo escapado e a pergunta não exibida', async () => {
        await window.revisarHomologacao('p1', 'parte1', 'h1');
        const linhas = [...document.querySelectorAll('#tc-hm-respostas tbody tr')].map((tr) => tr.textContent);
        expect(linhas[0]).toContain('Sim');
        expect(linhas[1]).toContain('AES-256');
        expect(linhas[2]).toContain('politica <b>.pdf');
        expect(linhas[2]).toContain('Versão vigente');
        expect(linhas[3]).toContain('Não exibida: a condição não foi atendida');
        expect(document.querySelector('#tc-hm-respostas b')).toBeNull();
        expect(document.body.textContent).toContain('Os arquivos vieram do fornecedor e não passam por antivírus');
    });
    it('o botão do anexo baixa pela rota da equipe', async () => {
        await window.revisarHomologacao('p1', 'parte1', 'h1');
        await window.baixarAnexoHomologacao('p1', 'h1', 'a1', 'politica <b>.pdf');
        expect(baixarMock.mock.calls[0][0]).toBe('/api/v1/projects/p1/homologacoes/h1/anexos/a1');
    });
});
```

Se a página não tiver `#modal-root` (veja como outro teste de `terceiros` abre modal: `git grep -ln "revisarHomologacao\|openModal" frontend/test | head -3`),
use o contêiner que aquele teste usa.

- [ ] **Passo 2: rodar e ver falhar**

Rodar: `cd frontend && npx vitest run test/homologacao-ficha.test.js test/questionarios-fornecedor-view.test.js`
Esperado: FALHA (`mf-forma-t` não existe; a ficha não mostra o anexo).

- [ ] **Passo 3: ficha (`frontend/src/views/terceiros.js`)**

Em `revisarHomologacao`, troque a montagem de `linhas` por:

```js
    const FORMAS = { texto: 'Texto', documento: 'Documento' };
    const respostaDa = (p) => {
        if (p.exibida === false) return ['Não exibida: a condição não foi atendida', ''];
        if (p.forma === 'documento') {
            const arquivos = lista(p.anexos).map((a) => `<button class="btn btn-ghost btn-sm" data-action="baixarAnexoHomologacao" data-args='${args(projectId, id, a.id, a.file_name)}'>${escapeHTML(a.file_name)}</button>`).join(' ');
            return [arquivos || 'Sem arquivo', escapeHTML(p.justificativa || '')];
        }
        if (p.forma === 'texto') return [escapeHTML(p.justificativa || 'Sem resposta'), ''];
        return [escapeHTML(RESPOSTAS_HOMOLOGACAO[p.resposta] || 'Sem resposta'), escapeHTML(p.justificativa || '')];
    };
    const temAnexo = lista(h.perguntas).some((p) => lista(p.anexos).length);
    const linhas = lista(h.perguntas).map((p) => {
        const [resposta, nota] = respostaDa(p);
        return `<tr><td>${escapeHTML(p.tema)}</td><td>${escapeHTML(p.texto)}${FORMAS[p.forma] ? ` <span class="t-dim">(${FORMAS[p.forma]})</span>` : ''}</td><td>${resposta}</td><td>${nota}</td></tr>`;
    }).join('');
```

O cabeçalho da quarta coluna passa de "Justificativa" para "Justificativa ou observação". Logo depois da tabela `tc-hm-respostas`, acrescente:

```js
        ${temAnexo ? '<p class="t-dim">Os arquivos vieram do fornecedor e não passam por antivírus: baixe e abra com o cuidado de um anexo de e-mail.</p>' : ''}
```

E a ação, junto das outras `window.*Homologacao` (importe `baixarArquivo` de `../api.js` se o arquivo ainda não importa):

```js
window.baixarAnexoHomologacao = async function (projectId, homologacaoId, anexoId, nome) {
    try { await baixarArquivo(`/api/v1/projects/${projectId}/homologacoes/${homologacaoId}/anexos/${anexoId}`, nome); }
    catch (e) { falha(e, 'Não foi possível baixar o arquivo'); }
};
```

- [ ] **Passo 4: campo "Forma" nos dois editores**

Em `frontend/src/views/modelos-fornecedor.js` e `frontend/src/views/questionarios-fornecedor.js`, depois de `const ABRE_COM = …`:

```js
const FORMAS = [['escolha', 'Escolha (sim, não, parcial)'], ['texto', 'Texto'], ['documento', 'Documento (arquivo)']];
const seletorDeForma = (id, atual, rotulo) => `<select class="form-input" id="${id}" aria-label="${escapeHTML(rotulo)}">
    ${FORMAS.map(([v, r]) => `<option value="${v}"${v === (atual || 'escolha') ? ' selected' : ''}>${r}</option>`).join('')}</select>`;
const rotuloDaForma = (f) => (FORMAS.find(([v]) => v === f) || FORMAS[0])[1];
```

`modelos-fornecedor.js`, em `painel`:
- linha editável: antes das células de `camposDaCondicao`, `${roteiro ? '' : `<td>${seletorDeForma(`mf-forma-${escapeHTML(p.id)}`, p.forma, `Forma: ${p.texto}`)}</td>`}`;
- linha de leitura: `${roteiro ? '' : `<td>${escapeHTML(rotuloDaForma(p.forma))}</td>`}` no mesmo lugar;
- cabeçalho: `<th>Forma</th>` antes de `<th>Depende de</th>` (dentro do mesmo `roteiro ? '' : …`);
- formulário de "Nova pergunta" (só quando não é roteiro): um grupo
  `<div class="form-group"><label class="form-label" for="mf-novo-forma">Forma</label>${seletorDeForma('mf-novo-forma', 'escolha', 'Forma')}</div>` antes do botão Adicionar.

Em `window.salvarPerguntaModelo`, o corpo ganha a forma quando o seletor existe:

```js
    const forma = el(`mf-forma-${id}`);
    const corpo = { tema: el(`mf-tema-${id}`).value.trim(), texto: el(`mf-texto-${id}`).value.trim(), ativa: el(`mf-ativa-${id}`).checked, ordem: Number(el(`mf-ordem-${id}`).value),
        ...(forma ? { forma: forma.value } : {}), ...condicaoLida('mf', id) };
```

Em `window.criarPerguntaModelo`: `const forma = el('mf-novo-forma');` e o corpo vira `{ tema, texto, ...(forma ? { forma: forma.value } : {}) }`.

`questionarios-fornecedor.js`, em `blocoProjeto`: as mesmas três inserções com o prefixo `qf` (`qf-forma-<id>`, coluna "Forma", e
`qf-novo-forma` no formulário de nova pergunta); em `blocoModelo`, a célula do texto mostra a forma quando não é escolha:
`${p.forma && p.forma !== 'escolha' ? ` <span class="t-dim">(${escapeHTML(rotuloDaForma(p.forma))})</span>` : ''}` logo depois de `${escapeHTML(p.texto)}`.
`window.salvarPerguntaProjeto` ganha `forma: el(`qf-forma-${id}`).value` no corpo, e `window.criarPerguntaProjeto` manda
`{ tema, texto, tipo, forma: el('qf-novo-forma').value }`.

- [ ] **Passo 5: rodar e ver passar**

Rodar: `cd frontend && npx vitest run test/homologacao-ficha.test.js test/questionarios-fornecedor-view.test.js test/catracas-visuais.test.js`
Esperado: PASSA. Os testes antigos de `criarPerguntaProjeto` e `criarPerguntaModelo` que comparam o corpo exato com `toHaveBeenCalledWith(…, { tema, texto })`
passam a receber `forma: 'escolha'`: acrescente o campo na expectativa.

- [ ] **Passo 6: commit**

```bash
git add frontend/src/views frontend/test
git commit -m "feat(fornecedores): ficha com texto, anexos e pergunta não exibida; campo Forma no editor"
```

---

### Tarefa 15: E2E, documentação e portão do PR 2

**Arquivos:**
- Modificar: `frontend/e2e/fornecedores.spec.js` (um teste novo)
- Modificar: `AGENTS.md`, `CHANGELOG.md`, `docs/superpowers/INDEX.md`, `SECURITY.md`

- [ ] **Passo 1: E2E do fornecedor**

Leia `frontend/e2e/fornecedores.spec.js` e `frontend/e2e/shell.js` para ver como a spec existente serve a página e intercepta a API
(`page.route`). Acrescente um teste no mesmo molde, com `/homologacao#<token>` e as rotas `/api/v1/public/homologacao/{ver,salvar,anexar,enviar}`
interceptadas, que:

1. abre a página com três perguntas: mãe de escolha, filha de documento (`depende_de` a mãe, `abre_com: 'positiva'`) e uma de texto;
2. confere que a filha não está visível (`await expect(page.locator('fieldset[data-pergunta="f"]')).toBeHidden()`);
3. marca "Sim" na mãe e confere que a filha aparece;
4. anexa um PDF com `setInputFiles({ name: 'politica.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') })` e confere o nome na lista;
5. escreve na de texto, clica em "Enviar respostas", depois em "Enviar agora", e confere o título "Respostas enviadas".

Se a spec existente não servir `homologacao.html` (o `shell.js` só entrega `login.html`), sirva o arquivo de `frontend/public/` com
`page.route('**/homologacao', (r) => r.fulfill({ path: 'public/homologacao.html' }))` e o mesmo para `.js` e `.css`.

Rodar: `cd frontend && npx playwright test e2e/fornecedores.spec.js --trace off` — Esperado: PASSA.

- [ ] **Passo 2: `AGENTS.md`**

Depois do trecho "**Pergunta condicionada (migration 0123, …)**" da Parte 1, acrescente (sem acentos):

```
  **Formas e anexo (fatia 2, sem migration nova):** a pergunta tem `forma` (`escolha`, `texto`, `documento`); so a de escolha pode ser mae. A resposta segue a forma (`respondida`, `src/services/homologacao-condicao.ts`): escolha com uma das quatro respostas, texto com `justificativa` preenchida, documento com ao menos um anexo; `gravarRespostas` recusa (400) resposta fora da forma. Anexo (`homologacao_anexos`, `src/services/homologacao-anexos.ts`): `POST /api/v1/public/homologacao/anexar` (multipart, token no CORPO) e `POST .../anexo/remover`; PDF, DOC, DOCX, PNG e JPG conferidos pelo conteudo (`tipoDoArquivo`), 10 MB por arquivo, 3 por pergunta, 100 arquivos e 300 MB por homologacao; R2 em `homologacoes/<project_id>/<homologacao_id>/<id>`. Depois do envio o anexo nao entra nem sai (gatilhos `homologacao_anexo_so_aberta` e `homologacao_anexo_fica`); ao enviar, resposta e anexo de pergunta escondida sao descartados no mesmo `db.batch` que fecha o envio. Nao ha download publico; a equipe baixa em `GET /projects/:id/homologacoes/:hid/anexos/:anexoId` (sempre `attachment`, fora do agente, trilha `homologacao.anexo_baixado` so com ids). Retencao (`src/manutencao.ts`): anexo de homologacao cancelada, ou vencida sem resposta, sai 30 dias depois; o da respondida e o da concluida ficam. Sem antivirus (limite conhecido, avisado na ficha). **Nao existe rota de exclusao de projeto**: se existir, limpa o prefixo `homologacoes/<project_id>/` do R2 e trata o gatilho de DELETE.
```

- [ ] **Passo 3: `SECURITY.md`, `CHANGELOG.md`, `INDEX.md`**

`SECURITY.md`: na lista de invariantes, uma linha no formato das vizinhas: "Upload público do fornecedor (`/api/v1/public/homologacao/anexar`):
token só no corpo, tipo pelo conteúdo, tetos por arquivo, pergunta e homologação, e imutável depois do envio; o arquivo só sai como
download autenticado da equipe, com `nosniff` e sem cache." `CHANGELOG.md`: entrada "Questionário do fornecedor: formas de resposta e anexo
(fatia 2 de 3)". `INDEX.md`: spec em "fatias 1 e 2 construídas"; plano em "Partes 1 e 2 construídas".

- [ ] **Passo 4: portão, commit e PR**

```bash
npx tsc --noEmit
npm test -- --run
cd frontend && npm test && npm run build && npx playwright test --trace off
```

Esperado: tudo PASSA.

```bash
git add AGENTS.md SECURITY.md CHANGELOG.md docs/superpowers/INDEX.md frontend/e2e
git commit -m "docs: formas de resposta e anexo no questionário do fornecedor (fatia 2)"
```

PR com o modelo do repositório. "Banco de dados": não toca schema (a tabela veio na 0123). "Segurança": altera — rota pública nova de
upload; cite a linha nova do `SECURITY.md`. "Ações após o merge": nenhuma.

---

# Parte 3 — Conteúdo: o catálogo da planilha (PR 3)

Começa depois do merge da Parte 2: o catálogo usa as formas `texto` e `documento`, que a página do fornecedor só sabe mostrar a partir dela.

### Tarefa 16: o catálogo em `src/data`

**Arquivos:**
- Criar: `src/data/fornecedor-perguntas.ts` (gerado do JSON do plano)
- Teste: `test/fornecedor-catalogo.test.ts`

**Interfaces:**
- Produz:
  - `type PerguntaCatalogo = { chave: string; tema: string; texto: string; tipos: readonly ('pequeno' | 'medio' | 'critico')[]; forma: 'escolha' | 'texto' | 'documento'; depende_de?: string; abre_com?: 'positiva' | 'negativa' }`
  - `CATALOGO_FORNECEDOR: readonly PerguntaCatalogo[]` (167 itens, na ordem da planilha)

- [ ] **Passo 1: escrever o teste que falha**

```ts
// test/fornecedor-catalogo.test.ts
import { describe, it, expect } from 'vitest';
import { CATALOGO_FORNECEDOR } from '../src/data/fornecedor-perguntas';

/** O catálogo padrão do questionário do fornecedor (spec 2026-11-30, seção 9). Coerência interna, sem banco. */
describe('catálogo de perguntas de fornecedor', () => {
  const porChave = new Map(CATALOGO_FORNECEDOR.map((p) => [p.chave, p]));
  const doTipo = (t: 'pequeno' | 'medio' | 'critico') => CATALOGO_FORNECEDOR.filter((p) => p.tipos.includes(t));

  it('167 perguntas, chaves únicas; 79 no pequeno, 141 no médio e 167 no crítico', () => {
    expect(CATALOGO_FORNECEDOR).toHaveLength(167);
    expect(porChave.size).toBe(167);
    expect([doTipo('pequeno').length, doTipo('medio').length, doTipo('critico').length]).toEqual([79, 141, 167]);
  });
  it('123 de escolha, 14 de texto e 30 de documento; 68 condicionadas, uma só negativa', () => {
    const n = (f: string) => CATALOGO_FORNECEDOR.filter((p) => p.forma === f).length;
    expect([n('escolha'), n('texto'), n('documento')]).toEqual([123, 14, 30]);
    expect(CATALOGO_FORNECEDOR.filter((p) => p.depende_de)).toHaveLength(68);
    expect(CATALOGO_FORNECEDOR.filter((p) => p.abre_com === 'negativa').map((p) => p.chave)).toEqual(['p107']);
  });
  it('tema até 80 e texto até 500 caracteres, sem espaço nas pontas', () => {
    for (const p of CATALOGO_FORNECEDOR) {
      expect(p.tema.length, p.chave).toBeLessThanOrEqual(80);
      expect(p.texto.length, p.chave).toBeLessThanOrEqual(500);
      expect(p.texto, p.chave).toBe(p.texto.trim());
      expect(p.tipos.length, p.chave).toBeGreaterThan(0);
    }
  });
  it('toda condição é completa; a mãe existe, é de escolha, vem antes e está em todo tipo da filha', () => {
    CATALOGO_FORNECEDOR.forEach((p, i) => {
      expect(!!p.depende_de, p.chave).toBe(!!p.abre_com);
      if (!p.depende_de) return;
      const mae = porChave.get(p.depende_de);
      expect(mae, p.chave).toBeDefined();
      expect(mae!.forma, p.chave).toBe('escolha');
      expect(CATALOGO_FORNECEDOR.indexOf(mae!), p.chave).toBeLessThan(i);
      for (const t of p.tipos) expect(mae!.tipos, `${p.chave} em ${t}`).toContain(t);
    });
  });
  it('as linhas que saíram da planilha não estão: 6, 59, 60 e 135', () => {
    for (const c of ['p006', 'p059', 'p060', 'p135']) expect(porChave.has(c)).toBe(false);
  });
});
```

- [ ] **Passo 2: rodar e ver falhar**

Rodar: `npm test -- --run test/fornecedor-catalogo.test.ts` — Esperado: FALHA (módulo não existe).

- [ ] **Passo 3: gerar o arquivo**

```bash
node --input-type=commonjs > src/data/fornecedor-perguntas.ts <<'GERAR'
const d = require('./docs/superpowers/plans/2026-11-30-questionario-condicionado-perguntas.json');
const q = (v) => JSON.stringify(v);
const linhas = d.map((p) => `  { chave: ${q(p.chave)}, tema: ${q(p.tema)}, texto: ${q(p.texto)}, tipos: ${q(p.tipos)}, forma: ${q(p.forma)}`
  + (p.depende_de ? `, depende_de: ${q(p.depende_de)}, abre_com: ${q(p.abre_com)}` : '') + ' },');
console.log(`/**
 * Catálogo padrão do questionário do fornecedor (spec 2026-11-30-questionario-condicionado-e-anexo-design, seção 9). Vem da planilha
 * "Avaliação de Fornecedores - Sugestão": a chave é o número da linha (p001 a p171), o texto é o da planilha, e \`tipos\` traduz a
 * criticidade (B, M, C) para pequeno, médio e crítico. Forma e pergunta-mãe foram lidas e conferidas pelo dono em 30/11/2026.
 * É semente: depois de semeado, o BANCO é a fonte (a consultoria edita o modelo); mudar um texto aqui não muda modelo já semeado.
 */
export type PerguntaCatalogo = {
  chave: string; tema: string; texto: string; tipos: readonly ('pequeno' | 'medio' | 'critico')[];
  forma: 'escolha' | 'texto' | 'documento'; depende_de?: string; abre_com?: 'positiva' | 'negativa';
};

export const CATALOGO_FORNECEDOR: readonly PerguntaCatalogo[] = [
${linhas.join('\n')}
];`);
GERAR
```

Confira: `grep -c "chave:" src/data/fornecedor-perguntas.ts` responde 168 (167 itens mais a linha do tipo).

- [ ] **Passo 4: rodar e ver passar**

Rodar: `npx tsc --noEmit && npm test -- --run test/fornecedor-catalogo.test.ts`
Esperado: PASSA.

- [ ] **Passo 5: commit**

```bash
git add src/data/fornecedor-perguntas.ts test/fornecedor-catalogo.test.ts
git commit -m "feat(fornecedores): catálogo padrão de perguntas a partir da planilha de sugestão"
```

---

### Tarefa 17: semeio da versão 2 e desativação das nove repetidas

**Arquivos:**
- Modificar: `src/services/fornecedor-modelos.ts` (`semearModelos`, mais `perguntasPadraoDoTipo`)
- Modificar: `test/fornecedor-modelos.test.ts`, `test/homologacao.test.ts` (expectativas das 12 perguntas)
- Teste: `test/fornecedor-modelos-catalogo.test.ts`

**Interfaces:**
- Consome: `CATALOGO_FORNECEDOR` (Tarefa 16); `fornecedor_modelos.catalogo_versao` (Tarefa 1).
- Produz:
  - `CATALOGO_VERSAO = 2`
  - `perguntasPadraoDoTipo(tipo: TipoQuestionario): { chave: string; tema: string; texto: string; forma: Forma; depende_de?: string; abre_com?: AbreCom }[]`
    (o catálogo do tipo e, no fim, as três mantidas com chave `v1-4`, `v1-5`, `v1-9`)
  - `semearModelos` leva todo modelo de questionário à versão 2, uma vez.

- [ ] **Passo 1: escrever o teste que falha**

```ts
// test/fornecedor-modelos-catalogo.test.ts
import { describe, it, expect, beforeAll } from 'vitest';
import { env } from 'cloudflare:test';
import { applySchema } from './helpers/d1';
import { PERGUNTAS_PADRAO, lerModelos, perguntasPadraoDoTipo, semearModelos, atualizarPerguntaModelo } from '../src/services/fornecedor-modelos';
import { sha256Hex } from '../src/helpers';

/** Semeio da versão 2 do catálogo: organização nova, organização que já tinha as 12 perguntas, e a idempotência. */
const NOVA = 'org_cat_nova';
const ANTIGA = 'org_cat_antiga';
const h24 = async (s: string) => (await sha256Hex(s)).slice(0, 24);
const ativas = async (org: string, tipo: string) => (await lerModelos(env.DB, org)).find((m) => m.tipo === tipo)!.perguntas.filter((p) => p.ativa);

beforeAll(async () => {
  await applySchema();
  await env.DB.prepare(`INSERT INTO organizations (id, name) VALUES (?, 'Nova'), (?, 'Antiga')`).bind(NOVA, ANTIGA).run();
  // a organização antiga como a produção de hoje: modelos na versão 1 com as 12 perguntas padrão ativas (os mesmos ids do semeio antigo)
  const stmts = [];
  for (const tipo of ['critico', 'medio', 'pequeno']) {
    const mid = `fm-${await h24(`${ANTIGA}:fornecedor-modelo:${tipo}`)}`;
    stmts.push(env.DB.prepare(`INSERT INTO fornecedor_modelos (id, org_id, tipo, prazo_meses, origem) VALUES (?, ?, ?, 12, 'padrao')`).bind(mid, ANTIGA, tipo));
    for (const [i, p] of PERGUNTAS_PADRAO.entries()) {
      stmts.push(env.DB.prepare(`INSERT INTO fornecedor_modelo_perguntas (id, modelo_id, tema, texto, ordem, origem) VALUES (?, ?, ?, ?, ?, 'padrao')`)
        .bind(`fp-${await h24(`${ANTIGA}:${tipo}:${i + 1}`)}`, mid, p.tema, p.texto, (i + 1) * 10));
    }
  }
  await env.DB.batch(stmts);
});

describe('catálogo versão 2', () => {
  it('organização nova: 82, 144 e 170 perguntas ativas; as nove repetidas nem nascem', async () => {
    const n = async (t: string) => (await ativas(NOVA, t)).length;
    expect([await n('pequeno'), await n('medio'), await n('critico')]).toEqual([82, 144, 170]);
    const total = await env.DB.prepare(`SELECT count(*) AS n FROM fornecedor_modelo_perguntas p JOIN fornecedor_modelos m ON m.id = p.modelo_id WHERE m.org_id = ? AND m.tipo = 'critico'`).bind(NOVA).first<number>('n');
    expect(total).toBe(170);
  });

  it('a ordem é a do catálogo, com as três mantidas no fim; a filha aponta para a mãe do mesmo modelo', async () => {
    const critico = await ativas(NOVA, 'critico');
    expect(critico.map((p) => p.texto)).toEqual(perguntasPadraoDoTipo('critico').map((p) => p.texto));
    expect(critico.slice(-3).map((p) => p.tema)).toEqual(['Certificações', 'Contrato e DPA', 'Transferência internacional']);
    const ids = new Set(critico.map((p) => p.id));
    const filhas = critico.filter((p) => p.depende_de);
    expect(filhas).toHaveLength(68);
    expect(filhas.every((p) => ids.has(p.depende_de!))).toBe(true);
    expect(critico.find((p) => p.texto.startsWith('Se não, explique'))).toMatchObject({ forma: 'texto', abre_com: 'negativa' });
    // no pequeno, toda filha tem a mãe no próprio modelo
    const pequeno = await ativas(NOVA, 'pequeno');
    const idsPequeno = new Set(pequeno.map((p) => p.id));
    expect(pequeno.filter((p) => p.depende_de).every((p) => idsPequeno.has(p.depende_de!))).toBe(true);
  });

  it('organização antiga: ganha o catálogo, as nove repetidas ficam inativas (não apagadas) e as três mantidas seguem ativas, no fim', async () => {
    const medio = await ativas(ANTIGA, 'medio');
    expect(medio).toHaveLength(144);
    expect(medio.slice(-3).map((p) => p.tema)).toEqual(['Certificações', 'Contrato e DPA', 'Transferência internacional']);
    const inativas = await env.DB.prepare(`SELECT count(*) AS n FROM fornecedor_modelo_perguntas p JOIN fornecedor_modelos m ON m.id = p.modelo_id
      WHERE m.org_id = ? AND m.tipo = 'medio' AND p.ativa = 0`).bind(ANTIGA).first<number>('n');
    expect(inativas).toBe(9);
    const versao = await env.DB.prepare(`SELECT min(catalogo_versao) AS v FROM fornecedor_modelos WHERE org_id = ? AND tipo <> 'grande_provedor'`).bind(ANTIGA).first<number>('v');
    expect(versao).toBe(2);
  });

  it('roda uma vez: a repetida que a consultoria religou não é desativada de novo, e nada duplica', async () => {
    const repetida = `fp-${await h24(`${ANTIGA}:medio:1`)}`;
    expect(await atualizarPerguntaModelo(env.DB, ANTIGA, repetida, 'adm@cat.lat', { ativa: true })).toEqual({ ok: true });
    await semearModelos(env.DB, ANTIGA);
    await semearModelos(env.DB, ANTIGA);
    expect(await ativas(ANTIGA, 'medio')).toHaveLength(145);
    const total = await env.DB.prepare(`SELECT count(*) AS n FROM fornecedor_modelo_perguntas p JOIN fornecedor_modelos m ON m.id = p.modelo_id WHERE m.org_id = ? AND m.tipo = 'medio'`).bind(ANTIGA).first<number>('n');
    expect(total).toBe(144 + 9);
  });

  it('repetida que a consultoria já tinha editado (origem consultoria) não é desativada', async () => {
    const OUTRA = 'org_cat_editada';
    await env.DB.prepare(`INSERT INTO organizations (id, name) VALUES (?, 'Editada')`).bind(OUTRA).run();
    const mid = `fm-${await h24(`${OUTRA}:fornecedor-modelo:medio`)}`;
    const editada = `fp-${await h24(`${OUTRA}:medio:1`)}`;
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO fornecedor_modelos (id, org_id, tipo, prazo_meses, origem) VALUES (?, ?, 'medio', 24, 'consultoria')`).bind(mid, OUTRA),
      env.DB.prepare(`INSERT INTO fornecedor_modelo_perguntas (id, modelo_id, tema, texto, ordem, origem) VALUES (?, ?, 'Segurança', 'Texto da consultoria', 10, 'consultoria')`).bind(editada, mid),
    ]);
    const medio = await ativas(OUTRA, 'medio');
    expect(medio.some((p) => p.id === editada)).toBe(true);
  });

  it('o roteiro do grande provedor não muda', async () => {
    const roteiro = (await lerModelos(env.DB, NOVA)).find((m) => m.tipo === 'grande_provedor')!;
    expect(roteiro.perguntas).toHaveLength(5);
    expect(roteiro.perguntas.every((p) => p.forma === 'escolha' && !p.depende_de)).toBe(true);
  });
});
```

Se a tabela `organizations` exigir mais colunas no INSERT, copie o INSERT de organização de `test/fornecedor-modelos.test.ts`.

- [ ] **Passo 2: rodar e ver falhar**

Rodar: `npm test -- --run test/fornecedor-modelos-catalogo.test.ts` — Esperado: FALHA (`perguntasPadraoDoTipo` não existe; 12 perguntas por modelo).

- [ ] **Passo 3: implementar (`src/services/fornecedor-modelos.ts`)**

Importe `import { CATALOGO_FORNECEDOR } from '../data/fornecedor-perguntas';`.

Atualize o comentário de `PERGUNTAS_PADRAO` para dizer que é o catálogo da versão 1 (as 12 de 2026-11), que só três seguem no padrão e que
os índices NÃO podem mudar (os ids antigos saem deles).

Depois de `ROTEIRO_TRUST_CENTER`:

```ts
/** Versão do catálogo padrão: 1 = as 12 perguntas de 2026-11; 2 = o catálogo da planilha (`src/data/fornecedor-perguntas.ts`) mais as três mantidas. */
export const CATALOGO_VERSAO = 2;
/** Posições (a partir de 1) de `PERGUNTAS_PADRAO` que a planilha não cobre e seguem no padrão: certificações, DPA e transferência internacional. */
const MANTIDAS = [4, 5, 9];

/** O padrão de um tipo de questionário: o catálogo do tipo, na ordem da planilha, e as três mantidas no fim. */
export function perguntasPadraoDoTipo(tipo: TipoQuestionario): { chave: string; tema: string; texto: string; forma: Forma; depende_de?: string; abre_com?: AbreCom }[] {
  return [
    ...CATALOGO_FORNECEDOR.filter((p) => p.tipos.includes(tipo)),
    ...MANTIDAS.map((i) => ({ chave: `v1-${i}`, ...PERGUNTAS_PADRAO[i - 1], forma: 'escolha' as const })),
  ];
}
```

Substitua `semearModelos` inteira por:

```ts
const idAntiga = (orgId: string, tipo: TipoModelo, posicao: number) => hash24(`${orgId}:${tipo}:${posicao}`).then((h) => `fp-${h}`);
const idDoCatalogo = (orgId: string, tipo: TipoModelo, chave: string) => hash24(`${orgId}:${tipo}:c2:${chave}`).then((h) => `fp-${h}`);

/**
 * Idempotente. Cria os quatro modelos da organização que faltam e o roteiro do grande provedor (ids determinísticos, INSERT OR IGNORE) e
 * leva cada modelo de questionário à versão atual do catálogo, UMA vez (`catalogo_versao`): depois disso o banco é a fonte e a consultoria
 * edita à vontade; religar uma pergunta desativada aqui não é desfeito na leitura seguinte. No regime, são duas idas ao banco.
 */
export async function semearModelos(db: D1Database, orgId: string): Promise<void> {
  const stmts: D1PreparedStatement[] = [];
  for (const tipo of TIPOS_MODELO) {
    const mid = await idModelo(orgId, tipo);
    stmts.push(db.prepare(`INSERT OR IGNORE INTO fornecedor_modelos (id, org_id, tipo, prazo_meses, origem) VALUES (?, ?, ?, ?, 'padrao')`).bind(mid, orgId, tipo, PRAZO_PADRAO[tipo]));
    if (tipo !== 'grande_provedor') continue;
    for (const [i, p] of ROTEIRO_TRUST_CENTER.entries()) {
      stmts.push(db.prepare(`INSERT OR IGNORE INTO fornecedor_modelo_perguntas (id, modelo_id, tema, texto, ordem, origem) VALUES (?, ?, ?, ?, ?, 'padrao')`)
        .bind(await idAntiga(orgId, tipo, i + 1), mid, p.tema, p.texto, (i + 1) * 10));
    }
  }
  stmts.push(db.prepare(`SELECT id, tipo FROM fornecedor_modelos WHERE org_id = ? AND tipo <> 'grande_provedor' AND catalogo_versao < ?`).bind(orgId, CATALOGO_VERSAO));
  const respostas = await db.batch(stmts);
  const pendentes = respostas[respostas.length - 1].results as { id: string; tipo: TipoQuestionario }[];
  // um batch por modelo: o crítico tem perto de 190 comandos, e três modelos num batch só passaria do razoável para uma requisição
  for (const m of pendentes) await db.batch(await comandosDoCatalogo(db, orgId, m.id, m.tipo));
}

async function comandosDoCatalogo(db: D1Database, orgId: string, modeloId: string, tipo: TipoQuestionario): Promise<D1PreparedStatement[]> {
  const doTipo = CATALOGO_FORNECEDOR.filter((p) => p.tipos.includes(tipo));
  const idDe = new Map<string, string>();
  for (const p of doTipo) idDe.set(p.chave, await idDoCatalogo(orgId, tipo, p.chave));
  const stmts = doTipo.map((p, i) => db.prepare(
    `INSERT OR IGNORE INTO fornecedor_modelo_perguntas (id, modelo_id, tema, texto, ordem, origem, forma, depende_de, abre_com) VALUES (?, ?, ?, ?, ?, 'padrao', ?, ?, ?)`)
    // a mãe está em todo tipo da filha (test/fornecedor-catalogo.test.ts), então o id dela existe neste modelo
    .bind(idDe.get(p.chave)!, modeloId, p.tema, p.texto, (i + 1) * 10, p.forma, p.depende_de ? idDe.get(p.depende_de)! : null, p.abre_com ?? null));
  for (const [k, posicao] of MANTIDAS.entries()) {
    const id = await idAntiga(orgId, tipo, posicao);
    const ordem = (doTipo.length + k + 1) * 10;
    const p = PERGUNTAS_PADRAO[posicao - 1];
    stmts.push(db.prepare(`INSERT OR IGNORE INTO fornecedor_modelo_perguntas (id, modelo_id, tema, texto, ordem, origem) VALUES (?, ?, ?, ?, ?, 'padrao')`).bind(id, modeloId, p.tema, p.texto, ordem));
    // na organização que já a tinha, vai para o fim do catálogo (só se a consultoria não a editou)
    stmts.push(db.prepare(`UPDATE fornecedor_modelo_perguntas SET ordem = ? WHERE id = ? AND origem = 'padrao'`).bind(ordem, id));
  }
  // as nove que a planilha cobre com outra redação: desativadas (pergunta não se apaga), só onde ainda são o padrão
  const repetidas = await Promise.all(PERGUNTAS_PADRAO.map((_, i) => i + 1).filter((posicao) => !MANTIDAS.includes(posicao)).map((posicao) => idAntiga(orgId, tipo, posicao)));
  stmts.push(db.prepare(`UPDATE fornecedor_modelo_perguntas SET ativa = 0, updated_at = CURRENT_TIMESTAMP
     WHERE modelo_id = ?1 AND origem = 'padrao' AND id IN (SELECT value FROM json_each(?2))`).bind(modeloId, JSON.stringify(repetidas)));
  stmts.push(db.prepare(`UPDATE fornecedor_modelos SET catalogo_versao = ? WHERE id = ? AND catalogo_versao < ?`).bind(CATALOGO_VERSAO, modeloId, CATALOGO_VERSAO));
  return stmts;
}
```

- [ ] **Passo 4: rodar e ver passar**

Rodar: `npx tsc --noEmit && npm test -- --run test/fornecedor-modelos-catalogo.test.ts`
Esperado: PASSA.

- [ ] **Passo 5: testes que contavam as 12 perguntas**

```bash
git grep -n "PERGUNTAS_PADRAO" -- test
```

Em 30/11/2026 são cinco usos, em dois arquivos:

- `test/fornecedor-modelos.test.ts`, "`m1[0].perguntas.map((p) => p.texto)` igual a `PERGUNTAS_PADRAO.map(...)`": `m1[0]` é o modelo
  crítico; troque o esperado por `perguntasPadraoDoTipo('critico').map((p) => p.texto)`.
- `test/fornecedor-modelos.test.ts`, "`(await usadas(PB, 'critico'))[0]` é `PERGUNTAS_PADRAO[0].texto`": troque por
  `perguntasPadraoDoTipo('critico')[0].texto`.
- `test/homologacao.test.ts`, dois `toHaveLength(PERGUNTAS_PADRAO.length)`/`toBe(PERGUNTAS_PADRAO.length)` do modelo médio: troque por
  `perguntasPadraoDoTipo('medio').length`.
- `test/homologacao.test.ts`, "`perguntas_json` … `toHaveLength(PERGUNTAS_PADRAO.length)` // a pergunta desativada não vai": leia o teste
  para ver qual pergunta ele desativa. Se for pergunta própria do projeto, o esperado é `perguntasPadraoDoTipo('medio').length`. Se for a
  primeira do modelo (hoje `p001`, que é mãe da `p002` no médio), a filha sai junto: o esperado é
  `semOrfas(perguntasPadraoDoTipo('medio').filter((p) => p.chave !== 'p001').map((p) => ({ id: p.chave, depende_de: p.depende_de ?? null }))).length`
  (importe `semOrfas` de `../src/services/homologacao-condicao`).

Importe `perguntasPadraoDoTipo` de `../src/services/fornecedor-modelos` nos dois arquivos. Outros testes que criem homologação e comparem
um total fixo de perguntas aparecem na suíte inteira; o conserto é o mesmo.

- [ ] **Passo 6: suíte inteira**

Rodar: `npm test -- --run`
Esperado: PASSA. Atenção a `test/auth-idas-ao-banco.test.ts` e a qualquer teste que conte idas ao banco numa rota que chama
`lerModelos`/`prazoDoTipo`: no regime o semeio passou de um batch grande para um batch pequeno, sem ida a mais.

- [ ] **Passo 7: commit**

```bash
git add src/services/fornecedor-modelos.ts test
git commit -m "feat(fornecedores): semeio do catálogo da planilha (versão 2) e desativação das nove repetidas"
```

---

### Tarefa 18: documentação, sonda de produção e portão do PR 3

**Arquivos:**
- Criar: `scripts/sonda-catalogo-fornecedor.sql`
- Modificar: `AGENTS.md`, `CHANGELOG.md`, `docs/superpowers/INDEX.md`; mover este plano para `docs/arquivo/planos/`

- [ ] **Passo 1: a sonda (só leitura)**

```sql
-- scripts/sonda-catalogo-fornecedor.sql
-- Só leitura. Antes e depois de publicar a fatia 3 (catálogo versão 2). Rodar: npx wrangler d1 execute niso-db --remote --file scripts/sonda-catalogo-fornecedor.sql
-- ANTES (medido em 30/11/2026): 2 organizações, 8 modelos na versão 1, 82 perguntas, todas padrão e ativas.
-- DEPOIS da primeira leitura de cada organização (abrir Fornecedores ou Modelos): modelos de questionário na versão 2;
-- por modelo, ativas = 82 (pequeno), 144 (médio), 170 (crítico) e 9 inativas; o grande provedor segue na versão 1 com 5.
SELECT m.org_id, m.tipo, m.catalogo_versao,
       sum(p.ativa) AS ativas, sum(1 - p.ativa) AS inativas,
       sum(p.origem = 'consultoria') AS editadas, sum(p.depende_de IS NOT NULL) AS condicionadas
  FROM fornecedor_modelos m LEFT JOIN fornecedor_modelo_perguntas p ON p.modelo_id = m.id
 GROUP BY m.org_id, m.tipo, m.catalogo_versao ORDER BY m.org_id, m.tipo;
```

- [ ] **Passo 2: `AGENTS.md`**

No parágrafo "**Modelos da consultoria (migration 0106, …)**", troque "semeados na primeira leitura com as 12 perguntas genericas e os prazos
provisorios 12/24/36/12 meses" por (sem acentos):

```
semeados na primeira leitura com o catalogo padrao e os prazos provisorios 12/24/36/12 meses
```

e acrescente, depois do trecho da fatia 2:

```
  **Catalogo padrao (fatia 3, sem migration nova):** `src/data/fornecedor-perguntas.ts` (`CATALOGO_FORNECEDOR`, 167 perguntas da planilha de sugestao; chave = linha da planilha; `grep -c "chave:" src/data/fornecedor-perguntas.ts` da 168, uma e a do tipo) mais tres das 12 de 2026-11 (certificacoes, DPA, transferencia internacional; `MANTIDAS` em `src/services/fornecedor-modelos.ts`). Por tipo: pequeno 82, medio 144, critico 170 (`perguntasPadraoDoTipo`). `semearModelos` leva cada modelo de questionario a `catalogo_versao = 2` UMA vez (um batch por modelo): insere o catalogo com ids deterministicos, poe as tres mantidas no fim e desativa as nove repetidas so onde ainda sao `padrao`; depois o BANCO e a fonte (religar uma delas nao e desfeito; mudar texto no arquivo nao muda modelo ja semeado). Os indices de `PERGUNTAS_PADRAO` nao podem mudar: os ids antigos saem deles. Sonda de producao, so leitura: `scripts/sonda-catalogo-fornecedor.sql`.
```

- [ ] **Passo 3: `CHANGELOG.md`, `INDEX.md` e arquivo do plano**

`CHANGELOG.md`: entrada "Questionário do fornecedor: catálogo padrão da planilha (fatia 3 de 3)", dizendo que o questionário de quem ainda
não foi enviado muda na primeira leitura depois do deploy e que envio já feito não muda. `docs/superpowers/INDEX.md`: spec "construída
(fatias 1 a 3)" com os números dos três PRs; plano "executado".

```bash
git mv docs/superpowers/plans/2026-11-30-questionario-condicionado-e-anexo.md docs/arquivo/planos/
git mv docs/superpowers/plans/2026-11-30-questionario-condicionado-perguntas.json docs/arquivo/planos/
```

Ajuste no `INDEX.md` e no cabeçalho de `src/data/fornecedor-perguntas.ts` qualquer caminho que aponte para o lugar antigo.

- [ ] **Passo 4: portão, commit e PR**

```bash
npx tsc --noEmit
npm test -- --run
cd frontend && npm test && npm run build && npx playwright test --trace off
```

Esperado: tudo PASSA.

```bash
git add -A
git commit -m "docs: catálogo padrão do questionário do fornecedor (fatia 3)"
```

PR com o modelo do repositório. "Banco de dados": não toca schema; muda DADO na primeira leitura de cada organização (semeio). "Ações
necessárias após o merge": rodar a sonda antes do merge e guardar a saída; depois do deploy, abrir "Modelos de avaliação de fornecedor" em
cada organização (ou esperar o primeiro uso), rodar a sonda de novo e conferir 82, 144 e 170 ativas e 9 inativas por modelo. Avisar a
consultoria de que o modelo está "a validar" e de que o fornecedor crítico passa a receber 170 perguntas.

---

## Revisão do plano contra a spec

| Seção da spec | Onde está |
|---|---|
| 1. Dados | Tarefa 1 (três gatilhos em vez de dois: o SQLite pede um por evento) |
| 2. Regras da pergunta | Tarefa 3 (condição), Tarefa 8 (forma) |
| 3. Envio: o que congela | Tarefa 4 |
| 4. Visibilidade e respostas | Tarefas 2, 4, 8 e 10 |
| 5. Anexo do fornecedor | Tarefas 9, 10, 11 e 12 |
| 6. Telas | Tarefas 5, 6, 13 e 14 |
| 7. Agente e permissões | Tarefa 11 (`FORA_DO_AGENTE`); `niso_avaliar_fornecedor` não muda |
| 8. Conteúdo | Tarefas 16 e 17 |
| 10. Fatias | Partes 1, 2 e 3 |
| 11. Testes | um arquivo de teste por tarefa, D1 real; espelho na Tarefa 5; E2E na Tarefa 15 |

**Fora do plano, como na spec:** regra de criticidade por soma de pontos, importação de perguntas por planilha, pergunta do projeto
dependendo de pergunta do modelo, antivírus, exclusão de projeto.

**Erros de digitação da planilha:** o catálogo leva o texto como está na planilha conferida ("Descreve", "centraliza", "Para os serviço
contratado", "colaboradore", "possuí"). Corrigir é decisão do dono: se quiser, edite o JSON do plano antes da Tarefa 16 (o texto corrigido
continua valendo no teste, que não compara redação).
