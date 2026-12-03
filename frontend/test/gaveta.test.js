// Gaveta do menu no celular (até 640px, DS 2.5): "Abrir menu" no cabeçalho, scrim, inert, foco preso, Esc, clique fora e escolha de item.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { iniciarGaveta } from '../src/gaveta.js';

let fim = [];
// cada teste desfaz os ouvintes de document que a gaveta pendurou
const iniciar = (...a) => { const f = iniciarGaveta(...a); fim.push(f); return f; };
afterEach(() => { fim.forEach((f) => f?.()); fim = []; });

beforeEach(() => {
    document.body.innerHTML = `<nav id="sidebar" class="collapsed"><button id="toggle-sidebar">«</button><a class="sidebar-nav" id="item" href="#a">A</a><a class="sidebar-nav" id="item2" href="#b">B</a></nav>
        <main class="main" id="fora"><button id="abrir-menu" aria-expanded="false">Abrir menu</button><button id="outro"></button></main>`;
    window.toggleSidebar = vi.fn(() => document.getElementById('sidebar').classList.toggle('collapsed'));
    document.getElementById('abrir-menu').addEventListener('click', () => window.toggleSidebar()); // o data-action="toggleSidebar" do HTML
});
const abrir = () => document.getElementById('sidebar').classList.remove('collapsed');
const fechada = () => document.getElementById('sidebar').classList.contains('collapsed');
const tick = () => new Promise((r) => setTimeout(r, 0));
const tecla = (key, extra = {}) => document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...extra }));

describe('gaveta do menu no celular', () => {
    it('nasce recolhida no celular; fora dele não mexe', () => {
        abrir();
        iniciar(document, { matches: true });
        expect(window.toggleSidebar).toHaveBeenCalledTimes(1);
        window.toggleSidebar.mockClear();
        iniciar(document, { matches: false });
        expect(window.toggleSidebar).not.toHaveBeenCalled();
    });
    it('"Abrir menu" abre sem fechar na hora, marca aria-expanded e leva o foco para dentro da gaveta', async () => {
        abrir(); iniciar(document, { matches: true });
        document.getElementById('abrir-menu').click();
        await tick();
        expect(fechada()).toBe(false);
        expect(document.getElementById('abrir-menu').getAttribute('aria-expanded')).toBe('true');
        expect(document.getElementById('sidebar').contains(document.activeElement)).toBe(true);
        expect(document.getElementById('toggle-sidebar').getAttribute('aria-label')).toBe('Fechar menu');
    });
    it('Esc fecha e devolve o foco ao "Abrir menu"', async () => {
        abrir(); iniciar(document, { matches: true });
        abrir();
        tecla('Escape');
        expect(fechada()).toBe(true);
        expect(document.activeElement.id).toBe('abrir-menu');
        await tick();
        expect(document.getElementById('abrir-menu').getAttribute('aria-expanded')).toBe('false');
    });
    it('clique fora fecha; clique dentro não', () => {
        abrir(); iniciar(document, { matches: true });
        abrir();
        document.getElementById('item').addEventListener('click', (e) => e.preventDefault());
        document.getElementById('sidebar').click();
        expect(fechada()).toBe(false);
        document.getElementById('outro').click();
        expect(fechada()).toBe(true);
    });
    it('escolher um item fecha a gaveta e devolve o foco ao botão', async () => {
        abrir(); iniciar(document, { matches: true });
        abrir();
        document.getElementById('item').click();
        await tick();
        expect(fechada()).toBe(true);
        expect(document.activeElement.id).toBe('abrir-menu');
    });
    it('foco preso: Tab no último item volta ao primeiro; Shift+Tab no primeiro vai ao último', () => {
        abrir(); iniciar(document, { matches: true });
        abrir();
        document.getElementById('item2').focus();
        const e1 = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
        document.dispatchEvent(e1);
        expect(e1.defaultPrevented).toBe(true);
        expect(document.activeElement.id).toBe('toggle-sidebar');
        const e2 = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true });
        document.dispatchEvent(e2);
        expect(document.activeElement.id).toBe('item2');
    });
    it('desktop: Esc, Tab e clique fora não fazem nada', () => {
        iniciar(document, { matches: false });
        abrir();
        window.toggleSidebar.mockClear();
        tecla('Escape');
        document.getElementById('outro').click();
        expect(window.toggleSidebar).not.toHaveBeenCalled();
    });
    it('aberta, escurece o resto (scrim) e tira o conteúdo do alcance (inert); fechada, devolve', async () => {
        abrir(); iniciar(document, { matches: true });
        const scrim = () => document.querySelector('.gaveta-scrim');
        await tick();
        expect(scrim().hidden).toBe(true);
        expect(document.getElementById('fora').hasAttribute('inert')).toBe(false);
        abrir();
        await tick();
        expect(scrim().hidden).toBe(false);
        expect(document.getElementById('fora').hasAttribute('inert')).toBe(true);
        scrim().click(); // clique no scrim = clique fora
        await tick();
        expect(fechada()).toBe(true);
        expect(scrim().hidden).toBe(true);
        expect(document.getElementById('fora').hasAttribute('inert')).toBe(false);
    });
});
