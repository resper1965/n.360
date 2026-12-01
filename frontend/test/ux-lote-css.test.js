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
        expect(r).toMatch(/overflow-x:\s*auto/);
        expect(r).not.toMatch(/overflow:\s*visible/);
        expect(r).toMatch(/border:\s*1px solid var\(--border\)/);
    });
    it('a primeira coluna fica fixa à esquerda acima de 640 px, com fundo opaco', () => {
        const m = media('(min-width: 641px)');
        expect(m).toMatch(/\.table-container (tbody td|th):first-child[^{]*\{[^}]*position:\s*sticky[^}]*left:\s*0/);
        expect(m).toMatch(/background:\s*var\(--bg\)/);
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
        expect(m).toMatch(/\.gaveta-scrim:not\(\[hidden\]\)\s*\{[^}]*position:\s*fixed[^}]*inset:\s*0[^}]*background:\s*rgb\(var\(--shade\)/);
    });
    it('na trilha todos os grupos aparecem e cada item mostra o rótulo sob o ícone', () => {
        const m = media('(max-width: 640px)');
        expect(m).toMatch(/\.sidebar\.collapsed \.sidebar-group\s*\{[^}]*max-height:\s*none[^}]*visibility:\s*visible/);
        expect(m).toMatch(/\.sidebar\.collapsed \.sidebar-nav\s*\{[^}]*flex-direction:\s*column/);
        expect(m).toMatch(/\.sidebar\.collapsed \.sidebar-nav-text\s*\{[^}]*position:\s*static[^}]*width:\s*auto[^}]*clip-path:\s*none/);
    });
    it('o painel de notificações cabe na tela e os avisos têm alvo de 44 px', () => {
        const m = media('(max-width: 640px)');
        expect(m).toMatch(/\.notif-dropdown\s*\{[^}]*max-height:\s*60vh/);
        expect(m).toMatch(/\.notif-item\s*\{[^}]*min-height:\s*44px/);
    });
});
