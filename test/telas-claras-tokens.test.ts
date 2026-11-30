import { describe, it, expect } from 'vitest';
const FONTES = import.meta.glob('../src/routes/{platform,ropa}.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

// Telas HTML claras devolvidas pelo servidor (RIPD e ROPA): tokens claros do design system v2, quadradas, sem sombra.
describe('telas claras do servidor', () => {
  for (const arq of Object.keys(FONTES)) {
    it(`${arq}: sem raio, sombra, #070b14 nem verde de estado de baixo contraste`, () => {
      const t = FONTES[arq];
      expect(t).toContain('TOKENS_CLAROS');
      expect(t).not.toMatch(/border-radius:\s*[1-9]|box-shadow:\s*[^n;]|#070b14|#10b981|#d97706/);
    });
  }
});
