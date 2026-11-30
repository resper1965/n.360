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
