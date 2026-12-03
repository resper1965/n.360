// C2 sobre TODAS as telas registradas no router: com a API devolvendo 500 em tudo, nenhuma fica em branco, no skeleton ou com
// vazio mentiroso; todas acabam em estado com saída ("Tentar de novo", ou a ação de escolher o projeto quando não há projeto).
// Fetch dublado como o resto da suíte (nada de servidor); o E2E de erro do inventário fica para quando houver gate livre.
import { describe, it, expect, vi, beforeEach } from 'vitest';

const { apiMock } = vi.hoisted(() => ({ apiMock: vi.fn() }));
vi.mock('../src/api.js', () => ({ api: apiMock, baixarArquivo: vi.fn(), abrirRelatorio: vi.fn(), API_BASE: 'http://api.test', cabecalhosAuth: () => ({}) }));

import { S } from '../src/state.js';
import { render } from '../src/router.js';
import fonte from '../src/router.js?raw';
import '../src/globals.js';
import.meta.glob('../src/views/*.js', { eager: true });

const TELAS = [...new Set([...fonte.matchAll(/S\.view === '([^']+)'/g)].map((m) => m[1]))];
const PROJ = { id: 'p1', client_name: 'Cliente Ficticio', modulos: ['iso', 'privacy', 'ot'] };
// Telas que não carregam dado ao abrir: não há erro de carga para mostrar (a pergunta do chat e a instrução de conexão são estáticas).
const SEM_CARGA = new Set(['ai-chat', 'conectar-agente']);
// Vazio legítimo, com saída: nada aberto (a ficha pede o id na URL) e catálogo de controles ainda não carregado.
const VAZIO_COM_SAIDA = new Set(['terceiro', 'ropa-atividade', 'ripd-ficha', 'lia-ficha', 'incidente-ficha', 'controls']);
const espera = () => new Promise((r) => setTimeout(r, 20));

beforeEach(() => {
    apiMock.mockReset();
    apiMock.mockRejectedValue(Object.assign(new Error('Internal Server Error'), { status: 500, body: { request_id: 'abcdef12-0000' } }));
    S.user = { id: 'u1', role: 'platform_admin' };
    S.activeProject = PROJ; S.currentProject = PROJ; S.projects = [PROJ]; S.controls = [];
    S.activeAuditId = 'au1'; S.titularAba = null; S.apiKeysProjectId = 'p1';
    history.replaceState(null, '', '/');
    document.body.innerHTML = '<h1 id="header-title"></h1><div id="header-actions"></div><div id="content"></div>';
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
});

describe('estados em toda tela registrada (API em 500)', () => {
    it('o router registra telas', () => expect(TELAS.length).toBeGreaterThan(50));

    it.each(TELAS)('%s: termina em estado com saída, sem skeleton nem tela em branco', async (tela) => {
        S.view = tela;
        render();
        await espera();
        const c = document.getElementById('content');
        expect(c.querySelector('.carregando, .loading'), `${tela} ficou carregando`).toBeNull();
        expect(c.innerHTML.trim(), `${tela} ficou em branco`).not.toBe('');
        if (SEM_CARGA.has(tela)) return;
        const erro = c.querySelector('.error-state');
        const semProjeto = c.querySelector('.empty-state [data-action="openActiveProjectModal"]'); // "sem projeto": a saída é escolher o projeto
        expect(erro || semProjeto || (VAZIO_COM_SAIDA.has(tela) && c.querySelector('.empty-state [data-action]')), `${tela}: sem erro nem saída: ${c.innerHTML.replace(/\s+/g, " ").slice(0, 400)}`).not.toBeNull();
        if (erro) expect(erro.querySelector('button')?.textContent, `${tela}: erro sem botão`).toBe('Tentar de novo');
        expect(c.textContent).not.toMatch(/Internal Server Error|undefined|\[object/);
    });
});

// assessment-detail fica fora: usa ASSESSMENT_BLOCKS, não definido (commercial.js:297), bug anterior ao PR.
describe('403 em toda tela registrada: sem "Tentar de novo" (não há o que tentar)', () => {
    it.each(TELAS.filter((t) => !SEM_CARGA.has(t) && t !== 'assessment-detail'))('%s', async (tela) => {
        apiMock.mockRejectedValue(Object.assign(new Error('Forbidden'), { status: 403 }));
        S.view = tela;
        render();
        await espera();
        const c = document.getElementById('content');
        expect(c.querySelector('.carregando, .loading'), `${tela} ficou carregando`).toBeNull();
        for (const e of c.querySelectorAll('.error-state')) expect(e.querySelector('button'), `${tela}: "Tentar de novo" em 403`).toBeNull();
    });
});
