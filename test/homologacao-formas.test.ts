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
