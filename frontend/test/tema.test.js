import { describe, it, expect } from 'vitest';
import { aplicarTemaPedido } from '../src/tema.js';

describe('?tema=claro', () => {
    it('seta data-theme="light" sem guardar nada', () => {
        const raiz = document.createElement('html');
        aplicarTemaPedido('?tema=claro', raiz);
        expect(raiz.getAttribute('data-theme')).toBe('light');
        expect(localStorage.length).toBe(0);
    });
    it('ignora qualquer outro valor', () => {
        const raiz = document.createElement('html');
        aplicarTemaPedido('?tema=escuro', raiz);
        aplicarTemaPedido('', raiz);
        expect(raiz.hasAttribute('data-theme')).toBe(false);
    });
});
