import { test, expect } from '@playwright/test';
import { servirShell, aguardarBoot } from './shell.js';

// Painel do n.privacy como administrador do cliente: sem encarregado, o primeiro passo é indicá-lo, e nada passa da largura
// da tela (1280 e 375 px). A API é dublada. Dados fictícios.
const USER = { id: 'u2', email: 'cliente@exemplo.io', name: 'A. Usuário', role: 'org_admin' };
const PID = 'proj-cliente';
const FAZER = [
  { grupo: 'atraso', quando: 'Venceu em 12/10', texto: '2 pedidos do titular atrasados', contexto: 'PT-1 (acesso)', acao: 'Responder os pedidos', tela: 'titular', aba: 'pedidos', modulo: 'privacy' },
  { grupo: 'semana', quando: 'Exigido', texto: 'Nenhum encarregado indicado (LGPD, art. 41)', contexto: 'A LGPD exige a indicação do encarregado', acao: 'Indicar o encarregado', tela: 'encarregado', modulo: 'privacy' },
];

for (const [nome, largura, altura] of [['1280', 1280, 800], ['375', 375, 800]]) {
  test(`orgadmin a ${nome} px: encarregado é o primeiro passo e o painel cabe na tela`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: altura });
    await servirShell(page);
    await page.route('**/api/v1/**', async (route) => {
      const p = new URL(route.request().url()).pathname.replace(`/api/v1/projects/${PID}`, '');
      const json = (o) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
      if (p === '/api/v1/auth/login') return json({ token: 'e2e-fake-token', user: USER });
      if (p === '/api/v1/auth/me') return json({ user: USER });
      if (p === '/api/v1/projects') return json([{ id: PID, client_name: 'Cliente Exemplo', project_name: 'Projeto Exemplo', modulos: ['privacy'] }]);
      if (p === '/painel') return json({ gerado_em: new Date().toISOString(), visao: 'equipe', modulos_pedidos: ['privacy'], empresa: { razao_social: 'Cliente Exemplo Logística S.A.' }, encarregados: [],
        programa: { estado: 'implantacao', desde: null, rotulo: 'Em implantação' }, saude: { tom: 'atraso', rotulo: 'Atrasado', frase: '2 pedidos do titular atrasados.', apoio: '' },
        modulos: { privacy: { saude: { tom: 'atraso', rotulo: 'Atrasado', frase: '2 pedidos atrasados.', apoio: '' }, numeros: [], comecando: false, fazer: FAZER, cobertura: [], vencimentos: [], riscos: [], passos: [] } } });
      return json(route.request().method() === 'GET' ? [] : { ok: true });
    });
    await page.goto('/privacy');
    await page.fill('#login-email', USER.email);
    await page.fill('#login-password', 'senha-e2e');
    await page.click('#login-submit');
    await aguardarBoot(page);
    await expect(page.locator('#pn-primeiro-passo')).toBeVisible();
    const primeiro = page.locator('#content .pn-grupo').first();
    await expect(primeiro).toContainText('Nenhum encarregado indicado');
    await expect(primeiro.getByRole('button', { name: /Indicar o encarregado/ })).toBeVisible();
    // nada além da largura da tela: nem a página, nem o painel
    const sobra = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth - window.innerWidth, pn: (document.querySelector('#content .pn')?.scrollWidth || 0) - (document.querySelector('#content')?.clientWidth || 0) }));
    expect(sobra.doc).toBeLessThanOrEqual(0);
    expect(sobra.pn).toBeLessThanOrEqual(1);
  });
}

// 3.2: "Registrar e abrir" cria o incidente com o mínimo (ciência de hoje) e abre a ficha com o formulário de classificação.
test('registrar incidente abre a ficha e, logo depois, o formulário de classificação', async ({ page }) => {
  await servirShell(page);
  const INC = { id: 'n1', protocolo: 'IN-2026-0001', titulo: 'Perda de notebook', ciencia_em: new Date().toISOString().slice(0, 10), status: 'aberto', risco_titular: null,
    prazo_anpd_em: null, prazo_titular_em: null, comunicacao_anpd_em: null, comunicacao_titular_em: null, situacao_anpd: 'sem_prazo', situacao_titular: 'sem_prazo', dados: [], areas: [] };
  await page.route('**/api/v1/**', async (route) => {
    const p = new URL(route.request().url()).pathname.replace(`/api/v1/projects/${PID}`, '');
    const m = route.request().method();
    const json = (o, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(o) });
    if (p === '/api/v1/auth/login') return json({ token: 'e2e-fake-token', user: USER });
    if (p === '/api/v1/auth/me') return json({ user: USER });
    if (p === '/api/v1/projects') return json([{ id: PID, client_name: 'Cliente Exemplo', project_name: 'Projeto Exemplo', modulos: ['privacy'] }]);
    if (p === '/incidentes' && m === 'POST') return json({ ok: true, id: 'n1', protocolo: INC.protocolo, prazo_anpd_em: null, prazo_titular_em: null }, 201);
    if (p === '/incidentes/n1') return json(INC);
    if (p === '/incidentes' || p === '/titular-pedidos') return json([]);
    return json(m === 'GET' ? [] : { ok: true });
  });
  await page.goto('/privacy');
  await page.fill('#login-email', USER.email);
  await page.fill('#login-password', 'senha-e2e');
  await page.click('#login-submit');
  await aguardarBoot(page);
  await page.locator('#nav-incidentes-privacy').click();
  await page.getByRole('button', { name: '+ Registrar incidente' }).click();
  await page.fill('#in-titulo', 'Perda de notebook');
  await page.getByRole('button', { name: 'Registrar e abrir' }).click();
  await expect(page.locator('#header-title')).toContainText('IN-2026-0001');
  await expect(page.getByRole('heading', { name: /editar registro/ })).toBeVisible();
});
