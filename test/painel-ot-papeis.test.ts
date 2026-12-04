import { describe, it, expect, beforeAll } from 'vitest';
import { env } from 'cloudflare:test';
import app from '../src/index';
import { applySchema, seedTwoProjects, habilitarOt, concederModulos, designarConsultor, sessionFor, workerEnv } from './helpers/d1';

// Painel do n.ot por papel (spec 2026-11-19-paineis-do-n-ot, PR2): Gestor ARCiber com "O que fazer" só no ?modulo=ot (decisão 1);
// técnico só os sites dele (decisão 4, P0-4); leitor só a frase (decisão 3); sonda só para quem abre a rota de sonda. D1 real.
type H = Record<string, string>;
const chamar = (h: H, caminho: string) => app.fetch(new Request('http://localhost' + caminho, { headers: h }), workerEnv() as any);
const pedir = async (h: H, q: string) => { const r = await chamar(h, `/api/v1/projects/proj-a/painel${q}`); expect(r.status).toBe(200); return (await r.json()) as any; };
const ot = (h: H) => pedir(h, '?modulo=ot');
const n360 = (h: H) => pedir(h, '');
let gestor: H, tecnico: H, leitor: H, cons: H, plat: H;

beforeAll(async () => {
  await applySchema(); await seedTwoProjects(); await habilitarOt('proj-a');
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO users (id, email, password_hash, name, role, client_project_id) VALUES
      ('u-g', 'g@cliente.teste', 'x', 'Gestor', 'org_admin', 'proj-a'), ('u-t', 't@cliente.teste', 'x', 'Tecnico', 'org_user', 'proj-a'),
      ('u-l', 'l@cliente.teste', 'x', 'Leitor', 'client', 'proj-a'), ('u-p', 'p@ness.lat', 'x', 'Plataforma', 'platform_admin', NULL)`),
    env.DB.prepare(`INSERT INTO ot_sites (id, project_id, nome, fase) VALUES ('s1', 'proj-a', 'SE Norte Exemplo', 'em_operacao'), ('s2', 'proj-a', 'SE Sul Exemplo', 'em_levantamento')`),
    env.DB.prepare(`INSERT INTO ot_site_acessos (user_id, site_id, project_id, concedido_por) VALUES ('u-t', 's1', 'proj-a', 'x')`),
    env.DB.prepare(`INSERT INTO ot_desvios (id, project_id, site_id, tipo, chave_sensor, dados, primeira_vez, ultima_vez) VALUES
      ('d1', 'proj-a', 's1', 'fluxo', 'chave-sensor-1', '{}', '2026-11-01T00:00:00Z', '2026-11-02T00:00:00Z'),
      ('d2', 'proj-a', 's2', 'fluxo', 'chave-sensor-2', '{}', '2026-11-01T00:00:00Z', '2026-11-02T00:00:00Z')`),
    env.DB.prepare(`INSERT INTO ot_sensores (id, project_id, site_id, nome, faixa_origem, criado_por, created_at) VALUES ('sn1', 'proj-a', 's1', 'Sonda Norte', '10.0.0.0/8', 'u-g', '2026-11-01 00:00:00')`),
    env.DB.prepare(`INSERT INTO ot_ativos (id, project_id, site_id, nome, ip_cifrado) VALUES ('at1', 'proj-a', 's1', 'Ativo Secreto XYZ', 'ot1:segredo')`),
  ]);
  await concederModulos(['u-g', 'u-t', 'u-l', 'u-p'], ['iso', 'ot']);
  await designarConsultor('c@ness.lat', 'proj-a');
  const c = await env.DB.prepare(`SELECT id FROM users WHERE email = 'c@ness.lat'`).first<{ id: string }>();
  await concederModulos([c!.id], ['iso', 'ot']);
  gestor = await sessionFor({ id: 'u-g', email: 'g@cliente.teste', role: 'org_admin', client_project_id: 'proj-a' });
  tecnico = await sessionFor({ id: 'u-t', email: 't@cliente.teste', role: 'org_user', client_project_id: 'proj-a' });
  leitor = await sessionFor({ id: 'u-l', email: 'l@cliente.teste', role: 'client', client_project_id: 'proj-a' });
  plat = await sessionFor({ id: 'u-p', email: 'p@ness.lat', role: 'platform_admin' });
  cons = await sessionFor({ id: c!.id, email: 'c@ness.lat', role: 'consultor' });
});

describe('Etapa 2 (2.4): "Em dia" só sem desvio aberto e sem pendência', () => {
  it('papel que não vê desvios nem sondas não recebe "Em dia" com desvio aberto no projeto', async () => {
    for (const h of [tecnico, leitor, plat]) {
      const { saude } = (await ot(h)).modulos.ot;
      expect(saude.rotulo, JSON.stringify(saude)).not.toBe('Em dia');
      expect(saude.tom).not.toBe('ok');
    }
  });
  it('quem não vê as sondas lê que a saúde delas não é visível para o papel', async () => {
    const { saude } = (await ot(tecnico)).modulos.ot;
    expect(saude.apoio).toContain('não é visível para o seu papel');
  });
});

describe('?modulo=ot por papel', () => {
  it('Gestor ARCiber: "O que fazer" e Por site no ?modulo=ot; no Início do n.360 continua sem os dois (decisão 1)', async () => {
    const d = await ot(gestor);
    expect(d.visao).toBe('cliente');
    expect(d.modulos.ot.fazer.map((i: any) => i.texto)).toEqual(expect.arrayContaining(['1 sonda parada', '2 desvios abertos']));
    expect(d.modulos.ot.por_site.map((s: any) => s.nome)).toEqual(['SE Norte Exemplo', 'SE Sul Exemplo']);
    expect(d.modulos.ot.por_site[0]).toMatchObject({ id: 's1', fase: 'em_operacao', proximo: 'Tratar os desvios abertos', desvios_abertos: 1, sonda: 'parada' });
    const g = await n360(gestor);
    expect(Object.keys(g.modulos.ot).sort()).toEqual(['comecando', 'numeros', 'saude']);
  });
  it('consultor: o bloco da equipe; no Início do n.360 nenhum campo novo (oráculo do inventário)', async () => {
    const d = await ot(cons);
    expect(Object.keys(d.modulos.ot).sort()).toEqual(['comecando', 'conformidade', 'desvios', 'fazer', 'fornecedores', 'numeros', 'passos', 'por_site', 'riscos', 'saude', 'vencimentos']); // quadros do PR3 e do PR4 (painel-ot-quadros)
    const g = await n360(cons);
    expect(Object.keys(g.modulos.ot).sort()).toEqual(['cobertura', 'comecando', 'fazer', 'numeros', 'passos', 'riscos', 'saude', 'vencimentos']);
  });
  it('técnico: só os sites dele, sem "O que fazer" nem total do projeto (P0-4)', async () => {
    const d = await ot(tecnico);
    expect(Object.keys(d.modulos.ot).sort()).toEqual(['comecando', 'meu_trabalho', 'numeros', 'por_site', 'saude']);
    expect(d.modulos.ot.por_site.map((s: any) => s.id)).toEqual(['s1']);
    expect(d.modulos.ot.numeros).toEqual([['1 de 1', 'sites em operação'], ['1', 'desvios abertos']]);
    expect(d.programa.etapas.ot.total).toBe(1);
    expect('sonda' in d.modulos.ot.por_site[0]).toBe(false);
    expect(JSON.stringify(d)).not.toContain('SE Sul');
  });
  it('leitor (client): só a frase; nada de desvio, site, sonda ou "O que fazer" (decisão 3)', async () => {
    const d = await ot(leitor);
    expect(Object.keys(d.modulos.ot).sort()).toEqual(['comecando', 'conformidade', 'saude']);
    expect(Object.keys(d.modulos.ot.conformidade)).toEqual(['resumo']); // PR3: só o resumo da RO-CB em números
    expect(JSON.stringify(d.modulos.ot)).not.toMatch(/desvio|SE Norte|sonda/i);
  });
  it('leitor (client) no Início do n.360 (sem ?modulo): igual a hoje, frase e números', async () => {
    const g = await n360(leitor);
    expect(g.modulos.ot.numeros).toEqual([['1 de 2', 'sites em operação'], ['2', 'desvios abertos']]);
    expect(g.modulos.ot.fazer).toBeUndefined();
  });
  it('platform_admin não abre a rota de sonda: nem item, nem coluna', async () => {
    const d = await ot(plat);
    expect(d.modulos.ot.fazer.map((i: any) => i.texto).join(' ')).not.toContain('sonda');
    expect(d.modulos.ot.por_site.every((s: any) => !('sonda' in s))).toBe(true);
  });
  it('nenhuma resposta leva IP, MAC, nome de ativo, nome de sonda, faixa ou chave do sensor (P0-6)', async () => {
    for (const h of [gestor, tecnico, leitor, cons, plat]) {
      const corpo = JSON.stringify(await ot(h));
      expect(corpo).not.toMatch(/\b\d{1,3}(\.\d{1,3}){3}\b/);
      expect(corpo).not.toMatch(/([0-9a-f]{2}:){5}[0-9a-f]{2}/i);
      for (const x of ['Sonda Norte', 'Ativo Secreto XYZ', 'ot1:', 'chave-sensor']) expect(corpo, x).not.toContain(x);
    }
  });
});

// Fixture próprio: em proj-a um site está em levantamento, e a régua não chega a "Tratar". Aqui todos os sites estão em operação com
// desvio aberto. Exceção registrada (Task 3): a régua (programa.etapas.ot) do leitor cita a etapa "Tratar", como no Início do n.360.
describe('?modulo=ot: leitor com todos os sites em operação; admin direto Gestor ARCiber', () => {
  let leitorB: H, adminDireto: H;
  beforeAll(async () => {
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO organizations (id, name, slug, tipo) VALUES ('org_dir', 'Direta Exemplo', 'direta-exemplo', 'direta')`),
      env.DB.prepare(`INSERT INTO projects (id, client_name, standards, org_role, status, org_id) VALUES ('proj-d', 'Direta Exemplo', 'ISO 27001', 'controller', 'Active', 'org_dir')`),
      env.DB.prepare(`INSERT INTO users (id, email, password_hash, name, role, client_project_id, org_id) VALUES
        ('u-lb', 'lb@cliente.teste', 'x', 'Leitor B', 'client', 'proj-b', 'org_ness'), ('u-ad', 'ad@cliente.teste', 'x', 'Admin direto', 'consultoria_admin', NULL, 'org_dir')`),
      env.DB.prepare(`INSERT INTO project_governance (project_id, name, email, role_category, job_title) VALUES ('proj-d', 'Admin direto', 'ad@cliente.teste', 'tech', 'Gestor ARCiber')`),
    ]);
    await habilitarOt('proj-b', 'proj-d');
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO ot_sites (id, project_id, nome, fase) VALUES ('sb1', 'proj-b', 'SE Oeste Exemplo', 'em_operacao'), ('sd1', 'proj-d', 'SE Direta Exemplo', 'em_operacao')`),
      env.DB.prepare(`INSERT INTO ot_desvios (id, project_id, site_id, tipo, chave_sensor, dados, primeira_vez, ultima_vez) VALUES
        ('db1', 'proj-b', 'sb1', 'fluxo', 'chave-sensor-b', '{}', '2026-11-01T00:00:00Z', '2026-11-02T00:00:00Z'),
        ('dd1', 'proj-d', 'sd1', 'fluxo', 'chave-sensor-d', '{}', '2026-11-01T00:00:00Z', '2026-11-02T00:00:00Z')`),
    ]);
    // Revisão vencida: item só do Gestor (equipe também recebe "O que fazer"; este item prova o ramo Gestor ARCiber).
    const req = await env.DB.prepare('SELECT id FROM ot_requisitos LIMIT 1').first<{ id: string }>();
    await env.DB.prepare(`INSERT INTO ot_avaliacoes (id, project_id, requisito_id, situacao, proxima_revisao, atualizado_por) VALUES ('ad1', 'proj-d', ?, 'atende', '2026-01-01', 'u-ad')`).bind(req!.id).run();
    await concederModulos(['u-lb', 'u-ad'], ['iso', 'ot']);
    leitorB = await sessionFor({ id: 'u-lb', email: 'lb@cliente.teste', role: 'client', client_project_id: 'proj-b' });
    adminDireto = await sessionFor({ id: 'u-ad', email: 'ad@cliente.teste', role: 'consultoria_admin', org_id: 'org_dir' });
  });
  it('leitor (client): modulos.ot é só {saude, comecando, conformidade.resumo}, sem desvio, mesmo com todos os sites em operação e desvio aberto (decisão 3)', async () => {
    const r = await chamar(leitorB, '/api/v1/projects/proj-b/painel?modulo=ot');
    expect(r.status).toBe(200);
    const d = await r.json() as any;
    expect(Object.keys(d.modulos.ot).sort()).toEqual(['comecando', 'conformidade', 'saude']);
    expect(Object.keys(d.modulos.ot.conformidade)).toEqual(['resumo']); // PR3: só o resumo da RO-CB em números
    expect(JSON.stringify(d.modulos.ot)).not.toMatch(/desvio|SE Oeste|sonda/i);
    expect(JSON.stringify(d.programa.etapas.ot)).toMatch(/Tratar/); // o fixture chega à etapa Tratar (a exceção registrada)
  });
  it('admin direto designado Gestor ARCiber recebe "O que fazer" no ?modulo=ot (decisão 1)', async () => {
    const r = await chamar(adminDireto, '/api/v1/projects/proj-d/painel?modulo=ot');
    expect(r.status).toBe(200);
    const d = await r.json() as any;
    expect(Object.keys(d.modulos.ot).sort()).toEqual(['comecando', 'conformidade', 'desvios', 'fazer', 'fornecedores', 'numeros', 'passos', 'por_site', 'riscos', 'saude', 'vencimentos']); // quadros do PR3 e do PR4 (painel-ot-quadros)
    expect(d.modulos.ot.fazer.map((i: any) => i.texto)).toEqual(expect.arrayContaining(['1 desvio aberto', '1 requisito com revisão vencida']));
  });
});

// Spec 2026-11-26 §1 e §7 (PR1a): área e etapa por site; item de um só site leva o site e a aba; o leitor não recebe site na régua.
describe('?modulo=ot: área, etapa, site e aba (PR1a implantação e operação)', () => {
  beforeAll(async () => {
    await env.DB.prepare(`INSERT INTO ot_lotes (id, project_id, site_id, fonte, status, criado_por) VALUES ('l-1a', 'proj-a', 's2', 'manual', 'em_revisao', 'u-t')`).run();
  });
  it('por_site traz área e etapa; o item de um só site leva o site e a aba', async () => {
    const b = await ot(cons);
    expect(b.modulos.ot.por_site.find((s: any) => s.id === 's2')).toMatchObject({ area: 'implantacao', etapa: 3 });
    expect(b.modulos.ot.por_site.find((s: any) => s.id === 's1')).toMatchObject({ area: 'operacao', etapa: null });
    const lote = b.modulos.ot.fazer.find((i: { texto: string }) => /lote/.test(i.texto));
    expect(lote).toMatchObject({ tela: 'ot', aba: 'revisar', site: 's2' });
    expect(b.programa.etapas.ot.proximo).toMatchObject({ tela: 'ot', site: 's2' });
  });
  it('leitor (client): a régua não leva site, nem no n.360 nem no ?modulo=ot', async () => {
    for (const url of ['/api/v1/projects/proj-a/painel', '/api/v1/projects/proj-a/painel?modulo=ot']) {
      const r = await (await chamar(leitor, url)).json() as { programa: { etapas: { ot?: { proximo?: Record<string, unknown> } } } };
      expect(r.programa.etapas.ot?.proximo).toBeTruthy();
      expect(r.programa.etapas.ot?.proximo).not.toHaveProperty('site');
    }
  });
});

// Spec 2026-11-26 §7 (PR4): "Meu trabalho" do técnico e os itens do assessment saem do servidor (o Início do n.ot some).
describe('?modulo=ot: Meu trabalho e itens do assessment (PR4 implantação e operação)', () => {
  const texto = (b: { fazer: { texto: string }[] }) => b.fazer.map((i) => i.texto);
  beforeAll(async () => {
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO ot_levantamentos (id, project_id, site_id, tipo, realizado_em, criado_por) VALUES ('lev4', 'proj-a', 's1', 'visita', '2026-11-01', 'u-t'), ('lev4b', 'proj-a', 's2', 'visita', '2026-11-01', 'u-c')`),
      env.DB.prepare(`INSERT INTO ot_achados (id, project_id, levantamento_id, dados, evidencia, criado_por) VALUES
        ('ac4a', 'proj-a', 'lev4', '{}', 'x', 'u-t'), ('ac4b', 'proj-a', 'lev4', '{}', 'x', 'u-c'), ('ac4c', 'proj-a', 'lev4b', '{}', 'x', 'u-t')`),
      env.DB.prepare(`INSERT INTO ot_lotes (id, project_id, site_id, fonte, status, criado_por, decidido_em) VALUES
        ('lr1', 'proj-a', 's1', 'manual', 'rejeitado', 'u-t', datetime('now')), ('lr2', 'proj-a', 's1', 'manual', 'rejeitado', 'u-t', datetime('now', '-8 days')),
        ('lr3', 'proj-a', 's1', 'manual', 'rejeitado', 'u-c', datetime('now'))`),
    ]);
  });
  it('técnico: meu_trabalho tem o achado em rascunho DELE e o lote DELE recusado (7 dias), só dos sites dele', async () => {
    const b = (await ot(tecnico)).modulos.ot;
    expect(b.meu_trabalho.map((i: { texto: string }) => i.texto)).toEqual(['1 achado seu em rascunho', '1 lote seu recusado']);
    expect(b.meu_trabalho[0]).toMatchObject({ tela: 'ot', site: 's1', aba: 'revisar' });
    expect(b.fazer).toBeUndefined();
    expect(JSON.stringify(b)).not.toContain('SE Sul');
  });
  it('Gestor: itens do assessment para confirmar, sem os que ele mesmo avaliou', async () => {
    const reqs = (await env.DB.prepare(`SELECT id FROM ot_requisitos WHERE codigo NOT IN ('4.1.1', '4.1.2', '4.1.3', '4.2.1', '4.3.1', '5.1.1') LIMIT 2`).all()).results as { id: string }[];
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO ot_avaliacoes (id, project_id, requisito_id, situacao, atualizado_por) VALUES ('av4a', 'proj-a', ?, 'atende', 'u-g')`).bind(reqs[0].id),
      env.DB.prepare(`INSERT INTO ot_avaliacoes (id, project_id, requisito_id, situacao, atualizado_por) VALUES ('av4b', 'proj-a', ?, 'atende', 'u-outro')`).bind(reqs[1].id),
    ]);
    const t = texto((await ot(gestor)).modulos.ot);
    expect(t).toContain('1 item do assessment para confirmar');
    expect(t.join(' ')).not.toContain('sem preencher');
  });
  it('equipe: itens de política sem preencher (catálogo menos os avaliados)', async () => {
    const total = (await env.DB.prepare(`SELECT count(*) AS n FROM ot_requisitos WHERE framework = 'ONS-RO-CB.BR.01' AND codigo NOT IN ('4.1.1', '4.1.2', '4.1.3', '4.2.1', '4.3.1', '5.1.1')`).first<{ n: number }>())!.n;
    expect(total).toBeGreaterThan(2);
    expect(texto((await ot(cons)).modulos.ot)).toContain(`${total - 2} itens do assessment sem preencher`);
  });
  it('rascunhos e itens do assessment são do grupo plano: não entram na frase de saúde; o prazo do lote vai no contexto (dia de São Paulo + 7)', async () => {
    await env.DB.prepare(`UPDATE ot_lotes SET created_at = '2026-11-20 01:00:00' WHERE id = 'l-1a'`).run(); // 22h de 19/11 em São Paulo
    for (const h of [cons, gestor]) {
      const d = await ot(h);
      const r = d.modulos.ot.fazer.find((i: { texto: string }) => /achados? em rascunho/.test(i.texto));
      expect(r, 'rascunho').toMatchObject({ grupo: 'plano', texto: '3 achados em rascunho' });
      for (const i of d.modulos.ot.fazer.filter((x: { texto: string }) => /assessment/.test(x.texto))) expect(i.grupo).toBe('plano');
      expect(d.saude.frase + d.saude.apoio.split(';')[0]).not.toMatch(/rascunho|assessment/);
    }
    const lote = (await ot(cons)).modulos.ot.fazer.find((i: { texto: string }) => /lote/.test(i.texto));
    expect(lote).toMatchObject({ grupo: 'semana', contexto: 'Coleta enviada, esperando quem aprova: decidir até 26/11' });
  });
  it('nada disso no Início do n.360 (sem ?modulo) nem para o leitor', async () => {
    const g = await n360(tecnico);
    expect(g.modulos.ot).not.toHaveProperty('meu_trabalho');
    expect(JSON.stringify((await n360(cons)).modulos.ot.fazer)).not.toMatch(/assessment|rascunho/);
    expect(JSON.stringify((await ot(leitor)).modulos.ot)).not.toMatch(/meu_trabalho|rascunho|assessment/);
  });
});
