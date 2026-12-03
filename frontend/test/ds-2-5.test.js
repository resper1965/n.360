// Alinhamento ao NESS Design System 2.5 (03/12/2026): o que cada ponto promete, lido do arquivo-fonte (docs/superpowers/plans/2026-12-03-ds-2-5-alinhamento.md).
import { describe, it, expect } from 'vitest';
import { renderDataTable } from '../src/ui.js';

const fonte = (g) => Object.values(g)[0];
const CSS = fonte(import.meta.glob('../src/style.css', { query: '?raw', import: 'default', eager: true })).replace(/\/\*[\s\S]*?\*\//g, '');
const bloco = (seletor, css = CSS) => { const i = css.indexOf(seletor); if (i < 0) return ''; return css.slice(i, css.indexOf('}', i) + 1); };
const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const razao = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

describe('tokens (DS 2.5)', () => {
    it('--accent-text-strong no escuro é #7fd6f6 e passa de 4,5:1 sobre fundo, card e elevada', () => {
        const raiz = bloco(':root {');
        expect(raiz).toMatch(/--accent-text-strong:\s*#7fd6f6/);
        for (const s of ['#0e1116', '#16191f', '#1e232b']) expect(razao('#7fd6f6', s)).toBeGreaterThanOrEqual(4.5);
    });
    it('--dur-exit vale 150ms e nenhuma duração de transição/animação do produto passa de 250ms', () => {
        expect(bloco(':root {')).toMatch(/--dur-exit:\s*150ms/);
        expect(bloco(':root {')).toMatch(/--slow:\s*250ms/);
        const longas = [];
        // inline de globals.js e ui.js (style="...transition:transform 0.3s")
        const JS = Object.values(import.meta.glob(['../src/globals.js', '../src/ui.js'], { query: '?raw', import: 'default', eager: true })).join('\n');
        for (const m of (CSS + '\n' + JS).matchAll(/\b(?:transition|animation)\s*:[^;{}]*/g)) {
            if (/infinite|pulse-highlight/.test(m[0]) && !/pulse-node/.test(m[0])) continue; // laços (esqueleto, pulso) e o realce de 3 s de um item novo não são transição de interface
            for (const d of m[0].matchAll(/(?<![\w.-])(\d*\.?\d+)(ms|s)\b/g)) if (parseFloat(d[1]) * (d[2] === 's' ? 1000 : 1) > 250) longas.push(m[0].trim());
        }
        expect(longas).toEqual([]);
    });
});

describe('sem laço decorativo', () => {
    it('só o esqueleto pulsa: pulse-node (roadmap) não anima em laço', () => {
        expect(CSS).not.toMatch(/animation:[^;}]*pulse-node/);
    });
});

describe('saída animada (Dialog, Drawer, Menu)', () => {
    it('o teclado marca a entrada e só a de ponteiro anima', () => {
        const ui = fonte(import.meta.glob('../src/ui.js', { query: '?raw', import: 'default', eager: true }));
        expect(ui).toMatch(/dataset\.entrada\s*=\s*v/);
        expect(ui).toMatch(/'keydown', entrada\('teclado'\)/);
        expect(ui).toMatch(/'pointerdown', entrada\('ponteiro'\)/);
        expect(CSS).toMatch(/:root\[data-entrada="teclado"\] \.modal\s*\{\s*animation:\s*none/);
    });
    it('o modal sai por opacidade em --dur-exit, sem capturar clique e sem JS de atraso', () => {
        expect(bloco('.modal-overlay {')).toMatch(/opacity:\s*0[^}]*pointer-events:\s*none/);
        expect(bloco('.modal-overlay.open {')).toMatch(/opacity:\s*1/);
        expect(CSS).toMatch(/:root\[data-entrada="ponteiro"\] \.modal-overlay\s*\{[^}]*opacity var\(--dur-exit\)[^}]*display var\(--dur-exit\) allow-discrete/);
        expect(CSS).toMatch(/@starting-style\s*\{\s*\.modal-overlay\.open\s*\{\s*opacity:\s*0/);
    });
    it('a gaveta do celular desliza para fora em --dur-exit e o scrim esmaece', () => {
        expect(CSS).toMatch(/\.sidebar\.collapsed\s*\{[^}]*visibility:\s*hidden[^}]*translateX\(-100%\)/);
        expect(CSS).toMatch(/:root\[data-entrada="ponteiro"\] \.sidebar\.collapsed\s*\{[^}]*transform var\(--dur-exit\)[^}]*visibility 0s linear var\(--dur-exit\)/);
        expect(CSS).toMatch(/:root\[data-entrada="ponteiro"\] \.gaveta-scrim\s*\{[^}]*opacity var\(--dur-exit\)/);
    });
    it('menus e popovers (mais ações, conta, avisos) esmaecem ao fechar', () => {
        const r = CSS.match(/:root\[data-entrada="ponteiro"\] :is\(([^)]*)\)\s*\{[^}]*opacity var\(--dur-exit\)[^}]*allow-discrete/);
        expect(r?.[1]).toMatch(/\.mais-acoes-lista/);
        expect(r?.[1]).toMatch(/\.account-menu/);
        expect(r?.[1]).toMatch(/\.notif-dropdown/);
    });
    it('o scrim tem posição e fundo próprios (esmaece de verdade) e não captura clique ao sair', () => {
        const m = CSS.slice(CSS.lastIndexOf('@media (max-width: 640px)'));
        expect(m).toMatch(/\n\s*\.gaveta-scrim \{ position:\s*fixed[^}]*inset:\s*0[^}]*z-index:\s*90[^}]*background:/);
        expect(bloco('.gaveta-scrim[hidden]', m)).toMatch(/pointer-events:\s*none/);
    });
    it('movimento reduzido tira também o atraso de visibility da gaveta', () => {
        expect(CSS).toMatch(/prefers-reduced-motion: reduce\)\s*\{[^}]*\.sidebar\.collapsed\s*\{[^}]*visibility 0s/);
    });
    it('movimento reduzido continua zerando as durações', () => {
        expect(CSS).toMatch(/prefers-reduced-motion: reduce\)\s*\{\s*\*, \*::before, \*::after\s*\{[^}]*transition-duration:\s*0\.01ms/);
    });
});

describe('DataTable (DS 2.5)', () => {
    const cols = [{ label: 'Código', key: 'c', code: true }, { label: 'Qtd', key: 'q', align: 'right' }];
    it('número com ponto no milhar; ausente ou inválido vira "—" com texto para leitor de tela', () => {
        const h = renderDataTable(cols, [{ c: 'A-1', q: 1234567 }, { c: 'A-2', q: null }, { c: 'A-3', q: NaN }, { c: 'A-4' }]);
        expect(h).toContain('1.234.567');
        expect(h.match(/<span aria-hidden="true">—<\/span><span class="sr-only">sem valor<\/span>/g)).toHaveLength(3);
    });
    it('o mesmo vale para linha em array', () => {
        const h = renderDataTable(['A', 'B'], [[1500, undefined]]);
        expect(h).toContain('1.500');
        expect(h).toContain('sem valor');
    });
    it('texto continua escapado e zero é número, não ausente', () => {
        const h = renderDataTable(cols, [{ c: '<b>x</b>', q: 0 }]);
        expect(h).toContain('&lt;b&gt;x&lt;/b&gt;');
        expect(h).not.toContain('sem valor');
    });
    it('coluna code usa a classe mono sem quebra; cabeçalho limita a duas linhas', () => {
        const h = renderDataTable(cols, [{ c: 'A-1', q: 1 }]);
        expect(h).toContain('<td class="tbl-code"');
        expect(bloco('.tbl-code')).toMatch(/font-family:\s*var\(--font-mono\)[^}]*white-space:\s*nowrap/);
        expect(h).toContain('<span class="th-rot"');
        expect(bloco('.th-rot')).toMatch(/-webkit-line-clamp:\s*2/);
    });
    it('vazio diz "Nenhum registro."', () => {
        expect(renderDataTable(cols, [])).toContain('Nenhum registro.');
    });
});

describe('quebra de linha em 320 px (DS 2.5)', () => {
    it('botão com rótulo longo quebra em vez de estourar', () => {
        const r = bloco('.btn-primary, .btn-secondary, .btn-ghost, .btn {') || bloco('.btn, .btn-primary');
        expect(r).toMatch(/white-space:\s*normal/);
        expect(r).toMatch(/max-width:\s*100%/);
        expect(r).toMatch(/overflow-wrap:\s*break-word/);
    });
    it('não usa overflow-wrap: anywhere em botão nem título (tira a largura mínima e quebra palavra no meio)', () => {
        expect(bloco('.btn, .btn-primary, .btn-secondary, .btn-ghost {')).toMatch(/overflow-wrap:\s*break-word/);
        expect(bloco('.page-title {')).not.toMatch(/anywhere/);
        expect(bloco('.btn, .btn-primary, .btn-secondary, .btn-ghost {')).not.toMatch(/anywhere/);
    });
    it('cabeçalho de página: título e ações quebram sem se sobrepor', () => {
        expect(bloco('.page-title {')).toMatch(/min-width:\s*0/);
        expect(bloco('.page-title {')).toMatch(/overflow-wrap:\s*break-word/);
        expect(bloco('.page-header-band .header-actions-group {')).toMatch(/flex-wrap:\s*wrap/);
    });
    it('tooltip da trilha recolhida quebra em até 240 px', () => {
        const r = bloco('.sidebar-nav .tooltip {');
        expect(r).toMatch(/white-space:\s*normal/);
        expect(r).toMatch(/max-width:\s*240px/);
    });
    it('abas já rolam na horizontal com rótulo numa linha', () => {
        expect(bloco('.abas {')).toMatch(/overflow-x:\s*auto/);
        expect(bloco('.aba {')).toMatch(/white-space:\s*nowrap/);
    });
});
