import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

// Páginas públicas da Etapa 6 em navegador real, a 1280 e a 375 px: aceite da proposta em dois passos e canal do titular.
// A API é mockada. O http.server não serve /proposta nem /solicitacao sem extensão: entrega o HTML do build nesse caminho.
const dist = (f) => fs.readFileSync(path.join(import.meta.dirname, '../dist', f), 'utf8');
const DOC = '<!doctype html><html><body><div class="run"><span>Consultoria Exemplo</span></div><h1>Documento</h1></body></html>';
const TAMANHOS = [[1280, 800], [375, 700]];

for (const [w, h] of TAMANHOS) {
  test(`proposta a ${w}px: resumo antes de confirmar, comprovante e documento à vista depois`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.route('**/proposta', (r) => (r.request().resourceType() === 'document' ? r.fulfill({ status: 200, contentType: 'text/html', body: dist('proposta.html') }) : r.fallback()));
    let aceitou = null;
    await page.route('**/api/v1/public/propostas/*', async (route) => {
      const fim = new URL(route.request().url()).pathname.split('/').pop();
      const json = (o) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
      if (fim === 'ver') return json({ estado: 'visualizada', html: DOC, numero: 'EX-2026-001', revisao: 1, validaAte: '2030-01-01', valorProjeto: 90000, mensalidade: 0 });
      if (fim === 'aceitar') { aceitou = JSON.parse(route.request().postData()); return json({ ok: true, aceitaEm: '2026-12-04T15:30:00.000Z' }); }
      return json({ ok: true });
    });
    await page.goto('/proposta#token-e2e-secreto');
    await page.getByRole('button', { name: 'Aceitar', exact: true }).click();
    await page.getByLabel('Nome completo').fill('A. Usuário');
    await page.getByLabel('Cargo').fill('Diretora');
    await page.getByLabel('E-mail').fill('usuario@cliente.test');
    await page.getByLabel('Tenho poderes para contratar em nome da empresa.').check();
    await page.getByRole('button', { name: 'Revisar o aceite' }).click();
    await expect(page.locator('#pp-resumo-lista')).toContainText('EX-2026-001 rev. 1');
    await expect(page.locator('#pp-resumo-lista')).toContainText('90.000,00');
    expect(aceitou).toBeNull();
    const confirmar = page.getByRole('button', { name: 'Confirmar o aceite' });
    expect((await confirmar.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await confirmar.click();
    await expect(page.locator('#pp-aceita-titulo')).toContainText('Proposta aceita em 04/12/2026 por A. Usuário');
    await expect(page.locator('#pp-doc')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Baixar cópia' })).toBeVisible();
    expect(aceitou).toMatchObject({ nome: 'A. Usuário', poderes: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });

  test(`solicitação do titular a ${w}px: mostra controlador e encarregado; link inválido é barrado ao abrir`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.route('**/solicitacao', (r) => (r.request().resourceType() === 'document' ? r.fulfill({ status: 200, contentType: 'text/html', body: dist('solicitacao.html') }) : r.fallback()));
    await page.route('**/api/v1/public/titular-pedidos/portal', (route) => {
      const bom = JSON.parse(route.request().postData()).token === 'token-valido-e2e';
      return route.fulfill({ status: bom ? 200 : 404, contentType: 'application/json', body: JSON.stringify(bom
        ? { controlador: 'Cliente Exemplo Ltda.', encarregado: { nome: 'A. Usuário', email: 'encarregado@cliente.test' }, prazoPrevisto: '2026-12-19' }
        : { error: 'Link inválido ou indisponível' }) });
    });
    await page.goto('/solicitacao#token-valido-e2e');
    await expect(page.locator('#sl-quem')).toContainText('Cliente Exemplo Ltda.');
    await expect(page.locator('#sl-quem')).toContainText('19/12/2026');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.evaluate(() => sessionStorage.clear());
    await page.goto('about:blank'); // só o hash mudaria: sem recarregar a página
    await page.goto('/solicitacao#token-invalido-e2e');
    await expect(page.locator('#sl-estado-titulo')).toHaveText('Link inválido ou indisponível');
    await expect(page.locator('#sl-form')).toBeHidden();
  });
}
