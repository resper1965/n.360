// Etapa 5a (menu por papel e "onde estou"): itens como links, sino com aria-expanded, módulo na barra lateral, projeto e glossário.
// Preâmbulo de menu-privacy-conta.test.js: globals.js roda initApp() no import.
import { describe, it, expect, beforeAll, afterEach, vi } from 'vitest';

vi.mock('../src/api.js', () => ({ api: vi.fn(async () => []), API_BASE: 'http://api.test', cabecalhosAuth: () => ({}) }));

import { S } from '../src/state.js';
import { aplicarCasca, atualizarSeletorDeModulo, projetoDaEntrada, projetoPendente, telaPedida, pedidoDoHub } from '../src/produto.js';
import { nomeDoMenu } from '../src/rotulos.js';
import { initDelegation } from '../src/delegation.js';

const lido = (glob) => Object.values(glob)[0];
const html = lido(import.meta.glob('../login.html', { query: '?raw', import: 'default', eager: true }));
let corpo = html.match(/<body[^>]*>([\s\S]*)<\/body>/)[1];
for (let ant; ant !== corpo;) { ant = corpo; corpo = corpo.replace(/<script[\s\S]*?<\/script[^>]*>/gi, ''); }

beforeAll(async () => {
    vi.stubGlobal('MutationObserver', class { observe() {} disconnect() {} takeRecords() { return []; } });
    document.body.innerHTML = '<div id="login-overlay" class="hidden"></div>';
    await import('../src/globals.js');
    initDelegation();
});
afterEach(() => history.replaceState(null, '', '/'));

const ir = (caminho) => history.replaceState(null, '', caminho);
const el = (id) => document.getElementById(id);
const montar = (caminho, role, extra = {}) => {
    ir(caminho);
    document.body.innerHTML = corpo;
    aplicarCasca(caminho === '/privacy' ? 'privacy' : caminho === '/iso' ? 'iso' : 'n360');
    S.user = { id: 'u', role, ...extra };
    S.projects = [];
    S.todosProjetos = [];
    S.activeProject = null;
    window.updateHeaderUser();
};

describe('5a.2: menu como links e sino como botão', () => {
    it('todo item do menu é <a href>, sem role="link" nem tabindex; o logo leva ao Início', () => {
        expect(html).not.toContain('role="link"');
        document.body.innerHTML = corpo;
        const itens = [...document.querySelectorAll('.sidebar-nav')];
        expect(itens.length).toBeGreaterThan(60);
        for (const i of itens) { expect(i.tagName, i.id).toBe('A'); expect(i.getAttribute('href'), i.id).toMatch(/^(\/|\?tela=|\?ot=)/); }
        expect(el('nav-capa').getAttribute('href')).toBe('?tela=capa');
        expect(el('sidebar-logo-mark').getAttribute('href')).toBe('/');
        expect(el('sidebar-logo-mark').title).toBe('Início do n.360');
    });
    it('clique simples navega pela interface (sem recarregar); Ctrl abre em nova aba', () => {
        document.body.innerHTML = corpo;
        window.navigate = vi.fn();
        const simples = new MouseEvent('click', { bubbles: true, cancelable: true });
        el('nav-capa').dispatchEvent(simples);
        expect(simples.defaultPrevented).toBe(true);
        expect(window.navigate).toHaveBeenCalledWith('capa');
        window.navigate.mockClear();
        const ctrl = new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true });
        el('nav-capa').dispatchEvent(ctrl);
        expect(ctrl.defaultPrevented).toBe(false);
        expect(window.navigate).not.toHaveBeenCalled();
    });
    it('sino é <button> com aria-expanded; abre, fecha e Esc devolve o foco', () => {
        document.body.innerHTML = corpo;
        const sino = el('notif-badge');
        expect(sino.tagName).toBe('BUTTON');
        expect(sino.getAttribute('aria-expanded')).toBe('false');
        S.notifications = [];
        window.toggleNotifications();
        expect(sino.getAttribute('aria-expanded')).toBe('true');
        expect(el('notif-dropdown').classList.contains('open')).toBe(true);
        sino.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        expect(sino.getAttribute('aria-expanded')).toBe('false');
        expect(el('notif-dropdown').classList.contains('open')).toBe(false);
        expect(document.activeElement).toBe(sino);
    });
});

describe('5a.1: o menu só oferece o que o papel alcança', () => {
    it('módulo: item de projeto desabilitado, com a explicação, até haver projeto; o clique abre o seletor de projeto', () => {
        montar('/iso', 'consultor');
        window.updateActiveProjectWidget();
        for (const id of ['nav-seguranca-projeto', 'nav-audit-trail']) {
            expect(el(id).getAttribute('aria-disabled'), id).toBe('true');
            expect(el(id).title).toMatch(/Escolha um projeto/);
        }
        window.openActiveProjectModal = vi.fn();
        el('nav-audit-trail').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
        expect(window.openActiveProjectModal).toHaveBeenCalled();
        S.activeProject = { id: 'p1', modulos: ['iso'] };
        window.updateActiveProjectWidget();
        expect(el('nav-audit-trail').hasAttribute('aria-disabled')).toBe(false);
        expect(el('nav-audit-trail').hasAttribute('title')).toBe(false);
    });
    it('n.360: os dois itens ficam ativos; a tela pergunta qual projeto', () => {
        montar('/', 'consultor');
        window.updateActiveProjectWidget();
        expect(el('nav-audit-trail').hasAttribute('aria-disabled')).toBe(false);
    });
    it('com vários projetos e nenhum ativo, a tela de projeto não abre (nada de S.projects[0] em silêncio)', () => {
        montar('/privacy', 'consultor');
        S.projects = [{ id: 'a' }, { id: 'b' }];
        expect(projetoPendente('importacao', 'privacy')).toBe(true);
        expect(projetoPendente('meus-pedidos', 'privacy')).toBe(false);
        S.projects = [{ id: 'a' }];
        expect(projetoPendente('importacao', 'privacy')).toBe(false);
        S.projects = [{ id: 'a' }, { id: 'b' }];
        S.activeProject = S.projects[1];
        expect(projetoPendente('importacao', 'privacy')).toBe(false);
        S.activeProject = null;
        expect(projetoPendente('audit-trail', 'n360')).toBe(true);
        expect(projetoPendente('users', 'n360')).toBe(false);
        // n.360 com um projeto só: não há o que perguntar
        S.projects = [{ id: 'a' }];
        expect(projetoPendente('audit-trail', 'n360')).toBe(false);
        // cliente: um projeto só (client_project_id), nunca pergunta
        S.projects = [{ id: 'a' }, { id: 'b' }];
        S.user = { role: 'org_admin' };
        expect(projetoPendente('importacao', 'privacy')).toBe(false);
    });
    it('Dados de titular abre o catálogo do projeto: o item vale para todos os papéis', () => {
        for (const role of ['consultoria_admin', 'client', 'org_user']) {
            montar('/privacy', role);
            expect(el('nav-dados-titular').dataset.semItem, role).toBeUndefined();
        }
    });
    it('hrefs levam à tela certa em nova aba (n.ot, Consentimentos) e o hub aceita as telas de projeto', () => {
        document.body.innerHTML = corpo;
        expect(el('nav-ot-sites').getAttribute('href')).toBe('?ot=sites');
        expect(el('nav-ot-fornecedores').getAttribute('href')).toBe('?ot=fornecedores');
        expect(el('nav-consentimentos').getAttribute('href')).toBe('?tela=titular&aba=consentimentos');
        ir('/privacy?tela=titular&aba=consentimentos');
        S.user = { role: 'consultor' };
        expect(pedidoDoHub()).toMatchObject({ tela: 'titular', aba: 'consentimentos' });
        montar('/', 'consultor');
        S.activeProject = { id: 'p1', modulos: ['iso'] };
        window.updateActiveProjectWidget();
        ir('/?tela=audit-trail');
        expect(telaPedida()).toBe('audit-trail');
        ir('/?tela=seguranca-projeto');
        expect(telaPedida()).toBe('seguranca-projeto');
        // Ctrl no item, num módulo: o link é absoluto para o n.360 (a tela é do hub)
        expect(el('nav-audit-trail').getAttribute('href')).toBe('/?tela=audit-trail');
    });
});

describe('5a.3: módulo na barra lateral', () => {
    it('em toda tela de módulo, com os módulos da pessoa em qualquer projeto; some no n.360 e com um só', () => {
        montar('/privacy', 'platform_admin');
        S.projects = [{ id: 'a', modulos: ['privacy'] }, { id: 'b', modulos: ['iso', 'ot'] }];
        S.activeProject = S.projects[0];
        S.view = 'ropa'; // não só o Painel
        atualizarSeletorDeModulo();
        const nav = el('modulo-seletor');
        expect(nav.hidden).toBe(false);
        expect(nav.parentElement.id).toBe('sidebar');
        expect(nav.previousElementSibling.id).toBe('sidebar-project-selector-container');
        expect([...nav.querySelectorAll('a')].map((a) => [a.textContent, a.getAttribute('aria-current')])).toEqual([['n.iso', null], ['n.privacy', 'page'], ['n.ot', null]]);
        // o seletor de projeto é filtrado pelo módulo atual; o de módulo olha todos os projetos da pessoa
        S.todosProjetos = [{ id: 'a', modulos: ['privacy'] }, { id: 'b', modulos: ['ot'] }];
        S.projects = [S.projects[0]];
        atualizarSeletorDeModulo();
        expect([...nav.querySelectorAll('a')].map((a) => a.textContent)).toEqual(['n.privacy', 'n.ot']);
        expect(nav.querySelector('a[aria-current]').title).toBe('');
        expect(nav.querySelectorAll('a')[1].title).toMatch(/não tem o n\.ot/);
        S.todosProjetos = [];
        atualizarSeletorDeModulo();
        expect(nav.hidden).toBe(true);
        S.projects = [{ id: 'a', modulos: ['iso', 'privacy'] }];
        ir('/');
        atualizarSeletorDeModulo();
        expect(nav.hidden).toBe(true);
    });
});

describe('5a.4: projeto da entrada', () => {
    it('o ativo; o único da lista; com vários e nenhum ativo, null (a tela pergunta qual)', () => {
        const a = { id: 'a' }; const b = { id: 'b' };
        expect(projetoDaEntrada(b, [a, b])).toBe(b);
        expect(projetoDaEntrada(null, [a])).toBe(a);
        expect(projetoDaEntrada(null, [a, b])).toBeNull();
        expect(projetoDaEntrada(null, [])).toBeNull();
        expect(projetoDaEntrada(null, undefined)).toBeNull();
    });
    it('no Início do n.360 o seletor de projeto some; nas outras telas do hub, fica', () => {
        montar('/', 'consultor');
        S.projects = [{ id: 'a', modulos: ['iso'] }, { id: 'b', modulos: ['iso'] }];
        S.view = 'inicio';
        window.updateSidebarProjectSelector();
        expect(el('sidebar-project-selector-container').hidden).toBe(true);
        S.view = 'users';
        window.updateSidebarProjectSelector();
        expect(el('sidebar-project-selector-container').hidden).toBe(false);
    });
});

describe('5a.5: glossário do menu', () => {
    it('um nome por item, o do menu e o da tela', () => {
        expect(nomeDoMenu('nav-identidade', { org_tipo: 'direta' })).toBe('Identidade da organização');
        expect(nomeDoMenu('nav-identidade', { role: 'platform_admin' })).toBe('Identidade da consultoria');
        expect(nomeDoMenu('nav-users', { role: 'org_admin' })).toBe('Equipe');
        expect(nomeDoMenu('nav-users', { role: 'consultor' })).toBe('Usuários');
        expect(nomeDoMenu('nav-capa', {})).toBeNull();
        montar('/', 'org_admin');
        expect(el('nav-users').querySelector('.sidebar-nav-text').textContent).toBe('Equipe');
        montar('/', 'consultor');
        expect(el('nav-users').querySelector('.sidebar-nav-text').textContent).toBe('Usuários');
        expect(el('nav-modelos-fornecedor').querySelector('.sidebar-nav-text').textContent.length).toBeLessThanOrEqual(24);
        expect(el('nav-conectar-agente').querySelector('.sidebar-nav-text').textContent).toBe('Agentes');
    });
});
