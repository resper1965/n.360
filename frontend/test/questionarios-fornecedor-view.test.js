// Modelos de avaliação de fornecedor (Conta e acessos) e Questionários do projeto (n.privacy), migration 0106 (fatia 1 da spec
// 2026-11-09-ciclo-avaliacao-fornecedor-design): abas por tipo, edição só para quem pode, chamadas certas e texto escapado.
import { describe, it, expect, vi, beforeEach } from 'vitest';

const { apiMock } = vi.hoisted(() => ({ apiMock: vi.fn() }));
vi.mock('../src/api.js', () => ({ api: apiMock, baixarArquivo: vi.fn(), API_BASE: 'http://api.test', cabecalhosAuth: () => ({}) }));
vi.mock('../src/router.js', () => ({ navigate: vi.fn(), render: vi.fn() }));

import { S } from '../src/state.js';
import '../src/globals.js';
import { initDelegation } from '../src/delegation.js';
import '../src/views/modelos-fornecedor.js';
import '../src/views/questionarios-fornecedor.js';
import { SECOES_PRIVACY, TELAS_DA_CONTA, SO_PRIVACY } from '../src/produto.js';

const pergunta = (id, extra = {}) => ({ id, tema: 'Segurança', texto: `Há <b>política</b> ${id}?`, ordem: 10, ativa: 1, origem: 'padrao', forma: 'escolha', depende_de: null, abre_com: null, ...extra });
const MODELOS = {
    pode_editar: true,
    modelos: [
        { tipo: 'critico', prazo_meses: 12, origem: 'padrao', a_validar: true, perguntas: [pergunta('c1')] },
        { tipo: 'medio', prazo_meses: 24, origem: 'consultoria', a_validar: false, perguntas: [pergunta('m1', { origem: 'consultoria' })] },
        { tipo: 'pequeno', prazo_meses: 36, origem: 'padrao', a_validar: true, perguntas: [pergunta('p1')] },
        { tipo: 'grande_provedor', prazo_meses: 12, origem: 'padrao', a_validar: true, perguntas: [pergunta('g1', { texto: 'Conferir o trust center' })] },
    ],
};
const QUESTIONARIO = {
    prazo_meses: 24, a_validar: false,
    perguntas: [
        { ...pergunta('m1'), fonte: 'modelo', usada: true, tipo: 'medio' },
        { ...pergunta('m2'), fonte: 'modelo', usada: false, tipo: 'medio' },
        { id: 'q9', tema: 'Local', texto: 'Própria <i>deste</i> projeto', ordem: 10, ativa: 1, fonte: 'projeto', usada: true, tipo: null, origem: 'projeto', forma: 'escolha', depende_de: null, abre_com: null },
    ],
};
initDelegation();
const el = (id) => document.getElementById(id);
const tela = () => ['content', 'h', 'a'].map((id) => el(id));

beforeEach(() => {
    document.body.innerHTML = '<h1 id="h"></h1><div id="a"></div><div id="content"></div><div id="modal-overlay"><div id="modal"><div id="modal-content"></div></div></div>';
    apiMock.mockReset();
    apiMock.mockImplementation(async (metodo, caminho) => {
        if (metodo === 'GET' && caminho === '/api/v1/fornecedor-modelos') return MODELOS;
        if (metodo === 'GET' && caminho.startsWith('/api/v1/projects/p1/homologacoes/perguntas?tipo=')) return QUESTIONARIO;
        if (metodo === 'GET' && /\/previa(\?|$)/.test(caminho)) return { perguntas: [] };
        return { ok: true };
    });
    S.user = { id: 'u1', role: 'consultoria_admin' };
    S.activeProject = { id: 'p1', client_name: 'Cliente' };
    S.projects = [S.activeProject];
});

describe('Modelos de avaliação de fornecedor (Conta e acessos)', () => {
    it('modelo com prazo padrão mostra o aviso mesmo sem pergunta não revisada', async () => {
        apiMock.mockImplementation(async (m, c) => (c === '/api/v1/fornecedor-modelos'
            ? { pode_editar: true, modelos: MODELOS.modelos.map((x) => ({ ...x, perguntas: x.perguntas.map((p) => ({ ...p, origem: 'consultoria' })) })) } : { ok: true }));
        await window.renderModelosFornecedor(...tela());
        expect(el('mf-painel').textContent).toContain('Prazo padrão, ainda não revisado.');
        expect(el('mf-painel').textContent).not.toContain('ainda não revisada');
    });
    it('Ver como o fornecedor pede a prévia ao servidor', async () => {
        await window.renderModelosFornecedor(...tela());
        await window.mfPrevia();
        expect(apiMock).toHaveBeenCalledWith('GET', '/api/v1/fornecedor-modelos/critico/previa');
        expect(el('modal-content').textContent).toContain('Como o fornecedor vê');
    });

    it('lista legível: texto inteiro escapado, contagem, aviso de não revisadas que filtra', async () => {
        await window.renderModelosFornecedor(...tela());
        expect(el('h').textContent).toBe('Modelos de avaliação de fornecedor');
        expect([...document.querySelectorAll('[role="tab"]')].map((b) => b.textContent)).toEqual(['Crítico', 'Médio', 'Pequeno', 'Grande provedor']);
        expect(el('content').querySelector('b')).toBeNull();
        expect(el('content').textContent).toContain('1 ativa · 0 desativadas');
        expect(el('content').textContent).toContain('1 pergunta ainda não revisada');
        el('mf-ver-nao-revisadas').click();
        expect(el('mf-lista-f-situacao').value).toBe('nao_revisada');
        expect(el('content').querySelectorAll('input.form-input[id^="mf-texto-"]').length).toBe(0); // sem campos na lista
        expect(el('content').querySelectorAll('.btn-primary').length).toBe(1);
    });

    it('Editar abre a janela; Salvar grava pelo PUT e move quando a posição mudou', async () => {
        await window.renderModelosFornecedor(...tela());
        window.questionarioEditar('mf-lista', 'c1');
        expect(el('modal-content').textContent).toContain('Editar pergunta');
        el('qe-texto').value = 'Texto novo';
        el('qe-depois').value = '';
        await window.questionarioSalvarEditor();
        expect(apiMock).toHaveBeenCalledWith('PUT', '/api/v1/fornecedor-modelos/critico/perguntas/c1', expect.objectContaining({ texto: 'Texto novo' }));
        expect(apiMock).not.toHaveBeenCalledWith('POST', '/api/v1/fornecedor-modelos/critico/perguntas/c1/mover', expect.anything()); // já era a primeira
    });

    it('Nova pergunta cria e depois move para a posição escolhida', async () => {
        apiMock.mockImplementation(async (metodo, caminho) => {
            if (metodo === 'GET') return MODELOS;
            if (metodo === 'POST' && caminho.endsWith('/perguntas')) return { id: 'novo' };
            return { ok: true };
        });
        await window.renderModelosFornecedor(...tela());
        el('mf-nova').click();
        el('qe-tema').value = 'Auditoria';
        el('qe-texto').value = 'Há relatório?';
        el('qe-depois').value = '';
        await window.questionarioSalvarEditor();
        expect(apiMock).toHaveBeenCalledWith('POST', '/api/v1/fornecedor-modelos/critico/perguntas', expect.objectContaining({ tema: 'Auditoria', texto: 'Há relatório?' }));
        expect(apiMock).toHaveBeenCalledWith('POST', '/api/v1/fornecedor-modelos/critico/perguntas/novo/mover', { depois_de: null });
    });

    it('mover falha depois de criar: Salvar de novo não cria a pergunta outra vez', async () => {
        let moveu = 0;
        apiMock.mockImplementation(async (metodo, caminho) => {
            if (metodo === 'GET') return MODELOS;
            if (metodo === 'POST' && caminho.endsWith('/perguntas')) return { id: 'novo' };
            if (caminho.endsWith('/mover') && moveu++ === 0) throw new Error('mover falhou');
            return { ok: true };
        });
        await window.renderModelosFornecedor(...tela());
        el('mf-nova').click();
        el('qe-tema').value = 'A';
        el('qe-texto').value = 'Há relatório?';
        await window.questionarioSalvarEditor();
        expect(el('qe-erro').textContent).toBe('mover falhou');
        await window.questionarioSalvarEditor();
        const criou = apiMock.mock.calls.filter(([m, c]) => m === 'POST' && c === '/api/v1/fornecedor-modelos/critico/perguntas');
        expect(criou.length).toBe(1);
        expect(apiMock).toHaveBeenCalledWith('PUT', '/api/v1/fornecedor-modelos/critico/perguntas/novo', expect.objectContaining({ texto: 'Há relatório?' }));
    });

    it('o consultor só lê: sem Editar nem Nova pergunta; o prazo aparece em texto', async () => {
        apiMock.mockImplementation(async () => ({ ...MODELOS, pode_editar: false }));
        await window.renderModelosFornecedor(...tela());
        expect(el('mf-nova')).toBeNull();
        expect(el('content').querySelector('[data-action="questionarioEditar"]')).toBeNull();
        expect(el('content').textContent).toContain('Validade máxima da avaliação: 12 meses');
    });

    it('o grande provedor é roteiro: sem coluna Resposta', async () => {
        await window.renderModelosFornecedor(...tela());
        window.modelosFornecedorAba(null, 'grande_provedor');
        expect(el('content').textContent).toContain('Não vai ao fornecedor');
        expect([...el('content').querySelectorAll('th')].map((t) => t.textContent)).not.toContain('Resposta');
        expect(el('mf-previa')).toBeNull();
    });

    it('o admin salva o prazo; as abas andam pelo teclado', async () => {
        await window.renderModelosFornecedor(...tela());
        el('mf-prazo').value = '18';
        await window.salvarPrazoModelo('critico');
        expect(apiMock).toHaveBeenCalledWith('PUT', '/api/v1/fornecedor-modelos/critico', { prazo_meses: 18 });
        const tecla = (key) => ({ key, preventDefault: vi.fn() });
        window.modelosFornecedorTecla(tecla('ArrowRight'), 'critico');
        expect(document.activeElement.id).toBe('mf-aba-medio');
        window.modelosFornecedorTecla(tecla('End'), 'medio');
        expect(document.activeElement.id).toBe('mf-aba-grande_provedor');
    });
});

describe('Questionários do projeto (n.privacy)', () => {
    it('pergunta própria de todos os tipos mostra o selo; a janela traz a nota da posição', async () => {
        await window.renderQuestionariosFornecedor(...tela());
        expect(el('qf-lista-corpo').textContent).toContain('Todos os tipos');
        window.questionarioEditar('qf-lista', 'q9');
        expect(el('modal-content').textContent).toContain('As perguntas do projeto vão depois das perguntas do modelo.');
    });
    it('Editar sem mudar o texto só move: nenhum PUT', async () => {
        await window.renderQuestionariosFornecedor(...tela());
        window.questionarioEditar('qf-lista', 'q9');
        document.getElementById('qe-depois').value = '';
        await window.questionarioSalvarEditor();
        expect(apiMock.mock.calls.some((c) => c[0] === 'PUT')).toBe(false);
    });
    it('Ver como o fornecedor pede a prévia ao servidor', async () => {
        await window.renderQuestionariosFornecedor(...tela());
        await window.qfPrevia();
        expect(apiMock).toHaveBeenCalledWith('GET', '/api/v1/projects/p1/homologacoes/perguntas/previa?tipo=medio');
        expect(el('modal-content').textContent).toContain('Como o fornecedor vê');
    });
    it('uma lista só: do modelo e do projeto, com selos; por padrão só as usadas', async () => {
        await window.renderQuestionariosFornecedor(...tela());
        expect(el('h').textContent).toBe('Questionários');
        expect(apiMock).toHaveBeenCalledWith('GET', '/api/v1/projects/p1/homologacoes/perguntas?tipo=medio');
        const corpo = el('qf-lista-corpo').textContent;
        expect(corpo).toContain('Do modelo');
        expect(corpo).toContain('Do projeto');
        expect(corpo).not.toContain('m2'); // m2 não é usada
        expect(el('content').querySelector('i')).toBeNull();
        expect(el('content').querySelectorAll('.btn-primary').length).toBe(1);
        expect(el('qf-previa')).not.toBeNull();
    });

    it('pergunta do modelo: Tirar deste projeto chama o ajuste; com filhas, confirma antes', async () => {
        await window.renderQuestionariosFornecedor(...tela());
        await window.questionarioUsar('m1', false);
        expect(apiMock).toHaveBeenCalledWith('PUT', '/api/v1/projects/p1/homologacoes/perguntas/modelo/m1', { ativa: false });
        window.confirmar = vi.fn(async () => false);
        apiMock.mockImplementation(async (metodo, caminho) => (metodo === 'GET' ? { ...QUESTIONARIO, perguntas: [...QUESTIONARIO.perguntas, { ...pergunta('f1', { depende_de: 'm1', abre_com: 'positiva' }), fonte: 'modelo', usada: true, tipo: 'medio' }] } : { ok: true }));
        await window.renderQuestionariosFornecedor(...tela());
        apiMock.mockClear();
        await window.questionarioUsar('m1', false);
        expect(window.confirmar).toHaveBeenCalledWith(expect.stringContaining('Uma pergunta depende'), expect.anything());
        expect(apiMock).not.toHaveBeenCalled();
    });

    it('pergunta própria: Editar abre a janela e grava pela rota do projeto', async () => {
        await window.renderQuestionariosFornecedor(...tela());
        window.questionarioEditar('qf-lista', 'q9');
        el('qe-texto').value = 'Outro texto';
        await window.questionarioSalvarEditor();
        expect(apiMock).toHaveBeenCalledWith('PUT', '/api/v1/projects/p1/homologacoes/perguntas/q9', expect.objectContaining({ texto: 'Outro texto' }));
    });

    it('nova pergunta leva o tipo da aba; mover falha depois de criar: Salvar de novo não cria outra', async () => {
        let moveu = 0;
        apiMock.mockImplementation(async (metodo, caminho) => {
            if (metodo === 'GET') return QUESTIONARIO;
            if (metodo === 'POST' && caminho.endsWith('/perguntas')) return { id: 'novo' };
            if (caminho.endsWith('/mover') && moveu++ === 0) throw new Error('mover falhou');
            return { ok: true };
        });
        await window.renderQuestionariosFornecedor(...tela());
        el('qf-nova').click();
        el('qe-tema').value = 'A';
        el('qe-texto').value = 'Há relatório?';
        el('qe-depois').value = '';
        await window.questionarioSalvarEditor();
        expect(el('qe-erro').textContent).toBe('mover falhou');
        await window.questionarioSalvarEditor();
        const base = '/api/v1/projects/p1/homologacoes/perguntas';
        expect(apiMock.mock.calls.filter(([m, c]) => m === 'POST' && c === base).length).toBe(1);
        expect(apiMock).toHaveBeenCalledWith('POST', base, expect.objectContaining({ tipo: 'medio', texto: 'Há relatório?' }));
        expect(apiMock).toHaveBeenCalledWith('PUT', `${base}/novo`, expect.objectContaining({ texto: 'Há relatório?' }));
        expect(apiMock).toHaveBeenCalledWith('POST', `${base}/novo/mover`, { depois_de: null });
    });

    it('abas do projeto pelo teclado', async () => {
        await window.renderQuestionariosFornecedor(...tela());
        await window.questionariosAba(null, 'medio');
        await window.questionariosTecla({ key: 'ArrowLeft', preventDefault: vi.fn() }, 'medio');
        expect(apiMock).toHaveBeenLastCalledWith('GET', '/api/v1/projects/p1/homologacoes/perguntas?tipo=critico');
        expect(document.activeElement.id).toBe('qf-aba-critico');
    });

    it('o cliente só lê', async () => {
        S.user = { id: 'u2', role: 'org_admin' };
        await window.renderQuestionariosFornecedor(...tela());
        expect(el('qf-nova')).toBeNull();
        expect(el('content').querySelector('[data-action="questionarioEditar"], [data-action="questionarioUsar"]')).toBeNull();
    });

    it('no menu: Questionários em Fornecedores do n.privacy e o modelo em Conta e acessos', () => {
        expect(SECOES_PRIVACY.find(([t]) => t === 'Fornecedores')[1]).toContain('nav-questionarios-fornecedor');
        expect(SO_PRIVACY).toContain('nav-questionarios-fornecedor');
        expect(TELAS_DA_CONTA['modelos-fornecedor']).toBe('nav-modelos-fornecedor');
    });
});
