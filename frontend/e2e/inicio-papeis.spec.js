import { test, expect } from '@playwright/test';
import { servirShell } from './shell.js';

// Etapa 5b: aterrissagem e Início por papel, a 1280 e a 375 px. A API é mockada; a sessão é semeada antes do boot.
// PW_SHOTS=<pasta> grava as capturas para conferência visual.

const PROJETO = (id, nome, modulos) => ({ id, client_name: nome, project_name: nome, modulos });
const CARTEIRA = (projetos) => ({ projetos: projetos.map((p, i) => ({ id: p.id, nome: p.client_name, modulos: p.modulos, tom: i === 0 ? 'atraso' : 'ok',
  situacao: i === 0 ? '1 prazo legal vencido' : 'Em dia', urgente: i === 0 ? 'Pedido PT-9 vencido' : 'Nenhum prazo', modulo_urgente: p.modulos[0], ultimo_movimento: null })) });
const TODOS = ['iso', 'privacy', 'ot'];

async function preparar(page, extra, { projetos, ativo = null, ultimo = null, chamadas = [] }) {
  const user = { id: 'u1', email: 'pessoa@exemplo.test', name: 'A. Usuário', modulos: TODOS, ...extra };
  await servirShell(page);
  await page.addInitScript(([u, a, m]) => {
    localStorage.setItem('niso_token', 'e2e-fake-token');
    localStorage.setItem('niso_user', JSON.stringify(u));
    if (a) localStorage.setItem('niso_activeProject', JSON.stringify(a));
    if (m) localStorage.setItem('niso_ultimoModulo', m);
  }, [user, ativo, ultimo]);
  await page.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    const json = (o) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
    chamadas.push(path);
    if (path === '/api/v1/auth/me') return json({ user });
    if (path === '/api/v1/projects') return json(projetos);
    if (path === '/api/v1/carteira') return json(CARTEIRA(projetos));
    if (path === '/api/v1/pedidos') return json({ pedidos: [] });
    if (path.endsWith('/ot/permissoes')) return json({ editar: false, criar_lote: false, aprovar_lote: false, ver_sondas: false, gestor: false, leitor: true, tecnico: false, acao_corretiva: false, tela_inicial: 'painel' });
    if (/\/painel$/.test(path)) return json({ visao: 'cliente', empresa: {}, decisoes: [], modulos: Object.fromEntries(['iso', 'privacy'].map((m) => [m, {
      saude: { tom: 'atraso', rotulo: 'Atrasado', frase: '2 pedidos do titular atrasados.' }, numeros: [['2', 'pedidos atrasados'], ['1 de 3', 'atividades aprovadas']],
      fazer: [{ grupo: 'atraso', quando: 'há 3 dias', texto: 'Responder o pedido PT-3', acao: 'Abrir o pedido', tela: 'titular', modulo: m }], cobertura: [], vencimentos: [], riscos: [], passos: [] }])) });
    return json(route.request().method() === 'GET' ? [] : { ok: true });
  });
}

const captura = async (page, nome) => { if (process.env.PW_SHOTS) await page.screenshot({ path: `${process.env.PW_SHOTS}/${nome}.png`, fullPage: true }); };

for (const [largura, altura] of [[1280, 800], [375, 800]]) {
  test.describe(`${largura} px`, () => {
    test.use({ viewport: { width: largura, height: altura } });

    test('consultor com vários projetos e sem lembrado: Início com a definição e o filtro "Só atrasados"', async ({ page }) => {
      const projetos = [PROJETO('p1', 'Cliente Um', TODOS), PROJETO('p2', 'Cliente Dois', ['iso', 'privacy'])];
      await preparar(page, { role: 'consultor' }, { projetos });
      await page.goto('/login.html');
      await expect(page.locator('#content')).toContainText('Cada projeto é o programa de um cliente');
      await expect(page.getByLabel('Mostrar')).toBeVisible();
      await page.getByLabel('Mostrar').selectOption('atraso');
      await expect(page.locator('#ini-projetos-corpo')).toContainText('Cliente Um');
      await expect(page.locator('#ini-projetos-corpo')).not.toContainText('Cliente Dois');
      await captura(page, `inicio-consultor-${largura}`);
    });

    test('consultor com último módulo e projeto: volta a eles; o logo leva ao Início e fica nele', async ({ page }) => {
      const projetos = [PROJETO('p1', 'Cliente Um', TODOS), PROJETO('p2', 'Cliente Dois', ['iso', 'privacy'])];
      await preparar(page, { role: 'consultor' }, { projetos, ativo: projetos[0], ultimo: 'privacy' });
      await page.goto('/login.html');
      await expect(page).toHaveURL(/\/privacy$/);
      await page.goto('/login.html');
      await expect(page).toHaveURL(/login\.html$/);
      await expect(page.locator('#content')).toContainText('Cada projeto é o programa de um cliente');
    });

    test('técnico (1 projeto, n.ot): direto ao n.ot, sem pedir controles nem estatísticas', async ({ page }) => {
      const chamadas = [];
      const projetos = [PROJETO('p1', 'Cliente Um', ['ot'])];
      await preparar(page, { role: 'org_user', client_project_id: 'p1', modulos: ['ot'] }, { projetos, chamadas });
      await page.goto('/login.html');
      await expect(page).toHaveURL(/\/ot(\?|$)/);
      await expect(page).toHaveTitle('n.ot | ness. ARCiber');
      await page.waitForTimeout(500);
      expect(chamadas).not.toContain('/api/v1/controls');
      expect(chamadas).not.toContain('/api/v1/dashboard/stats');
      await captura(page, `tecnico-ot-${largura}`);
    });

    test('leitor com 1 projeto e 2 módulos: Início, sem texto sobreposto na linha do módulo', async ({ page }) => {
      const projetos = [PROJETO('p1', 'Cliente Um', ['iso', 'privacy'])];
      await preparar(page, { role: 'client', client_project_id: 'p1', modulos: ['iso', 'privacy'] }, { projetos });
      await page.goto('/login.html');
      await expect(page.locator('#header-title')).toHaveText('Início');
      await expect(page.locator('.pn-m').first()).toBeVisible();
      await captura(page, `inicio-leitor-${largura}`);
    });

    test('dirigente de organização direta sem projeto: trilho de um passo, sem texto de funil', async ({ page }) => {
      await preparar(page, { role: 'consultoria_admin', org_tipo: 'direta', modulos: ['iso', 'privacy'] }, { projetos: [] });
      await page.goto('/login.html');
      await expect(page.locator('#content h2')).toHaveText('Bem-vindo, A.');
      await expect(page.locator('#content')).toContainText('Crie o primeiro projeto');
      await expect(page.locator('#content')).not.toContainText(/funil|proposta/);
      await page.getByRole('button', { name: 'Novo projeto' }).click();
      await captura(page, `inicio-dirigente-${largura}`);
    });

    test('comercial: cai no funil do n.iso', async ({ page }) => {
      await preparar(page, { role: 'comercial', comercial_ativo: true }, { projetos: [] });
      await page.goto('/login.html');
      await expect(page).toHaveURL(/\/iso$/);
      await captura(page, `comercial-${largura}`);
    });

    test('stakeholder: Aprovações', async ({ page }) => {
      await preparar(page, { role: 'stakeholder' }, { projetos: [] });
      await page.goto('/login.html');
      await expect(page.locator('#header-title')).toContainText('Aprova');
    });
  });
}

test('primeiro quadro: a marca e o título do módulo antes do bundle', async ({ page }) => {
  await servirShell(page);
  await page.route('**/src/main.js', (r) => r.abort());
  await page.route('**/assets/*.js', (r) => r.abort());
  await page.goto('/ot');
  await expect(page).toHaveTitle('n.ot | ness. ARCiber');
  await expect(page.locator('.entry-title')).toContainText('ARCiber');
});

for (const saida of ['voltar', 'ir ao Início']) {
  test(`sair do módulo com o /auth/me ainda em voo não derruba a sessão (${saida})`, async ({ page }) => {
    const projetos = [PROJETO('p1', 'Cliente Um', ['privacy'])];
    await preparar(page, { role: 'client', client_project_id: 'p1', modulos: ['privacy'] }, { projetos });
    await page.route('**/api/v1/auth/me', async (route) => { await new Promise((r) => setTimeout(r, 1500)); await route.fallback(); });
    await page.goto('/marca.js'); // ponto de volta na mesma origem
    await page.goto('/login.html?x=1');
    await expect(page).toHaveURL(/\/privacy$/);
    if (saida === 'voltar') await page.goBack(); else await page.goto('/login.html?y=1');
    await page.waitForTimeout(2000);
    expect(await page.evaluate(() => localStorage.getItem('niso_token'))).toBe('e2e-fake-token');
  });
}

test('401 real no boot ainda encerra a sessão', async ({ page }) => {
  await servirShell(page);
  await page.addInitScript(() => { localStorage.setItem('niso_token', 'velho'); localStorage.setItem('niso_user', JSON.stringify({ id: 'u1', role: 'consultor', email: 'a@b.c' })); });
  await page.route('**/api/v1/**', (route) => route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ error: 'Sessão inválida' }) }));
  await page.goto('/login.html');
  await expect(page.locator('#login-overlay')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('niso_token'))).toBeNull();
});

test('rede cai no boot: aviso com "Tentar de novo", token preservado; voltando a rede, entra', async ({ page }) => {
  const projetos = [PROJETO('p1', 'Cliente Um', ['iso', 'privacy'])];
  await preparar(page, { role: 'client', client_project_id: 'p1', modulos: ['iso', 'privacy'] }, { projetos });
  let fora = true;
  await page.route('**/api/v1/auth/me', (route) => (fora ? route.abort('connectionfailed') : route.fallback()));
  await page.goto('/login.html');
  await expect(page.locator('#login-error')).toHaveText('Sem conexão. Tente de novo.');
  await expect(page.getByRole('button', { name: 'Tentar de novo' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('niso_token'))).toBe('e2e-fake-token');
  await captura(page, 'sem-conexao');
  fora = false;
  await page.getByRole('button', { name: 'Tentar de novo' }).click();
  await expect(page.locator('#header-title')).toHaveText('Início');
});
