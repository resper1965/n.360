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
