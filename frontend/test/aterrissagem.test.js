// Etapa 5b: aterrissagem por papel (produto.js, `aterrissagem`), a marca do primeiro quadro (public/marca.js) e a carga por papel.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import marcaJs from '../public/marca.js?raw';
import html from '../login.html?raw';
import { S } from '../src/state.js';
import { aterrissagem, aplicarCasca, PRODUTOS } from '../src/produto.js';

const p = (id, modulos) => ({ id, modulos });
const base = { role: 'consultor', comercial: false, equipe: true, jaAterrissou: false, ultimo: null, lembrado: null };

describe('aterrissagem', () => {
    beforeEach(() => { S.user = { role: 'platform_admin' }; });
    it('depois da primeira abertura da aba, o Início (sem laço pelo logo)', () => {
        expect(aterrissagem({ ...base, jaAterrissou: true, projetos: [p('a', ['ot'])] })).toBeNull();
    });
    it('comercial vai ao funil do n.iso', () => {
        expect(aterrissagem({ ...base, role: 'comercial', comercial: true, equipe: true, projetos: [] })).toBe('/iso?tela=leads');
        expect(aterrissagem({ ...base, role: 'comercial', comercial: false, projetos: [] })).toBeNull();
    });
    it('1 projeto com 1 módulo vai direto ao módulo; com 2 módulos, o Início', () => {
        expect(aterrissagem({ ...base, role: 'client', equipe: false, projetos: [p('a', ['ot'])] })).toBe('/ot');
        expect(aterrissagem({ ...base, role: 'org_user', equipe: false, projetos: [p('a', ['privacy'])] })).toBe('/privacy');
        expect(aterrissagem({ ...base, role: 'client', equipe: false, projetos: [p('a', ['iso', 'privacy'])] })).toBeNull();
    });
    it('a equipe volta ao último módulo no último projeto, só se os dois ainda valem', () => {
        const projetos = [p('a', ['iso', 'privacy']), p('b', ['iso'])];
        expect(aterrissagem({ ...base, projetos, lembrado: { id: 'a' }, ultimo: 'privacy' })).toBe('/privacy');
        expect(aterrissagem({ ...base, projetos, lembrado: { id: 'b' }, ultimo: 'privacy' })).toBeNull();
        expect(aterrissagem({ ...base, projetos, lembrado: { id: 'zz' }, ultimo: 'iso' })).toBeNull();
        expect(aterrissagem({ ...base, projetos, lembrado: null, ultimo: 'iso' })).toBeNull();
        expect(aterrissagem({ ...base, projetos, lembrado: { id: 'a' }, ultimo: 'lixo' })).toBeNull();
        expect(aterrissagem({ ...base, equipe: false, role: 'org_admin', projetos, lembrado: { id: 'a' }, ultimo: 'iso' })).toBeNull();
    });
    it('1 projeto com 2 módulos: a equipe volta ao último módulo', () => {
        const projetos = [p('a', ['iso', 'privacy'])];
        expect(aterrissagem({ ...base, projetos, lembrado: { id: 'a' }, ultimo: 'privacy' })).toBe('/privacy');
        expect(aterrissagem({ ...base, projetos, lembrado: null, ultimo: 'privacy' })).toBeNull();
    });
    it('sem projeto, o Início', () => {
        expect(aterrissagem({ ...base, projetos: [] })).toBeNull();
    });
});

describe('marca.js: o primeiro quadro tem o mesmo que aplicarCasca põe depois', () => {
    afterEach(() => history.replaceState(null, '', '/'));
    it.each([['/', 'n360'], ['/iso', 'iso'], ['/privacy', 'privacy'], ['/ot', 'ot']])('%s', (caminho, produto) => {
        const nova = () => { document.open(); document.write(html); document.close(); };
        history.replaceState(null, '', caminho);
        nova();
        (0, eval)(marcaJs);
        const vistos = () => [document.title, ...['.entry-mark', '.login-brand-logo', '.entry-title', '.entry-lede'].map((s) => document.querySelector(s).innerHTML)];
        const doScript = vistos();
        nova();
        aplicarCasca(produto);
        expect(doScript).toEqual(vistos());
        expect(document.title).toBe(PRODUTOS[produto].titulo);
    });
});
