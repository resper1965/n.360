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
    env.DB.prepare(`INSERT INTO agente_concessoes (id, user_id, project_id, expira_em) VALUES ('qmp-c', 'qmp-cons', ?, datetime('now','+30 days'))`).bind(P),
  ]);
  await habilitarPrivacy(P);
  await concederModulos(['qmp-cons', 'qmp-cli'], ['privacy']);
  consultor = await sessionFor({ id: 'qmp-cons', email: 'cons@a.teste', role: 'consultor', org_id: 'qmp-a' });
  adminA = await sessionFor({ id: 'qmp-adma', email: 'adm@a.teste', role: 'consultoria_admin', org_id: 'qmp-a' });
  adminB = await sessionFor({ id: 'qmp-admb', email: 'adm@b.teste', role: 'consultoria_admin', org_id: 'qmp-b' });
  orgAdmin = await sessionFor({ id: 'qmp-cli', email: 'cli@cliente.teste', role: 'org_admin', client_project_id: P, org_id: 'qmp-a' });
});

type Pergunta = { id: string; ordem: number; origem: string; ativa: number; depende_de: string | null };
type Modelos = { modelos: { tipo: string; perguntas: Pergunta[] }[] };
const pequeno = async () => ((await (await chamar(adminA, 'GET', M)).json()) as Modelos).modelos.find((m) => m.tipo === 'pequeno')!.perguntas;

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
    const doMedio = ((await (await chamar(adminA, 'GET', M)).json()) as Modelos).modelos.find((m) => m.tipo === 'medio')!.perguntas[0];
    expect((await chamar(adminA, 'POST', `${M}/pequeno/perguntas/${a.id}/mover`, { depois_de: doMedio.id })).status).toBe(400);
    expect((await chamar(adminB, 'POST', `${M}/pequeno/perguntas/${a.id}/mover`, { depois_de: null })).status).toBe(404);
    expect((await chamar(consultor, 'POST', `${M}/pequeno/perguntas/${a.id}/mover`, { depois_de: null })).status).toBe(403);
    expect((await chamar(adminA, 'POST', `${M}/pequeno/perguntas/${a.id}/mover`, { depois_de: 1 })).status).toBe(400);
  });
});

describe('mover pergunta própria do projeto', () => {
  it('a equipe move; o cliente recebe 403; pergunta de fora é 404; o agente é recusado', async () => {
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

    const comoAgente = await app.fetch(new Request(`http://localhost${H}/perguntas/${ids[0]}/mover`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Agente-Confirmado': '1' }, body: JSON.stringify({ depois_de: null }),
    }), { ...workerEnv(), AGENTE: { userId: 'qmp-cons', email: 'cons@a.teste', projectId: P, concessaoId: 'qmp-c' } } as any);
    expect(comoAgente.status).toBe(403);
    expect(((await comoAgente.json()) as { error: string }).error).toContain('fora do alcance do agente');
  });
});

type Previa = { perguntas: { id: string; depende_de: string | null }[] };

describe('pré-visualização', () => {
  it('modelo: só ativas e sem filha de mãe desativada; consultor lê; grande provedor é 400', async () => {
    const todas = await pequeno();
    const filha = todas.find((p) => p.depende_de)!;
    const mae = filha.depende_de!;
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

  it('projeto: as perguntas do n.ot nunca entram na prévia', async () => {
    const { semearPerguntasOt, idsDasPerguntasOt } = await import('../src/services/fornecedor-modelos');
    expect(await semearPerguntasOt(env.DB, P)).toBeGreaterThan(0);
    const ot = new Set(await idsDasPerguntasOt(P));
    const r = await chamar(orgAdmin, 'GET', `${H}/perguntas/previa?tipo=pequeno`);
    expect(r.status).toBe(200);
    const ids = ((await r.json()) as Previa).perguntas.map((p) => p.id);
    expect(ids.length).toBeGreaterThan(0);
    expect(ids.filter((id) => ot.has(id))).toEqual([]);
  });
});
