// Lote de CSS e atributos da auditoria de UX/UI (PR-03 e PR-04 do plano + quick wins): o que cada correção promete, lido do arquivo-fonte.
import { describe, it, expect } from 'vitest';
import { renderDataTable } from '../src/ui.js';

// import.meta.glob (não readFileSync + URL): o ambiente do Vitest não serve import.meta.url como file://.
const fonte = (g) => Object.values(g)[0];
const CSS = fonte(import.meta.glob('../src/style.css', { query: '?raw', import: 'default', eager: true })).replace(/\/\*[\s\S]*?\*\//g, '');
// Regra cujo seletor contém `seletor` (primeira ocorrência), até a chave de fechamento.
const bloco = (seletor, css = CSS) => { const i = css.indexOf(seletor); if (i < 0) return ''; return css.slice(i, css.indexOf('}', i) + 1); };
// Corpo do último `@media <cond>` (até o fim do arquivo, basta para o bloco do celular).
const media = (cond) => { const i = CSS.lastIndexOf(`@media ${cond}`); return i < 0 ? '' : CSS.slice(i); };

describe('tabelas (PR-03)', () => {
    it('o contêiner rola na horizontal e leva a borda, sem overflow:visible', () => {
        const r = bloco('.table-container {');
        expect(r).toMatch(/overflow:\s*auto/);
        expect(r).toMatch(/max-height:\s*70vh/); // o sticky do cabeçalho precisa de um contêiner que rola na vertical
        expect(r).not.toMatch(/overflow:\s*visible/);
        expect(r).toMatch(/border:\s*1px solid var\(--border\)/);
    });
    it('a primeira coluna fica fixa à esquerda acima de 640 px, com fundo opaco', () => {
        const m = media('(min-width: 641px)');
        expect(m).toMatch(/\.table-container (tbody td|th):first-child[^{]*\{[^}]*position:\s*sticky[^}]*left:\s*0/);
        expect(m).toMatch(/background:\s*var\(--tbl-bg, var\(--bg\)\)/);
    });
    it('renderDataTable marca a região rolável: foco, nome e sem estilo inline no contêiner', () => {
        const html = renderDataTable(['A', 'B'], [['1', '2']], { rotulo: 'Evidências' });
        const abre = html.match(/<div class="table-container"[^>]*>/)[0];
        expect(abre).toContain('role="region"');
        expect(abre).toContain('tabindex="0"');
        expect(abre).toContain('aria-label="Evidências"');
        expect(abre).not.toContain('style=');
        expect(html).toMatch(/<table>/);
        expect(renderDataTable(['A'], [['1']])).toContain('aria-label="Tabela de dados"');
    });
});

describe('alvos de toque (PR-04)', () => {
    it('em tela de toque botões, itens do menu, campos e marcações têm 44 px', () => {
        const m = media('(pointer: coarse)');
        for (const sel of ['.btn', '.sidebar-nav', '.sidebar-label', '.form-input', '.form-select']) expect(m, sel).toContain(sel);
        expect(m).toMatch(/min-height:\s*44px/);
        expect(m).toMatch(/label:has\(> input\[type="checkbox"\]\)/);
    });
    it('até 640 px o botão da gaveta e o sino têm 44x44 e a régua do Painel vira uma coluna', () => {
        const m = media('(max-width: 640px)');
        expect(m).toMatch(/\.sidebar-toggle\s*\{[^}]*width:\s*44px[^}]*height:\s*44px/);
        expect(m).toMatch(/\.notif-badge\s*\{[^}]*min-width:\s*44px[^}]*min-height:\s*44px/);
        expect(m).toMatch(/\.pn-regua\s*\{[^}]*grid-template-columns:\s*1fr/);
    });
});

describe('gaveta e trilha no celular (PR-04b)', () => {
    it('o scrim só existe até 640 px, abaixo da gaveta e acima do conteúdo, com a cor do token', () => {
        expect(bloco('.gaveta-scrim {')).toMatch(/display:\s*none/);
        const m = media('(max-width: 640px)');
        expect(m).toMatch(/\.gaveta-scrim\s*\{[^}]*position:\s*fixed[^}]*inset:\s*0[^}]*background:\s*rgb\(var\(--shade\)/);
    });
    it('até 640 px não há trilha: o conteúdo sem recuo, a gaveta fixa sobre ele e fechada fora do teclado', () => {
        const m = media('(max-width: 640px)');
        expect(m).not.toMatch(/padding-left:\s*var\(--side-w-rail\)/);
        expect(m).toMatch(/\.sidebar\s*\{[^}]*position:\s*fixed/);
        expect(m).toMatch(/\.sidebar\.collapsed\s*\{[^}]*visibility:\s*hidden/);
        expect(m).not.toMatch(/side-w-rail|sidebar-nav-text/);
    });
    it('o botão "Abrir menu" tem 44x44, só aparece no celular e o HTML o declara com nome e aria-expanded', () => {
        const base = bloco('.menu-abrir {');
        expect(base).toMatch(/display:\s*none/);
        expect(base).toMatch(/width:\s*44px[^}]*height:\s*44px/);
        expect(media('(max-width: 640px)')).toMatch(/\.menu-abrir\s*\{[^}]*display:\s*inline-flex/);
        const html = Object.values(import.meta.glob('../login.html', { query: '?raw', import: 'default', eager: true }))[0];
        expect(html).toMatch(/<button[^>]*id="abrir-menu"[^>]*aria-label="Abrir menu"[^>]*aria-expanded="false"[^>]*aria-controls="sidebar"/);
    });
    it('o painel de notificações cabe na tela e os avisos têm alvo de 44 px', () => {
        const m = media('(max-width: 640px)');
        expect(m).toMatch(/\.notif-dropdown\s*\{[^}]*max-height:\s*60vh/);
        expect(m).toMatch(/\.notif-item\s*\{[^}]*min-height:\s*44px/);
    });
});

// Textos e atributos por tela: lidos do fonte (a tela inteira exigiria o servidor de dados de cada uma).
const SRC = (nome) => Object.entries(import.meta.glob('../src/**/*.js', { query: '?raw', import: 'default', eager: true })).find(([k]) => k.endsWith(`/${nome}`))[1];

describe('textos por tela', () => {
    it('acentos no assessment e na declaração de ciência', () => {
        const a = SRC('data/assessment.js');
        for (const t of ['Qualificação e Perfil', 'Escopo e Abrangência', 'Ambiente Tecnológico', 'Governança e Liderança', 'Documentação e Políticas']) expect(a, t).toContain(t);
        expect(a).not.toMatch(/Qualificacao|Abrangencia|Tecnologico|Governanca|Documentacao/);
        const c = SRC('views/compliance.js');
        expect(c).toContain('Declare ciência de forma eletrônica');
        expect(c).not.toMatch(/ciencia eletronica|Declare ciencia/);
    });
    it('a coluna de rastros da SoA diz "Riscos" e "Evidências", não R: e E:', () => {
        const c = SRC('views/compliance.js');
        expect(c).toMatch(/Riscos \$\{risksCount\}/);
        expect(c).toMatch(/Evidências \$\{evidenceCount\}/);
        expect(c).not.toMatch(/\bR: \$\{risksCount\}|\bE: \$\{evidenceCount\}/);
    });
    it('Métricas do SGSI, "Salvar alterações" e "Voltar às auditorias"', () => {
        const m = SRC('views/monitor.js');
        expect(m).toContain("'Métricas do SGSI'");
        expect(m).not.toContain('Salvar Alterações');
        expect(SRC('views/grc.js')).toContain('Voltar às auditorias</button>');
    });
    it('a decisão da base é de quem lê, exceto quem a pediu', () => {
        expect(SRC('views/ot-base.js')).toContain("'Sua decisão: aprovar a base'");
    });
    it('o erro de carga dos Desvios usa o estado de erro com "Tentar de novo"', () => {
        const d = SRC('views/ot-desvios.js');
        expect(d).toMatch(/falhaDeCarga\(c, a, 'Não foi possível carregar os desvios do n\.ot\.', e\)/);
    });
    it('Partes: o vazio traz o botão "Importar do projeto"; Terceiros: o select de responsável começa em "Escolher pessoa…"', () => {
        expect(SRC('views/partes.js')).toMatch(/vazio: \{ acao: editar \? `<button[^`]*data-action="importarPartes"[^`]*Importar do projeto/);
        expect(SRC('views/terceiros.js')).toContain('<option value="">Escolher pessoa…</option>');
    });
});

describe('ajustes da revisão', () => {
    it('impressão: a tabela não corta nem leva fundo', () => {
        expect(CSS).toMatch(/@media print\s*\{\s*\.table-container\s*\{[^}]*overflow:\s*visible[^}]*background:\s*none/);
    });
    it('dentro de .card o fundo da 1ª coluna, do cabeçalho e da sombra é o do cartão', () => {
        expect(CSS).toMatch(/\.card \.table-container\s*\{\s*--tbl-bg:\s*var\(--surface\)/);
        expect(CSS).toMatch(/background:\s*var\(--tbl-bg, var\(--bg\)\)/);
    });
    it('a lista dá à tabela o nome da unidade', () => {
        expect(SRC('lista.js')).toContain('{ rotulo: L.cfg.unidade');
        expect(SRC('views/ot-site.js')).toMatch(/c\.innerHTML = renderCartoes\(\['Site'[\s\S]*?\{ acao: 5,[^}]*\}\)/); // a lista navegável de Sites (montarSites) também vira cartões
        expect(SRC('views/organizar-politicas.js')).toMatch(/organizar-sem-cobertura', unidade: 'Controles'/);
    });
});

describe('gaveta: impressão e menu de conta', () => {
    it('o scrim não sai na impressão', () => {
        expect(CSS).toMatch(/@media print\s*\{\s*\.gaveta-scrim\s*\{\s*display:\s*none/);
    });
    it('o menu de conta fecha a gaveta antes de abrir modal ou tela, no celular', () => {
        expect(SRC('globals.js')).toMatch(/accountMenuAction[\s\S]{0,400}max-width: 640px[\s\S]{0,200}toggleSidebar\(\)/);
    });
});
