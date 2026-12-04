// Ficha da homologação (revisarHomologacao em views/terceiros.js): a resposta por forma, os anexos para baixar e a pergunta que a
// condição escondeu marcada como não exibida.
import { describe, it, expect, vi, beforeEach } from 'vitest';

const { apiMock, baixarMock } = vi.hoisted(() => ({ apiMock: vi.fn(), baixarMock: vi.fn() }));
vi.mock('../src/api.js', () => ({ api: apiMock, baixarArquivo: baixarMock, API_BASE: 'http://api.test', cabecalhosAuth: () => ({}) }));
vi.mock('../src/router.js', () => ({ navigate: vi.fn(), render: vi.fn() }));

import '../src/globals.js';
import '../src/views/terceiros.js';

const H = {
    id: 'h1', parte_nome: 'Fornecedor Beta', status: 'respondida', expirada: false, percentual: 100, respondidas: 3, total: 3, enviada_em: '2026-12-01 12:00:00',
    perguntas: [
        { id: 'e', tema: 'T', texto: 'Tem política?', forma: 'escolha', exibida: true, resposta: 'sim', justificativa: null, anexos: [] },
        { id: 't', tema: 'T', texto: 'Quais algoritmos?', forma: 'texto', exibida: true, resposta: null, justificativa: 'AES-256', anexos: [] },
        { id: 'd', tema: 'T', texto: 'Envie a política', forma: 'documento', exibida: true, resposta: null, justificativa: 'Versão vigente',
          anexos: [{ id: 'a1', file_name: 'politica <b>.pdf', file_type: 'pdf', file_size: 2048 }] },
        { id: 'x', tema: 'T', texto: 'Explique a ausência', forma: 'texto', exibida: false, resposta: null, justificativa: null, anexos: [] },
    ],
};

beforeEach(() => {
    document.body.innerHTML = '<div id="modal-overlay"><div id="modal"><div id="modal-content"></div></div></div>';
    apiMock.mockReset();
    apiMock.mockResolvedValue(H);
    baixarMock.mockReset();
});

describe('ficha da homologação', () => {
    it('mostra a resposta de cada forma, o anexo escapado e a pergunta não exibida', async () => {
        await window.revisarHomologacao('p1', 'parte1', 'h1');
        const linhas = [...document.querySelectorAll('#tc-hm-respostas tbody tr')].map((tr) => tr.textContent);
        expect(linhas[0]).toContain('Sim');
        expect(linhas[1]).toContain('AES-256');
        expect(linhas[2]).toContain('politica <b>.pdf');
        expect(linhas[2]).toContain('Versão vigente');
        expect(linhas[3]).toContain('Não exibida: a condição não foi atendida');
        expect(document.querySelector('#tc-hm-respostas b')).toBeNull();
        expect(document.body.textContent).toContain('Os arquivos vieram do fornecedor e não passam por antivírus');
    });
    it('o botão do anexo baixa pela rota da equipe (GET, o nome vem do servidor)', async () => {
        await window.revisarHomologacao('p1', 'parte1', 'h1');
        const botao = document.querySelector('[data-action="baixarAnexoHomologacao"]');
        expect(JSON.parse(botao.dataset.args)).toEqual(['p1', 'h1', 'a1']);
        await window.baixarAnexoHomologacao('p1', 'h1', 'a1');
        expect(baixarMock).toHaveBeenCalledWith('/api/v1/projects/p1/homologacoes/h1/anexos/a1');
    });
});
