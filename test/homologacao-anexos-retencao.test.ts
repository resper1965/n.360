import { describe, it, expect, beforeAll } from 'vitest';
import { env } from 'cloudflare:test';
import { applySchema, workerEnv } from './helpers/d1';
import { manutencaoDiaria } from '../src/manutencao';
import type { Bindings } from '../src/index';

/** Retenção: anexo de homologação cancelada ou vencida sem resposta há mais de 30 dias sai; o da respondida e o recente ficam. */
const P = 'rt-proj';
// A homologação nasce aberta (o gatilho só aceita anexo assim) e leva um anexo; o status final vem depois.
const homologacaoComAnexo = async (id: string, expira: string, atualizada: string) => {
  await env.DB.prepare(
    `INSERT INTO homologacoes (id, project_id, parte_id, token_hash, expira_em, perguntas_json, status, updated_at) VALUES (?, ?, 'rt-f', ?, datetime('now', ?), '[]', 'aberta', datetime('now', ?))`)
    .bind(id, P, `th-${id}`, expira, atualizada).run();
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
  // (id, vencimento, última alteração)
  await homologacaoComAnexo('rt-cancelada-velha', '+5 days', '-40 days');
  await homologacaoComAnexo('rt-cancelada-nova', '+5 days', '-2 days');
  await homologacaoComAnexo('rt-vencida-velha', '-40 days', '-60 days');
  await homologacaoComAnexo('rt-vencida-nova', '-3 days', '-10 days');
  await homologacaoComAnexo('rt-respondida', '-90 days', '-90 days');
  // fronteira de 30 dias (a carência é CARENCIA_ANEXO_HOMOLOGACAO_DIAS): 29 fica, 31 sai
  await homologacaoComAnexo('rt-cancelada-29', '+5 days', '-29 days');
  await homologacaoComAnexo('rt-cancelada-31', '+5 days', '-31 days');
  await homologacaoComAnexo('rt-vencida-29', '-29 days', '-60 days');
  await homologacaoComAnexo('rt-vencida-31', '-31 days', '-60 days');
  // venceu há muito, mas o prazo foi prorrogado: expira_em está no futuro
  await homologacaoComAnexo('rt-prorrogada', '+5 days', '-60 days');
  // enviada pelo fornecedor e cancelada depois, há mais de 30 dias: é evidência, fica (decisão do dono, 01/12/2026)
  await homologacaoComAnexo('rt-enviada-cancelada', '+5 days', '-60 days');
  await env.DB.batch([
    env.DB.prepare(`UPDATE homologacoes SET status = 'respondida', enviada_em = datetime('now', '-50 days') WHERE id = 'rt-enviada-cancelada'`),
    env.DB.prepare(`UPDATE homologacoes SET status = 'cancelada', updated_at = datetime('now', '-40 days') WHERE id = 'rt-enviada-cancelada'`),
    env.DB.prepare(`UPDATE homologacoes SET status = 'cancelada', updated_at = datetime('now', '-40 days') WHERE id = 'rt-cancelada-velha'`),
    env.DB.prepare(`UPDATE homologacoes SET status = 'cancelada', updated_at = datetime('now', '-2 days') WHERE id = 'rt-cancelada-nova'`),
    env.DB.prepare(`UPDATE homologacoes SET status = 'cancelada', updated_at = datetime('now', '-29 days') WHERE id = 'rt-cancelada-29'`),
    env.DB.prepare(`UPDATE homologacoes SET status = 'cancelada', updated_at = datetime('now', '-31 days') WHERE id = 'rt-cancelada-31'`),
    env.DB.prepare(`UPDATE homologacoes SET status = 'respondida', enviada_em = datetime('now', '-90 days') WHERE id = 'rt-respondida'`),
  ]);
});

describe('retenção dos anexos do questionário', () => {
  it('purga linha e objeto da cancelada e da vencida há mais de 30 dias; guarda o resto (inclusive o enviado e cancelado depois)', async () => {
    const r = await manutencaoDiaria(workerEnv() as unknown as Bindings);
    expect(r.retencao.homologacao_anexos).toBe(4);
    const restam = (await env.DB.prepare('SELECT homologacao_id FROM homologacao_anexos ORDER BY homologacao_id').all<{ homologacao_id: string }>()).results.map((l) => l.homologacao_id);
    expect(restam).toEqual(['rt-cancelada-29', 'rt-cancelada-nova', 'rt-enviada-cancelada', 'rt-prorrogada', 'rt-respondida', 'rt-vencida-29', 'rt-vencida-nova']);
    expect(await env.STORAGE.head(`homologacoes/${P}/rt-cancelada-velha/a`)).toBeNull();
    expect(await env.STORAGE.head(`homologacoes/${P}/rt-vencida-velha/a`)).toBeNull();
    expect(await env.STORAGE.head(`homologacoes/${P}/rt-cancelada-31/a`)).toBeNull();
    expect(await env.STORAGE.head(`homologacoes/${P}/rt-vencida-31/a`)).toBeNull();
    expect(await env.STORAGE.head(`homologacoes/${P}/rt-respondida/a`)).not.toBeNull();
    expect(await env.STORAGE.head(`homologacoes/${P}/rt-enviada-cancelada/a`)).not.toBeNull();
  });

  it('um objeto que falha vira uma entrada em falhas, os outros saem e a contagem é a dos apagados', async () => {
    await homologacaoComAnexo('rt-falha-a', '+5 days', '-60 days');
    await homologacaoComAnexo('rt-falha-b', '+5 days', '-60 days');
    await env.DB.batch([
      env.DB.prepare(`UPDATE homologacoes SET status = 'cancelada', updated_at = datetime('now', '-60 days') WHERE id IN ('rt-falha-a', 'rt-falha-b')`),
    ]);
    const e = workerEnv() as unknown as Bindings;
    const storage = new Proxy(e.STORAGE, {
      get: (t, k) => (k === 'delete' ? async (chave: string) => { if (chave.includes('rt-falha-a')) throw new Error('R2 fora'); return t.delete(chave); } : Reflect.get(t, k).bind?.(t) ?? Reflect.get(t, k)),
    });
    const r = await manutencaoDiaria({ ...e, STORAGE: storage } as Bindings);
    expect(r.retencao.homologacao_anexos).toBe(1);
    expect(r.falhas.filter((f) => f.includes('homologacao_anexos'))).toHaveLength(1);
    const restam = (await env.DB.prepare(`SELECT homologacao_id FROM homologacao_anexos WHERE homologacao_id LIKE 'rt-falha-%'`).all<{ homologacao_id: string }>()).results.map((l) => l.homologacao_id);
    expect(restam).toEqual(['rt-falha-a']);
  });
});
