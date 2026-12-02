import { describe, it, expect, beforeEach, vi } from 'vitest';
import '../src/globals.js';
import { niveis, descendentes, contagem, montarQuestionario, abrirEditor } from '../src/questionario-editor.js';

const P = [
    { id: 'm', tema: 'Nuvem', texto: 'Usa <b>nuvem</b>?', ordem: 10, ativa: 1, origem: 'padrao', forma: 'escolha', depende_de: null, abre_com: null },
    { id: 'f', tema: 'Nuvem', texto: 'Tem contrato?', ordem: 20, ativa: 1, origem: 'consultoria', forma: 'documento', depende_de: 'm', abre_com: 'positiva' },
    { id: 'n', tema: 'Nuvem', texto: 'Onde ficam?', ordem: 30, ativa: 0, origem: 'padrao', forma: 'texto', depende_de: 'm', abre_com: 'negativa' },
    { id: 'z', tema: 'Outros', texto: 'Tem seguro?', ordem: 40, ativa: 1, origem: 'consultoria', forma: 'escolha', depende_de: null, abre_com: null },
];
const $ = (id) => document.getElementById(id);

beforeEach(() => {
    document.body.innerHTML = '<div id="modal-overlay"><div id="modal"><div id="modal-content"></div></div></div><div id="alvo"></div>';
});

describe('peças puras', () => {
    it('nível, descendentes e contagem', () => {
        expect([...niveis(P)]).toEqual([['m', 0], ['f', 1], ['n', 1], ['z', 0]]);
        expect(descendentes(P, 'm')).toBe(2);
        expect(contagem(P, 'modelo')).toBe('3 ativas · 1 desativada · 1 condicional · 1 pede anexo');
    });
});

describe('lista', () => {
    it('texto inteiro escapado, filha recuada com a frase, desativada escondida por padrão', () => {
        montarQuestionario($('alvo'), { id: 'qe', modo: 'modelo', perguntas: P, editar: true });
        const corpo = $('qe-corpo');
        expect(corpo.querySelector('b')).toBeNull();
        expect(corpo.textContent).toContain('Usa <b>nuvem</b>?');
        expect(corpo.querySelector('.qe-nivel-1').textContent).toContain('Aparece quando a resposta a "Usa <b>nuvem</b>?" for sim ou parcial');
        expect(corpo.textContent).not.toContain('Onde ficam?');
        expect(corpo.textContent).toContain('Não revisada');
        expect(corpo.querySelectorAll('[data-action="questionarioEditar"]').length).toBe(3);
        window.listaFiltrar('qe', 'situacao', '');
        expect($('qe-corpo').textContent).toContain('Onde ficam?');
    });

    it('sem editar, sem botão Editar', () => {
        montarQuestionario($('alvo'), { id: 'qe', modo: 'modelo', perguntas: P, editar: false });
        expect($('qe-corpo').querySelector('[data-action="questionarioEditar"]')).toBeNull();
    });
});

describe('janela de edição', () => {
    it('mãe só de escolha, sem a própria nem descendente; forma travada em mãe com filhas', () => {
        abrirEditor({ pergunta: P[0], todas: P, titulo: 'Editar pergunta', salvar: vi.fn() });
        const maes = [...$('qe-mae').options].map((o) => o.value);
        expect(maes).toEqual(['z']); // nem m (a própria), nem f/n (descendentes), nem forma texto/documento
        expect($('qe-forma-texto').disabled).toBe(true);
        expect($('modal-content').textContent).toContain('tem perguntas que dependem dela');
    });

    it('salvar manda os campos e a posição; erro do servidor fica na janela', async () => {
        const salvar = vi.fn().mockRejectedValueOnce(new Error('A cadeia passa de 5 níveis')).mockResolvedValueOnce(undefined);
        abrirEditor({ pergunta: P[3], todas: P, titulo: 'Editar pergunta', salvar });
        $('qe-texto').value = 'Tem seguro de responsabilidade?';
        $('qe-quando-condicao').checked = true;
        $('qe-mae').value = 'm';
        $('qe-abre').value = 'negativa';
        $('qe-depois').value = 'm';
        await window.questionarioSalvarEditor();
        expect(salvar).toHaveBeenLastCalledWith(
            { tema: 'Outros', texto: 'Tem seguro de responsabilidade?', forma: 'escolha', depende_de: 'm', abre_com: 'negativa', ativa: true }, 'm');
        expect($('qe-erro').textContent).toBe('A cadeia passa de 5 níveis');
        await window.questionarioSalvarEditor();
        expect(salvar).toHaveBeenCalledTimes(2);
    });

    it('duplo clique em Salvar envia uma vez só; o erro reabre o botão', async () => {
        let solta;
        const salvar = vi.fn(() => new Promise((_, rej) => { solta = rej; }));
        abrirEditor({ pergunta: P[3], todas: P, titulo: 'Editar pergunta', salvar });
        const a = window.questionarioSalvarEditor();
        const b = window.questionarioSalvarEditor();
        expect(salvar).toHaveBeenCalledTimes(1);
        expect(document.querySelector('[data-action="questionarioSalvarEditor"]').disabled).toBe(true);
        solta(new Error('falhou'));
        await Promise.all([a, b]);
        expect(document.querySelector('[data-action="questionarioSalvarEditor"]').disabled).toBe(false);
        expect($('qe-erro').textContent).toBe('falhou');
    });

    it('sem mãe possível, "Só quando" e os seletores ficam desligados com a explicação', () => {
        const so = [P[3]];
        abrirEditor({ pergunta: P[3], todas: so, titulo: 'Editar pergunta', salvar: vi.fn() });
        expect($('qe-quando-condicao').disabled).toBe(true);
        expect($('qe-mae').disabled).toBe(true);
        expect($('qe-abre').disabled).toBe(true);
        expect($('modal-content').textContent).toContain('Não há outra pergunta de escolha');
    });

    it('duplo clique ao desativar uma mãe abre uma confirmação só; recusar libera o botão', async () => {
        let responde;
        window.confirmar = vi.fn(() => new Promise((r) => { responde = r; }));
        const salvar = vi.fn();
        abrirEditor({ pergunta: P[0], todas: P, titulo: 'Editar pergunta', salvar });
        $('qe-ativa').checked = false;
        const a = window.questionarioSalvarEditor();
        const b = window.questionarioSalvarEditor();
        expect(window.confirmar).toHaveBeenCalledTimes(1);
        responde(false);
        await Promise.all([a, b]);
        expect(salvar).not.toHaveBeenCalled();
        expect(document.querySelector('[data-action="questionarioSalvarEditor"]').disabled).toBe(false);
    });
});
