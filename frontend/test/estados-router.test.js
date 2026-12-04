// Ponto único dos estados (UX-T04): o router mostra o skeleton ao trocar de tela e converte a exceção de uma view em erro com
// "Tentar de novo". As views não repetem isso.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '../src/router.js';
import { S } from '../src/state.js';

const el = (id) => document.getElementById(id);
let ultima = 0;
const trocar = (tela) => { S.view = tela; }; // render() sem navigate(): só o que o roteador decide aqui
const falha500 = () => Object.assign(new Error('Internal Server Error'), { status: 500 });

beforeEach(() => {
    document.body.innerHTML = '<h1 id="header-title"></h1><div id="header-actions"></div><div id="content"></div>';
    globalThis.updateActiveProjectWidget = vi.fn();
    globalThis.updateHeaderUser = vi.fn();
    S.user = { role: 'platform_admin' };
    vi.spyOn(console, 'error').mockImplementation(() => {});
    S.view = `tela-${++ultima}`; // cada teste parte de uma tela diferente da anterior
});

describe('render(): skeleton e erro num só lugar', () => {
    it('ao trocar de tela, a view que espera a API mostra o skeleton até desenhar', async () => {
        let liberar;
        globalThis.renderRisks = vi.fn((c) => new Promise((r) => { liberar = () => { c.innerHTML = '<p id="ok">riscos</p>'; r(); }; }));
        el('content').innerHTML = '<p id="velho">tela anterior</p>';
        trocar('risks');
        render();
        expect(el('content').querySelector('.carregando [class*="pn-esq"]')).not.toBeNull();
        expect(el('velho')).toBeNull();
        liberar(); await Promise.resolve(); await Promise.resolve();
        expect(el('ok')).not.toBeNull();
        expect(el('content').querySelector('.carregando')).toBeNull();
    });

    it('a view que desenha na hora não deixa o skeleton para trás', () => {
        globalThis.renderRisks = vi.fn((c) => { c.innerHTML = '<p id="ok">riscos</p>'; });
        trocar('risks');
        render();
        expect(el('content').querySelector('.carregando')).toBeNull();
        expect(el('ok')).not.toBeNull();
    });

    it('refazer a MESMA tela (depois de salvar) não apaga o que está na tela: sem piscar, sem perder rolagem e foco', () => {
        globalThis.renderRisks = vi.fn();
        trocar('risks');
        render(); // primeira vez
        el('content').innerHTML = '<input id="campo">';
        render(); // mesma tela, de novo
        expect(el('campo')).not.toBeNull();
    });

    it('"Tentar de novo" na mesma tela volta ao skeleton enquanto a nova carga corre', () => {
        globalThis.renderRisks = vi.fn(() => new Promise(() => {}));
        trocar('risks');
        render();
        el('content').innerHTML = '<div class="error-state"><h2>Falhou</h2></div>';
        render();
        expect(el('content').querySelector('.error-state')).toBeNull();
        expect(el('content').querySelector('.carregando')).not.toBeNull();
    });

    it('"Tentar de novo" leva o foco ao conteúdo (o botão sai do DOM)', () => {
        globalThis.renderRisks = vi.fn(() => new Promise(() => {}));
        trocar('risks');
        render();
        el('content').innerHTML = '<div class="error-state"><button id="b">Tentar de novo</button></div>';
        el('b').focus();
        render();
        expect(document.activeElement).toBe(el('content'));
    });

    it('nome de tela sem view: o conteúdo antigo sai e a tela mostra erro com saída (nunca fica em branco)', () => {
        el('content').innerHTML = '<p id="velho">antiga</p>';
        trocar('tela-sem-view');
        render();
        expect(el('velho')).toBeNull();
        expect(el('content').querySelector('.error-state button').textContent).toBe('Tentar de novo');
    });

    it('sem-acesso-produto tem rota própria: desenha o aviso de acesso, não o erro de "sem view"', () => {
        trocar('sem-acesso-produto');
        render();
        expect(el('sem-acesso-produto')).not.toBeNull();
        expect(el('content').querySelector('.error-state')).toBeNull();
    });

    it('exceção assíncrona da view vira erro com "Tentar de novo" e código, sem a mensagem do servidor', async () => {
        globalThis.renderRisks = vi.fn(async () => { throw falha500(); });
        trocar('risks');
        render();
        await new Promise((r) => setTimeout(r, 0));
        const erro = el('content').querySelector('.error-state');
        expect(erro.querySelector('h2')).not.toBeNull();
        expect(erro.querySelector('button').textContent).toBe('Tentar de novo');
        expect(erro.querySelector('.error-codigo').textContent).toBe('Código 500');
        expect(el('content').textContent).not.toMatch(/Internal Server Error/);
        expect(el('header-actions').innerHTML).toBe('');
    });

    it('exceção síncrona da view também', () => {
        globalThis.renderRisks = vi.fn(() => { throw falha500(); });
        trocar('risks');
        render();
        expect(el('content').querySelector('.error-state button').textContent).toBe('Tentar de novo');
    });

    it('erro tardio de uma tela que já saiu não escreve na tela nova', async () => {
        let falhar;
        globalThis.renderRisks = vi.fn(() => new Promise((_, rej) => { falhar = rej; }));
        trocar('risks');
        render();
        trocar('vendors');
        globalThis.renderVendors = vi.fn((c) => { c.innerHTML = '<p id="outra">fornecedores</p>'; });
        render();
        falhar(falha500());
        await new Promise((r) => setTimeout(r, 0));
        expect(el('outra')).not.toBeNull();
        expect(el('content').querySelector('.error-state')).toBeNull();
    });
});
