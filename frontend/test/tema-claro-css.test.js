// Tema claro do design system v2 (fase 2): os tokens, o contraste WCAG calculado e a paridade com o @media print.
import { describe, it, expect } from 'vitest';

const APP = Object.values(import.meta.glob('../src/style.css', { query: '?raw', import: 'default', eager: true }))[0].replace(/\/\*[\s\S]*?\*\//g, '');
const pares = (t) => Object.fromEntries([...t.matchAll(/(--[a-z0-9-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
const depois = (marca) => { const i = APP.indexOf(marca); return APP.slice(i, APP.indexOf('}', i)); };
const CLARO = pares(depois(':root[data-theme="light"]'));
const IMPRESSAO = pares(depois('@media print {\n    :root {'));
const ESCURO = pares(depois(':root {'));
const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const razao = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

describe('tema claro', () => {
  it('traz os tokens do design system no claro', () => {
    expect(CLARO).toMatchObject({ '--bg': '#ffffff', '--surface': '#f8fafc', '--surface-2': '#eef2f7', '--border': '#e2e8f0', '--text': '#0f172a', '--text-2': '#334155', '--text-dim': '#475569', '--text-faint': '#52627a', '--accent-text': '#006a8f', '--accent-text-strong': '#005273', '--success': '#065f46', '--warning': '#92400e', '--danger': '#b91c1c' });
  });
  it('tem os mesmos nomes de variável do escuro nos tokens de cor', () => {
    const falta = Object.keys(ESCURO).filter((k) => /^--(bg|surface|border|text|accent-text|success|warning|danger|ord|focus|wash|shade|on-danger)/.test(k) && !(k in CLARO));
    expect(falta).toEqual([]);
  });
  it('a impressão repete o claro, sem depender de data-theme', () => {
    const { 'color-scheme': _, ...c } = CLARO; const { 'color-scheme': __, ...i } = IMPRESSAO;
    expect(i).toEqual(c);
  });
  it('texto de qualquer tinta passa de 4,5:1 sobre fundo, card e elevada; foco e rampa passam de 3:1 / se distinguem', () => {
    for (const sup of ['--bg', '--surface', '--surface-2']) {
      for (const tinta of ['--text', '--text-2', '--text-dim', '--text-faint', '--accent-text', '--accent-text-strong', '--success-ink', '--warning-ink', '--danger-ink']) expect(razao(CLARO[tinta], CLARO[sup]), `${tinta} em ${sup}`).toBeGreaterThanOrEqual(4.5);
    }
    expect(razao(CLARO['--focus'], CLARO['--bg'])).toBeGreaterThanOrEqual(3);
    expect(razao('#00ade8', CLARO['--bg'])).toBeLessThan(3);
    expect(razao('#04121c', '#00ade8')).toBeGreaterThanOrEqual(4.5);
    expect(razao(CLARO['--on-danger'], CLARO['--danger'])).toBeGreaterThanOrEqual(4.5);
    const [f, a, x] = ['--ord-feito', '--ord-andamento', '--ord-falta'].map((k) => CLARO[k]);
    expect(razao(f, a)).toBeGreaterThanOrEqual(2); expect(razao(a, x)).toBeGreaterThanOrEqual(2); expect(razao(x, CLARO['--surface'])).toBeGreaterThanOrEqual(2);
  });
  it('o @media print final não deixa cor fixa escura nem sombra', () => {
    const imp = APP.slice(APP.lastIndexOf('@media print'));
    expect(imp).not.toMatch(/#0[0-9a-f]{5}|#1[0-9a-f]{5}|#000|box-shadow:(?!\s*none)/i);
  });
  // Catraca: ciano puro como TEXTO reprova no claro e na impressão (2,5:1). Texto usa --accent-text. Exceção única: o ponto da marca.
  it('nenhuma view, folha ou HTML usa var(--accent) / #00ade8 como cor de texto, salvo o ponto da marca', () => {
    const fontes = {
      ...import.meta.glob('../src/**/*.js', { query: '?raw', import: 'default', eager: true }),
      ...import.meta.glob('../src/style.css', { query: '?raw', import: 'default', eager: true }),
      ...import.meta.glob('../public/*.css', { query: '?raw', import: 'default', eager: true }),
      ...import.meta.glob('../login.html', { query: '?raw', import: 'default', eager: true }),
    };
    const PONTO = /entry-mark|entry-dot|login-brand-logo span|sign-house span|pn-ponto|\.dot \{|>\.<\/span>/; // ponto da marca: sempre BlueDot
    const texto = /(?<![-\w])color\s*[:=]\s*['"]?(var\(--accent\)|#00ade8)(?![-\w])|['"]var\(--accent\)['"]\s*[:)?,;]/i;
    const achados = [];
    for (const [arq, bruto] of Object.entries(fontes)) {
      bruto.split('\n').forEach((ln, i) => { if (texto.test(ln) && !PONTO.test(ln) && !/border|stroke|fill|background/i.test(ln.replace(/(?<![-\w])color\s*[:=]\s*['"]?var\(--accent\)/i, ''))) achados.push(`${arq}:${i + 1} ${ln.trim().slice(0, 90)}`); });
    }
    expect(achados).toEqual([]);
  });
});
