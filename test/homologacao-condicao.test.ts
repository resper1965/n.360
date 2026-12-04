// test/homologacao-condicao.test.ts
import { describe, it, expect } from 'vitest';
import casos from './fixtures/homologacao-visiveis.json';
import { visiveis, respondida, semOrfas, recusaDaCondicao, type LinhaCondicao, type PerguntaCondicionada, type RespostaDada } from '../src/services/homologacao-condicao';

type Caso = { nome: string; perguntas: PerguntaCondicionada[]; respostas: Record<string, RespostaDada>; visiveis: string[] };

describe('visiveis', () => {
  it.each(casos as Caso[])('$nome', (c) => {
    expect([...visiveis(c.perguntas, c.respostas)].sort()).toEqual([...c.visiveis].sort());
  });
});

describe('respondida', () => {
  it('escolha: uma das quatro respostas; a justificativa sozinha não conta', () => {
    expect(respondida({ id: 'a' }, { resposta: 'na' }, 0)).toBe(true);
    expect(respondida({ id: 'a' }, { justificativa: 'texto' }, 0)).toBe(false);
    expect(respondida({ id: 'a' }, { resposta: 'talvez' }, 0)).toBe(false);
    expect(respondida({ id: 'a' }, undefined, 3)).toBe(false);
  });
  it('texto: justificativa que não é só espaço', () => {
    expect(respondida({ id: 'a', forma: 'texto' }, { justificativa: ' AES-256 ' }, 0)).toBe(true);
    expect(respondida({ id: 'a', forma: 'texto' }, { justificativa: '   ' }, 0)).toBe(false);
  });
  it('documento: ao menos um anexo; a observação sozinha não conta', () => {
    expect(respondida({ id: 'a', forma: 'documento' }, undefined, 1)).toBe(true);
    expect(respondida({ id: 'a', forma: 'documento' }, { justificativa: 'segue' }, 0)).toBe(false);
  });
});

describe('semOrfas', () => {
  it('tira a filha sem mãe e, em cadeia, a neta', () => {
    const p: PerguntaCondicionada[] = [
      { id: 'a' }, { id: 'b', depende_de: 'fora', abre_com: 'positiva' }, { id: 'c', depende_de: 'b', abre_com: 'positiva' },
      { id: 'd', depende_de: 'a', abre_com: 'negativa' },
    ];
    expect(semOrfas(p).map((x) => x.id)).toEqual(['a', 'd']);
  });
});

describe('recusaDaCondicao', () => {
  const l = (id: string, extra: Partial<LinhaCondicao> = {}): LinhaCondicao => ({ id, forma: 'escolha', depende_de: null, abre_com: null, ...extra });
  const irmas = [l('a'), l('b', { depende_de: 'a', abre_com: 'positiva' }), l('c', { depende_de: 'b', abre_com: 'positiva' }), l('t', { forma: 'texto' })];

  it('sem condição e condição válida passam', () => {
    expect(recusaDaCondicao(irmas, null, {})).toBeNull();
    expect(recusaDaCondicao(irmas, null, { depende_de: 'a', abre_com: 'negativa' })).toBeNull();
    expect(recusaDaCondicao(irmas, 'c', { depende_de: null, abre_com: null })).toBeNull();
  });
  it('mãe e resposta que abre andam juntas', () => {
    expect(recusaDaCondicao(irmas, null, { depende_de: 'a' })?.status).toBe(400);
    expect(recusaDaCondicao(irmas, null, { abre_com: 'positiva' })?.status).toBe(400);
    expect(recusaDaCondicao(irmas, 'b', { depende_de: null })?.status).toBe(400); // sobraria o abre_com gravado
  });
  it('a mãe é do mesmo questionário, não é a própria pergunta e é de escolha', () => {
    expect(recusaDaCondicao(irmas, null, { depende_de: 'fora', abre_com: 'positiva' })?.error).toMatch(/mesmo questionário/);
    expect(recusaDaCondicao(irmas, 'a', { depende_de: 'a', abre_com: 'positiva' })?.error).toMatch(/dela mesma/);
    expect(recusaDaCondicao(irmas, null, { depende_de: 't', abre_com: 'positiva' })?.error).toMatch(/escolha/);
  });
  it('ciclo é recusado', () => {
    expect(recusaDaCondicao(irmas, 'a', { depende_de: 'c', abre_com: 'positiva' })?.error).toMatch(/ciclo/);
  });
  it('mãe de outra pergunta não deixa de ser escolha (409 com a contagem)', () => {
    const r = recusaDaCondicao(irmas, 'a', { forma: 'documento' });
    expect(r?.status).toBe(409);
    expect(r?.error).toMatch(/abre 1 outra/);
    expect(recusaDaCondicao(irmas, 'c', { forma: 'documento' })).toBeNull();
  });
  const cadeia = (n: number) => Array.from({ length: n + 1 }, (_, i) => l(`n${i}`, i ? { depende_de: `n${i - 1}`, abre_com: 'positiva' } : {}));
  it('limite de níveis ao criar: 5 ancestrais passa, 6 é recusado', () => {
    expect(recusaDaCondicao(cadeia(4), null, { depende_de: 'n4', abre_com: 'positiva' })).toBeNull(); // mãe com 4 ancestrais
    const r = recusaDaCondicao(cadeia(5), null, { depende_de: 'n5', abre_com: 'positiva' }); // mãe com 5 ancestrais
    expect(r?.status).toBe(400);
    expect(r?.error).toMatch(/níveis/);
  });
  it('a subárvore também conta ao dar mãe a uma pergunta que já tem filhas', () => {
    const sub = [l('R'), l('d1', { depende_de: 'R', abre_com: 'positiva' }), l('d2', { depende_de: 'd1', abre_com: 'positiva' }), l('d3', { depende_de: 'd2', abre_com: 'positiva' }),
      l('x0'), l('x1', { depende_de: 'x0', abre_com: 'positiva' }), l('x2', { depende_de: 'x1', abre_com: 'positiva' })];
    expect(recusaDaCondicao(sub, 'R', { depende_de: 'x1', abre_com: 'positiva' })).toBeNull(); // 2 + 3 = 5
    const r = recusaDaCondicao(sub, 'R', { depende_de: 'x2', abre_com: 'positiva' }); // 3 + 3 = 6
    expect(r?.status).toBe(400);
    expect(r?.error).toMatch(/níveis/);
  });
});

import { reordenar } from '../src/services/homologacao-condicao';

describe('reordenar', () => {
  const ids = ['a', 'b', 'c', 'd'];
  it('põe depois da escolhida, no início com null, e recusa o que não é do conjunto', () => {
    expect(reordenar(ids, 'd', 'a')).toEqual(['a', 'd', 'b', 'c']);
    expect(reordenar(ids, 'c', null)).toEqual(['c', 'a', 'b', 'd']);
    expect(reordenar(ids, 'a', 'd')).toEqual(['b', 'c', 'd', 'a']);
    expect(reordenar(ids, 'a', 'x')).toBeNull();
    expect(reordenar(ids, 'a', 'a')).toBeNull();
    expect(reordenar(ids, 'x', 'a')).toBeNull();
  });
});
