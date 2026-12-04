// Etapa 4 (n.iso e modal de decisão do cliente): cabeçalho do modal, decisão com ações no rodapé fixo, Aprovações com contagem e faixa,
// Controles em ordem natural com busca, atraso de CAPA com a regra do painel, selos honestos. Dados fictícios.
import { describe, it, expect, beforeEach, vi } from 'vitest';

const { apiMock } = vi.hoisted(() => ({ apiMock: vi.fn() }));
vi.mock('../src/api.js', () => ({ api: apiMock, API_BASE: 'http://localhost' }));

import css from '../src/style.css?raw';
import { openModal, forceCloseModal } from '../src/ui.js';
import { initDelegation } from '../src/delegation.js';
import { S } from '../src/state.js';
import '../src/views/compliance.js';
import '../src/views/meus-pedidos.js';
import { carregarAprovacoes, faixaAguardando, esperaPorMim } from '../src/aprovacoes.js';
import { capaVencida } from '../src/filtro-painel.js';

const el = (id) => document.getElementById(id);
const sem = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '');
const bloco = (seletor) => { const i = sem(css).indexOf(seletor); return i < 0 ? '' : sem(css).slice(i, sem(css).indexOf('}', i) + 1); };

beforeEach(() => {
    forceCloseModal();
    document.body.innerHTML = `<h1 id="h"></h1><div id="a"></div><div id="c"></div><span id="selo-aprovacoes" hidden></span>
        <div class="modal-overlay" id="modal-overlay"><div class="modal" id="modal"><div id="modal-content"></div></div></div>`;
    initDelegation();
    apiMock.mockReset();
    window.showToast = vi.fn();
    window.render = vi.fn();
    S.user = { role: 'org_admin' };
    S.aprovacoes = [];
});

describe('cabeçalho do modal (UX-T15)', () => {
    it('o título vai para o cabeçalho, ao lado do Fechar; o do conteúdo nomeia o diálogo e some da vista', () => {
        openModal('<h3>Novo risco</h3><input>');
        const cab = el('modal').querySelector(':scope > .modal-cab-titulo');
        expect(cab.textContent).toBe('Novo risco');
        expect(cab.getAttribute('aria-hidden')).toBe('true');
        const original = el('modal-content').querySelector('h3');
        expect(original.classList.contains('sr-only')).toBe(true);
        expect(el('modal').getAttribute('aria-labelledby')).toBe(original.id);
        openModal('<p>sem título</p>');
        expect(el('modal').querySelector(':scope > .modal-cab-titulo')).toBeNull();
    });
    it('CSS: cabeçalho fixo em grade (título + Fechar numa linha), conteúdo que rola, rodapé fixo e alvo de 44 px', () => {
        expect(bloco('.modal {')).toMatch(/display:\s*grid/);
        expect(bloco('#modal-content {')).toMatch(/overflow-y:\s*auto/);
        expect(bloco('.modal-rodape {')).toMatch(/position:\s*sticky;\s*bottom:\s*0/);
        expect(bloco('.modal-fechar {')).toMatch(/min-height:\s*44px/);
        expect(bloco('.modal-fechar {')).not.toMatch(/float|sticky/);
    });
    it('CSS novo do levantamento fica antes do último bloco de celular', () => {
        const blocos = [...sem(css).matchAll(/@media \(max-width: 640px\) \{/g)];
        expect(sem(css).indexOf('.wizard-step:not(.active)')).toBeLessThan(blocos.at(-1).index);
    });
});

describe('modal de decisão (CL-ped-01, CL-ped-02)', () => {
    const PEDIDO = { id: 'pd1', tipo: 'risco', titulo: 'Aceite do risco: Servidor de arquivos', papel_exigido: 'ceo', status: 'aberto', hash: 'a'.repeat(64),
        criado_por: 'cons@ness.lat', criado_em: '2026-12-01T10:00:00Z', conteudo: { ameaca: 'Vazamento', nivel: 'critical', nivel_residual: 'low', estrategia: 'mitigate' } };
    beforeEach(async () => {
        apiMock.mockResolvedValueOnce({ pedido: PEDIDO, destinatario: { status: 'pendente' } });
        await window.abrirPedido('pd1');
    });
    it('o foco inicial é o resumo e as ações moram no rodapé fixo, dentro do formulário (a senha e o hash seguem)', () => {
        expect(document.activeElement).toBe(el('pd-resumo'));
        const rodape = el('pd-form').querySelector('.modal-rodape');
        expect([...rodape.querySelectorAll('button')].map((b) => b.textContent.trim())).toEqual(['Recusar', 'Aprovar']);
        expect(el('pd-form').contains(el('pd-resumo'))).toBe(true);
        expect(el('pd-senha')).not.toBeNull();
        expect(el('pd-resumo').textContent).toContain('a'.repeat(64));
        expect(el('modal-content').querySelector('[style*="max-height"]')).toBeNull(); // uma rolagem só
    });
    it('nível e estratégia do risco saem em português', () => {
        const t = el('pd-resumo').textContent;
        expect(t).toContain('Crítico');
        expect(t).toContain('Baixo');
        expect(t).toContain('Mitigar');
        expect(t).not.toMatch(/critical|mitigate/i);
    });
});

describe('Aprovações com contagem e faixa na tela de origem (D-07)', () => {
    const LISTA = [
        { id: 'p1', tipo: 'documento', ref_id: 'd1', titulo: 'Política de Acesso', meu_status: 'pendente', status: 'aberto' },
        { id: 'p2', tipo: 'risco', ref_id: 'r1', titulo: 'Aceite do risco <b>x</b>', meu_status: 'ciente', status: 'aberto' },
        { id: 'p3', tipo: 'documento', ref_id: 'd2', titulo: 'Outra', meu_status: 'pendente', status: 'substituido' },
    ];
    it('conta só o que espera a pessoa', () => { expect(esperaPorMim(LISTA).map((p) => p.id)).toEqual(['p1']); expect(esperaPorMim(null)).toEqual([]); });
    it('o selo do menu mostra a contagem com texto para leitor de tela; zero esconde', async () => {
        apiMock.mockResolvedValueOnce({ pedidos: LISTA });
        await carregarAprovacoes();
        expect(el('selo-aprovacoes').hidden).toBe(false);
        expect(el('selo-aprovacoes').textContent).toBe('1');
        expect(el('selo-aprovacoes').getAttribute('aria-label')).toBe('1 aprovação aguarda você');
        apiMock.mockResolvedValueOnce({ pedidos: [] });
        await carregarAprovacoes();
        expect(el('selo-aprovacoes').hidden).toBe(true);
    });
    it('falha da lista não derruba nada: sem contagem; papel sem aprovação nem chama a API', async () => {
        apiMock.mockRejectedValueOnce(new Error('rede'));
        expect(await carregarAprovacoes()).toEqual([]);
        S.user = { role: 'platform_admin' };
        apiMock.mockClear();
        await carregarAprovacoes();
        expect(apiMock).not.toHaveBeenCalled();
    });
    it('a faixa "Aguardando você" aparece só no registro do pedido, escapada, com o botão que abre o pedido', () => {
        S.aprovacoes = esperaPorMim(LISTA);
        const faixa = faixaAguardando('documento', 'd1');
        expect(faixa).toContain('Aguardando você');
        expect(faixa).toContain('abrirPedido');
        expect(faixa).toContain('Política de Acesso');
        expect(faixaAguardando('documento', 'd9')).toBe('');
        expect(faixaAguardando('risco', 'r1')).toBe('');
        S.aprovacoes = [{ ...LISTA[0], titulo: '<img src=x>' }];
        expect(faixaAguardando('documento', 'd1')).not.toContain('<img');
    });
});

describe('Controles: ordem natural e busca (ISO-CONTROLS-01)', () => {
    it('A.5.2 vem antes de A.5.10 e a busca acha "A.8.2" pelo código', () => {
        apiMock.mockResolvedValue({});
        S.currentProject = { id: 'p1' };
        S.view = 'controls';
        S.controls = ['A.5.10', 'A.8.2', 'A.5.2'].map((cod, i) => ({ id: `x${i}`, project_id: 'p1', title: `${cod} — Política de acesso`, status: 'Missing' }));
        window.renderControls(el('c'), el('h'), el('a'));
        const codigos = () => [...el('c').querySelectorAll('tbody tr td:first-child')].map((td) => td.textContent.trim());
        expect(codigos()).toEqual(['A.5.2', 'A.5.10', 'A.8.2']);
        expect(el('c').querySelector('tbody td:nth-child(2)').textContent).not.toContain('A.5.2'); // o código não se repete na linha
        window.listaBuscar('controles', 'a.8.2');
        expect(codigos()).toEqual(['A.8.2']);
    });
});

describe('uma regra de atraso e selos honestos (D-04)', () => {
    it('ação concluída com prazo passado não está vencida; aberta com prazo passado, sim', () => {
        expect(capaVencida({ status: 'Closed', due_date: '2020-01-01' })).toBe(false);
        expect(capaVencida({ status: 'Open', due_date: '2020-01-01' })).toBe(true);
        expect(capaVencida({ status: 'Open', due_date: '2999-01-01' })).toBe(false);
        expect(capaVencida({ status: 'Open', due_date: null })).toBe(false);
    });
    it('a SoA diz "definidos como aplicáveis", não "cobertura", e a régua diz que conta passos do plano', async () => {
        const fontes = import.meta.glob(['../src/views/compliance.js', '../src/views/painel.js'], { query: '?raw', import: 'default', eager: true });
        const [compliance, painel] = ['compliance', 'painel'].map((n) => Object.entries(fontes).find(([k]) => k.endsWith(`/${n}.js`))[1]);
        expect(compliance).toContain('% definidos como aplicáveis');
        expect(compliance).not.toContain('% de cobertura');
        expect(painel).toContain('Passos do plano de trabalho, não a conformidade dos controles.');
    });
});
