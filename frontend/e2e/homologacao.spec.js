import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

// Questionário do fornecedor (fatia 2): pergunta condicionada com anexo. Página pública, sem sessão; a API é mockada.
// O servidor do Playwright (http.server) não serve /homologacao sem extensão: entrega o HTML do build nesse caminho.
const TOKEN = 'token-e2e-secreto';
const PERGUNTAS = [
  { id: 'm', tema: 'Segurança', texto: 'Há política de segurança?', forma: 'escolha' },
  { id: 'f', tema: 'Segurança', texto: 'Anexe a política.', forma: 'documento', depende_de: 'm', abre_com: 'positiva' },
  { id: 't', tema: 'Segurança', texto: 'Descreva o responsável.', forma: 'texto' },
];

test('fornecedor: filha de documento abre com a mãe, anexa o PDF e envia', async ({ page }) => {
  const html = fs.readFileSync(path.join(import.meta.dirname, '../dist/homologacao.html'), 'utf8');
  await page.route('**/homologacao', (r) => (r.request().resourceType() === 'document'
    ? r.fulfill({ status: 200, contentType: 'text/html', body: html }) : r.fallback()));
  const urls = [];
  let anexar = null;
  let enviado = null;
  page.on('request', (r) => urls.push(r.url()));
  await page.route('**/api/v1/public/homologacao/*', async (route) => {
    const req = route.request();
    const fim = new URL(req.url()).pathname.split('/').pop();
    const json = (o, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(o) });
    if (fim === 'ver') return json({ cliente: 'Cliente E2E', fornecedor: 'Fornecedor E2E', expira_em: '2030-01-01 00:00:00', perguntas: PERGUNTAS, respostas: {}, anexos: {}, respondidas: 0, total: 2, percentual: 0 });
    if (fim === 'anexar') {
      anexar = { tipo: req.headers()['content-type'], corpo: req.postDataBuffer().toString('latin1') };
      return json({ ok: true, id: 'a1', file_name: 'politica.pdf', file_size: 8 }, 201);
    }
    if (fim === 'enviar') {
      enviado = JSON.parse(req.postData());
      return json({ ok: true, respondidas: 3, total: 3, percentual: 100 });
    }
    return json({ ok: true, respondidas: 3, total: 3, percentual: 100 });
  });

  await page.goto(`/homologacao#${TOKEN}`);
  const filha = page.locator('fieldset[data-pergunta="f"]');
  await expect(page.locator('fieldset[data-pergunta="m"]')).toBeVisible();
  await expect(filha).toBeHidden();

  await page.locator('fieldset[data-pergunta="m"]').getByLabel('Sim', { exact: true }).check();
  await expect(filha).toBeVisible();

  await filha.locator('input[type="file"]').setInputFiles({ name: 'politica.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') });
  await expect(filha.locator('.hq-anexos')).toContainText('politica.pdf');
  await expect(page.locator('#hq-msg')).toHaveText('Arquivo anexado.');

  await page.locator('fieldset[data-pergunta="t"] textarea').fill('Fulana, diretora de segurança.');
  await page.getByRole('button', { name: 'Enviar respostas' }).click();
  await page.getByRole('button', { name: 'Enviar agora' }).click();
  await expect(page.locator('#hq-estado-titulo')).toHaveText('Respostas enviadas');

  expect(anexar.tipo).toMatch(/^multipart\/form-data; boundary=/);
  expect(anexar.corpo).toContain('name="token"');
  expect(anexar.corpo).toMatch(/name="pergunta_id"\r\n\r\nf\r\n/);
  expect(anexar.corpo).toContain('%PDF-1.4');
  expect(enviado.respostas.m).toMatchObject({ resposta: 'sim' });
  expect(enviado.respostas.t).toMatchObject({ justificativa: 'Fulana, diretora de segurança.' });
  expect(urls.filter((u) => u.includes(TOKEN))).toEqual([]);
});
