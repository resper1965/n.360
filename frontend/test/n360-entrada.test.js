// Entrada no n.360 (initApp): quem só tem um módulo vai direto a ele; quem tem os dois vê o início; sem módulo nenhum, a
// tela sem acesso. Domínio antigo redireciona antes de tudo. api() e router dublados; irPara dublado (jsdom não navega).
import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';

const { apiMock } = vi.hoisted(() => ({ apiMock: vi.fn() }));
vi.mock('../src/api.js', () => ({ api: apiMock, API_BASE: 'http://api.test' }));
vi.mock('../src/router.js', () => ({ navigate: vi.fn(), render: vi.fn() }));
vi.mock('../src/produto.js', async (original) => {
    const real = await original();
    return { ...real, irPara: vi.fn(), destinoLegado: vi.fn(async () => null) };
});

import { S } from '../src/state.js';
import { navigate } from '../src/router.js';
import { irPara, destinoLegado, esquecerAterrissagem } from '../src/produto.js';

const montar = () => { document.body.innerHTML = '<div id="login-overlay"></div><h1 id="header-title"></h1><div id="content"></div>'; };

beforeAll(async () => {
    vi.stubGlobal('MutationObserver', class { observe() {} disconnect() {} takeRecords() { return []; } });
    montar();
    await import('../src/globals.js');
});

let projetos;
let papel;
beforeEach(() => {
    vi.useFakeTimers();
    montar();
    navigate.mockClear();
    irPara.mockClear();
    destinoLegado.mockImplementation(async () => null);
    papel = { role: 'consultor' };
    S.token = 'tok';
    S.user = null;
    S.activeProject = null;
    localStorage.removeItem('niso_activeProject');
    localStorage.removeItem('niso_ultimoModulo');
    sessionStorage.clear();
    esquecerAterrissagem();
    S.projects = [];
    projetos = [];
    apiMock.mockReset();
    apiMock.mockImplementation(async (metodo, url) => {
        if (url === '/api/v1/auth/me') return { user: { id: 'u1', email: 'a@b.c', ...papel } };
        if (url === '/api/v1/legal/pending') return { pendentes: [], bloqueia: false, avisa: false };
        if (url === '/api/v1/projects') return projetos;
        return [];
    });
});
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); history.replaceState(null, '', '/'); });

describe('initApp no n.360: o Início, sem escolher projeto (Etapa 5b: 1 projeto com 1 módulo vai ao módulo, uma vez por aba)', () => {
    it.each([
        ['só com n.iso', [{ id: 'p1', modulos: ['iso'] }, { id: 'p2' }]],
        ['com os dois', [{ id: 'p1', modulos: ['iso'] }, { id: 'p2', modulos: ['privacy'] }]],
    ])('projetos %s: o Início, nada de ir ao módulo', async (_, lista) => {
        projetos = lista;
        await window.initApp();
        expect(navigate).toHaveBeenCalledWith('inicio');
        expect(irPara).not.toHaveBeenCalled();
    });
    it('a equipe entra sem projeto: o boot não aplica nem grava o lembrado', async () => {
        projetos = [{ id: 'p1', modulos: ['iso'] }, { id: 'p2', modulos: ['privacy'] }];
        await window.initApp();
        expect(S.activeProject).toBeNull();
        expect(localStorage.getItem('niso_activeProject')).toBeNull();
    });
    it('1 projeto com 1 módulo: direto ao módulo, uma vez; o projeto dele segue lembrado; a volta ao Início fica no Início', async () => {
        papel = { role: 'client', client_project_id: 'p2' };
        projetos = [{ id: 'p2', modulos: ['privacy'] }];
        await window.initApp();
        expect(irPara).toHaveBeenCalledWith('/privacy', true);
        expect(navigate).not.toHaveBeenCalled();
        expect(JSON.parse(localStorage.getItem('niso_activeProject')).id).toBe('p2');
        irPara.mockClear();
        await window.initApp(); // o logo ou o rodapé do módulo volta a `/`: a aba já aterrissou
        expect(irPara).not.toHaveBeenCalled();
        expect(navigate).toHaveBeenCalledWith('inicio');
    });
    it('comercial cai no funil; a equipe volta ao último módulo no último projeto', async () => {
        papel = { role: 'comercial', comercial_ativo: true };
        await window.initApp();
        expect(irPara).toHaveBeenCalledWith('/iso?tela=leads', true);
        sessionStorage.clear();
        esquecerAterrissagem();
        irPara.mockClear();
        papel = { role: 'consultor' };
        projetos = [{ id: 'p1', modulos: ['iso', 'privacy'] }, { id: 'p2', modulos: ['iso'] }];
        localStorage.setItem('niso_activeProject', JSON.stringify(projetos[0]));
        localStorage.setItem('niso_ultimoModulo', 'privacy');
        await window.initApp();
        expect(irPara).toHaveBeenCalledWith('/privacy', true);
    });
    it('cliente sem projeto nenhum: vai ao Início, sem redirecionar (o texto "a quem pedir acesso" é coberto em painel-view.test.js)', async () => {
        papel = { role: 'org_admin' };
        await window.initApp();
        expect(navigate).toHaveBeenCalledWith('inicio');
        expect(irPara).not.toHaveBeenCalled();
    });
    it('projeto lembrado que não está na lista (de outra pessoa) é solto, no storage também', async () => {
        S.activeProject = { id: 'alheio', project_name: 'Alheio' };
        localStorage.setItem('niso_activeProject', JSON.stringify(S.activeProject));
        apiMock.mockImplementation(async () => [{ id: 'p1', modulos: ['iso'] }]);
        await window.loadProjects();
        expect(S.activeProject).toBeNull();
        expect(localStorage.getItem('niso_activeProject')).toBeNull();
    });
    it('lista de projetos que falha não vira "zero projetos" (sem entrada guiada por engano)', async () => {
        S.totalProjetos = 0;
        apiMock.mockImplementation(async () => { throw new Error('503'); });
        await window.loadProjects();
        expect(S.totalProjetos).toBeUndefined();
        expect(S.projects).toEqual([]);
    });
    it('equipe da ness. sem projeto ainda: vai ao Início, sem redirecionar (o "Novo projeto" é coberto em painel-view.test.js)', async () => {
        papel = { role: 'platform_admin' };
        await window.initApp();
        expect(navigate).toHaveBeenCalledWith('inicio');
        expect(irPara).not.toHaveBeenCalled();
    });
    it('projeto lembrado no storage: o seletor nunca o vê como ativo no Início (nem o do cliente), mas ele segue oferecido', async () => {
        projetos = [{ id: 'p1', modulos: ['iso'] }, { id: 'p2', modulos: ['iso'] }];
        for (const eCliente of [false, true]) {
            papel = eCliente ? { role: 'org_admin', client_project_id: 'p2' } : { role: 'consultor' };
            S.activeProject = projetos[1]; // hidratado do storage pelo state
            localStorage.setItem('niso_activeProject', JSON.stringify(projetos[1]));
            const orig = window.updateSidebarProjectSelector;
            const vistos = [];
            window.updateSidebarProjectSelector = vi.fn(() => { vistos.push(S.activeProject); });
            try { await window.initApp(); } finally { window.updateSidebarProjectSelector = orig; }
            expect(vistos.length).toBeGreaterThan(0);
            expect(vistos.every((v) => v === null), `cliente=${eCliente}`).toBe(true);
            expect(JSON.parse(localStorage.getItem('niso_activeProject')).id).toBe('p2');
        }
    });
    it('num módulo o projeto lembrado continua sendo o ativo', async () => {
        projetos = [{ id: 'p1', modulos: ['iso'] }, { id: 'p2', modulos: ['iso'] }];
        history.replaceState(null, '', '/iso');
        S.activeProject = projetos[1];
        await window.initApp();
        expect(S.activeProject && S.activeProject.id).toBe('p2');
    });
    it('entrar zera o cache do painel (troca de pessoa sem logout não herda a visão da anterior)', async () => {
        S.painel = { 'outra|carteira': { t: Date.now(), dados: { projetos: [] } } };
        await window.initApp();
        expect(S.painel).toEqual({});
    });
    it('stakeholder continua indo aos pedidos dele', async () => {
        papel = { role: 'stakeholder' };
        await window.initApp();
        expect(navigate).toHaveBeenCalledWith('meus-pedidos');
        expect(irPara).not.toHaveBeenCalled();
    });
});

describe('marca da aterrissagem (5b)', () => {
    it('entrar direto num módulo já conta: o logo para o Início na 1ª vez', async () => {
        history.replaceState(null, '', '/privacy');
        papel = { role: 'client', client_project_id: 'p1' };
        projetos = [{ id: 'p1', modulos: ['privacy'] }];
        await window.initApp();
        expect(sessionStorage.getItem('niso_aterrissou')).toBe('1');
        history.replaceState(null, '', '/');
        irPara.mockClear(); navigate.mockClear();
        await window.initApp();
        expect(irPara).not.toHaveBeenCalled();
        expect(navigate).toHaveBeenCalledWith('inicio');
    });
    it('retorno de sessão forçada no Início não perde a marca nem reaterrissa', async () => {
        papel = { role: 'client', client_project_id: 'p1' };
        projetos = [{ id: 'p1', modulos: ['privacy'] }];
        sessionStorage.setItem('niso_retorno', JSON.stringify({ userId: 'u1', view: 'inicio', projectId: null, produto: 'n360' }));
        await window.initApp();
        expect(irPara).not.toHaveBeenCalled();
        expect(navigate).toHaveBeenCalledWith('inicio');
    });
    it('logout forçado limpa a marca: outra pessoa na mesma aba aterrissa', async () => {
        papel = { role: 'client', client_project_id: 'p1' };
        projetos = [{ id: 'p1', modulos: ['privacy'] }];
        await window.initApp();
        expect(irPara).toHaveBeenCalledWith('/privacy', true);
        irPara.mockClear();
        window.doLogout({ forcado: true });
        expect(sessionStorage.getItem('niso_aterrissou')).toBeNull();
        S.token = 'tok2';
        papel = { role: 'client', client_project_id: 'p1', id: 'u2' };
        await window.initApp();
        expect(irPara).toHaveBeenCalledWith('/privacy', true);
    });
    it('falha de rede no /auth/me (fetch abortado ao sair) não derruba a sessão', async () => {
        apiMock.mockImplementation(async (m, url) => { if (url === '/api/v1/auth/me') throw Object.assign(new Error('rede'), { codigo: 'rede' }); return []; });
        const sai = vi.spyOn(window, 'doLogout').mockImplementation(() => {});
        document.body.insertAdjacentHTML('beforeend', '<p id="login-error" style="display:none"></p>');
        await window.initApp();
        expect(sai).not.toHaveBeenCalled();
        expect(document.getElementById('login-error').textContent).toBe('Sem conexão. Tente de novo.');
        expect(document.getElementById('boot-retry').textContent).toBe('Tentar de novo');
        expect(S.token).toBe('tok');
        await window.initApp();
        expect(document.querySelectorAll('#boot-retry')).toHaveLength(1);
    });
    it('página saindo: /auth/me abortado não derruba a sessão', async () => {
        apiMock.mockImplementation(async (m, url) => { if (url === '/api/v1/auth/me') throw new Error('abortado'); return []; });
        const sai = vi.spyOn(window, 'doLogout').mockImplementation(() => {});
        window.dispatchEvent(new Event('pagehide'));
        await window.initApp();
        expect(sai).not.toHaveBeenCalled();
    });
});

describe('initApp no n.360 com ?tela= (vindo do rodapé de um módulo)', () => {
    // Como o login.html real: os itens da conta nascem com display:none e só updateHeaderUser os mostra, conforme o papel.
    const comMenu = () => {
        document.body.insertAdjacentHTML('beforeend', ['projects', 'users', 'organizacoes', 'identidade', 'modelos-fornecedor', 'api-keys', 'conectar-agente']
            .map((t) => `<div class="sidebar-nav" id="nav-${t}" style="${t === 'projects' ? '' : 'display:none'}"></div>`).join(''));
    };
    it('abre a tela pedida mesmo com um módulo só (não volta ao módulo) e limpa o endereço', async () => {
        comMenu();
        papel = { role: 'consultor' };
        projetos = [{ id: 'p1', modulos: ['iso'] }];
        history.replaceState(null, '', '/?tela=users');
        await window.initApp();
        expect(irPara).not.toHaveBeenCalled();
        expect(navigate).toHaveBeenCalledWith('users');
        expect(location.search).toBe('');
    });
    it('platform_admin sem projeto ainda chega às organizações', async () => {
        comMenu();
        papel = { role: 'platform_admin' };
        history.replaceState(null, '', '/?tela=organizacoes');
        await window.initApp();
        expect(irPara).not.toHaveBeenCalled();
        expect(navigate).toHaveBeenCalledWith('organizacoes');
    });
    it('org_admin do cliente com ?tela=users abre Usuários (rodapé "Conta e acessos")', async () => {
        comMenu();
        papel = { role: 'org_admin', client_project_id: 'p1' };
        projetos = [{ id: 'p1', modulos: ['iso'] }];
        history.replaceState(null, '', '/?tela=users');
        await window.initApp();
        expect(navigate).toHaveBeenCalledWith('users');
    });
    it('tela fora da lista ou que o papel não vê: segue a entrada normal', async () => {
        comMenu();
        projetos = [{ id: 'p1', modulos: ['iso', 'privacy'] }];
        history.replaceState(null, '', '/?tela=soa');
        await window.initApp();
        expect(navigate).toHaveBeenCalledWith('inicio');
        expect(location.search).toBe('');
        navigate.mockClear();
        history.replaceState(null, '', '/?tela=api-keys'); // consultor não vê Chaves de API
        await window.initApp();
        expect(navigate).toHaveBeenCalledWith('inicio');
        expect(irPara).not.toHaveBeenCalled();
        expect(navigate).not.toHaveBeenCalledWith('api-keys');
    });
});

describe('initApp num módulo', () => {
    it('/iso com projeto: dashboard, como sempre', async () => {
        history.replaceState(null, '', '/iso');
        projetos = [{ id: 'p1', modulos: ['iso', 'privacy'] }, { id: 'p2', modulos: ['privacy'] }];
        await window.initApp();
        expect(navigate).toHaveBeenCalledWith('dashboard');
        expect(S.projects.map((p) => p.id)).toEqual(['p1']);
    });
    it('/iso de cliente sem projeto com n.iso: sem acesso', async () => {
        history.replaceState(null, '', '/iso');
        papel = { role: 'org_user' };
        projetos = [{ id: 'p2', modulos: ['privacy'] }];
        await window.initApp();
        expect(document.getElementById('content').textContent).toContain('Você não tem acesso ao n.iso');
    });
});

describe('domínio antigo', () => {
    it('redireciona antes de pedir qualquer coisa à API', async () => {
        destinoLegado.mockImplementation(async () => 'https://n360.ness.com.br/iso');
        await window.initApp();
        expect(irPara).toHaveBeenCalledWith('https://n360.ness.com.br/iso', true);
        expect(apiMock).not.toHaveBeenCalled();
    });
});

describe('initApp depois de sessão que terminou à força: volta à mesma tela e ao mesmo projeto (E-1)', () => {
    const guarda = (r) => sessionStorage.setItem('niso_retorno', JSON.stringify({ userId: 'u1', view: 'risks', projectId: 'p2', produto: 'iso', ...r }));
    beforeEach(() => {
        sessionStorage.clear();
        projetos = [{ id: 'p1', modulos: ['iso'] }, { id: 'p2', modulos: ['iso'] }];
        history.replaceState(null, '', '/iso');
    });
    it('mesma pessoa: abre a tela guardada com o projeto guardado, que volta ao storage', async () => {
        guarda({});
        await window.initApp();
        expect(navigate).toHaveBeenCalledWith('risks');
        expect(navigate).not.toHaveBeenCalledWith('dashboard');
        expect(S.activeProject.id).toBe('p2');
        expect(JSON.parse(localStorage.getItem('niso_activeProject')).id).toBe('p2');
        expect(sessionStorage.getItem('niso_retorno')).toBeNull();
    });
    it('outra pessoa entra: nada do retorno (nem o projeto) e o retorno some', async () => {
        guarda({ userId: 'outra' });
        await window.initApp();
        expect(navigate).toHaveBeenCalledWith('dashboard');
        expect(S.activeProject).toBeNull();
        expect(localStorage.getItem('niso_activeProject')).toBeNull();
        expect(sessionStorage.getItem('niso_retorno')).toBeNull();
    });
    it('projeto que a pessoa não tem mais: cai no destino de sempre', async () => {
        guarda({ projectId: 'p9' });
        await window.initApp();
        expect(navigate).toHaveBeenCalledWith('dashboard');
        expect(S.activeProject).toBeNull();
    });
    it('no n.360 com o Início guardado: o Início de sempre, sem projeto ativo', async () => {
        history.replaceState(null, '', '/');
        guarda({ view: 'inicio', produto: 'n360', projectId: 'p2' });
        await window.initApp();
        expect(navigate).toHaveBeenCalledWith('inicio');
        expect(S.activeProject).toBeNull();
    });
    it('sessão que cai DURANTE o loadAll: para antes de consumir o retorno e de iniciar o poll, e o retorno fica para o próximo login', async () => {
        guarda({});
        apiMock.mockImplementation(async (m, url) => {
            if (url === '/api/v1/auth/me') return { user: { id: 'u1', email: 'a@b.c', role: 'consultor' } };
            if (url === '/api/v1/legal/pending') return { pendentes: [], bloqueia: false, avisa: false };
            if (url === '/api/v1/projects') { window.doLogout({ forcado: true }); throw new Error('401'); }
            return [];
        });
        const poll = vi.spyOn(globalThis, 'setInterval');
        await window.initApp();
        expect(S.token).toBeNull();
        expect(navigate).not.toHaveBeenCalled();
        expect(JSON.parse(sessionStorage.getItem('niso_retorno')).userId).toBe('u1'); // o do logout forçado, não consumido
        expect(poll.mock.calls.filter(([, ms]) => ms === 60000)).toHaveLength(0); // o poll de notificações não reinicia
        poll.mockRestore();
    });
    it('/auth/me que dá 401: api() já avisou e encerrou; o initApp não repete o logout', async () => {
        const logout = vi.spyOn(window, 'doLogout');
        apiMock.mockImplementation(async (m, url) => { if (url === '/api/v1/auth/me') throw Object.assign(new Error('x'), { codigo: 'sessao' }); return []; });
        await window.initApp();
        expect(logout).not.toHaveBeenCalled();
        logout.mockRestore();
    });
});
