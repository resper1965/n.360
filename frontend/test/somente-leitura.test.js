// PR-31 (UX-T23, CL-glob-03, UX-T18, CL-glob-04): o leitor (client) e o colaborador (org_user) não veem botão de escrita
// que o servidor recusa com 403 (src/middleware/auth.ts, "Read-only role cannot perform write operations").
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { resposta } from './servir-api.js';

vi.mock('../src/router.js', () => ({ navigate: vi.fn(), render: vi.fn() }));

import { S } from '../src/state.js';
import '../src/ui.js';
import '../src/globals.js';
import { initDelegation } from '../src/delegation.js';
import { somenteLeitura } from '../src/somente-leitura.js';
import '../src/views/grc.js';
import '../src/views/monitor.js';
import '../src/views/compliance.js';
import grc from '../src/views/grc.js?raw';
import monitor from '../src/views/monitor.js?raw';
import compliance from '../src/views/compliance.js?raw';
import { identidade } from '../src/views/painel.js';

initDelegation();

const ESCRITA = ['+ Novo Risco', 'Novo risco', 'Assinar CEO', 'Revisar (Líder SGSI)', 'Editar Ata', '+ Nova Análise Crítica', 'Nova análise crítica', 'Avaliar com IA', 'Ligar a controles', 'Requisitos e validade', 'Definir validade'];
const tudo = () => new Promise((ok) => setTimeout(ok, 0));
async function esperar(cond) { for (let i = 0; i < 40 && !cond(); i++) await tudo(); }
const textos = () => document.body.textContent;

function servidor(rotas) {
    const reqs = [];
    vi.stubGlobal('fetch', vi.fn(async (url, opts = {}) => {
        const k = `${opts.method || 'GET'} ${new URL(url, 'http://localhost').pathname}`;
        reqs.push(k);
        return k in rotas ? resposta(rotas[k]) : resposta({ error: `API route not found: ${k}` }, 404);
    }));
    return reqs;
}

beforeEach(() => {
    document.body.innerHTML = '<div id="main-content"></div><div id="header-title"></div><div id="header-actions"></div>';
    S.token = 'tok';
    S.activeProject = { id: 'p9', modules: ['iso'] };
    S.projects = [S.activeProject];
    window.render = vi.fn();
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('somenteLeitura(user)', () => {
    it('vale para o leitor e o colaborador; não para quem escreve', () => {
        expect(somenteLeitura({ role: 'client' })).toBe(true);
        expect(somenteLeitura({ role: 'org_user' })).toBe(true);
        for (const role of ['org_admin', 'consultor', 'platform_admin', 'consultoria_admin']) expect(somenteLeitura({ role })).toBe(false);
        expect(somenteLeitura(null)).toBe(false);
    });
});

describe('catraca: as telas não decidem papel pela comparação isolada com org_user', () => {
    it('grc, monitor e compliance usam somenteLeitura', () => {
        for (const src of [grc, monitor, compliance]) {
            expect(src).toContain('somenteLeitura(S.user)');
            expect(src).not.toMatch(/role === 'org_user'/);
        }
    });
});

const CTRL = { id: 'c1', title: 'A.5.1 Políticas', standard: 'ISO 27001:2022', status: 'Missing', maturity: 1, description: 'texto gravado' };
const EVID = { id: 'e1', file_name: 'politica.pdf', file_size: 2048, file_hash: 'ab'.repeat(32), control_id: 'c1', control_ids: ['c1'], evaluation_status: 'pending' };
const MGMT = { id: 'm1', review_date: '2026-10-01', status: 'Planned', title: 'Reunião' };
const ROTAS = {
    'GET /api/v1/projects/p9/risks': [{ id: 'r1', idr: 1, asset: 'ERP', threat: 'Vazamento', impact: 3, probability: 3, risk_level: 'Medium', status: 'Open' }],
    'GET /api/v1/projects/p9/management-reviews': [MGMT],
    'GET /api/v1/projects/p9/controls': [CTRL],
    'GET /api/v1/projects/p9/traceability': [],
    'GET /api/v1/projects/p9/evidence': [EVID],
};
const tela = async (fn) => {
    servidor(ROTAS);
    await window[fn](document.getElementById('main-content'), document.getElementById('header-title'), document.getElementById('header-actions'));
    await tudo();
};

describe.each(['client', 'org_user'])('papel %s: nenhuma tela emite botão de escrita', (role) => {
    beforeEach(() => { S.user = { role, client_project_id: 'p9' }; });

    it.each([['Riscos', 'renderRisks'], ['Análise crítica', 'renderManagementReview'], ['SoA', 'renderSoA'], ['Evidências', 'renderEvidence']])('%s', async (_n, fn) => {
        await tela(fn);
        const botoes = [...document.querySelectorAll('button, [data-action]')].map((b) => b.textContent.trim());
        for (const t of ESCRITA) expect(botoes).not.toContain(t);
        expect(document.querySelector('[data-action="openNewRiskModal"], [data-action="openNewMgmtReviewModal"], [data-action="batchMarkImplemented"]')).toBeNull();
        expect(document.body.innerHTML).not.toContain('signEvidence');
    });

    it('Riscos e Análise crítica mostram "Somente leitura" no lugar do botão', async () => {
        await tela('renderRisks');
        expect(document.getElementById('header-actions').textContent).toContain('Somente leitura');
        await tela('renderManagementReview');
        expect(document.getElementById('header-actions').textContent).toContain('Somente leitura');
    });

    it('SoA: justificativa readonly, sem gatilho de gravação, maturidade travada', async () => {
        await tela('renderSoA');
        const campo = document.querySelector('.soa-justification-input');
        expect(campo).not.toBeNull();
        expect(campo.hasAttribute('readonly')).toBe(true);
        expect(campo.hasAttribute('data-action-blur')).toBe(false);
        expect(document.querySelector('select[data-action-change="updateControlMaturity"]').disabled).toBe(true);
        expect(document.querySelector('[data-action="toggleSoAApplicability"]')).toBeNull();
        expect(document.querySelector('.soa-check, .soa-check-all')).toBeNull();
    });
});

describe('quem escreve continua vendo os botões', () => {
    it('consultor: "+ Novo Risco", justificativa editável, "Assinar CEO"', async () => {
        S.user = { role: 'consultor' };
        await tela('renderRisks');
        expect(document.getElementById('header-actions').innerHTML).toContain('openNewRiskModal');
        await tela('renderSoA');
        expect(document.querySelector('.soa-justification-input').hasAttribute('readonly')).toBe(false);
        expect(document.querySelector('.soa-justification-input').getAttribute('data-action-blur')).toBe('__saveSoAJustification');
        expect(document.querySelector('[data-action="toggleSoAApplicability"]')).not.toBeNull();
        expect(document.querySelector('.soa-check')).not.toBeNull();
        await tela('renderEvidence');
        expect(document.body.innerHTML).toContain('signEvidence');
    });
});

describe('CL-glob-03: justificativa da SoA', () => {
    beforeEach(() => { S.user = { role: 'consultor' }; });

    it('sair do campo sem mudar o valor não grava', async () => {
        const reqs = servidor({});
        document.body.innerHTML = '<input id="j" value="texto" />';
        const el = document.getElementById('j');
        const original = window.saveSoAJustification;
        window.saveSoAJustification = vi.fn().mockResolvedValue(true);
        await window.__saveSoAJustification('c1', false, el);
        expect(window.saveSoAJustification).not.toHaveBeenCalled();
        el.value = 'novo texto';
        await window.__saveSoAJustification('c1', false, el);
        expect(window.saveSoAJustification).toHaveBeenCalledWith('c1', 'novo texto');
        await window.__saveSoAJustification('c1', false, el);
        expect(window.saveSoAJustification).toHaveBeenCalledTimes(1);
        expect(reqs).toEqual([]);
        window.saveSoAJustification = original;
    });

    it('após erro do servidor, sair do campo de novo tenta gravar', async () => {
        window.currentSoAControls = [{ id: 'c1', description: 'a' }];
        document.body.innerHTML = '<input id="j" value="a" />';
        const el = document.getElementById('j');
        el.value = 'b';
        servidor({});
        await window.__saveSoAJustification('c1', false, el);
        expect(el.dataset.gravado).toBeUndefined();
        const reqs = servidor({ 'PUT /api/v1/controls/c1': { ok: true } });
        await window.__saveSoAJustification('c1', false, el);
        expect(reqs).toEqual(['PUT /api/v1/controls/c1']);
        expect(el.dataset.gravado).toBe('b');
    });

    it('o leitor nunca grava justificativa (nenhum PUT)', async () => {
        S.user = { role: 'client' };
        const reqs = servidor({});
        await window.saveSoAJustification('c1', 'x');
        expect(reqs).toEqual([]);
    });
});

describe('UX-T18: loadAssessments', () => {
    it('o leitor e o cliente não pedem /assessments; a equipe com comercial ativo pede', async () => {
        for (const role of ['client', 'org_user', 'org_admin']) {
            S.user = { role, comercial_ativo: true };
            const reqs = servidor({});
            await window.loadAssessments();
            expect(reqs).toEqual([]);
        }
        S.user = { role: 'consultor', comercial_ativo: true };
        const reqs = servidor({ 'GET /api/v1/assessments': [] });
        await window.loadAssessments();
        expect(reqs).toEqual(['GET /api/v1/assessments']);
    });
});

describe('CL-glob-04', () => {
    it.each([['client', 'Ver dados da empresa'], ['org_user', 'Ver dados da empresa'], ['org_admin', 'Completar o cadastro'], ['consultor', 'Completar o cadastro']])('painel, %s: botão "%s"', (role, rotulo) => {
        S.user = { role };
        const html = identidade({ empresa: {}, modulos: {} }, { id: 'p9' });
        expect(html).toContain(`>${rotulo}</button>`);
    });
});

// D-30 / Etapa 7: o leitor só dá ciência; a regra é a de src/leitor-escritas.ts.
import { podeDecidirPedido } from '../src/somente-leitura.js';
import { PAPEL_LEITOR, leitorPodeDecidir } from '../../src/leitor-escritas.ts';

describe('D-30: front e servidor com a mesma regra do leitor', () => {
    it('podeDecidirPedido concorda com leitorPodeDecidir do servidor, para todo papel e decisão', () => {
        for (const papel of ['ciente', 'ciso', 'ceo']) for (const decisao of ['aprovar', 'recusar']) {
            expect(podeDecidirPedido({ role: PAPEL_LEITOR }, papel, decisao), `${papel}/${decisao}`).toBe(leitorPodeDecidir(papel, decisao));
            for (const role of ['org_user', 'org_admin', 'consultor']) expect(podeDecidirPedido({ role }, papel, decisao)).toBe(true);
        }
    });
});

describe('modal do pedido para o leitor', () => {
    const PEDIDO = (papel) => ({ id: 'pd1', tipo: 'dpia', titulo: 'RIPD Exemplo', papel_exigido: papel, status: 'aberto', hash: 'a'.repeat(64), criado_por: 'cons@exemplo.test', criado_em: '2026-10-04T10:00:00Z', conteudo: {} });
    const abrir = async (role, papel) => {
        S.user = { role };
        servidor({ 'GET /api/v1/pedidos/pd1': { pedido: PEDIDO(papel), destinatario: { status: 'pendente' } } });
        document.body.insertAdjacentHTML('beforeend', '<div id="modal-overlay"><div id="modal"><div id="modal-content"></div></div></div>');
        await import('../src/views/meus-pedidos.js');
        await window.abrirPedido('pd1');
        return document.getElementById('modal-content');
    };
    it('ciência: o leitor confirma, sem Recusar', async () => {
        const m = await abrir('client', 'ciente');
        expect(m.textContent).toContain('Confirmar ciência');
        expect(m.querySelector('[data-action="recusarPedido"]')).toBeNull();
    });
    it('decisão: o leitor não vê Aprovar nem Recusar; o colaborador vê os dois', async () => {
        const m = await abrir('client', 'ciso');
        expect(m.querySelector('#pd-form')).toBeNull();
        expect(m.textContent).toContain('A decisão é do colaborador ou do gestor');
    });
    it('colaborador: Aprovar e Recusar', async () => {
        const m = await abrir('org_user', 'ciso');
        expect(m.querySelector('[data-action="recusarPedido"]')).not.toBeNull();
        expect(m.querySelector('button[type="submit"]').textContent).toBe('Aprovar');
    });
});
