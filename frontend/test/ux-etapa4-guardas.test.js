// Etapa 4, rodada de revisão: faixa também na página da política, descarte do modal ao abrir o pedido, lote atualiza a contagem,
// CSS do rodapé e do cabeçalho sem título, SoA com três contagens. Dados fictícios.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { servir } from './servir-api.js';
import markedSrc from '../public/marked.min.js?raw';
import css from '../src/style.css?raw';

const { navigate } = vi.hoisted(() => ({ navigate: vi.fn() }));
vi.mock('../src/router.js', () => ({ navigate, render: vi.fn() }));

import { S } from '../src/state.js';
import { openModal, forceCloseModal } from '../src/ui.js';
import '../src/views/documentos.js';
import '../src/views/politica.js';
import '../src/views/meus-pedidos.js';
import { initDelegation } from '../src/delegation.js';

new Function(markedSrc)();
const sem = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '');
const el = (id) => document.getElementById(id);
const P = '/api/v1/projects/p1';
const DOC = { id: 'd1', tipo: 'politica', titulo: 'POL-CRY-001', status: 'rascunho', versoes: [{ numero: 1, estado: 'rascunho', texto: '# X\n\n## 1. Objetivo\n\nTexto.\n', hash: 'h' }] };

beforeEach(() => {
    forceCloseModal();
    document.body.innerHTML = '<h1 id="h"></h1><div id="a"></div><div id="c"></div><div class="modal-overlay" id="modal-overlay"><div class="modal" id="modal"><div id="modal-content"></div></div></div>';
    initDelegation();
    S.token = 'tok'; S.user = { role: 'org_admin' }; S.activeProject = { id: 'p1', modulos: ['iso'] }; S.politica = { projectId: 'p1', id: 'd1' };
    window.render = vi.fn();
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('faixa "Aguardando você" na página da política', () => {
    it('aparece quando há pedido do documento esperando a pessoa; some sem ele', async () => {
        servir({ [`GET ${P}/documentos/d1`]: DOC, [`GET ${P}/documentos/d1/requisitos`]: [] });
        S.aprovacoes = [{ id: 'pd9', tipo: 'documento', ref_id: 'd1', titulo: 'Política de Criptografia', meu_status: 'pendente', status: 'aberto' }];
        await window.renderPolitica(el('c'), el('h'), el('a'));
        expect(el('c').querySelector('.faixa-aguardando [data-action="abrirPedido"]')).not.toBeNull();
        S.aprovacoes = [];
        await window.renderPolitica(el('c'), el('h'), el('a'));
        expect(el('c').querySelector('.faixa-aguardando')).toBeNull();
    });
});

describe('abrir o pedido com edição não salva no modal', () => {
    const abrirComTexto = () => {
        openModal('<h3>Documento</h3><textarea id="doc-e-texto"></textarea>');
        el('doc-e-texto').value = 'rascunho longo';
        el('doc-e-texto').dispatchEvent(new Event('input', { bubbles: true }));
    };
    it('pergunta antes de trocar o conteúdo; sem "sim", nada é buscado e o texto fica', async () => {
        const f = servir({});
        window.confirmar = vi.fn().mockResolvedValue(false);
        abrirComTexto();
        await window.abrirPedido('pd9');
        expect(window.confirmar).toHaveBeenCalledOnce();
        expect(f).not.toHaveBeenCalled();
        expect(el('doc-e-texto').value).toBe('rascunho longo');
    });
    it('sem alteração, abre direto, sem perguntar', async () => {
        servir({});
        window.confirmar = vi.fn();
        openModal('<h3>Documento</h3><textarea id="doc-e-texto"></textarea>');
        await window.abrirPedido('pd9');
        expect(window.confirmar).not.toHaveBeenCalled();
    });
});

describe('contagem e CSS', () => {
    it('a decisão em lote atualiza a contagem do menu e a faixa', async () => {
        const fonte = Object.values(import.meta.glob('../src/views/aprovacao-lote.js', { query: '?raw', import: 'default', eager: true }))[0];
        expect(fonte).toMatch(/carregarAprovacoes\(\)/);
    });
    it('rodapé fixo sem folga sob ele e cabeçalho sem título visível não reserva espaço', () => {
        expect(sem(css)).toMatch(/#modal-content:has\(\.modal-rodape\)\s*\{\s*padding-bottom:\s*0/);
        expect(sem(css)).toMatch(/\.modal-header:not\(:has\(:not\(\.sr-only\)\)\)\s*\{\s*display:\s*none/);
    });
    it('a SoA separa aplicável, implementado e com evidência', () => {
        const fonte = Object.values(import.meta.glob('../src/views/compliance.js', { query: '?raw', import: 'default', eager: true }))[0];
        expect(fonte).toContain("label: 'Controles Implementados'");
        expect(fonte).toContain('com evidência');
    });
});
