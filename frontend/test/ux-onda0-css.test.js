// Onda 0 da auditoria de UX/UI: o que cada correção de CSS/atributos promete, lido do próprio arquivo-fonte.
import { describe, it, expect } from 'vitest';

// import.meta.glob (não readFileSync + URL): o ambiente do Vitest não serve import.meta.url como file://.
const CSS = Object.values(import.meta.glob('../src/style.css', { query: '?raw', import: 'default', eager: true }))[0].replace(/\/\*[\s\S]*?\*\//g, '');
// Regra cujo seletor contém `seletor` (primeira ocorrência), até a chave de fechamento.
const bloco = (seletor) => { const i = CSS.indexOf(seletor); if (i < 0) return ''; return CSS.slice(i, CSS.indexOf('}', i) + 1); };

describe('toast', () => {
  it('todo tipo que showToast recebe tem borda própria; "error" usa a cor de perigo', () => {
    for (const tipo of ['success', 'warning', 'danger', 'error']) expect(CSS, `.toast-${tipo}`).toMatch(new RegExp(`\\.toast-${tipo}\\b`));
    expect(bloco('.toast-error')).toContain('border-left-color: var(--danger)');
  });
});

const COMPLIANCE = Object.values(import.meta.glob('../src/views/compliance.js', { query: '?raw', import: 'default', eager: true }))[0];

describe('busca da SoA', () => {
  it('não zera o contorno por estilo inline e o campo tem foco visível', () => {
    const linha = COMPLIANCE.split('\n').find((l) => l.includes('id="soa-search"'));
    expect(linha).not.toMatch(/outline\s*:\s*none/);
    expect(CSS).toMatch(/#soa-search:focus-visible/);
  });
});

describe('alvos e cabeçalho no celular', () => {
  it('o link de login e o botão de contexto têm 44 px de alvo', () => {
    expect(bloco('.login-link {')).toMatch(/min-height:\s*44px/);
    expect(CSS).toMatch(/\.ctx-inner\s*\{[^}]*padding-top:\s*28px/);
    expect(bloco('.toggle-context {')).toMatch(/min-height:\s*44px/);
  });
  it('o resumo "Ver como tabela" tem pelo menos 24 px', () => {
    expect(bloco('.pn-equiv summary')).toMatch(/min-height:\s*24px/);
  });
  it('até 640 px o cabeçalho quebra linha e o painel do sino não estoura', () => {
    const i = CSS.lastIndexOf('@media (max-width: 640px)');
    const m = CSS.slice(i);
    expect(m).toMatch(/\.header-right\s*\{[^}]*flex-wrap:\s*wrap/);
    expect(m).toMatch(/\.notif-dropdown\s*\{[^}]*position:\s*fixed[^}]*top:\s*auto/);
    expect(m).toMatch(/\.org-sel\s*\{[^}]*max-width:\s*100%/);
  });
});
