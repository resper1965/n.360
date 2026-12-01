import { describe, it, expect, beforeAll } from 'vitest';
import { env } from 'cloudflare:test';
import { applySchema } from './helpers/d1';

/** Migration 0123: condição e forma na pergunta, e os anexos do questionário com os gatilhos. */
const P = 'e123-proj';
const colunas = async (t: string) => (await env.DB.prepare(`PRAGMA table_info(${t})`).all<{ name: string }>()).results.map((c) => c.name);
const anexo = (id: string, homologacao: string) => env.DB.prepare(
  `INSERT INTO homologacao_anexos (id, project_id, homologacao_id, pergunta_id, file_name, r2_key, file_hash, file_type, file_size)
   VALUES (?, ?, ?, 'q1', 'a.pdf', ?, 'h', 'pdf', 10)`).bind(id, P, homologacao, `k/${id}`).run();

beforeAll(async () => {
  await applySchema();
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO projects (id, client_name, standards, org_role, status, org_id) VALUES (?, 'Cliente', 'LGPD', 'Controller', 'Active', 'org_ness')`).bind(P),
    env.DB.prepare(`INSERT INTO partes (id, project_id, tipo, nome, terceiro_tipo) VALUES ('e123-f', ?, 'organizacao', 'Fornecedor', 'medio')`).bind(P),
    env.DB.prepare(`INSERT INTO homologacoes (id, project_id, parte_id, token_hash, expira_em, perguntas_json) VALUES
      ('e123-aberta', ?1, 'e123-f', 't1', datetime('now', '+5 days'), '[]'), ('e123-enviada', ?1, 'e123-f', 't2', datetime('now', '+5 days'), '[]'),
      ('e123-cancelada', ?1, 'e123-f', 't3', datetime('now', '+5 days'), '[]')`).bind(P),
  ]);
});

describe('migration 0123', () => {
  it('as perguntas têm forma, depende_de e abre_com; o modelo tem catalogo_versao', async () => {
    for (const t of ['fornecedor_modelo_perguntas', 'homologacao_perguntas']) {
      expect(await colunas(t)).toEqual(expect.arrayContaining(['forma', 'depende_de', 'abre_com']));
    }
    expect(await colunas('fornecedor_modelos')).toContain('catalogo_versao');
  });

  it('forma e abre_com só aceitam os valores da lista', async () => {
    const ins = (forma: string, abre: string | null) => env.DB.prepare(
      `INSERT INTO homologacao_perguntas (id, project_id, tema, texto, forma, abre_com) VALUES (?, ?, 'T', 'X', ?, ?)`).bind(`e123-${forma}-${abre}`, P, forma, abre).run();
    await expect(ins('planilha', null)).rejects.toThrow();
    await expect(ins('escolha', 'talvez')).rejects.toThrow();
    await ins('documento', 'negativa');
  });

  it('anexo só entra em homologação aberta e nunca é alterado', async () => {
    await anexo('e123-a1', 'e123-aberta');
    await env.DB.prepare(`UPDATE homologacoes SET status = 'respondida', enviada_em = CURRENT_TIMESTAMP WHERE id = 'e123-enviada'`).run();
    await expect(anexo('e123-a2', 'e123-enviada')).rejects.toThrow(/anexo/);
    await expect(env.DB.prepare(`UPDATE homologacao_anexos SET file_name = 'b.pdf' WHERE id = 'e123-a1'`).run()).rejects.toThrow(/anexo/);
  });

  it('anexo de questionário enviado não se apaga; de aberto ou cancelado, sim', async () => {
    await anexo('e123-a3', 'e123-aberta');
    await anexo('e123-a4', 'e123-cancelada');
    await env.DB.prepare(`UPDATE homologacoes SET status = 'cancelada' WHERE id = 'e123-cancelada'`).run();
    await env.DB.prepare(`DELETE FROM homologacao_anexos WHERE id IN ('e123-a3', 'e123-a4')`).run();
    await env.DB.prepare(`UPDATE homologacoes SET status = 'respondida', enviada_em = CURRENT_TIMESTAMP WHERE id = 'e123-aberta'`).run();
    await expect(env.DB.prepare(`DELETE FROM homologacao_anexos WHERE id = 'e123-a1'`).run()).rejects.toThrow(/anexo/);
    // enviado e cancelado depois: continua evidência
    await env.DB.prepare(`UPDATE homologacoes SET status = 'cancelada' WHERE id = 'e123-aberta'`).run();
    await expect(env.DB.prepare(`DELETE FROM homologacao_anexos WHERE id = 'e123-a1'`).run()).rejects.toThrow(/anexo/);
  });
});
