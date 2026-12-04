import { test, expect } from '@playwright/test';
import { servirShell } from './shell.js';

// Etapa 4 (n.iso e modal de decisão): Controles com busca e ordem natural, modal de decisão com as ações na primeira tela e o
// cabeçalho do modal numa linha, Levantamento sem corte a 375 px. API mockada; dados fictícios.

const USER = { id: 'u1', email: 'consultor@ness.io', name: 'A. Usuário', role: 'consultor', client_project_id: 'proj-e2e' };
const CONTROLES = ['A.5.10', 'A.8.2', 'A.5.2', 'A.5.1'].map((c, i) => ({ id: `c${i}`, project_id: 'proj-e2e', title: `${c} — Controle Exemplo ${c}`, status: 'Missing' }));
const PEDIDO = {
  id: 'pd1', tipo: 'risco', titulo: 'Aceite do risco: Servidor de arquivos', papel_exigido: 'ceo', status: 'aberto', hash: 'a'.repeat(64),
  criado_por: 'cons@ness.lat', criado_em: '2026-12-01T10:00:00Z', ref_id: 'r1',
  conteudo: { ameaca: 'Vazamento '.repeat(40), ativo: 'Servidor de arquivos', nivel: 'critical', estrategia: 'mitigate', plano: 'Plano de tratamento '.repeat(60) },
};

async function preparar(page) {
  await page.addInitScript((u) => {
    localStorage.setItem('niso_token', 'e2e-fake-token');
    localStorage.setItem('niso_user', JSON.stringify(u));
    localStorage.setItem('niso_activeProject', JSON.stringify({ id: 'proj-e2e', project_name: 'Projeto E2E' }));
  }, USER);
  await servirShell(page);
  await page.route('**/api/v1/**', async (route) => {
    const p = new URL(route.request().url()).pathname;
    // Fora da 8787 (a origem da API em localhost; o CI serve nela), a resposta precisa do CORS.
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type, x-requested-with', 'access-control-allow-methods': '*' };
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const json = (o, status = 200) => route.fulfill({ status, contentType: 'application/json', headers: cors, body: JSON.stringify(o) });
    if (p === '/api/v1/auth/me') return json({ user: USER });
    if (p === '/api/v1/projects') return json([{ id: 'proj-e2e', project_name: 'Projeto E2E', modulos: ['iso'] }]);
    if (p === '/api/v1/controls') return json(CONTROLES);
    if (p === '/api/v1/pedidos') return json({ pedidos: [{ ...PEDIDO, conteudo: undefined, meu_status: 'pendente' }] });
    if (p === '/api/v1/pedidos/pd1') return json({ pedido: PEDIDO, destinatario: { status: 'pendente' } });
    if (p === '/api/v1/assessments/a1') return json({ id: 'a1', client_name: 'Cliente Exemplo', status: 'draft' });
    if (p === '/api/v1/assessments/a1/answers') return json([]);
    return json(route.request().method() === 'GET' ? [] : { ok: true });
  });
  await page.goto('/iso');
  await page.waitForFunction(() => typeof window.navigate === 'function' && !!window.S);
  await page.waitForLoadState('networkidle');
}

test('Controles: ordem natural e busca por "A.8.2"', async ({ page }) => {
  await preparar(page);
  await page.evaluate(() => window.navigate('controls'));
  const codigos = page.locator('#controles-corpo tbody tr td:first-child');
  await expect(codigos).toHaveText(['A.5.1', 'A.5.2', 'A.5.10', 'A.8.2']);
  await page.locator('#controles-busca').fill('A.8.2');
  await expect(codigos).toHaveText(['A.8.2']);
});

for (const [rotulo, largura, altura] of [['1280', 1280, 800], ['375', 375, 667]]) {
  test(`modal de decisão a ${rotulo}: Aprovar na primeira tela, foco no resumo, título e Fechar na mesma linha`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: altura });
    await preparar(page);
    await page.evaluate(() => window.navigate('meus-pedidos'));
    await page.locator('[data-action="abrirPedido"]').first().click();
    await expect(page.locator('#pd-resumo')).toBeFocused();
    const aprovar = page.getByRole('button', { name: 'Aprovar', exact: true });
    await expect(aprovar).toBeVisible();
    const caixa = await aprovar.boundingBox();
    expect(caixa.y + caixa.height).toBeLessThanOrEqual(altura);
    // Critical e Mitigate saem em português
    await expect(page.locator('#modal-content')).toContainText('Crítico');
    await expect(page.locator('#modal-content')).toContainText('Mitigar');
    const titulo = await page.locator('.modal-cab-titulo').boundingBox();
    const fechar = await page.locator('.modal-fechar').boundingBox();
    expect(Math.abs((titulo.y + titulo.height / 2) - (fechar.y + fechar.height / 2))).toBeLessThan(30);
    await expect(page.locator('.modal-fechar')).toHaveCSS('min-height', '44px'); // a caixa medida acima ainda anima (escala 0,95)
  });
}

test('Levantamento a 375: formulário na largura toda, "Bloco N de M"', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await preparar(page);
  // A tela comercial depende do plano da organização: desenha-se a view direto no conteúdo.
  await page.evaluate(() => { window.S.currentBlock = 1; window.S.currentAssessmentId = 'a1'; window.renderAssessmentDetail(document.getElementById('content'), document.createElement('h1'), document.createElement('div')); });
  await expect(page.locator('.wizard-step.active')).toContainText(/Bloco 1 de \d+/);
  const conteudo = await page.locator('.wizard-content').boundingBox();
  expect(conteudo.width).toBeGreaterThan(300);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

for (const [rotulo, largura, altura] of [['1280', 1280, 800], ['375', 375, 667]]) {
  test(`rodapé fixo a ${rotulo}: nada fica sob ele ao rolar até o fim (decisão e Novo Risco)`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: altura });
    await preparar(page);
    const semSobreposicao = async () => {
      await page.locator('#modal-content').evaluate((n) => { n.scrollTop = n.scrollHeight; });
      const rodape = await page.locator('.modal-rodape').boundingBox();
      const ultimo = await page.locator('#modal-content .modal-rodape').evaluate((r) => { const p = r.previousElementSibling.getBoundingClientRect(); return p.bottom; });
      expect(ultimo).toBeLessThanOrEqual(rodape.y + 1);
      expect(rodape.y + rodape.height).toBeLessThanOrEqual(altura);
    };
    await page.evaluate(() => window.navigate('meus-pedidos'));
    await page.locator('[data-action="abrirPedido"]').first().click();
    await semSobreposicao();
    await page.evaluate(() => window.forceCloseModal());
    await page.evaluate(() => window.openNewRiskModal('proj-e2e'));
    await expect(page.getByRole('button', { name: 'Registrar Risco' })).toBeVisible();
    await semSobreposicao();
    // o título do modal-header some da vista e não reserva margem
    expect((await page.locator('.modal-header').first().boundingBox()).height).toBeLessThanOrEqual(1);
    // a 375, o primeiro campo começa logo abaixo do cabeçalho do modal, sem faixa vazia
    const topo = await page.locator('#modal-content').evaluate((c) => c.querySelector('label, input, select').getBoundingClientRect().top - c.getBoundingClientRect().top);
    expect(topo).toBeLessThan(24);
  });
}

for (const [rotulo, largura, altura] of [['1280', 1280, 800], ['375', 375, 667]]) {
  test(`Dados da empresa a ${rotulo}: o foco programático fica no título (#emp-titulo)`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: altura });
    await preparar(page);
    await page.evaluate(() => window.abrirDadosEmpresa('proj-e2e'));
    await expect(page.locator('#emp-titulo')).toBeFocused();
  });
}
