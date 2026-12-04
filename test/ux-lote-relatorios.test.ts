import { describe, it, expect, beforeAll } from 'vitest';
import { env } from 'cloudflare:test';
import { prepararProjeto, chamar, novaAtividade, aprovarTratamentoDeTeste, P, type Sessoes } from './helpers/ropa-abas';

/** Relatórios RoPA e RIPD (PUB-REL-01/02/03). Dados fictícios. */
describe('relatórios do servidor: RoPA e RIPD', () => {
  let s: Sessoes;
  beforeAll(async () => { s = await prepararProjeto(); });

  it('RoPA: viewport, selo em português e data de assinatura em dd/mm/aaaa (Brasília)', async () => {
    const id = await novaAtividade(s.consultor);
    await env.DB.prepare(`UPDATE ropa_records SET status = 'Active', ciso_approved_by = 'ana@exemplo.test', ciso_approved_at = '2026-10-11 02:30:00' WHERE id = ?`).bind(id).run();
    const html = await (await chamar(s.consultor, 'GET', `/api/v1/projects/${P}/ropa/report`)).text();
    expect(html).toContain('<meta name="viewport" content="width=device-width, initial-scale=1">');
    expect(html).toContain('>Ativo</span>');
    expect(html).not.toContain('>Active</span>');
    expect(html).toContain('em 10/10/2026'); // 02:30 UTC ainda é dia 10 em Brasília
  });

  it('RoPA: data só-dia não muda de dia; assinatura sem data diz "data não registrada"', async () => {
    const id = await novaAtividade(s.consultor);
    await env.DB.prepare(`UPDATE ropa_records SET ciso_approved_by = 'ana@exemplo.test', ciso_approved_at = '2026-10-11', ceo_approved_by = 'dir@exemplo.test', ceo_approved_at = NULL WHERE id = ?`).bind(id).run();
    const html = await (await chamar(s.consultor, 'GET', `/api/v1/projects/${P}/ropa/report`)).text();
    expect(html).toContain('ana@exemplo.test em 11/10/2026');
    expect(html).toContain('dir@exemplo.test em data não registrada');
  });

  it('RIPD: viewport, risco residual em português e data de aprovação em pt-BR', async () => {
    await env.DB.prepare(`INSERT INTO dpia_assessments (id, project_id, system_name, residual_risk_level, status, dpo_approved_by, dpo_approved_at) VALUES ('d-ux', ?, 'CRM', 'Medium', 'Approved', 'dpo@exemplo.test', '2026-10-11 15:00:00')`).bind(P).run();
    const html = await (await chamar(s.consultor, 'GET', `/api/v1/projects/${P}/dpia/d-ux/report`)).text();
    expect(html).toContain('<meta name="viewport" content="width=device-width, initial-scale=1">');
    expect(html).toContain('>Médio<');
    expect(html).not.toContain('>Medium<');
    expect(html).toContain('em 11/10/2026');
  });

  it('RIPD: rótulo de risco residual fora do mapa sai como veio (sem normalizar caixa nem traduzir)', async () => {
    await env.DB.prepare(`INSERT INTO dpia_assessments (id, project_id, system_name, residual_risk_level, status) VALUES ('d-ux2', ?, 'ERP', 'Very High', 'Draft')`).bind(P).run();
    const html = await (await chamar(s.consultor, 'GET', `/api/v1/projects/${P}/dpia/d-ux2/report`)).text();
    expect(html).toContain('>Very High<');
    expect(html).not.toContain('>Very high<');
  });

  it('RoPA e RIPD: "Gerado em… por…" e selo de rascunho enquanto falta assinatura (D-27)', async () => {
    const id = await novaAtividade(s.consultor);
    await env.DB.prepare(`UPDATE ropa_records SET ciso_approved_by = 'ana@exemplo.test', ceo_approved_by = NULL WHERE id = ?`).bind(id).run();
    const ropa = await (await chamar(s.consultor, 'GET', `/api/v1/projects/${P}/ropa/report`)).text();
    expect(ropa).toMatch(/Gerado em \d{2}\/\d{2}\/\d{4} às \d{2}:\d{2} \(Brasília\) por /);
    expect(ropa).toContain('Rascunho: ');
    expect(ropa).toContain('com assinatura pendente');
    await env.DB.prepare(`INSERT INTO dpia_assessments (id, project_id, system_name, status) VALUES ('d-ux3', ?, 'Portal', 'Draft')`).bind(P).run();
    const ripd = await (await chamar(s.consultor, 'GET', `/api/v1/projects/${P}/dpia/d-ux3/report`)).text();
    expect(ripd).toMatch(/Gerado em \d{2}\/\d{2}\/\d{4} às \d{2}:\d{2}/);
    expect(ripd).toContain('Rascunho: aprovação do DPO pendente');
    await env.DB.prepare(`INSERT INTO dpia_assessments (id, project_id, system_name, status, dpo_approved_by, dpo_approved_at) VALUES ('d-ux4', ?, 'Portal 2', 'Approved', 'dpo@exemplo.test', '2026-10-11')`).bind(P).run();
    expect(await (await chamar(s.consultor, 'GET', `/api/v1/projects/${P}/dpia/d-ux4/report`)).text()).not.toContain('Rascunho: ');
  });

  it('RoPA: aprovações por pedido (CISO e CEO) valem como assinatura: a atividade não conta no selo de rascunho', async () => {
    const rid = await aprovarTratamentoDeTeste(env.DB, P);
    const ped = (await env.DB.prepare('SELECT * FROM pedidos WHERE id = ?').bind(`${P}-p`).first<any>())!;
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO pedidos (id, org_id, project_id, tipo, ref_id, titulo, conteudo_json, hash, papel_exigido, status, criado_por) VALUES (?, 'org_ness', ?, 'tratamento', ?, 'Tratamento: exemplo', ?, ?, 'ceo', 'aprovado', 'cons@ness.lat')`)
        .bind(`${P}-p2`, P, rid, ped.conteudo_json, ped.hash),
      env.DB.prepare(`INSERT INTO pedido_destinatarios (id, pedido_id, email, nome, status, decidido_em) VALUES (?, ?, 'dir@cliente.exemplo', 'Diretoria exemplo', 'aprovado', datetime('now'))`).bind(`${P}-d2`, `${P}-p2`),
    ]);
    const html = await (await chamar(s.consultor, 'GET', `/api/v1/projects/${P}/ropa/report`)).text();
    const cartao = html.split('<div class="ropa-card">').find((c) => c.includes('Atividade aprovada exemplo'))!;
    expect(cartao).toContain('Assinado por Encarregado exemplo');
    expect(cartao).toContain('Assinado por Diretoria exemplo');
    expect(cartao).not.toContain('Aguardando');
    const pendentes = html.split('<div class="ropa-card">').slice(1).filter((c) => c.includes('Aguardando')).length;
    expect(html).toContain(`${pendentes} ${pendentes === 1 ? 'atividade' : 'atividades'} com assinatura pendente`);
  });
});
