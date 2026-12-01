import { describe, it, expect } from 'vitest';
import { CATALOGO_FORNECEDOR } from '../src/data/fornecedor-perguntas';

/** O catálogo padrão do questionário do fornecedor (spec 2026-11-30, seção 9). Coerência interna, sem banco. */
describe('catálogo de perguntas de fornecedor', () => {
  const porChave = new Map(CATALOGO_FORNECEDOR.map((p) => [p.chave, p]));
  const doTipo = (t: 'pequeno' | 'medio' | 'critico') => CATALOGO_FORNECEDOR.filter((p) => p.tipos.includes(t));

  it('167 perguntas, chaves únicas; 79 no pequeno, 141 no médio e 167 no crítico', () => {
    expect(CATALOGO_FORNECEDOR).toHaveLength(167);
    expect(porChave.size).toBe(167);
    expect([doTipo('pequeno').length, doTipo('medio').length, doTipo('critico').length]).toEqual([79, 141, 167]);
  });
  it('123 de escolha, 14 de texto e 30 de documento; 68 condicionadas, uma só negativa', () => {
    const n = (f: string) => CATALOGO_FORNECEDOR.filter((p) => p.forma === f).length;
    expect([n('escolha'), n('texto'), n('documento')]).toEqual([123, 14, 30]);
    expect(CATALOGO_FORNECEDOR.filter((p) => p.depende_de)).toHaveLength(68);
    expect(CATALOGO_FORNECEDOR.filter((p) => p.abre_com === 'negativa').map((p) => p.chave)).toEqual(['p107']);
  });
  it('tema até 80 e texto até 500 caracteres, sem espaço nas pontas', () => {
    for (const p of CATALOGO_FORNECEDOR) {
      expect(p.tema.length, p.chave).toBeLessThanOrEqual(80);
      expect(p.texto.length, p.chave).toBeLessThanOrEqual(500);
      expect(p.texto, p.chave).toBe(p.texto.trim());
      expect(p.tipos.length, p.chave).toBeGreaterThan(0);
    }
  });
  it('toda condição é completa; a mãe existe, é de escolha, vem antes e está em todo tipo da filha', () => {
    CATALOGO_FORNECEDOR.forEach((p, i) => {
      expect(!!p.depende_de, p.chave).toBe(!!p.abre_com);
      if (!p.depende_de) return;
      const mae = porChave.get(p.depende_de);
      expect(mae, p.chave).toBeDefined();
      expect(mae!.forma, p.chave).toBe('escolha');
      expect(CATALOGO_FORNECEDOR.indexOf(mae!), p.chave).toBeLessThan(i);
      for (const t of p.tipos) expect(mae!.tipos, `${p.chave} em ${t}`).toContain(t);
    });
  });
  it('as linhas que saíram da planilha não estão: 6, 59, 60 e 135', () => {
    for (const c of ['p006', 'p059', 'p060', 'p135']) expect(porChave.has(c)).toBe(false);
  });
  it('as correções de grafia da planilha estão no texto', () => {
    expect(porChave.get('p011')!.texto).toMatch(/^Para o serviço contratado,/);
    expect(porChave.get('p072')!.texto).toMatch(/possui a política de BYOD\?$/);
    expect(porChave.get('p079')!.texto).toBe('A gestão é realizada de forma centralizada?');
    expect(porChave.get('p087')!.texto).toMatch(/dos colaboradores e prestadores/);
  });
});
