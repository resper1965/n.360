import { describe, it, expect, beforeAll } from 'vitest';
import { env } from 'cloudflare:test';
import { applySchema } from './helpers/d1';
import { PERGUNTAS_PADRAO, CATALOGO_VERSAO, lerModelos, perguntasPadraoDoTipo, semearModelos, atualizarPerguntaModelo } from '../src/services/fornecedor-modelos';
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
    expect(versao).toBe(CATALOGO_VERSAO);
    // no editor, as nove desativadas vêm depois de tudo, não intercaladas com o catálogo
    const todas = (await lerModelos(env.DB, ANTIGA)).find((m) => m.tipo === 'medio')!.perguntas;
    expect(todas.slice(-9).every((p) => !p.ativa)).toBe(true);
    expect(todas.slice(0, -9).every((p) => p.ativa)).toBe(true);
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

  it('da versão 2 para a 3: só a ordem das repetidas desativadas muda; a religada fica ativa e no lugar', async () => {
    const V2 = 'org_cat_v2';
    const mid = `fm-${await h24(`${V2}:fornecedor-modelo:pequeno`)}`;
    const antiga = (i: number) => h24(`${V2}:pequeno:${i + 1}`).then((h) => `fp-${h}`);
    // a produção depois do PR da fatia 3: modelo na versão 2 com as 12 antigas, as nove repetidas desativadas na ordem antiga
    // (10, 20...) e o catálogo já semeado; a consultoria religou a primeira
    const stmts = [
      env.DB.prepare(`INSERT INTO organizations (id, name, slug) VALUES (?1, 'V2', ?1)`).bind(V2),
      env.DB.prepare(`INSERT INTO fornecedor_modelos (id, org_id, tipo, prazo_meses, origem) VALUES (?, ?, 'pequeno', 36, 'padrao')`).bind(mid, V2),
    ];
    for (const [i, p] of PERGUNTAS_PADRAO.entries()) {
      stmts.push(env.DB.prepare(`INSERT INTO fornecedor_modelo_perguntas (id, modelo_id, tema, texto, ordem, origem) VALUES (?, ?, ?, ?, ?, 'padrao')`)
        .bind(await antiga(i), mid, p.tema, p.texto, (i + 1) * 10));
    }
    await env.DB.batch(stmts);
    await semearModelos(env.DB, V2);
    const repetidas = await Promise.all([0, 1, 2, 5, 6, 7, 9, 10, 11].map(antiga));
    await env.DB.batch([
      ...repetidas.map((id, k) => env.DB.prepare('UPDATE fornecedor_modelo_perguntas SET ordem = ? WHERE id = ?').bind((k + 1) * 10, id)),
      env.DB.prepare('UPDATE fornecedor_modelo_perguntas SET ativa = 1 WHERE id = ?').bind(repetidas[0]),
      // pergunta que a consultoria criou depois da versão 2, na faixa fixa onde as repetidas iriam (840 = a 2ª delas na conta antiga)
      env.DB.prepare(`INSERT INTO fornecedor_modelo_perguntas (id, modelo_id, tema, texto, ordem, origem) VALUES ('fp-cat-propria', ?, 'T', 'Pergunta da consultoria', 840, 'consultoria')`).bind(mid),
      env.DB.prepare('UPDATE fornecedor_modelos SET catalogo_versao = 2 WHERE id = ?').bind(mid),
    ]);
    await semearModelos(env.DB, V2);
    const todas = (await lerModelos(env.DB, V2)).find((m) => m.tipo === 'pequeno')!.perguntas;
    expect(todas.filter((p) => p.ativa)).toHaveLength(84);
    expect(todas.slice(-8).every((p) => !p.ativa)).toBe(true);
    expect(todas[todas.length - 9].id).toBe('fp-cat-propria');
    expect(todas.find((p) => p.id === repetidas[0])).toMatchObject({ ativa: 1, ordem: 10 });
    const versao = await env.DB.prepare('SELECT catalogo_versao FROM fornecedor_modelos WHERE id = ?').bind(mid).first<number>('catalogo_versao');
    expect(versao).toBe(CATALOGO_VERSAO);
  });

  it('o roteiro do grande provedor não muda', async () => {
    const roteiro = (await lerModelos(env.DB, NOVA)).find((m) => m.tipo === 'grande_provedor')!;
    expect(roteiro.perguntas).toHaveLength(5);
    expect(roteiro.perguntas.every((p) => p.forma === 'escolha' && !p.depende_de)).toBe(true);
  });
});
