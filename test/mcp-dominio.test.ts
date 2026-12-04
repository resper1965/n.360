// Migração do endereço do MCP para o n360 sem derrubar os conectores: dois providers (um por recurso, RFC 8707)
// despachados pelo host. Token do recurso legado (niso) segue valendo no niso; o recurso novo vale no n360; um não vale no outro.
import { describe, it, expect, beforeAll } from 'vitest';
import { env, createExecutionContext } from 'cloudflare:test';
import worker from '../src/index';
import { applySchema, workerEnv } from './helpers/d1';
import { hashPassword } from '../src/helpers';
import { montarContexto } from '../src/mcp/contexto';

const NISO = 'https://niso.ness.com.br';
const N360 = 'https://n360.ness.com.br';
const REDIRECT = 'http://127.0.0.1:33418/callback';
const form = (o: Record<string, string>) => ({ method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(o).toString() });
const chamar = (base: string, caminho: string, init: RequestInit = {}) =>
  worker.fetch(new Request(base + caminho, init), workerEnv() as any, createExecutionContext());

/** OAuth completo no host `base`, pedindo o `recurso`; devolve a resposta do /oauth/token. */
async function emitir(base: string, recurso: string, resourceNoToken = recurso) {
  const reg = await (await chamar(base, '/oauth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ redirect_uris: [REDIRECT], client_name: 'Teste', token_endpoint_auth_method: 'none' }) })).json<any>();
  const verifier = crypto.randomUUID() + crypto.randomUUID();
  const dig = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  const challenge = btoa(String.fromCharCode(...new Uint8Array(dig))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const q = new URLSearchParams({ response_type: 'code', client_id: reg.client_id, redirect_uri: REDIRECT, code_challenge: challenge, code_challenge_method: 'S256', resource: recurso });
  const aut = await chamar(base, `/oauth/authorize?${q}`);
  const pedido = (await aut.text()).match(/name="pedido" value="([^"]+)"/)?.[1];
  if (!pedido) return { erroAutorizar: aut.status } as any; // recusa do recurso já na autorização
  await chamar(base, '/oauth/authorize/entrar', form({ pedido, email: 'cons@ness.lat', senha: 'senha-forte-123', codigo: '' }));
  const destino = (await (await chamar(base, '/oauth/authorize/confirmar', form({ pedido, projeto: 'p-a' }))).text()).match(/url=([^"]+)"/)![1].replace(/&amp;/g, '&');
  const code = new URL(destino).searchParams.get('code')!;
  const res = await chamar(base, '/oauth/token', form({ grant_type: 'authorization_code', code, redirect_uri: REDIRECT, client_id: reg.client_id, code_verifier: verifier, resource: resourceNoToken }));
  return { status: res.status, ...(await res.json<any>()), client_id: reg.client_id };
}

const mcp = (base: string, token: string, method = 'tools/list') =>
  chamar(base, '/mcp', {
    method: 'POST',
    headers: { Host: new URL(base).host, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params: {} }),
  });

describe('MCP em dois domínios (n360 novo, niso legado)', () => {
  let legado: any;
  let novo: any;

  beforeAll(async () => {
    await applySchema();
    const senha = await hashPassword('senha-forte-123');
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO projects (id, client_name, standards, org_role, status) VALUES ('p-a','Acme','ISO 27001','controller','Active')`),
      env.DB.prepare(`INSERT INTO users (id, email, password_hash, name, role) VALUES ('u-c','cons@ness.lat',?,'Cons','consultor')`).bind(senha),
      env.DB.prepare(`INSERT INTO project_governance (project_id, name, email, role_category, job_title) VALUES ('p-a','Cons','cons@ness.lat','consultor','Consultor')`),
    ]);
    legado = await emitir(NISO, `${NISO}/mcp`);
    novo = await emitir(N360, `${N360}/mcp`);
  }, 30_000);

  it('metadados por host: cada um anuncia o próprio recurso', async () => {
    expect((await (await chamar(NISO, '/.well-known/oauth-protected-resource/mcp')).json<any>()).resource).toBe(`${NISO}/mcp`);
    expect((await (await chamar(N360, '/.well-known/oauth-protected-resource/mcp')).json<any>()).resource).toBe(`${N360}/mcp`);
  });

  it('token do recurso legado (niso) continua autenticando no niso', async () => {
    expect(legado.access_token).toBeTruthy();
    expect((await mcp(NISO, legado.access_token)).status).toBe(200);
  });

  it('token do recurso novo (n360) autentica no n360', async () => {
    expect(novo.access_token).toBeTruthy();
    expect((await mcp(N360, novo.access_token)).status).toBe(200);
  });

  it('um recurso não vale no outro (token preso ao recurso, RFC 8707)', async () => {
    expect((await mcp(N360, legado.access_token)).status).toBe(401);
    expect((await mcp(NISO, novo.access_token)).status).toBe(401);
  });

  it('refresh do conector legado segue no niso e devolve token do mesmo recurso', async () => {
    expect(legado.refresh_token).toBeTruthy();
    const r = await (await chamar(NISO, '/oauth/token', form({ grant_type: 'refresh_token', refresh_token: legado.refresh_token, client_id: legado.client_id }))).json<any>();
    expect(r.access_token).toBeTruthy();
    expect((await mcp(NISO, r.access_token)).status).toBe(200);
  });

  it('recurso desconhecido é recusado na autorização (400), nos dois hosts', async () => {
    for (const base of [NISO, N360]) {
      const r = await emitir(base, 'https://outro.exemplo.com/mcp');
      expect(r.erroAutorizar, base).toBe(400);
      expect(r.access_token, base).toBeUndefined();
    }
  });

  it('recurso do outro host é recusado: n360 pedindo niso e niso pedindo n360', async () => {
    expect((await emitir(N360, `${NISO}/mcp`)).erroAutorizar).toBe(400);
    expect((await emitir(NISO, `${N360}/mcp`)).erroAutorizar).toBe(400);
  });

  it('resource trocado na troca do código é recusado', async () => {
    const r = await emitir(N360, `${N360}/mcp`, `${NISO}/mcp`);
    expect(r.access_token).toBeUndefined();
    expect(r.error).toBeTruthy();
  });

  it('refresh cruzado entre hosts não vale', async () => {
    for (const [base, g] of [[N360, legado], [NISO, novo]] as const) {
      const res = await chamar(base, '/oauth/token', form({ grant_type: 'refresh_token', refresh_token: g.refresh_token, client_id: g.client_id, resource: `${base}/mcp` }));
      expect(res.status, base).toBeGreaterThanOrEqual(400);
    }
  });

  it('host com porta ou X-Forwarded-Host não escolhe o provider do n360', async () => {
    // Host com porta não é o host do n360: cai no legado, onde o token do n360 não vale.
    expect((await mcp('https://n360.ness.com.br:8443', novo.access_token)).status).toBe(401);
    const r = await chamar(NISO, '/mcp', { method: 'POST', headers: { 'X-Forwarded-Host': 'n360.ness.com.br', Authorization: `Bearer ${novo.access_token}`, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' }, body: '{}' });
    expect(r.status).toBe(401);
  });

  it('nprivacy (host de módulo) não aceita token do n360 nem do niso', async () => {
    for (const t of [novo.access_token, legado.access_token]) expect((await mcp('https://nprivacy.ness.com.br', t)).status).toBe(401);
  });
});

describe('niso_contexto e o n.ot', () => {
  it('não lista o n.ot como módulo do agente e avisa que ele não o alcança', () => {
    for (const papel of ['consultor', 'auditor'] as const) {
      const t = montarContexto({ id: 'p', client_name: 'C', modulos: ['iso', 'ot'] }, 'x', papel);
      expect(t).toContain('Módulos deste projeto: n.iso\n');
      expect(t).toContain('o agente não o alcança');
    }
    expect(montarContexto({ id: 'p', client_name: 'C', modulos: ['iso'] }, 'x')).not.toContain('n.ot');
  });
});
