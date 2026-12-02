import { describe, it, expect, beforeEach } from 'vitest';
import casos from '../../test/fixtures/homologacao-visiveis.json';
import '../src/globals.js';
import { visiveis } from '../src/homologacao-visiveis.js';
import { abrirPrevia } from '../src/questionario-previa.js';
import { initDelegation } from '../src/delegation.js';

initDelegation();

describe('visiveis (terceira cópia)', () => {
    it.each(casos)('$nome', ({ perguntas, respostas, visiveis: esperado }) => {
        expect([...visiveis(perguntas, respostas)].sort()).toEqual([...esperado].sort());
    });
});

describe('pré-visualização', () => {
    beforeEach(() => { document.body.innerHTML = '<div id="modal-overlay"><div id="modal"><div id="modal-content"></div></div></div>'; });
    const P = [
        { id: 'm', tema: 'Nuvem', texto: 'Usa <b>nuvem</b>?', forma: 'escolha', depende_de: null, abre_com: null },
        { id: 'f', tema: 'Nuvem', texto: 'Tem contrato?', forma: 'documento', depende_de: 'm', abre_com: 'positiva' },
        { id: 't', tema: 'Outros', texto: 'Descreva', forma: 'texto', depende_de: null, abre_com: null },
    ];
    const marcar = (id, v) => {
        const r = document.querySelector(`[data-previa="${id}"] input[value="${v}"]`);
        r.checked = true;
        r.dispatchEvent(new Event('change', { bubbles: true }));
    };
    it('mostra as perguntas escapadas, abre e fecha a filha, conta as visíveis', () => {
        abrirPrevia(P);
        const c = document.getElementById('modal-content');
        expect(c.querySelector('b')).toBeNull();
        expect(c.querySelector('[data-previa="f"]').hidden).toBe(true);
        expect(document.getElementById('qp-contagem').textContent).toBe('2 perguntas visíveis');
        marcar('m', 'sim');
        expect(c.querySelector('[data-previa="f"]').hidden).toBe(false);
        expect(document.getElementById('qp-contagem').textContent).toBe('3 perguntas visíveis');
        expect(c.querySelector('[data-previa="f"] input[type="file"]').disabled).toBe(true);
        marcar('m', 'na');
        expect(c.querySelector('[data-previa="f"]').hidden).toBe(true);
    });
    it('lista vazia mostra uma frase', () => {
        abrirPrevia([]);
        expect(document.getElementById('modal-content').textContent).toContain('Nenhuma pergunta ativa neste questionário.');
    });
});

describe('pré-visualização: fechar não pergunta por descarte', () => {
    it('o conteúdo leva data-sem-rascunho', () => {
        document.body.innerHTML = '<div id="modal-overlay"><div id="modal"><div id="modal-content"></div></div></div>';
        abrirPrevia([{ id: 'm', tema: 'N', texto: 'Q?', forma: 'escolha', depende_de: null, abre_com: null }]);
        const r = document.querySelector('[name="qp-m"]');
        expect(r.closest('[data-sem-rascunho]')).not.toBeNull();
    });
});
