// Pergunta condicionada na página pública: (1) o espelho de `visiveis` dá o mesmo que o servidor nos mesmos casos;
// (2) a filha aparece quando a mãe abre e some quando fecha; (3) o progresso e a confirmação contam só o que está à vista.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import casos from '../../test/fixtures/homologacao-visiveis.json';
import { visiveis as doServidor } from '../../src/services/homologacao-condicao.ts';

const HTML = Object.values(import.meta.glob('../public/homologacao.html', { query: '?raw', import: 'default', eager: true }))[0];
const VER = {
    cliente: 'Cliente Alfa', fornecedor: 'Beta', expira_em: '2026-12-20 12:00:00',
    perguntas: [
        { id: 'm', tema: 'Nuvem', texto: 'Usa nuvem?' },
        { id: 'f', tema: 'Nuvem', texto: 'Tem contrato?', depende_de: 'm', abre_com: 'positiva' },
        { id: 'n', tema: 'Nuvem', texto: 'Onde ficam os dados?', depende_de: 'm', abre_com: 'negativa' },
        { id: 'z', tema: 'Outros', texto: 'Tem seguro?' },
    ],
    respostas: {}, respondidas: 0, total: 2, percentual: 0,
};
const json = (corpo, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { 'content-type': 'application/json' } });
const espera = () => new Promise((r) => setTimeout(r, 20));
const $ = (id) => document.getElementById(id);
const campo = (id) => document.querySelector(`fieldset[data-pergunta="${id}"]`);
const marcar = (id, valor) => {
    const r = campo(id).querySelector(`input[value="${valor}"]`);
    r.checked = true;
    r.dispatchEvent(new Event('change', { bubbles: true }));
};

beforeEach(async () => {
    await import('../public/homologacao.js');
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => json(VER));
    document.body.innerHTML = new DOMParser().parseFromString(HTML, 'text/html').body.innerHTML;
    history.replaceState(null, '', '/homologacao#' + 'c'.repeat(64));
    window.homologacaoPublica.iniciar();
    await espera();
});
afterEach(() => { vi.restoreAllMocks(); });

describe('espelho de visiveis', () => {
    it.each(casos)('$nome', (c) => {
        const daPagina = [...window.homologacaoPublica.visiveis(c.perguntas, c.respostas)].sort();
        expect(daPagina).toEqual([...doServidor(c.perguntas, c.respostas)].sort());
        expect(daPagina).toEqual([...c.visiveis].sort());
    });
});

describe('a filha acompanha a mãe', () => {
    it('nasce escondida; sim abre a positiva; não fecha a positiva e abre a negativa', () => {
        expect(campo('f').hidden).toBe(true);
        expect(campo('n').hidden).toBe(true);
        marcar('m', 'sim');
        expect(campo('f').hidden).toBe(false);
        expect(campo('n').hidden).toBe(true);
        marcar('m', 'nao');
        expect(campo('f').hidden).toBe(true);
        expect(campo('n').hidden).toBe(false);
    });
    it('a numeração segue só as visíveis, sem pular número', () => {
        marcar('m', 'sim');
        const numeros = [...document.querySelectorAll('fieldset[data-pergunta]:not([hidden]) .hq-num')].map((e) => e.textContent);
        expect(numeros).toEqual(['1.', '2.', '3.']);
    });
    it('progresso e confirmação contam só o que está à vista', () => {
        expect($('hq-progresso').textContent).toBe('0 de 2 respondidas');
        marcar('m', 'sim');
        expect($('hq-progresso').textContent).toBe('1 de 3 respondidas');
        $('hq-enviar').click();
        expect($('hq-confirma-titulo').textContent).toBe('Faltam 2 perguntas sem resposta');
    });
});
