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
    // o rascunho guarda tudo, até a resposta de pergunta que a mãe esconde; só o envio descarta
    const rascunho = JSON.parse((await env.DB.prepare('SELECT respostas_json FROM homologacoes WHERE id = ?').bind(id).first<string>('respostas_json'))!);
    expect(Object.keys(rascunho).sort()).toEqual(['ce-filha', 'ce-mae', 'ce-neta']);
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
    try {
      const { token } = await novoEnvio();
      const ids = (await json<Ver>(await publico('ver', { token }))).perguntas.map((p) => p.id);
      expect(ids).not.toContain('ce-mae');
      expect(ids.filter((i) => i.startsWith('ce-'))).toEqual([]);
    } finally {
      await env.DB.prepare(`UPDATE homologacao_perguntas SET ativa = 1 WHERE id = 'ce-mae'`).run();
    }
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
