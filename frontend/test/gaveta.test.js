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
        abrir(); await tick();
        tecla('Escape');
        expect(fechada()).toBe(true);
        await tick();
        expect(document.activeElement.id).toBe('abrir-menu');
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
        abrir(); await tick();
        document.getElementById('item').click();
        await tick(); await tick();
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

    it('o foco volta ao botão só depois de o conteúdo sair do inert (Esc, item e "Fechar menu")', async () => {
        abrir(); iniciar(document, { matches: true });
        const btn = document.getElementById('abrir-menu');
        const main = document.getElementById('fora');
        const quando = [];
        vi.spyOn(btn, 'focus').mockImplementation(() => quando.push(main.hasAttribute('inert')));
        for (const fechar of [() => tecla('Escape'), () => document.getElementById('item').click(), () => document.getElementById('toggle-sidebar').click()]) {
            document.getElementById('toggle-sidebar').onclick = () => window.toggleSidebar();
            abrir(); await tick();
            document.getElementById('toggle-sidebar').focus();
            fechar(); await tick(); await tick();
        }
        expect(quando).toEqual([false, false, false]);
    });
    it('fechada no celular, a gaveta fica inert (fora do Tab e dos leitores); aberta e no desktop, não', async () => {
        const sb = document.getElementById('sidebar');
        // jsdom não aplica inert: o atributo é a prova; o Chrome real (e2e) prova a ordem do Tab
        abrir(); const mq = { matches: true, addEventListener: (_, f) => { mq.f = f; } };
        iniciar(document, mq);
        await tick();
        expect(fechada()).toBe(true);
        expect(sb.hasAttribute('inert')).toBe(true);
        abrir(); await tick();
        expect(sb.hasAttribute('inert')).toBe(false);
        tecla('Escape'); await tick(); await tick();
        expect(sb.hasAttribute('inert')).toBe(true);
        expect(document.activeElement.id).toBe('abrir-menu'); // o inert não rouba o foco do botão
        mq.matches = false; mq.f(); await tick(); // janela cresceu
        expect(sb.hasAttribute('inert')).toBe(false);
    });
    it('ao iniciar no celular a gaveta nasce inert, também quando a classe não muda', () => {
        window.toggleSidebar = vi.fn(); // o menu já nasce recolhida: sem mutação de classe
        iniciar(document, { matches: true });
        expect(document.getElementById('sidebar').hasAttribute('inert')).toBe(true);
    });
    it('com modal aberto Esc e Tab não mexem na gaveta; o Esc já tratado por outro também não', async () => {
        abrir(); iniciar(document, { matches: true });
        abrir(); await tick();
        document.body.insertAdjacentHTML('beforeend', '<div id="modal-overlay" class="modal-overlay open"><button id="m1"></button></div>');
        document.getElementById('m1').focus();
        const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
        document.dispatchEvent(tab);
        expect(tab.defaultPrevented).toBe(false);
        expect(document.activeElement.id).toBe('m1');
        tecla('Escape');
        expect(fechada()).toBe(false);
        document.getElementById('modal-overlay').remove();
        const esc = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
        esc.preventDefault();
        document.dispatchEvent(esc);
        expect(fechada()).toBe(false);
    });
    it('girar para o celular com o menu expandido recolhe a gaveta em vez de abri-la; abrir a gaveta fecha o painel de avisos', async () => {
        document.body.insertAdjacentHTML('beforeend', '<div id="notif-dropdown" class="notif-dropdown open"></div>');
        abrir();
        let mudou;
        const mq = { matches: false, addEventListener: (_, f) => { mudou = f; } };
        iniciar(document, mq);
        mq.matches = true; mudou();
        expect(fechada()).toBe(true);
        abrir(); await tick();
        expect(document.getElementById('notif-dropdown').classList.contains('open')).toBe(false);
        mq.matches = false; mudou(); await tick();
        expect(document.getElementById('toggle-sidebar').getAttribute('aria-label')).toBe('Recolher navegação');
    });

    it('com a entrada/reautenticação visível o Tab e o Esc não são da gaveta', async () => {
        abrir(); iniciar(document, { matches: true });
        abrir(); await tick();
        document.body.insertAdjacentHTML('beforeend', '<div id="login-overlay"><input id="reauth-password"></div>');
        document.getElementById('reauth-password').focus();
        const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
        document.dispatchEvent(tab);
        expect(tab.defaultPrevented).toBe(false);
        expect(document.activeElement.id).toBe('reauth-password');
        tecla('Escape');
        expect(fechada()).toBe(false);
        document.getElementById('login-overlay').classList.add('hidden'); // escondida de novo: a gaveta volta a prender o foco
        tecla('Escape');
        expect(fechada()).toBe(true);
    });
});
