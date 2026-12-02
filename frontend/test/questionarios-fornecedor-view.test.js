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
        { id: 'q9', tema: 'Local', texto: 'Própria <i>deste</i> projeto', ordem: 10, ativa: 1, fonte: 'projeto', usada: true, tipo: null, origem: 'projeto' },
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
        return { ok: true };
    });
    S.user = { id: 'u1', role: 'consultoria_admin' };
    S.activeProject = { id: 'p1', client_name: 'Cliente' };
    S.projects = [S.activeProject];
});

describe('Modelos de avaliação de fornecedor (Conta e acessos)', () => {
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
    it('mostra o modelo (só leitura, com "usar") e as próprias; liga e desliga pelo ajuste; cria própria com o tipo', async () => {
        await window.renderQuestionariosFornecedor(...tela());
        expect(el('h').textContent).toBe('Questionários');
        expect(apiMock).toHaveBeenCalledWith('GET', '/api/v1/projects/p1/homologacoes/perguntas?tipo=medio');
        expect(el('content').querySelector('b, i')).toBeNull();
        expect(el('qf-usar-m2').checked).toBe(false);
        el('qf-usar-m2').checked = true;
        await window.usarPerguntaModelo('m2');
        expect(apiMock).toHaveBeenCalledWith('PUT', '/api/v1/projects/p1/homologacoes/perguntas/modelo/m2', { ativa: true });
        el('qf-novo-tema').value = 'Local'; el('qf-novo-texto').value = 'Só deste tipo?'; el('qf-novo-tipo').value = 'medio';
        await window.criarPerguntaProjeto();
        expect(apiMock).toHaveBeenCalledWith('POST', '/api/v1/projects/p1/homologacoes/perguntas', { tema: 'Local', texto: 'Só deste tipo?', tipo: 'medio', forma: 'escolha' });
        el('qf-novo-tema').value = 'Local'; el('qf-novo-texto').value = 'Para todos?'; el('qf-novo-tipo').value = '';
        await window.criarPerguntaProjeto();
        expect(apiMock).toHaveBeenCalledWith('POST', '/api/v1/projects/p1/homologacoes/perguntas', { tema: 'Local', texto: 'Para todos?', tipo: null, forma: 'escolha' });
        await window.questionariosAba(null, 'critico');
        expect(apiMock).toHaveBeenCalledWith('GET', '/api/v1/projects/p1/homologacoes/perguntas?tipo=critico');
    });

    it('abas do projeto pelo teclado', async () => {
        await window.renderQuestionariosFornecedor(...tela());
        await window.questionariosAba(null, 'medio');
        await window.questionariosTecla({ key: 'ArrowLeft', preventDefault: vi.fn() }, 'medio');
        expect(apiMock).toHaveBeenLastCalledWith('GET', '/api/v1/projects/p1/homologacoes/perguntas?tipo=critico');
        expect(document.activeElement.id).toBe('qf-aba-critico');
    });

    it('ajuste recusado volta a caixa ao estado anterior', async () => {
        await window.renderQuestionariosFornecedor(...tela());
        apiMock.mockRejectedValueOnce(new Error('Somente a consultoria'));
        el('qf-usar-m1').checked = false;
        await window.usarPerguntaModelo('m1');
        expect(el('qf-usar-m1').checked).toBe(true);
    });

    it('o administrador do cliente só vê', async () => {
        S.user = { id: 'u2', role: 'org_admin' };
        await window.renderQuestionariosFornecedor(...tela());
        expect(el('qf-usar-m1')).toBeNull();
        expect(el('qf-novo-tema')).toBeNull();
        expect(el('content').textContent).toContain('Própria <i>deste</i> projeto');
    });

    it('no menu: Questionários em Fornecedores do n.privacy e o modelo em Conta e acessos', () => {
        expect(SECOES_PRIVACY.find(([t]) => t === 'Fornecedores')[1]).toContain('nav-questionarios-fornecedor');
        expect(SO_PRIVACY).toContain('nav-questionarios-fornecedor');
        expect(TELAS_DA_CONTA['modelos-fornecedor']).toBe('nav-modelos-fornecedor');
    });
});

describe('pergunta condicionada no editor (migration 0123)', () => {
    const p = (id, texto, extra = {}) => ({ id, tema: 'T', texto, ordem: 10, ativa: 1, origem: 'consultoria', forma: 'escolha', depende_de: null, abre_com: null, ...extra });
    const COM_CONDICAO = { pode_editar: true, modelos: [
        { tipo: 'critico', prazo_meses: 12, origem: 'consultoria', a_validar: false, perguntas: [
            p('m', 'Tem política?'), p('f', 'Envie a política', { depende_de: 'm', abre_com: 'positiva' }), p('t', 'Quais algoritmos?', { forma: 'texto' }),
        ] },
        { tipo: 'medio', prazo_meses: 24, origem: 'padrao', a_validar: true, perguntas: [] },
        { tipo: 'pequeno', prazo_meses: 36, origem: 'padrao', a_validar: true, perguntas: [] },
        { tipo: 'grande_provedor', prazo_meses: 12, origem: 'padrao', a_validar: true, perguntas: [p('r', 'Conferir certificações')] },
    ] };
    const DO_PROJETO = { prazo_meses: 24, a_validar: false, perguntas: [
        { ...p('m', 'Tem política?'), fonte: 'modelo', usada: true, tipo: 'medio' },
        { ...p('f', 'Envie a política', { depende_de: 'm', abre_com: 'positiva' }), fonte: 'modelo', usada: true, tipo: 'medio' },
        { ...p('q1', 'Usa nuvem?'), fonte: 'projeto', usada: true, tipo: null, origem: 'projeto' },
        { ...p('q2', 'Qual provedor?', { depende_de: 'q1', abre_com: 'negativa' }), fonte: 'projeto', usada: true, tipo: null, origem: 'projeto' },
    ] };
    beforeEach(() => {
        apiMock.mockImplementation(async (metodo, caminho) => {
            if (metodo === 'GET' && caminho === '/api/v1/fornecedor-modelos') return COM_CONDICAO;
            if (metodo === 'GET' && caminho.startsWith('/api/v1/projects/p1/homologacoes/perguntas?tipo=')) return DO_PROJETO;
            return { ok: true };
        });
    });

    it('projeto: a pergunta nova nasce com a forma escolhida; a própria salva a forma; o modelo mostra a forma', async () => {
        await window.renderQuestionariosFornecedor(...tela());
        el('qf-novo-tema').value = 'T';
        el('qf-novo-texto').value = 'Envie o contrato';
        el('qf-novo-forma').value = 'documento';
        await window.criarPerguntaProjeto();
        expect(apiMock).toHaveBeenCalledWith('POST', '/api/v1/projects/p1/homologacoes/perguntas', expect.objectContaining({ forma: 'documento' }));
        expect([...el('qf-mae-q2').options].map((o) => o.value)).toEqual(['', 'q1']);
        el('qf-forma-q2').value = 'texto';
        await window.salvarPerguntaProjeto('q2');
        expect(apiMock).toHaveBeenCalledWith('PUT', '/api/v1/projects/p1/homologacoes/perguntas/q2', expect.objectContaining({ forma: 'texto' }));
    });

    it('projeto: a filha do modelo diz de quem depende; a própria do projeto tem os seletores e salva a condição', async () => {
        await window.renderQuestionariosFornecedor(...tela());
        expect(el('qf-modelo').textContent).toContain('Abre com sim ou parcial em: Tem política?');
        expect(el('qf-mae-q2').value).toBe('q1');
        expect(el('qf-abre-q2').value).toBe('negativa');
        await window.salvarPerguntaProjeto('q2');
        expect(apiMock).toHaveBeenCalledWith('PUT', '/api/v1/projects/p1/homologacoes/perguntas/q2', expect.objectContaining({ depende_de: 'q1', abre_com: 'negativa' }));
    });

    it('projeto: desligar uma mãe pede confirmação com o número de filhas; recusar mantém a caixa marcada e não chama a API', async () => {
        await window.renderQuestionariosFornecedor(...tela());
        window.confirmar = vi.fn(async () => false);
        const caixa = el('qf-usar-m');
        expect(JSON.parse(caixa.dataset.args)).toEqual(['m', 1]);
        caixa.checked = false;
        apiMock.mockClear();
        await window.usarPerguntaModelo('m', 1);
        expect(window.confirmar).toHaveBeenCalledWith(expect.stringContaining('Uma pergunta depende'), expect.anything());
        expect(caixa.checked).toBe(true);
        expect(apiMock).not.toHaveBeenCalled();
    });

    it('projeto: a confirmação conta a cadeia inteira (A→B→C: tirar A tira duas)', async () => {
        const cadeia = { ...DO_PROJETO, perguntas: [
            ...DO_PROJETO.perguntas,
            { ...p('n', 'Qual a data da política?', { depende_de: 'f', abre_com: 'positiva' }), fonte: 'modelo', usada: true, tipo: 'medio' },
        ] };
        apiMock.mockImplementation(async (metodo, caminho) => {
            if (metodo === 'GET' && caminho === '/api/v1/fornecedor-modelos') return COM_CONDICAO;
            if (metodo === 'GET' && caminho.startsWith('/api/v1/projects/p1/homologacoes/perguntas?tipo=')) return cadeia;
            return { ok: true };
        });
        await window.renderQuestionariosFornecedor(...tela());
        expect(JSON.parse(el('qf-usar-m').dataset.args)).toEqual(['m', 2]);
        window.confirmar = vi.fn(async () => false);
        el('qf-usar-m').checked = false;
        await window.usarPerguntaModelo('m', 2);
        expect(window.confirmar).toHaveBeenCalledWith(expect.stringContaining('2 perguntas dependem'), expect.anything());
    });

    it('projeto: a mãe fora da lista desta aba continua escolhida e o salvar a mantém', async () => {
        const lista = { ...DO_PROJETO, perguntas: [
            { ...p('q2', 'Qual provedor?', { depende_de: 'so-do-outro-tipo', abre_com: 'negativa' }), fonte: 'projeto', usada: true, tipo: null, origem: 'projeto' },
        ] };
        apiMock.mockImplementation(async (metodo, caminho) => {
            if (metodo === 'GET' && caminho === '/api/v1/fornecedor-modelos') return COM_CONDICAO;
            if (metodo === 'GET' && caminho.startsWith('/api/v1/projects/p1/homologacoes/perguntas?tipo=')) return lista;
            return { ok: true };
        });
        await window.renderQuestionariosFornecedor(...tela());
        expect(el('qf-mae-q2').value).toBe('so-do-outro-tipo');
        expect(el('qf-mae-q2').selectedOptions[0].textContent).toBe('Outra pergunta (não listada aqui)');
        await window.salvarPerguntaProjeto('q2');
        expect(apiMock).toHaveBeenCalledWith('PUT', '/api/v1/projects/p1/homologacoes/perguntas/q2', expect.objectContaining({ depende_de: 'so-do-outro-tipo', abre_com: 'negativa' }));
    });

    it('projeto: desativar uma pergunta própria que é mãe pede confirmação; recusar mantém a caixa marcada e não chama a API', async () => {
        await window.renderQuestionariosFornecedor(...tela());
        window.confirmar = vi.fn(async () => false);
        el('qf-ativa-q1').checked = false;
        apiMock.mockClear();
        await window.salvarPerguntaProjeto('q1');
        expect(window.confirmar).toHaveBeenCalledWith(expect.stringContaining('Uma pergunta depende'), expect.objectContaining({ titulo: 'Desativar a pergunta', rotulo: 'Desativar' }));
        expect(el('qf-ativa-q1').checked).toBe(true);
        expect(apiMock).not.toHaveBeenCalled();
    });

    it('projeto: desativar pergunta sem filhas não pergunta; a contagem vem da tela, não do que estava no HTML', async () => {
        await window.renderQuestionariosFornecedor(...tela());
        window.confirmar = vi.fn(async () => true);
        el('qf-ativa-q2').checked = false;
        await window.salvarPerguntaProjeto('q2');
        expect(window.confirmar).not.toHaveBeenCalled();
        expect(apiMock).toHaveBeenCalledWith('PUT', '/api/v1/projects/p1/homologacoes/perguntas/q2', expect.objectContaining({ ativa: false }));
        // modelo: depois de desligar a filha, a mãe não tem mais quem a acompanhe, mesmo com o "1" velho no clique
        window.confirmar.mockClear();
        await window.renderQuestionariosFornecedor(...tela());
        apiMock.mockClear();
        el('qf-usar-f').checked = false;
        await window.usarPerguntaModelo('f', 0);
        el('qf-usar-m').checked = false;
        await window.usarPerguntaModelo('m', 1);
        expect(window.confirmar).not.toHaveBeenCalled();
    });
});

describe('pergunta recusada pelo servidor', () => {
    const recusa = () => apiMock.mockImplementation(async (metodo, caminho) => {
        if (metodo === 'PUT') throw new Error('Recusado pelo servidor');
        if (caminho === '/api/v1/fornecedor-modelos') return MODELOS;
        if (caminho.startsWith('/api/v1/projects/p1/homologacoes/perguntas?tipo=')) return QUESTIONARIO;
        return { ok: true };
    });
    it('questionário do projeto: o erro aparece e a linha volta ao valor do servidor', async () => {
        await window.renderQuestionariosFornecedor(...tela());
        recusa();
        el('qf-texto-q9').value = 'Texto que o servidor recusa';
        await window.salvarPerguntaProjeto('q9');
        expect(document.body.textContent).toContain('Recusado pelo servidor');
        expect(el('qf-texto-q9').value).toBe('Própria <i>deste</i> projeto');
    });
});
