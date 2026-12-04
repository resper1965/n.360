import { describe, it, expect, beforeAll } from 'vitest';
import { env } from 'cloudflare:test';
import app from '../src/index';
import { hashPassword } from '../src/helpers';
import { criarPedido, type PapelPedido } from '../src/services/pedidos';
import { recusaDoAceite } from '../src/services/aceite-risco';
import { applySchema, sessionFor, workerEnv } from './helpers/d1';

/**
 * D-30 (Etapa 7): o leitor (`client`) escreve só o que não decide. Matriz rota x papel: 403 ao leitor, e o colaborador (org_user) e o
 * gestor (org_admin) seguem como antes. Pedido de ciência o leitor decide (aprovar = dar ciência); recusar e qualquer outro pedido, não.
 */
const SENHA = 'Senha-forte-123!';
const P = 'le-proj';
const DPIA = 'le-dpia';
const chamar = (h: Record<string, string>, metodo: string, caminho: string, corpo?: unknown) =>
  app.fetch(new Request('http://localhost' + caminho, {
    method: metodo, headers: { 'Content-Type': 'application/json', ...h }, body: metodo === 'GET' ? undefined : JSON.stringify(corpo ?? {}),
  }), workerEnv());

const PAPEIS = ['client', 'org_user', 'org_admin'] as const;
const S: Record<string, Record<string, string>> = {};
const U: Record<string, any> = {};

beforeAll(async () => {
  await applySchema();
  const senha = await hashPassword(SENHA);
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO projects (id, client_name, standards, org_role, status, org_id) VALUES (?, 'Cliente Exemplo', 'ISO 27701', 'controller', 'Active', 'org_ness')`).bind(P),
    env.DB.prepare(`INSERT INTO dpia_assessments (id, project_id, processing_name, status) VALUES (?, ?, 'Folha', 'Under Review')`).bind(DPIA, P),
    ...PAPEIS.map((papel) => env.DB.prepare(`INSERT INTO users (id, email, password_hash, name, role, client_project_id, org_id) VALUES (?, ?, ?, ?, ?, ?, 'org_ness')`)
      .bind(`l-${papel}`, `${papel}@cliente.exemplo`, senha, papel, papel, P)),
    // Todos com cargo de DPO: a recusa do leitor não pode vir da matriz de Governança.
    ...PAPEIS.map((papel) => env.DB.prepare(`INSERT INTO project_governance (id, project_id, name, email, role_category, job_title) VALUES (?, ?, ?, ?, 'executivo', 'DPO')`)
      .bind(`lg-${papel}`, P, papel, `${papel}@cliente.exemplo`)),
  ]);
  for (const papel of PAPEIS) {
    U[papel] = { id: `l-${papel}`, email: `${papel}@cliente.exemplo`, role: papel, client_project_id: P, org_id: 'org_ness' };
    S[papel] = await sessionFor(U[papel]);
  }
}, 60_000);

async function decidir(quem: string, papel: PapelPedido, decisao: 'aprovar' | 'recusar') {
  const id = (await criarPedido(env.DB, { projectId: P, tipo: 'dpia', refId: DPIA, papel, destinatarios: [{ email: U[quem].email }], criadoPor: 'cons@ness.lat' }))!.id;
  const res = await chamar(S[quem], 'POST', `/api/v1/pedidos/${id}/${decisao}`, decisao === 'recusar' ? { senha: SENHA, motivo: 'Motivo de teste' } : { senha: SENHA });
  return res.status;
}

describe('pedido: decisão (POST /api/v1/pedidos/:id/aprovar|recusar)', () => {
  it('leitor: ciência 200; aprovar pedido de decisão, recusar ciência e recusar decisão 403', async () => {
    expect(await decidir('client', 'ciente', 'aprovar')).toBe(200);
    expect(await decidir('client', 'ciso', 'aprovar')).toBe(403);
    expect(await decidir('client', 'ciente', 'recusar')).toBe(403);
    expect(await decidir('client', 'ciso', 'recusar')).toBe(403);
  });
  it('colaborador e gestor decidem como antes', async () => {
    for (const quem of ['org_user', 'org_admin']) {
      expect(await decidir(quem, 'ciso', 'aprovar'), quem).toBe(200);
      expect(await decidir(quem, 'ciso', 'recusar'), quem).toBe(200);
    }
  });
});

describe('aceite de risco residual (POST .../aceite e .../aceite/revogar)', () => {
  const rotas = [
    '/api/v1/risks/r-x/aceite', '/api/v1/risks/r-x/aceite/revogar',
    `/api/v1/projects/${P}/ropa/a-x/riscos/r-x/aceite`, `/api/v1/projects/${P}/ropa/a-x/riscos/r-x/aceite/revogar`,
  ];
  it('leitor: 403 do papel somente leitura em todas', async () => {
    for (const r of rotas) {
      const res = await chamar(S.client, 'POST', r, { senha: SENHA });
      expect(res.status, r).toBe(403);
      expect(((await res.json()) as { error: string }).error, r).toContain('Read-only');
    }
  });
  it('colaborador e gestor passam da trava de papel (a rota decide o resto: aqui o risco não existe)', async () => {
    for (const quem of ['org_user', 'org_admin']) for (const r of rotas) {
      const res = await chamar(S[quem], 'POST', r, { senha: SENHA, hash_visto: 'x' });
      expect(await res.clone().text(), `${quem} ${r}`).not.toContain('Read-only');
    }
  });
  it('pode_aceitar do leitor é sempre recusa, com o motivo', () => {
    const risco = { status: 'Open', residual_level: 'Low' } as any;
    expect(recusaDoAceite(U.client, risco, false, {} as any, { recusa: null } as any)).toContain('Leitor não aceita risco');
  });
});

describe('o que o leitor continua escrevendo', () => {
  it('evidência, documento, ciência de política e progresso passam da trava (≠ 403 de papel)', async () => {
    for (const r of [`/api/v1/projects/${P}/evidence/upload`, `/api/v1/projects/${P}/documents/upload`, `/api/v1/projects/${P}/policy-acknowledgments`, `/api/v1/projects/${P}/checklist-progress`]) {
      const res = await chamar(S.client, 'POST', r, {});
      const corpo = await res.clone().text();
      expect(corpo, r).not.toContain('Read-only');
    }
  });
});

describe('assistente (POST /projects/:id/chat): leitor sem contexto do projeto por padrão', () => {
  const prompts: string[] = [];
  const envIa = { ...workerEnv(), AI: { run: async (_m: string, o: { messages: { content: string }[] }) => { prompts.push(o.messages[0].content); return { response: 'ok' }; } } } as any;
  const chat = (quem: string, corpo: unknown) => app.fetch(new Request(`http://localhost/api/v1/projects/${P}/chat`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...S[quem] }, body: JSON.stringify(corpo),
  }), envIa);
  it('leitor: responde 200, mas o nome da empresa só vai ao modelo com com_contexto: true', async () => {
    prompts.length = 0;
    expect((await chat('client', { message: 'o que é A.5.1?' })).status).toBe(200);
    expect((await chat('client', { message: 'o que é A.5.1?', com_contexto: false })).status).toBe(200);
    expect((await chat('client', { message: 'o que é A.5.1?', com_contexto: true })).status).toBe(200);
    expect(prompts[0]).not.toContain('Cliente Exemplo');
    expect(prompts[1]).not.toContain('Cliente Exemplo');
    expect(prompts[2]).toContain('Cliente Exemplo');
  });
  it('colaborador e gestor: contexto como antes, sem pedir', async () => {
    prompts.length = 0;
    for (const quem of ['org_user', 'org_admin']) expect((await chat(quem, { message: 'oi' })).status, quem).toBe(200);
    for (const p of prompts) expect(p).toContain('Cliente Exemplo');
  });
});
