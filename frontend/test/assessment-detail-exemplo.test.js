// Tarefa 1.7 (plano UX, Etapa 1): a tela de detalhe do levantamento (`assessment-detail`) tem de abrir com dados.
// `renderAssessmentDetail` usava `ASSESSMENT_BLOCKS` sem defini-lo no escopo de commercial.js: a tela dava erro.
// Dados de exemplo fictícios (Cliente Exemplo), como manda o plano.
import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';

const { apiMock } = vi.hoisted(() => ({ apiMock: vi.fn() }));
vi.mock('../src/api.js', () => ({ api: apiMock, API_BASE: 'http://localhost' }));
vi.mock('../src/router.js', () => ({ navigate: vi.fn(), render: vi.fn() }));

import { S } from '../src/state.js';

beforeAll(async () => {
    vi.stubGlobal('MutationObserver', class { observe() {} disconnect() {} takeRecords() { return []; } });
    // Sem o módulo de dados carregado antes: a tela tem de trazer o questionário por conta própria, não por efeito colateral.
    delete window.ASSESSMENT_BLOCKS;
    await import('../src/views/commercial.js');
});

beforeEach(() => {
    document.body.innerHTML = '<div id="c"></div><div id="h"></div><div id="a"></div>';
    apiMock.mockReset();
    apiMock.mockImplementation(async (_m, url) => {
        if (url === '/api/v1/assessments/as-exemplo') return { id: 'as-exemplo', client_name: 'Cliente Exemplo', status: 'draft' };
        if (url === '/api/v1/assessments/as-exemplo/answers') return [];
        throw new Error('rota não prevista: ' + url);
    });
    S.currentAssessmentId = 'as-exemplo';
    S.currentBlock = 1;
});

describe('assessment-detail: a tela abre com o levantamento', () => {
    it('desenha o cabeçalho com o cliente e a lista de blocos do questionário', async () => {
        const c = document.getElementById('c');
        const h = document.getElementById('h');
        const a = document.getElementById('a');

        await window.renderAssessmentDetail(c, h, a);

        expect(h.textContent).toBe('Cliente Exemplo — Bloco 1');
        expect(c.textContent).toContain('Bloco 1 de 10: Qualificação e Perfil');
        expect(c.querySelectorAll('.wizard-step').length).toBeGreaterThan(1);
    });
});
