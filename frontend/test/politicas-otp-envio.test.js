// Portal /politicas, pedido do código: o botão fica desabilitado durante o envio (duplo clique não manda dois
// e-mails) e a etapa do código aparece na hora, sem atraso fixo (PUB-POL-01/02). O HTML e o script reais, `fetch` dublado.
import { describe, it, expect, beforeEach, vi } from 'vitest';
import html from '../public/politicas.html?raw';

const json = (corpo, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { 'content-type': 'application/json' } });
const espera = () => new Promise((r) => setTimeout(r, 30));
const el = (id) => document.getElementById(id);

let fetchMock;
let iniciar;
async function abrir() {
  let semScripts = html;
  for (let ant; ant !== semScripts;) { ant = semScripts; semScripts = semScripts.replace(/<script[\s\S]*?<\/script[^>]*>/gi, ''); }
  document.documentElement.innerHTML = semScripts;
  window.location.hash = '';
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  const add = vi.spyOn(window, 'addEventListener');
  vi.resetModules();
  await import('../public/politicas.js');
  iniciar = add.mock.calls.filter(([ev]) => ev === 'DOMContentLoaded').at(-1)[1];
  add.mockRestore();
  iniciar();
  el('req-name').value = 'Ana';
  el('req-email').value = 'ana@c.com';
}
const enviar = () => el('form-request-otp').dispatchEvent(new Event('submit', { cancelable: true }));

describe('portal /politicas: pedir o código', () => {
  beforeEach(() => { window.location.hash = ''; });

  it('reenvio durante o envio é ignorado: uma só chamada, botão desabilitado', async () => {
    await abrir();
    fetchMock.mockResolvedValueOnce(json({ ok: true, message: 'Código enviado.' }));
    enviar();
    enviar();
    expect(el('form-request-otp').querySelector('button[type=submit]').disabled).toBe(true);
    await espera();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('a etapa do código aparece na hora, com o foco no campo', async () => {
    await abrir();
    fetchMock.mockResolvedValueOnce(json({ ok: true, message: 'Código enviado.' }));
    enviar();
    await espera(); // bem abaixo dos 1.200 ms que havia
    expect(el('step-verify-otp').classList.contains('hidden')).toBe(false);
    expect(document.activeElement).toBe(el('otp-code'));
  });

  it('falha: o botão volta a valer para tentar de novo', async () => {
    await abrir();
    fetchMock.mockResolvedValueOnce(json({ error: 'Muitas tentativas' }, 429));
    enviar();
    await espera();
    expect(el('form-request-otp').querySelector('button[type=submit]').disabled).toBe(false);
    expect(el('msg-request').textContent).toContain('Muitas tentativas');
  });
});
