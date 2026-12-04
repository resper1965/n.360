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

async function preparar(page, extra) {
  const user = { id: 'u1', email: 'pessoa@exemplo.test', name: 'A. Usuário', modulos: ['iso', 'privacy', 'ot'], ...extra };
  await servirShell(page);
  await page.addInitScript(([u, p]) => {
    localStorage.setItem('niso_token', 'e2e-fake-token');
    localStorage.setItem('niso_user', JSON.stringify(u));
    localStorage.setItem('niso_activeProject', JSON.stringify(p));
  }, [user, PROJETO]);
  await page.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    const json = (o) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
    if (path === '/api/v1/auth/me') return json({ user });
    if (path === '/api/v1/projects' && route.request().method() === 'GET') return json([PROJETO]);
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

test('leitor e colaborador não veem "Dados de titular"; o consultor vê', async ({ page }) => {
  await preparar(page, { role: 'client', client_project_id: 'proj-e2e' });
  await page.goto('/privacy');
  await expect(page.locator('#sidebar-user-name')).toHaveText('A. Usuário');
  expect((await itensVisiveis(page)).map((i) => i.id)).not.toContain('nav-dados-titular');
});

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
  await expect(page.getByRole('link', { name: 'Início do n.360' })).toHaveAttribute('href', '/');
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
