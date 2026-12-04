import { env } from 'cloudflare:test';
import { criarAtivo, lerAtivo as lerAtivoDoBanco, type CamposAtivo } from '../../src/services/itens';
// `?raw` inlina o arquivo como string em tempo de build (Vite), então roda no
// pool workerd sem tocar node:fs — que é o que quebrava a suíte antes.
import schemaSql from '../../schema.sql?raw';
import { MODULOS_PRODUTO, type Modulo } from '../../src/modulos';

/**
 * Aplica um script SQL num D1 real.
 *
 * `exec()` do D1 não aceita múltiplos statements de forma confiável, então
 * separamos por ';' respeitando os blocos BEGIN...END dos triggers.
 */
export async function execSql(sql: string): Promise<void> {
  const statements: string[] = [];
  let buf = '';
  let inTrigger = false;
  for (const rawLine of sql.replace(/\r\n?/g, '\n').split('\n')) {
    const line = rawLine.replace(/--.*$/, '');
    if (!line.trim()) continue;
    if (/CREATE\s+TRIGGER/i.test(line)) inTrigger = true;
    buf += line + '\n';
    if (inTrigger) {
      if (/^\s*END\s*;/i.test(line)) { statements.push(buf); buf = ''; inTrigger = false; }
      continue;
    }
    if (line.trim().endsWith(';')) { statements.push(buf); buf = ''; }
  }
  for (const st of statements) {
    if (!st.trim()) continue;
    await env.DB.prepare(st).run();
  }
}

/** Cria todas as tabelas a partir do schema.sql canônico. */
export async function applySchema(): Promise<void> {
  await execSql(schemaSql);
}

/**
 * Zera todos os dados do D1 mantendo o schema (tabelas e triggers ficam).
 *
 * O pool de Workers (`@cloudflare/vitest-plugin`, antes `@cloudflare/vitest-pool-workers` >= 0.5) isola storage
 * apenas POR ARQUIVO — a versao antiga (0.4.x) resetava a cada `it()`. Testes
 * que semeiam ids fixos ou acumulam mutacao em cima da mesma linha contavam com
 * aquele reset; chamar isto num `beforeEach` restaura o mesmo efeito.
 *
 * As FKs estao ATIVAS no D1, entao apagar tabela-pai antes da filha viola a
 * constraint. `PRAGMA defer_foreign_keys=TRUE` como 1a instrucao do batch adia a
 * checagem ate o COMMIT — quando todas as linhas ja sairam e nao ha orfao — e
 * assim a ordem de DELETE deixa de importar.
 */
export async function resetData(): Promise<void> {
  const { results } = await env.DB.prepare(
    // `audit_logs` fica de fora: um trigger a torna append-only (bloqueia DELETE
    // no nivel do DB). Acumular log entre testes e inocuo — os testes conferem a
    // propria entrada nova, nao a contagem total.
    "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' AND name NOT LIKE 'd1_%' AND name <> 'audit_logs'"
  ).all<{ name: string }>();
  if (!results.length) return;
  await env.DB.batch([
    env.DB.prepare('PRAGMA defer_foreign_keys = TRUE'),
    ...results.map((t) => env.DB.prepare(`DELETE FROM "${t.name}"`)),
  ]);
}

/** `resetData` apaga também o catálogo (requisitos, fontes, ot_requisitos); o schema o semeia de novo (INSERT OR IGNORE). */
export async function resetComCatalogo(): Promise<void> {
  await resetData();
  await applySchema();
}

/** Apaga todas as sessoes do KV — o par de `resetData` para o storage de sessao. */
export async function resetSessions(): Promise<void> {
  const { keys } = await env.SESSIONS.list();
  await Promise.all(keys.map((k) => env.SESSIONS.delete(k.name)));
}

/**
 * Cria uma sessão no KV e devolve os headers que autenticam como esse usuário.
 * Espelha o formato que `authMiddleware` lê (`session_<id>`).
 */
export async function sessionFor(user: Record<string, unknown>): Promise<Record<string, string>> {
  const id = `sess-${crypto.randomUUID()}`;
  // `iat` e `seen` são carimbados pelo login real (routes/auth.ts): `iat` é o
  // que permite revogar a sessão, `seen` é o relógio da expiração por
  // inatividade. Sem eles a fixture produzia uma sessão de formato que o login
  // nunca emite — e que o middleware, com razão, recusa.
  // Quem quiser testar sessão velha passa o próprio `seen`.
  // `org_id`: o login grava `users.org_id` (NOT NULL, default `org_ness`) em toda sessão, e sessão de
  // equipe sem ele depois de `SESSAO_COM_ORG_DESDE` é negada. Sessão LEGADA: passe `org_id: undefined`.
  const agora = Date.now();
  const sessao = { iat: agora, seen: agora, org_id: 'org_ness', ...user };
  await env.SESSIONS.put(`session_${id}`, JSON.stringify(sessao));
  return { Authorization: `Bearer ${id}` };
}

/**
 * Fixture mínima compartilhada: dois projetos de clientes diferentes, para que
 * qualquer teste de isolamento tenha o "outro tenant" disponível.
 */
export async function seedTwoProjects(): Promise<void> {
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO projects (id, client_name, standards, org_role, status) VALUES (?, ?, ?, ?, ?)`
    ).bind('proj-a', 'Cliente A', 'ISO 27001', 'controller', 'Active'),
    env.DB.prepare(
      `INSERT INTO projects (id, client_name, standards, org_role, status) VALUES (?, ?, ?, ?, ?)`
    ).bind('proj-b', 'Cliente B', 'ISO 27001', 'controller', 'Active'),
  ]);
}

/**
 * D5: consultor só alcança projeto em que consta como `consultor` na governança, com conta ativa
 * em `users`. Cria as duas linhas (a conta só se ainda não existir). Os projetos têm de existir.
 */
export async function designarConsultor(email: string, ...projetos: string[]): Promise<void> {
  await env.DB.batch([
    env.DB.prepare(`INSERT OR IGNORE INTO users (id, email, password_hash, name, role) VALUES (?, ?, 'x', 'Consultor', 'consultor')`)
      .bind(`cons:${email}`, email),
    ...projetos.map((p) =>
      env.DB.prepare(`INSERT INTO project_governance (project_id, name, email, role_category, job_title) VALUES (?, 'Consultor', ?, 'consultor', 'Consultor')`)
        .bind(p, email)),
  ]);
}

/**
 * `env` do worker com o binding de IA trocado por stub.
 *
 * Oito arquivos de teste declaravam esta mesma função local. Ela vive aqui para
 * que o stub de IA tenha UMA definição — teste que exercita rota com IA sem o
 * stub estoura no `env.AI.run`, e descobrir isso arquivo a arquivo é
 * desperdício. Os arquivos anteriores a 2026-09 ainda têm a cópia local;
 * migram quando forem tocados.
 */
export function workerEnv(): any {
  return { ...env, AI: { run: async () => ({ response: 'stub' }) } };
}

/** Requisição ao worker montado, com o `workerEnv()` acima. */
export async function pedir(
  worker: { fetch: (r: Request, e: any) => Promise<Response> },
  caminho: string,
  init: RequestInit = {}
): Promise<Response> {
  return worker.fetch(new Request(`http://localhost${caminho}`, init), workerEnv());
}

/** Ativo de fixture, no formato antigo da API (os testes escrevem `name`, `type`, `status: 'Removido'`...). */
export async function inserirAtivo(a: { id: string; project_id: string; name: string; status?: 'Active' | 'Removido' } & CamposAtivo): Promise<void> {
  const { id, project_id, status, ...campos } = a;
  await criarAtivo(env.DB, project_id, campos as CamposAtivo & { name: string }, id);
  if (status === 'Removido') await env.DB.prepare(`UPDATE itens SET status = 'removido' WHERE id = ?`).bind(id).run();
}

/** O ativo como a API o devolve (inclui removido), ou null. */
export const lerAtivo = (id: string) => lerAtivoDoBanco(env.DB, id);

/**
 * Habilita o n.privacy nos projetos do teste. O gatilho da 0060 dá ao projeto o que a organização contratou, e a `org_ness` dos
 * testes contratou só o n.iso: sem isto, as rotas do n.privacy respondem 403 (a trava por produto).
 *
 * Desde a fatia 3 do n.360 o módulo também é da PESSOA. As contas de CLIENTE do projeto não entram aqui: quem dá a elas é
 * o produto (ligar o módulo pela rota concede; conta nova recebe pelo gatilho), e o teste daquele comportamento não pode
 * ficar escondido pela fixture. A EQUIPE da organização do projeto recebe o n.privacy aqui, como o platform_admin faria
 * na tela (a `org_ness` dos testes contratou só o n.iso). Regra por pessoa: `test/modulos-por-pessoa.test.ts`.
 */
export async function habilitarPrivacy(...ids: string[]): Promise<void> {
  await env.DB.batch(ids.flatMap((id) => [
    env.DB.prepare(`INSERT OR IGNORE INTO projeto_modulos (project_id, modulo, habilitado_por) VALUES (?, 'privacy', 'teste')`).bind(id),
    env.DB.prepare(`INSERT OR IGNORE INTO usuario_modulos (user_id, modulo, concedido_por)
      SELECT u.id, 'privacy', 'teste' FROM users u JOIN projects p ON p.id = ? AND p.org_id = u.org_id
       WHERE u.role IN ('consultor', 'consultoria_admin')`).bind(id),
  ]));
}

/**
 * Habilita o n.ot nos projetos do teste. Diferente do `habilitarPrivacy`, não dá o módulo a ninguém: `ot` só entra em
 * `usuario_modulos` por concessão explícita (0089, modelo de ameaças P0-1). Dê às contas com `concederModulos(ids, ['ot'])`.
 */
export async function habilitarOt(...ids: string[]): Promise<void> {
  await env.DB.batch(ids.map((id) => env.DB.prepare(`INSERT OR IGNORE INTO projeto_modulos (project_id, modulo, habilitado_por) VALUES (?, 'ot', 'teste')`).bind(id)));
}

/**
 * Dá módulos às contas (n.360, fatia 3: a rota de n.iso/n.privacy exige o módulo da pessoa). Em produção toda sessão é de
 * uma conta em `users`; muitos testes abrem sessão (`sessionFor`) com um `id` que não está lá, e `usuario_modulos` tem FK.
 * Para esses, cria a conta mínima (e-mail sintético, para não colidir com a conta do mesmo e-mail que o teste já tenha).
 * Chame DEPOIS de inserir as contas do próprio teste.
 */
export async function concederModulos(ids: string | string[], modulos: readonly Modulo[] = MODULOS_PRODUTO): Promise<void> {
  await env.DB.batch([ids].flat().flatMap((id) => [
    env.DB.prepare(`INSERT OR IGNORE INTO users (id, email, password_hash, name, role) VALUES (?, ?, 'x', ?, 'org_user')`).bind(id, `${id}@conta.teste`, id),
    ...modulos.map((m) => env.DB.prepare(`INSERT OR IGNORE INTO usuario_modulos (user_id, modulo, concedido_por) VALUES (?, ?, 'teste')`).bind(id, m)),
  ]));
}

/** Completa os campos obrigatórios (D-16) de todo RIPD semeado: assinar ou pedir aprovação de RIPD incompleto é 422. */
export const completarRipd = () => env.DB.prepare(`UPDATE dpia_assessments SET
  system_name = COALESCE(NULLIF(system_name, ''), 'Sistema'), data_flow_description = COALESCE(NULLIF(data_flow_description, ''), 'Fluxo'),
  data_subjects_types = COALESCE(NULLIF(data_subjects_types, ''), 'Titulares'), personal_data_categories = COALESCE(NULLIF(personal_data_categories, ''), 'Categorias'),
  necessity_proportionality = COALESCE(NULLIF(necessity_proportionality, ''), 'Necessário'), risks_identified = COALESCE(NULLIF(risks_identified, ''), 'Riscos'),
  mitigation_measures = COALESCE(NULLIF(mitigation_measures, ''), 'Medidas'), residual_risk_level = COALESCE(NULLIF(residual_risk_level, ''), 'Low')`);
