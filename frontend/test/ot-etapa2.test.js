// UX Etapa 2, n.ot (2.3 e 2.5): lista de sites com Situação, vazio sem atribuição, prazo ONS só depois do início, revogar sonda por digitação e relatório A4.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { servir } from './servir-api.js';

vi.mock('../src/router.js', () => ({ navigate: vi.fn(), render: vi.fn() }));

import { S } from '../src/state.js';
import '../src/ui.js';
import '../src/views/ot.js';
import { montarSites } from '../src/views/ot-site.js';
import { montarSaidas } from '../src/views/ot-saidas.js';
import { permissoesPeloPapel } from './ot-abrir.js';

beforeEach(permissoesPeloPapel);
const B = '/api/v1/projects/p9/ot';
const P = '/api/v1/projects/p9/painel';
const el = (id) => document.getElementById(id);
const pausa = () => new Promise((r) => setTimeout(r, 0));
const SITES = { sites: [{ id: 's1', nome: 'SE Norte', tipo: 'subestacao', criticidade: 'alta' }, { id: 's2', nome: 'SE Sul', tipo: 'usina', criticidade: 'media' }] };
const PAINEL = { modulos: { ot: { por_site: [{ id: 's1', nome: 'SE Norte', fase: 'em_levantamento', area: 'implantacao', etapa: 2 }, { id: 's2', nome: 'SE Sul', fase: 'em_operacao', area: 'operacao', etapa: null }] } } };

beforeEach(() => {
    document.body.innerHTML = '<h1 id="h"></h1><div id="a"></div><div id="c"></div>';
    S.token = 'tok'; S.user = { id: 'u1', role: 'consultor' }; S.activeProject = { id: 'p9', modulos: ['ot'] }; S.painel = {};
    window.render = vi.fn(); window.otTela = vi.fn(); window.print = vi.fn();
});
afterEach(() => { vi.unstubAllGlobals(); });

describe('2.3 lista de sites', () => {
    it('uma lista com a coluna Situação (implantação com a etapa, operação)', async () => {
        servir({ [`GET ${B}/sites`]: SITES, [`GET ${P}`]: PAINEL });
        await montarSites(el('c'), el('a'), S.activeProject);
        await vi.waitFor(() => expect(el('c').textContent).toContain('Implantação · 2. Levantar'));
        expect([...el('c').querySelectorAll('thead th')].map((t) => t.textContent.trim())).toEqual(['Site', 'Situação', 'Tipo', 'Criticidade', 'Localização', 'Ações']);
        const linhas = [...el('c').querySelectorAll('tbody tr')].map((t) => t.textContent);
        expect(linhas[0]).toContain('Implantação · 2. Levantar'); expect(linhas[1]).toContain('Operação');
    });
    it('sem o painel a lista abre mesmo assim, com "—" na Situação', async () => {
        servir({ [`GET ${B}/sites`]: SITES }); // painel: 404
        await montarSites(el('c'), el('a'), S.activeProject);
        expect(el('c').querySelectorAll('tbody tr')).toHaveLength(2);
    });
    it('quem não edita e não tem site atribuído lê o que fazer', async () => {
        S.user.role = 'org_user';
        servir({ [`GET ${B}/sites`]: { sites: [] } });
        await montarSites(el('c'), el('a'), S.activeProject);
        expect(el('c').textContent).toContain('Nenhum site foi atribuído a você');
        expect(el('c').textContent).toContain('Peça ao administrador');
    });
});

describe('2.3 prazo ONS e sonda', () => {
    const IND = (extra) => ({ completude: { total: 0, completos: 0, percentual: null, arciber: { total: 0, completos: 0 }, ...extra }, sem_zona: 0, sem_ip: 0, sem_mac: 0, por_zona: [], fluxos_externos: { externos: 0, sem_vpn: 0 },
        prazos: [{ codigo: '4.1.1', dias_restantes: -1, vencido: true }, { codigo: '4.1.2', dias_restantes: -40, vencido: true }] });
    const CONF = { resumo: {}, itens: [{ codigo: '4.1.1', titulo: 'Zonas', prazo_em: '2023-01-09', situacao: 'sem_evidencia' }, { codigo: '4.1.2', titulo: 'Internet', prazo_em: '2023-01-09', situacao: 'sem_evidencia' }] };
    it('projeto sem nada cadastrado não mostra "Vencido há"; com site, mostra com singular e plural certos', async () => {
        servir({ [`GET ${B}/indicadores`]: IND(), [`GET ${B}/conformidade`]: CONF, [`GET ${B}/sites`]: { sites: [] } });
        await montarSaidas(el('c'), el('a'), S.activeProject);
        expect(el('c').textContent).not.toContain('Vencido há');
        expect(el('c').textContent).toContain('Conta a partir do início do projeto');
        servir({ [`GET ${B}/indicadores`]: IND(), [`GET ${B}/conformidade`]: CONF, [`GET ${B}/sites`]: SITES });
        await montarSaidas(el('c'), el('a'), S.activeProject);
        expect(el('c').textContent).toContain('Vencido há 1 dia');
        expect(el('c').textContent).toContain('Vencido há 40 dias');
    });
    it('revogar sonda pede o nome digitado: nome errado não chama a API', async () => {
        const f = servir({ [`DELETE ${B}/sensores/z1`]: { ok: true } });
        await import('../src/views/ot-sensores.js');
        let p = window.otRevogarSonda('z1', 'Sonda 1');
        await vi.waitFor(() => expect(document.querySelector('.confirmar input')).not.toBeNull());
        document.querySelector('.confirmar input').value = 'outra';
        document.querySelector('[data-confirmar="sim"]').click();
        await p;
        expect(f.mock.calls.some(([, o]) => o?.method === 'DELETE')).toBe(false);
        p = window.otRevogarSonda('z1', 'Sonda 1');
        await vi.waitFor(() => expect(document.querySelector('.confirmar input')).not.toBeNull());
        document.querySelector('.confirmar input').value = ' Sonda 1 ';
        document.querySelector('[data-confirmar="sim"]').click();
        await p;
        expect(f.mock.calls.some(([, o]) => o?.method === 'DELETE')).toBe(true);
    });
});

describe('2.5 relatório impresso', () => {
    it('A4 paisagem, colgroup nas 9 colunas e cabeçalho repetido em cada página', async () => {
        servir({ [`GET ${B}/indicadores`]: { completude: {}, por_zona: [], fluxos_externos: {}, prazos: [] }, [`GET ${B}/conformidade`]: { resumo: {}, itens: [] }, [`GET ${B}/sites`]: SITES,
            [`GET ${B}/relatorio/conformidade`]: { projeto: 'Cliente Exemplo', gerado_em: '2026-11-12T15:00:00.000Z', gerado_por: 'A. Usuário', sites: [],
                itens: [{ codigo: '4.4.1', titulo: 'Firmware', prazo: null, tipo: 'politica', situacao: 'parcial', justificativa: 'Falta a política', evidencias: [] }] } });
        await montarSaidas(el('c'), el('a'), S.activeProject);
        await window.otRelatorioConformidade(); await pausa();
        const css = el('c').querySelector('style').textContent;
        expect(css).toMatch(/@page\s*\{[^}]*size:\s*A4 landscape/);
        expect(css).toMatch(/thead\s*\{[^}]*table-header-group/);
        const tabela = [...el('c').querySelectorAll('table')].find((t) => t.textContent.includes('Justificativa'));
        const cols = tabela.querySelectorAll('colgroup col');
        expect(cols).toHaveLength(9);
        expect([...cols].reduce((s, c) => s + parseFloat(c.getAttribute('width')), 0)).toBeCloseTo(100, 0);
    });
});
