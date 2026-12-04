import { test, expect } from '@playwright/test';
import { servirShell } from './shell.js';

// Etapa 5a: o menu mostra a cada papel só o que a rota aceita (nenhum item leva a "Sem projeto ativo" nem a erro), o módulo está
// sempre à vista na barra lateral e o sino abre e fecha pelo teclado. A API é mockada; a sessão é semeada antes do boot.

const PROJETO = { id: 'proj-e2e', client_name: 'Cliente E2E', project_name: 'Projeto E2E', modulos: ['iso', 'privacy', 'ot'] };
const PAPEIS = [
  ['consultor', { role: 'consultor' }],
  ['gestor do cliente', { role: 'org_admin', client_project_id: 'proj-e2e' }],
  ['leitor', { role: 'client', client_project_id: 'proj-e2e' }],
];

async function preparar(page, extra, { projetos = [PROJETO], ativo = PROJETO, chamadas = [] } = {}) {
  const user = { id: 'u1', email: 'pessoa@exemplo.test', name: 'A. Usuário', modulos: ['iso', 'privacy', 'ot'], ...extra };
  await servirShell(page);
  await page.addInitScript(([u, p]) => {
    localStorage.setItem('niso_token', 'e2e-fake-token');
    localStorage.setItem('niso_user', JSON.stringify(u));
    if (p) localStorage.setItem('niso_activeProject', JSON.stringify(p));
  }, [user, ativo]);
  await page.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    const json = (o) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
    if (/^\/api\/v1\/projects\/[^/]+\//.test(path)) chamadas.push(`${route.request().method()} ${path}`);
    if (path === '/api/v1/auth/me') return json({ user });
    if (path === '/api/v1/projects' && route.request().method() === 'GET') return json(projetos);
    if (path.endsWith('/ot/permissoes')) return json({ editar: false, criar_lote: false, aprovar_lote: false, ver_sondas: false, gestor: false, leitor: true, tecnico: false, acao_corretiva: false, tela_inicial: 'painel' });
    return json(route.request().method() === 'GET' ? [] : { ok: true });
  });
}

// Os itens do menu que a pessoa vê (o grupo recolhido não conta: o item está lá, só fechado).
const itensVisiveis = (page) => page.evaluate(() => [...document.querySelectorAll('.sidebar-nav[id^="nav-"]')]
  .filter((n) => n.style.display !== 'none' && !n.hidden && !n.closest('[data-fora-do-produto="1"], [data-sem-item="1"], [hidden]') && n.dataset.foraDoProduto !== '1' && n.dataset.semItem !== '1')
  .map((n) => ({ id: n.id, href: n.getAttribute('href'), texto: n.textContent.trim() })));

for (const [nome, extra] of PAPEIS) {
  test(`${nome}: todo item do menu do n.privacy abre uma tela, sem beco`, async ({ page }) => {
    await preparar(page, extra);
    await page.goto('/privacy');
    await expect(page.locator('#sidebar-user-name')).toHaveText('A. Usuário');
    const itens = (await itensVisiveis(page)).filter((i) => i.href && i.href.startsWith('?tela='));
    expect(itens.length).toBeGreaterThan(3);
    for (const i of itens) {
      await page.goto(`/privacy${i.href}`);
      await expect(page.locator('#header-title'), i.texto).not.toHaveText('');
      await expect(page.locator('#content .empty-state h2, #content .empty-state h3').filter({ hasText: 'Sem projeto ativo' }), i.texto).toHaveCount(0);
      await expect(page.locator('#content'), i.texto).not.toHaveText(''); // o erro da API mockada é do mock; o beco é o vazio de projeto
    }
  });
}

test('módulo atual sempre à vista na barra lateral: do n.privacy chega ao n.ot por qualquer tela', async ({ page }) => {
  await preparar(page, { role: 'consultor' });
  await page.goto('/privacy?tela=ropa');
  const seletor = page.getByRole('navigation', { name: 'Módulo' });
  await expect(seletor.getByRole('link', { name: 'n.privacy' })).toHaveAttribute('aria-current', 'page');
  await expect(seletor.getByRole('link', { name: 'n.iso' })).toBeVisible();
  await seletor.getByRole('link', { name: 'n.ot' }).click();
  await expect(page).toHaveURL(/\/ot$/);
  await expect(page.getByRole('navigation', { name: 'Módulo' }).getByRole('link', { name: 'n.ot' })).toHaveAttribute('aria-current', 'page');
  // o logo leva ao Início do n.360
  await expect(page.locator('#sidebar-logo-mark')).toHaveAttribute('href', '/');
});

test('menu e sino operáveis por teclado', async ({ page }) => {
  await preparar(page, { role: 'consultor' });
  await page.goto('/privacy');
  await expect(page.locator('#sidebar-user-name')).toHaveText('A. Usuário');
  const sino = page.getByRole('button', { name: 'Notificações' });
  await sino.focus();
  await page.keyboard.press('Enter');
  await expect(sino).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#notif-dropdown')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sino).toHaveAttribute('aria-expanded', 'false');
  await expect(sino).toBeFocused();
  // item do menu é link: Enter abre a tela sem recarregar a página
  const item = page.locator('#nav-ropa');
  await item.evaluate((n) => n.closest('.sidebar-group')?.classList.add('expanded'));
  await item.focus();
  await page.keyboard.press('Enter');
  await expect(item).toHaveAttribute('aria-current', 'page');
});

test('375 px: a gaveta traz o módulo e os itens como links', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await preparar(page, { role: 'consultor' });
  await page.goto('/privacy');
  await page.locator('#abrir-menu').click();
  await expect(page.getByRole('navigation', { name: 'Módulo' })).toBeVisible();
  await expect.poll(async () => (await page.locator('#sidebar').boundingBox()).x).toBe(0); // a gaveta terminou de entrar
  await page.screenshot({ path: process.env.PW_SHOT ? `${process.env.PW_SHOT}-375.png` : 'test-results/menu-375.png' });
});

test('vários projetos e nenhum ativo: nenhuma tela lê nem grava em projeto não escolhido, nem por ?tela=', async ({ page }) => {
  const chamadas = [];
  const outro = { ...PROJETO, id: 'proj-2', client_name: 'Cliente Dois', project_name: 'Projeto Dois' };
  await preparar(page, { role: 'consultor' }, { projetos: [PROJETO, outro], ativo: null, chamadas });
  await page.goto('/privacy?tela=importacao');
  await expect(page.locator('#sidebar-user-name')).toHaveText('A. Usuário');
  await expect(page.locator('#tenant-name')).toHaveText('Nenhum projeto escolhido');
  await expect(page.locator('#content')).toContainText('Escolha qual abrir');
  for (const tela of ['partes', 'terceiros', 'titular', 'ropa', 'documentos']) {
    await page.goto(`/privacy?tela=${tela}`);
    await expect(page.locator('#content')).toContainText('Escolha qual abrir');
  }
  // o menu também: nenhuma chamada a /projects/<id>/... antes da escolha
  await page.locator('#nav-areas').dispatchEvent('click'); // grupo recolhido: o clique é o da delegação
  await expect(page.locator('#content')).toContainText('Escolha qual abrir');
  expect(chamadas).toEqual([]);
  // escolhido o projeto, a tela abre e só então há chamadas ao projeto
  await page.selectOption('#sidebar-project-select', 'proj-2');
  await expect(page.locator('#tenant-name')).toHaveText('Projeto Dois');
  await expect.poll(() => chamadas.length).toBeGreaterThan(0);
  expect(chamadas.every((c) => c.includes('/projects/proj-2/'))).toBe(true);
});

test('n.360: Segurança do projeto abre e pergunta qual projeto; Ctrl abre pelo ?tela=', async ({ page }) => {
  const chamadas = [];
  const outro = { ...PROJETO, id: 'proj-2' };
  await preparar(page, { role: 'consultor' }, { projetos: [PROJETO, outro], ativo: null, chamadas });
  await page.goto('/login.html?tela=seguranca-projeto');
  await expect(page.locator('#header-title')).toHaveText('Escolha um projeto');
  expect(chamadas).toEqual([]);
  await page.goto('/login.html?tela=audit-trail');
  await expect(page.locator('#header-title')).toHaveText('Escolha um projeto');
});

test('375 px: "Selecionar projeto" abre a gaveta com o seletor visível e focado', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  const outro = { ...PROJETO, id: 'proj-2', project_name: 'Projeto Dois' };
  await preparar(page, { role: 'consultor' }, { projetos: [PROJETO, outro], ativo: null });
  await page.goto('/privacy?tela=importacao');
  await page.getByRole('button', { name: 'Selecionar projeto' }).click();
  await expect(page.locator('#sidebar')).not.toHaveClass(/collapsed/);
  await expect(page.locator('#sidebar-project-select')).toBeFocused();
  await expect.poll(async () => (await page.locator('#sidebar-project-select').boundingBox()).x).toBeGreaterThanOrEqual(0);
  await page.screenshot({ path: 'test-results/selecionar-375.png' });
});

test('375 px: o item desabilitado (n.iso, sem projeto) mantém a gaveta aberta no seletor', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  const outro = { ...PROJETO, id: 'proj-2' };
  await preparar(page, { role: 'consultor' }, { projetos: [PROJETO, outro], ativo: null });
  await page.goto('/iso?tela=audit-trail');
  await expect(page.locator('#content')).toContainText('Escolha qual abrir');
  await page.locator('#abrir-menu').click();
  await page.locator('#nav-audit-trail').dispatchEvent('click'); // grupo Sistema recolhido: o clique é o da delegação
  await expect(page.locator('#sidebar')).not.toHaveClass(/collapsed/);
  await expect(page.locator('#sidebar-project-select')).toBeFocused();
});
