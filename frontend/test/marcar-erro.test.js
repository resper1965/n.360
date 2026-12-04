// Auxiliar `marcarErro` / `limparErro` (src/ui.js): o erro fica junto do campo, o campo
// sinaliza `aria-invalid`, a mensagem é ligada por `aria-describedby` e é anunciada
// (`role="alert"`), e o foco volta ao campo. Sem isso o leitor de tela não diz qual campo errou.
import { describe, it, expect, beforeEach } from 'vitest';
import { marcarErro, limparErro } from '../src/ui.js';

const $ = (id) => document.getElementById(id);

beforeEach(() => {
  document.body.innerHTML = `
    <form>
      <p id="regra">Mínimo de 8 caracteres.</p>
      <input type="password" id="senha" aria-describedby="regra">
      <input type="password" id="outra">
    </form>`;
});

describe('marcarErro()', () => {
  it('marca o campo com aria-invalid="true"', () => {
    marcarErro($('senha'), 'Senha incorreta');
    expect($('senha').getAttribute('aria-invalid')).toBe('true');
  });

  it('escreve a mensagem num elemento com role="alert" e o liga por aria-describedby', () => {
    marcarErro($('senha'), 'Senha incorreta');
    const aviso = $('senha-erro');
    expect(aviso.getAttribute('role')).toBe('alert');
    expect(aviso.textContent).toBe('Senha incorreta');
    expect($('senha').getAttribute('aria-describedby').split(' ')).toEqual(['regra', 'senha-erro']);
  });

  it('a mensagem fica ao lado do campo, não no fim da tela', () => {
    marcarErro($('senha'), 'Senha incorreta');
    expect($('senha').nextElementSibling).toBe($('senha-erro'));
  });

  it('devolve o foco ao campo', () => {
    marcarErro($('outra'), 'Código inválido');
    marcarErro($('senha'), 'Senha incorreta');
    expect(document.activeElement).toBe($('senha'));
  });

  it('reaproveita o elemento de mensagem que a página já tem (sem duplicar)', () => {
    document.body.insertAdjacentHTML('beforeend', '<p id="senha-erro" role="alert"></p>');
    marcarErro($('senha'), 'Senha incorreta');
    expect(document.querySelectorAll('#senha-erro')).toHaveLength(1);
    expect($('senha-erro').textContent).toBe('Senha incorreta');
  });

  it('trocar a mensagem não acumula ids em aria-describedby', () => {
    marcarErro($('senha'), 'Primeira');
    marcarErro($('senha'), 'Segunda');
    expect($('senha').getAttribute('aria-describedby').split(' ')).toEqual(['regra', 'senha-erro']);
    expect($('senha-erro').textContent).toBe('Segunda');
  });
});

describe('limparErro()', () => {
  it('tira aria-invalid, esvazia a mensagem e tira o id dela de aria-describedby', () => {
    marcarErro($('senha'), 'Senha incorreta');
    limparErro($('senha'));
    expect($('senha').hasAttribute('aria-invalid')).toBe(false);
    expect($('senha-erro').textContent).toBe('');
    expect($('senha').getAttribute('aria-describedby')).toBe('regra');
  });

  it('sem erro antes, não quebra e não mexe em aria-describedby', () => {
    limparErro($('outra'));
    expect($('outra').hasAttribute('aria-describedby')).toBe(false);
    expect($('outra').hasAttribute('aria-invalid')).toBe(false);
  });
});
