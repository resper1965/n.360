import { describe, it, expect, beforeAll } from 'vitest';
import { env } from 'cloudflare:test';
import app from '../src/index';
import { applySchema, workerEnv, sessionFor } from './helpers/d1';
import { faltamNoRipd } from '../src/services/pedidos';

// UX Etapa 3, D-16: RIPD incompleto não é assinado nem vai a aprovação (a tela tem a mesma trava). Dados fictícios.
const json = { 'Content-Type': 'application/json' };
const chamar = (metodo: string, caminho: string, headers: Record<string, string>, corpo?: unknown) =>
  app.fetch(new Request('http://localhost' + caminho, { method: metodo, headers: { ...json, ...headers }, body: corpo === undefined ? undefined : JSON.stringify(corpo) }), workerEnv() as any);

describe('faltamNoRipd', () => {
  it('lista os rótulos vazios; processing_name vale como nome', () => {
    expect(faltamNoRipd({ processing_name: 'Folha' })).not.toContain('Nome do sistema ou operação');
    expect(faltamNoRipd({})).toHaveLength(8);
  });
});

describe('RIPD incompleto no servidor', () => {
  let dpo: Record<string, string>;
  const completo = `'Sistema A','fluxo','titulares','categorias','necessidade','riscos','medidas','Low'`;
  beforeAll(async () => {
    await applySchema();
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO projects (id, client_name, standards, org_role, status) VALUES ('p-a','A','ISO 27701','controller','Active')`),
      env.DB.prepare(`INSERT INTO users (id, email, password_hash, name, role, client_project_id) VALUES ('u-dpo','dpo@x.com','x','Ana DPO','org_admin','p-a')`),
      env.DB.prepare(`INSERT INTO project_governance (project_id, name, email, role_category, job_title) VALUES ('p-a','Ana DPO','dpo@x.com','cliente','DPO')`),
      env.DB.prepare(`INSERT INTO dpia_assessments (id, project_id, system_name, status) VALUES ('dp-v','p-a','Sistema A','Draft')`),
      env.DB.prepare(`INSERT INTO dpia_assessments (id, project_id, system_name, data_flow_description, data_subjects_types, personal_data_categories, necessity_proportionality, risks_identified, mitigation_measures, residual_risk_level, status) VALUES ('dp-c','p-a',${completo},'Draft')`),
    ]);
    dpo = await sessionFor({ id: 'u-dpo', email: 'dpo@x.com', role: 'org_admin', client_project_id: 'p-a' });
  });

  it('assinar direto: 422 com o que falta', async () => {
    const r = await chamar('POST', '/api/v1/projects/p-a/dpia/dp-v/approve', dpo, { role: 'ciso' });
    expect(r.status).toBe(422);
    expect(((await r.json()) as any).error).toContain('RIPD incompleto: preencha Descrição do fluxo de dados');
  }, 30_000);

  it('pedir aprovação: 422', async () => {
    const r = await chamar('POST', '/api/v1/projects/p-a/pedidos', dpo, { tipo: 'dpia', ref_id: 'dp-v', papel_exigido: 'ciso', destinatarios: [{ email: 'dpo@x.com', nome: 'Ana DPO' }] });
    expect(r.status, await r.clone().text()).toBe(422);
  }, 30_000);

  it('completo: assina', async () => {
    const r = await chamar('POST', '/api/v1/projects/p-a/dpia/dp-c/approve', dpo, { role: 'ciso' });
    expect(r.status, await r.clone().text()).toBe(200);
  }, 30_000);
});
