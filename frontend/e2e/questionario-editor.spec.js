import { test, expect } from '@playwright/test';
import { servirShell } from './shell.js';

// Modelos de fornecedor (spec 2026-12-02): filtrar, editar pela janela, mover e ver como o fornecedor. API mockada com estado; dados fictícios.
const USER = { id: 'u1', email: 'admin@ness.io', name: 'Admin', role: 'consultoria_admin' };

async function mockApi(page) {
  await servirShell(page);
  const perguntas = [
    { id: 'm', tema: 'Nuvem', texto: 'Usa nuvem?', ordem: 10, ativa: 1, origem: 'padrao', forma: 'escolha', depende_de: null, abre_com: null },
    { id: 'f', tema: 'Nuvem', texto: 'Tem contrato de nuvem?', ordem: 20, ativa: 1, origem: 'padrao', forma: 'escolha', depende_de: 'm', abre_com: 'positiva' },
    { id: 'z', tema: 'Seguro', texto: 'Tem seguro?', ordem: 30, ativa: 1, origem: 'padrao', forma: 'escolha', depende_de: null, abre_com: null },
  ];
  const modelo = (tipo) => ({ tipo, prazo_meses: 12, origem: 'padrao', a_validar: true, perguntas: tipo === 'critico' ? perguntas : [] });
  await page.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    const method = route.request().method();
    const json = (o, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(o) });
    if (path === '/api/v1/auth/login') return json({ token: 'e2e-fake-token', user: USER });
    if (path === '/api/v1/auth/me') return json({ user: USER });
    if (path === '/api/v1/fornecedor-modelos' && method === 'GET') return json({ pode_editar: true, modelos: ['critico', 'medio', 'pequeno', 'grande_provedor'].map(modelo) });
    if (path === '/api/v1/fornecedor-modelos/critico/previa') return json({ perguntas: perguntas.filter((p) => p.ativa) });
    const editar = path.match(/^\/api\/v1\/fornecedor-modelos\/critico\/perguntas\/([^/]+)$/);
    if (editar && method === 'PUT') { const body = route.request().postDataJSON(); Object.assign(perguntas.find((p) => p.id === editar[1]), body, ['tema', 'texto', 'forma', 'depende_de', 'abre_com'].some((k) => k in body) ? { origem: 'consultoria' } : {}); return json({ ok: true }); }
    const mover = path.match(/^\/api\/v1\/fornecedor-modelos\/critico\/perguntas\/([^/]+)\/mover$/);
    if (mover) {
      const { depois_de } = route.request().postDataJSON();
      const p = perguntas.splice(perguntas.findIndex((x) => x.id === mover[1]), 1)[0];
      perguntas.splice(depois_de ? perguntas.findIndex((x) => x.id === depois_de) + 1 : 0, 0, p);
      return json({ ok: true });
    }
    return json(method === 'GET' ? [] : { ok: true });
  });
}

test('filtrar, editar pela janela, mover e ver como o fornecedor', async ({ page }) => {
  await mockApi(page);
  await page.goto('/login.html?tela=modelos-fornecedor');
  await page.fill('#login-email', USER.email);
  await page.fill('#login-password', 'senha-e2e');
  await page.click('#login-submit');
  await expect(page.locator('#header-title')).toHaveText('Modelos de avaliação de fornecedor');

  await page.selectOption('#mf-lista-f-tema', 'Seguro');
  await expect(page.locator('#mf-lista-corpo tbody tr')).toHaveCount(1);
  await page.selectOption('#mf-lista-f-tema', '');

  await page.locator('#mf-lista-corpo tr', { hasText: 'Tem seguro?' }).getByRole('button', { name: /Editar/ }).click();
  await page.fill('#qe-texto', 'Tem seguro de responsabilidade?');
  await page.selectOption('#qe-depois', '');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.locator('#mf-lista-corpo tbody tr').first()).toContainText('Tem seguro de responsabilidade?');

  await page.click('#mf-previa');
  await expect(page.locator('[data-previa="f"]')).toBeHidden();
  await page.locator('[data-previa="m"] input[value="sim"]').check();
  await expect(page.locator('[data-previa="f"]')).toBeVisible();
});
