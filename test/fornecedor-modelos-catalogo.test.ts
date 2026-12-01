import { describe, it, expect, beforeAll } from 'vitest';
import { env } from 'cloudflare:test';
import { applySchema } from './helpers/d1';
import { PERGUNTAS_PADRAO, lerModelos, perguntasPadraoDoTipo, semearModelos, atualizarPerguntaModelo } from '../src/services/fornecedor-modelos';
import { sha256Hex } from '../src/helpers';

/** Semeio da versão 2 do catálogo: organização nova, organização que já tinha as 12 perguntas, e a idempotência. */
const NOVA = 'org_cat_nova';
const ANTIGA = 'org_cat_antiga';
const h24 = async (s: string) => (await sha256Hex(s)).slice(0, 24);
const ativas = async (org: string, tipo: string) => (await lerModelos(env.DB, org)).find((m) => m.tipo === tipo)!.perguntas.filter((p) => p.ativa);

beforeAll(async () => {
  await applySchema();
  await env.DB.prepare(`INSERT INTO organizations (id, name, slug) VALUES (?1, 'Nova', ?1), (?2, 'Antiga', ?2)`).bind(NOVA, ANTIGA).run();
  // a organização antiga como a produção de hoje: modelos na versão 1 com as 12 perguntas padrão ativas (os mesmos ids do semeio antigo)
  const stmts = [];
  for (const tipo of ['critico', 'medio', 'pequeno']) {
    const mid = `fm-${await h24(`${ANTIGA}:fornecedor-modelo:${tipo}`)}`;
    stmts.push(env.DB.prepare(`INSERT INTO fornecedor_modelos (id, org_id, tipo, prazo_meses, origem) VALUES (?, ?, ?, 12, 'padrao')`).bind(mid, ANTIGA, tipo));
    for (const [i, p] of PERGUNTAS_PADRAO.entries()) {
      stmts.push(env.DB.prepare(`INSERT INTO fornecedor_modelo_perguntas (id, modelo_id, tema, texto, ordem, origem) VALUES (?, ?, ?, ?, ?, 'padrao')`)
        .bind(`fp-${await h24(`${ANTIGA}:${tipo}:${i + 1}`)}`, mid, p.tema, p.texto, (i + 1) * 10));
    }
  }
  await env.DB.batch(stmts);
});

describe('catálogo versão 2', () => {
  it('organização nova: 82, 144 e 170 perguntas ativas; as nove repetidas nem nascem', async () => {
    const n = async (t: string) => (await ativas(NOVA, t)).length;
    expect([await n('pequeno'), await n('medio'), await n('critico')]).toEqual([82, 144, 170]);
    const total = await env.DB.prepare(`SELECT count(*) AS n FROM fornecedor_modelo_perguntas p JOIN fornecedor_modelos m ON m.id = p.modelo_id WHERE m.org_id = ? AND m.tipo = 'critico'`).bind(NOVA).first<number>('n');
    expect(total).toBe(170);
  });

  it('a ordem é a do catálogo, com as três mantidas no fim; a filha aponta para a mãe do mesmo modelo', async () => {
    const critico = await ativas(NOVA, 'critico');
    expect(critico.map((p) => p.texto)).toEqual(perguntasPadraoDoTipo('critico').map((p) => p.texto));
    expect(critico.slice(-3).map((p) => p.tema)).toEqual(['Certificações', 'Contrato e DPA', 'Transferência internacional']);
    const ids = new Set(critico.map((p) => p.id));
    const filhas = critico.filter((p) => p.depende_de);
    expect(filhas).toHaveLength(68);
    expect(filhas.every((p) => ids.has(p.depende_de!))).toBe(true);
    expect(critico.find((p) => p.texto.startsWith('Se não, explique'))).toMatchObject({ forma: 'texto', abre_com: 'negativa' });
    // no pequeno, toda filha tem a mãe no próprio modelo
    const pequeno = await ativas(NOVA, 'pequeno');
    const idsPequeno = new Set(pequeno.map((p) => p.id));
    expect(pequeno.filter((p) => p.depende_de).every((p) => idsPequeno.has(p.depende_de!))).toBe(true);
  });

  it('organização antiga: ganha o catálogo, as nove repetidas ficam inativas (não apagadas) e as três mantidas seguem ativas, no fim', async () => {
    const medio = await ativas(ANTIGA, 'medio');
    expect(medio).toHaveLength(144);
    expect(medio.slice(-3).map((p) => p.tema)).toEqual(['Certificações', 'Contrato e DPA', 'Transferência internacional']);
    const inativas = await env.DB.prepare(`SELECT count(*) AS n FROM fornecedor_modelo_perguntas p JOIN fornecedor_modelos m ON m.id = p.modelo_id
      WHERE m.org_id = ? AND m.tipo = 'medio' AND p.ativa = 0`).bind(ANTIGA).first<number>('n');
    expect(inativas).toBe(9);
    const versao = await env.DB.prepare(`SELECT min(catalogo_versao) AS v FROM fornecedor_modelos WHERE org_id = ? AND tipo <> 'grande_provedor'`).bind(ANTIGA).first<number>('v');
    expect(versao).toBe(2);
  });

  it('roda uma vez: a repetida que a consultoria religou não é desativada de novo, e nada duplica', async () => {
    const repetida = `fp-${await h24(`${ANTIGA}:medio:1`)}`;
    expect(await atualizarPerguntaModelo(env.DB, ANTIGA, repetida, 'adm@cat.lat', { ativa: true })).toEqual({ ok: true });
    await semearModelos(env.DB, ANTIGA);
    await semearModelos(env.DB, ANTIGA);
    expect(await ativas(ANTIGA, 'medio')).toHaveLength(145);
    const total = await env.DB.prepare(`SELECT count(*) AS n FROM fornecedor_modelo_perguntas p JOIN fornecedor_modelos m ON m.id = p.modelo_id WHERE m.org_id = ? AND m.tipo = 'medio'`).bind(ANTIGA).first<number>('n');
    expect(total).toBe(144 + 9);
  });

  it('repetida que a consultoria já tinha editado (origem consultoria) não é desativada', async () => {
    const OUTRA = 'org_cat_editada';
    await env.DB.prepare(`INSERT INTO organizations (id, name, slug) VALUES (?1, 'Editada', ?1)`).bind(OUTRA).run();
    const mid = `fm-${await h24(`${OUTRA}:fornecedor-modelo:medio`)}`;
    const editada = `fp-${await h24(`${OUTRA}:medio:1`)}`;
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO fornecedor_modelos (id, org_id, tipo, prazo_meses, origem) VALUES (?, ?, 'medio', 24, 'consultoria')`).bind(mid, OUTRA),
      env.DB.prepare(`INSERT INTO fornecedor_modelo_perguntas (id, modelo_id, tema, texto, ordem, origem) VALUES (?, ?, 'Segurança', 'Texto da consultoria', 10, 'consultoria')`).bind(editada, mid),
    ]);
    const medio = await ativas(OUTRA, 'medio');
    expect(medio.some((p) => p.id === editada)).toBe(true);
  });

  it('o roteiro do grande provedor não muda', async () => {
    const roteiro = (await lerModelos(env.DB, NOVA)).find((m) => m.tipo === 'grande_provedor')!;
    expect(roteiro.perguntas).toHaveLength(5);
    expect(roteiro.perguntas.every((p) => p.forma === 'escolha' && !p.depende_de)).toBe(true);
  });
});
