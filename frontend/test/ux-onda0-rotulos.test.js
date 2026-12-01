// Onda 0: os campos de senha/código do MFA e a justificativa do incidente têm nome acessível.
import { describe, it, expect } from 'vitest';

const VIEWS = import.meta.glob('../src/views/{security,titular}.js', { query: '?raw', import: 'default', eager: true });
const security = VIEWS['../src/views/security.js'];
const titular = VIEWS['../src/views/titular.js'];

describe('rótulos do MFA', () => {
  it.each(['mfa-setup-pass', 'mfa-codigo', 'mfa-off-pass'])('o rótulo aponta para #%s', (id) => {
    expect(security).toMatch(new RegExp(`<label class="form-label" for="${id}">`));
  });
});

describe('justificativa do incidente', () => {
  it('#in-aval tem aria-label', () => {
    expect(titular).toMatch(/id="in-aval"[^>]*aria-label="[^"]+"|aria-label="[^"]+"[^>]*id="in-aval"/);
  });
});
