import { describe, it, expect, vi, beforeEach } from 'vitest';
import { iniciarGaveta } from '../src/gaveta.js';

beforeEach(() => {
    document.body.innerHTML = '<nav id="sidebar" class="collapsed"><button id="toggle-sidebar"></button><a class="sidebar-nav" id="item"></a></nav><main class="main" id="fora"><button id="outro"></button></main>';
    window.toggleSidebar = vi.fn(() => document.getElementById('sidebar').classList.toggle('collapsed'));
});
const abrir = () => document.getElementById('sidebar').classList.remove('collapsed');

describe('gaveta do menu no celular', () => {
    it('nasce recolhida no celular; fora dele não mexe', () => {
        document.getElementById('sidebar').classList.remove('collapsed');
        iniciarGaveta(document, { matches: true });
        expect(window.toggleSidebar).toHaveBeenCalledTimes(1);
        window.toggleSidebar.mockClear();
        iniciarGaveta(document, { matches: false });
        expect(window.toggleSidebar).not.toHaveBeenCalled();
    });
    it('Esc fecha e devolve o foco ao botão', () => {
        iniciarGaveta(document, { matches: true });
        abrir();
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        expect(document.getElementById('sidebar').classList.contains('collapsed')).toBe(true);
        expect(document.activeElement.id).toBe('toggle-sidebar');
    });
    it('clique fora fecha; clique dentro não', () => {
        iniciarGaveta(document, { matches: true });
        abrir();
        document.getElementById('toggle-sidebar').click();
        expect(document.getElementById('sidebar').classList.contains('collapsed')).toBe(false);
        document.getElementById('outro').click();
        expect(document.getElementById('sidebar').classList.contains('collapsed')).toBe(true);
    });
    it('desktop: Esc e clique fora não fazem nada', () => {
        iniciarGaveta(document, { matches: false });
        abrir();
        window.toggleSidebar.mockClear();
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        document.getElementById('outro').click();
        expect(window.toggleSidebar).not.toHaveBeenCalled();
    });
    it('aberta, escurece o resto (scrim) e tira o conteúdo do alcance (inert); fechada, devolve', async () => {
        abrir(); // o menu nasce aberto no HTML; a gaveta o recolhe ao iniciar
        iniciarGaveta(document, { matches: true });
        const scrim = () => document.querySelector('.gaveta-scrim');
        const tick = () => new Promise((r) => setTimeout(r, 0));
        await tick();
        expect(scrim().hidden).toBe(true);
        expect(document.getElementById('fora').hasAttribute('inert')).toBe(false);
        abrir();
        await tick();
        expect(scrim().hidden).toBe(false);
        expect(document.getElementById('fora').hasAttribute('inert')).toBe(true);
        scrim().click(); // clique no scrim = clique fora
        await tick();
        expect(document.getElementById('sidebar').classList.contains('collapsed')).toBe(true);
        expect(scrim().hidden).toBe(true);
        expect(document.getElementById('fora').hasAttribute('inert')).toBe(false);
    });
});
