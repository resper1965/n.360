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
