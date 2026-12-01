// Contrato tela↔API das funções de `src/globals.js`, com o `api()` real e só o `fetch` dublado.
// Mesmo preâmbulo de globals-ui.test.js: o módulo roda `initApp()` no import (sem token ele só
// mostra o overlay), então o overlay tem de existir antes.
import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from 'vitest';
import { servir } from './servir-api.js';

vi.mock('../src/router.js', () => ({ navigate: vi.fn(), render: vi.fn() }));

import { S } from '../src/state.js';

beforeAll(async () => {
    vi.stubGlobal('MutationObserver', class { observe() {} disconnect() {} takeRecords() { return []; } });
    document.body.innerHTML = '<div id="login-overlay" class="hidden"></div>';
    await import('../src/globals.js');
});

beforeEach(() => {
    document.body.innerHTML = `
        <div id="login-overlay" class="hidden"></div>
        <div id="modal-overlay"><div id="modal"><div id="modal-content"></div></div></div>
        <div id="content"></div>`;
    S.token = 'tok123';
});
afterEach(() => { vi.unstubAllGlobals(); });

describe('alteração de escopo (projects.ts:745-767)', () => {
    it('histórico: lê a lista crua e as colunas reais da tabela', async () => {
        servir({ 'GET /api/v1/projects/p1/scope-changes': [{
            id: 's1', project_id: 'p1', change_description: 'Incluir a API de pagamentos', reason: 'Produto novo',
            impact_analysis: 'Novos ativos de cartão', requested_by: 'ciso@acme.com.br', status: 'Pending', created_at: '2026-10-01 10:00:00',
        }] });
        await window.openScopeChangeModal('p1', { scope: 'Escopo atual' });
        const t = document.getElementById('modal-content').textContent;
        expect(t).toContain('Incluir a API de pagamentos');
        expect(t).toContain('Produto novo');
        expect(t).toContain('Novos ativos de cartão');
        expect(t).toContain('ciso@acme.com.br');
        // solicitação pendente não é versão vigente
        expect(t).toContain('Pendente');
        expect(t).not.toMatch(/Versão \d/);
        expect(t).toContain('Solicitado por');
        expect(t).not.toContain('Aprovador');
    });

    it('registrar: manda os campos que scopeChangeSchema exige', async () => {
        const f = servir({ 'POST /api/v1/projects/p1/scope-changes': { ok: true, id: 's2' } });
        document.body.insertAdjacentHTML('beforeend', `
            <textarea id="scope-new">Novo escopo</textarea><input id="scope-reason" value="Motivo">
            <textarea id="scope-impact">Impacto</textarea><input id="scope-approved-by" value="CISO">`);
        await window.submitScopeChange('p1', 'Escopo atual');
        const [, opts] = f.mock.calls.find(([u]) => String(u).endsWith('/scope-changes'));
        expect(JSON.parse(opts.body)).toEqual({ change_description: 'Novo escopo', reason: 'Motivo', impact_analysis: 'Impacto', requested_by: 'CISO' });
    });

    it('registrar com sucesso: a solicitação fica pendente e o escopo atual não muda', async () => {
        servir({ 'POST /api/v1/projects/p1/scope-changes': { ok: true, id: 's2' } });
        document.body.insertAdjacentHTML('beforeend', `
            <textarea id="scope-new">Novo escopo</textarea><input id="scope-reason" value="Motivo">
            <textarea id="scope-impact">Impacto</textarea><input id="scope-approved-by" value="CISO">`);
        S.activeProject = { id: 'p1', scope: 'Escopo atual' };
        S.currentProject = { id: 'p1', scope: 'Escopo atual' };
        await window.submitScopeChange('p1', 'Escopo atual');
        expect(S.activeProject.scope).toBe('Escopo atual');
        expect(S.currentProject.scope).toBe('Escopo atual');
        expect(document.querySelector('.toast')?.textContent).toContain('Solicitação de mudança de escopo registrada (pendente)');
    });

    it('registrar recusado pelo servidor: avisa e não finge que gravou', async () => {
        servir({});
        document.body.insertAdjacentHTML('beforeend', `
            <textarea id="scope-new">Novo escopo</textarea><input id="scope-reason" value="Motivo">
            <textarea id="scope-impact"></textarea><input id="scope-approved-by" value="CISO">`);
        S.activeProject = { id: 'p1', scope: 'Escopo atual' };
        await window.submitScopeChange('p1', 'Escopo atual');
        expect(document.querySelector('.toast-error')?.textContent).toContain('alteração de escopo');
        expect(S.activeProject.scope).toBe('Escopo atual');
    });
});

describe('doLogout encerra a sessão no servidor (auth.ts:418)', () => {
    it('zera o cache do painel (a visão de uma pessoa não serve a próxima)', () => {
        servir({});
        S.painel = { 'u1|p9|n360': { t: Date.now(), dados: {} } };
        window.doLogout();
        expect(S.painel).toEqual({});
    });
    it('com token: POST /api/v1/auth/logout com o Bearer, e esquece o token', () => {
        const f = servir({ 'POST /api/v1/auth/logout': { ok: true } });
        S.token = 'tok-1';
        window.doLogout();
        expect(f).toHaveBeenCalledTimes(1);
        const [url, opts] = f.mock.calls[0];
        expect(url).toMatch(/\/api\/v1\/auth\/logout$/);
        expect(opts).toMatchObject({ method: 'POST', keepalive: true, headers: { Authorization: 'Bearer tok-1' } });
        expect(S.token).toBeNull();
        expect(document.getElementById('login-overlay').classList.contains('hidden')).toBe(false);
    });

    it('sem token: não chama o servidor', () => {
        const f = servir({});
        S.token = null;
        window.doLogout();
        expect(f).not.toHaveBeenCalled();
    });

    it('rede caída no logout não impede sair nem vira erro solto', async () => {
        vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('offline'))));
        S.token = 'tok-2';
        expect(() => window.doLogout()).not.toThrow();
        await new Promise((r) => setTimeout(r, 0));
        expect(S.token).toBeNull();
    });

    it('servidor devolve 401 no logout: não entra em laço', async () => {
        const f = vi.fn(() => Promise.resolve(new Response('{}', { status: 401 })));
        vi.stubGlobal('fetch', f);
        S.token = 'tok-3';
        window.doLogout();
        await new Promise((r) => setTimeout(r, 0));
        expect(f).toHaveBeenCalledTimes(1);
    });
});

describe('sessão que termina à força: aviso na entrada e retorno (E-1)', () => {
    const CAIXA = `<div id="login-overlay" class="hidden"><div id="standard-login-box" style="display:none"></div>
        <div id="reauth-box" style="display:flex"></div><div id="criar-senha-box" style="display:flex"></div><p id="login-error" role="alert" style="display:none"></p></div>`;
    beforeEach(() => {
        document.body.innerHTML = CAIXA;
        sessionStorage.clear();
        window.history.pushState({}, '', '/iso');
        S.token = 'tok'; S.user = { id: 'u1' }; S.view = 'risks'; S.activeProject = { id: 'p1' };
        servir({});
    });
    afterEach(() => window.history.pushState({}, '', '/'));

    it('forçado: mostra "Sua sessão terminou" com role=alert, volta ao formulário de senha e guarda o retorno', () => {
        window.doLogout({ forcado: true });
        const e = document.getElementById('login-error');
        expect(e.textContent).toBe('Sua sessão terminou. Entre de novo para continuar.');
        expect(e.getAttribute('role')).toBe('alert');
        expect(e.style.display).toBe('block');
        expect(document.getElementById('login-overlay').classList.contains('hidden')).toBe(false);
        expect(document.getElementById('standard-login-box').style.display).toBe('flex');
        expect(document.getElementById('reauth-box').style.display).toBe('none');
        expect(document.getElementById('criar-senha-box').style.display).toBe('none');
        expect(JSON.parse(sessionStorage.getItem('niso_retorno'))).toEqual({ userId: 'u1', view: 'risks', projectId: 'p1', produto: 'iso' });
    });

    it('voluntário (ou argumento de despacho que não é {forcado:true}): sem aviso e apaga o retorno antigo', () => {
        sessionStorage.setItem('niso_retorno', '{"userId":"u1"}');
        window.doLogout(document.createElement('button'));
        expect(document.getElementById('login-error').style.display).toBe('none');
        expect(sessionStorage.getItem('niso_retorno')).toBeNull();
    });

    it('segundo logout forçado (já sem usuário) não apaga o retorno guardado', () => {
        window.doLogout({ forcado: true });
        window.doLogout({ forcado: true });
        expect(JSON.parse(sessionStorage.getItem('niso_retorno')).projectId).toBe('p1');
    });

    describe('consumirRetorno', () => {
        const guarda = (r) => sessionStorage.setItem('niso_retorno', JSON.stringify({ userId: 'u1', view: 'risks', projectId: 'p1', produto: 'iso', ...r }));
        beforeEach(() => { S.projects = [{ id: 'p1', name: 'A' }, { id: 'p2', name: 'B' }]; });

        it('mesma pessoa, mesmo módulo, projeto na lista dela: devolve tela e projeto, e apaga', () => {
            guarda({});
            expect(window.consumirRetorno()).toEqual({ view: 'risks', projeto: { id: 'p1', name: 'A' } });
            expect(sessionStorage.getItem('niso_retorno')).toBeNull();
        });
        it('outra pessoa: nada volta (nem o projeto) e o retorno some', () => {
            guarda({ userId: 'outra' });
            expect(window.consumirRetorno()).toBeNull();
            expect(sessionStorage.getItem('niso_retorno')).toBeNull();
        });
        it('outro módulo: não volta', () => {
            guarda({ produto: 'privacy' });
            expect(window.consumirRetorno()).toBeNull();
        });
        it('projeto fora da lista da pessoa: não volta (nunca vaza projeto)', () => {
            guarda({ projectId: 'p9' });
            expect(window.consumirRetorno()).toBeNull();
        });
        it('sem retorno guardado ou com JSON quebrado: null, e o quebrado também some', () => {
            expect(window.consumirRetorno()).toBeNull();
            sessionStorage.setItem('niso_retorno', '{');
            expect(window.consumirRetorno()).toBeNull();
            expect(sessionStorage.getItem('niso_retorno')).toBeNull();
        });
    });
});
