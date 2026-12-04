// UX Etapa 3, n.privacy: prazos com data-limite e "há N dias"; a aba conta como o selo do menu; faixa com ação.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { servir } from './servir-api.js';

vi.mock('../src/router.js', () => ({ navigate: vi.fn(), render: vi.fn() }));

import { S } from '../src/state.js';
import '../src/ui.js';
import { initDelegation } from '../src/delegation.js';
import { diasAte, rotuloDias } from '../src/hoje.js';
import '../src/views/titular.js';

initDelegation();
const B = '/api/v1/projects/p9';
const el = (id) => document.getElementById(id);
const agora = new Date('2026-10-20T15:00:00Z');

describe('diasAte e rotuloDias', () => {
    it('conta dias de calendário em São Paulo e escreve em português', () => {
        expect(diasAte('2026-10-23', null, agora)).toBe(3);
        expect(diasAte('2026-10-18T10:00:00.000Z', null, agora)).toBe(-2);
        expect(diasAte('', null, agora)).toBeNull();
        expect([3, 1, 0, -1, -2].map(rotuloDias)).toEqual(['em 3 dias', 'em 1 dia', 'vence hoje', 'há 1 dia', 'há 2 dias']);
    });
});

const PEDIDOS = [
    { id: 'a', protocolo: 'PT-1', tipo: 'acesso', canal: 'email', recebido_em: '2026-10-01', prazo_em: '2026-10-23', status: 'recebido', situacao_prazo: 'no_prazo' },
    { id: 'b', protocolo: 'PT-2', tipo: 'acesso', canal: 'email', recebido_em: '2026-09-01', prazo_em: '2026-10-18', status: 'recebido', situacao_prazo: 'atrasado' },
    { id: 'c', protocolo: 'PT-3', tipo: 'acesso', canal: 'email', recebido_em: '2026-09-01', prazo_em: '2026-12-30', status: 'recebido', situacao_prazo: 'no_prazo' }, // longe: fora do selo
    { id: 'd', protocolo: 'PT-4', tipo: 'acesso', canal: 'email', recebido_em: '2026-09-01', prazo_em: '2026-09-16', status: 'respondido', situacao_prazo: 'encerrado' },
];
const INC = { id: 'i1', protocolo: 'IN-1', titulo: 'Perda', ciencia_em: '2026-10-10T10:00:00Z', risco_titular: 'relevante', status: 'avaliado', prazo_anpd_em: '2026-10-18T10:00:00.000Z', prazo_titular_em: null,
    comunicacao_anpd_em: null, comunicacao_titular_em: null, situacao_anpd: 'atrasado', situacao_titular: 'sem_prazo' };
const rotas = (extra = {}) => ({ [`GET ${B}/titular-pedidos`]: PEDIDOS, [`GET ${B}/incidentes`]: [INC], 'GET /api/v1/parametros-legais': [], ...extra });
async function abrir(aba, extra) {
    S.titularAba = aba;
    document.body.innerHTML = '<h1 id="h"></h1><div id="a"></div><div id="c"></div><div id="modal-overlay"><div id="modal"><div id="modal-content"></div></div></div>';
    servir(rotas(extra));
    await window.renderTitular(el('c'), el('h'), el('a'));
}

beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(agora);
    S.token = 'tok'; S.user = { role: 'consultor' }; S.activeProject = { id: 'p9' };
    history.replaceState(null, '', '/privacy'); window.render = vi.fn();
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); history.replaceState(null, '', '/'); });

describe('prazos nas listas', () => {
    it('pedido aberto mostra data-limite e "há N dias"; respondido só a data', async () => {
        await abrir('pedidos');
        const t = el('pt-lista').textContent;
        expect(t).toContain('em 3 dias');
        expect(t).toContain('há 2 dias');
        expect(t).not.toMatch(/16\/09\/2026 · /);
    });
    it('aba conta o que o selo do menu conta (aberto com prazo vencido ou em 7 dias) e diz "a tratar"', async () => {
        await abrir('pedidos');
        const abas = [...el('c').querySelectorAll('[data-action="escolherAbaTitular"]')].map((b) => b.textContent);
        expect(abas[0]).toBe('Pedidos do titular (2 a tratar · 1 atrasado)');
        expect(abas[1]).toBe('Incidentes (2 a tratar · 1 atrasado)');
    });
    it('incidente: ANPD mostra a data-limite e "há N dias"', async () => {
        await abrir('incidentes');
        expect(el('in-lista').textContent).toContain('18/10/2026 · há 2 dias');
    });
});

describe('faixa de atraso da ANPD e abertura mínima', () => {
    it('a faixa de atraso traz o botão "Registrar comunicação" que abre a aba Comunicação', async () => {
        await abrir('incidentes', { [`GET ${B}/incidentes/i1`]: INC });
        window.abrirIncidente('p9', 'i1', 'registro');
        await window.renderIncidenteFicha(el('c'), el('h'), el('a'));
        const b = el('in-faixa-anpd').querySelector('button');
        expect(b.textContent).toBe('Registrar comunicação');
        expect(b.getAttribute('data-args')).toContain('comunicacao');
    });
    it('"Registrar incidente" abre com a ciência de agora e o botão "Registrar e abrir"', async () => {
        await abrir('incidentes');
        window.abrirNovoIncidente('p9');
        expect(el('in-ciencia').value).toBe('2026-10-20');
        expect(el('modal-content').textContent).toContain('Registrar e abrir');
    });
});
