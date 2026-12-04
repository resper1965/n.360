// Tarefa 1.4 (plano UX, Etapa 1): a justificativa da SoA compara com o ÚLTIMO valor enviado, não com o do carregamento.
// Cenário do achado: A→B, sai do campo, volta a A e sai antes do primeiro PUT terminar. O segundo envio tem de acontecer e
// o estado final tem de ser A (servidor e tela iguais). Dados de exemplo fictícios.
import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';

beforeAll(async () => {
    vi.stubGlobal('MutationObserver', class { observe() {} disconnect() {} takeRecords() { return []; } });
    document.body.innerHTML = '<div id="login-overlay" class="hidden"></div>';
    await import('../src/globals.js');
});

let envios;
let pendentes;
beforeEach(() => {
    envios = [];
    pendentes = [];
    // Cada PUT fica pendente até o teste resolvê-lo, como uma rede lenta.
    window.saveSoAJustification = vi.fn((_id, valor) => {
        envios.push(valor);
        return new Promise((resolve) => pendentes.push(() => resolve(true)));
    });
});

function campo(valorInicial) {
    const el = document.createElement('textarea');
    el.defaultValue = valorInicial;
    el.value = valorInicial;
    return el;
}

describe('SoA: justificativa e o último valor enviado', () => {
    it('A→B, sai, A, sai antes do primeiro PUT terminar: o segundo envio acontece e o estado final é A', async () => {
        const el = campo('A');

        el.value = 'B';
        const primeiro = window.__saveSoAJustification('c1', false, el);
        await vi.waitFor(() => expect(pendentes.length).toBe(1));

        el.value = 'A';
        const segundo = window.__saveSoAJustification('c1', false, el);

        pendentes[0]();
        await primeiro;
        await vi.waitFor(() => expect(pendentes.length).toBe(2));
        pendentes[1]();
        await segundo;

        expect(envios).toEqual(['B', 'A']);
        expect(el.dataset.gravado).toBe('A');
        expect(el.value).toBe('A');
    });

    it('sair sem mudar o último valor enviado não grava de novo', async () => {
        const el = campo('A');
        el.value = 'B';
        const p = window.__saveSoAJustification('c1', false, el);
        await vi.waitFor(() => expect(pendentes.length).toBe(1));
        pendentes[0]();
        await p;

        await window.__saveSoAJustification('c1', false, el);
        expect(envios).toEqual(['B']);
    });
});
