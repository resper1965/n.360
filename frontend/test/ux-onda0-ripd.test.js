import { describe, it, expect } from 'vitest';

const PRIVACY = Object.values(import.meta.glob('../src/views/privacy.js', { query: '?raw', import: 'default', eager: true }))[0];

describe('lista de RIPD', () => {
  it('o risco residual passa por NIVEIS (sem "Medium/Low" cru) e o import existe', () => {
    expect(PRIVACY).toMatch(/import \{[^}]*\bNIVEIS\b[^}]*\} from '\.\/mapa-de-risco\.js'/);
    expect(PRIVACY).toMatch(/NIVEIS\[dp\.residual_risk_level\]/);
    expect(PRIVACY).not.toMatch(/escapeHTML\(dp\.residual_risk_level \|\| '—'\)/);
  });
});
