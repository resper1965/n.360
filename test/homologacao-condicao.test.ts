// test/homologacao-condicao.test.ts
import { describe, it, expect } from 'vitest';
import casos from './fixtures/homologacao-visiveis.json';
import { visiveis, respondida, semOrfas, type PerguntaCondicionada, type RespostaDada } from '../src/services/homologacao-condicao';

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
