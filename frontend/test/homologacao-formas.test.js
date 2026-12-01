// frontend/test/homologacao-formas.test.js
// Formas na página pública: texto mostra só o campo de texto; documento mostra os anexos, envia o arquivo com o token NO CORPO
// (multipart) e remove; o progresso conta o texto preenchido e o documento com anexo.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

const HTML = Object.values(import.meta.glob('../public/homologacao.html', { query: '?raw', import: 'default', eager: true }))[0];
const TOKEN = 'd'.repeat(64);
const VER = {
    cliente: 'Cliente Alfa', fornecedor: 'Beta', expira_em: '2026-12-20 12:00:00',
    perguntas: [
        { id: 'e', tema: 'T', texto: 'Tem política?', forma: 'escolha' },
        { id: 't', tema: 'T', texto: 'Quais algoritmos?', forma: 'texto' },
        { id: 'd', tema: 'T', texto: 'Envie a política', forma: 'documento' },
    ],
    respostas: { t: { justificativa: 'AES-256' } },
    anexos: { d: [{ id: 'a1', file_name: 'politica <v2>.pdf', file_size: 2048 }] },
    respondidas: 2, total: 3, percentual: 67,
};
const json = (corpo, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { 'content-type': 'application/json' } });
const espera = () => new Promise((r) => setTimeout(r, 20));
const $ = (id) => document.getElementById(id);
const campo = (id) => document.querySelector(`fieldset[data-pergunta="${id}"]`);
let fetchMock;

beforeEach(async () => {
    await import('../public/homologacao.js');
    fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
        const caminho = String(url).replace(/^https?:\/\/[^/]+/, '');
        if (caminho.endsWith('/ver')) return json(VER);
        if (caminho.endsWith('/anexar')) return json({ ok: true, id: 'a2', file_name: 'tela.png', file_size: 100 }, 201);
        if (caminho.endsWith('/anexo/remover')) return json({ ok: true });
        return json({ ok: true, respondidas: 2, total: 3, percentual: 67 });
    });
    document.body.innerHTML = new DOMParser().parseFromString(HTML, 'text/html').body.innerHTML;
    history.replaceState(null, '', '/homologacao#' + TOKEN);
    window.homologacaoPublica.iniciar();
    await espera();
});
afterEach(() => {
    for (const [u] of fetchMock.mock.calls) expect(String(u)).not.toContain(TOKEN);
    vi.restoreAllMocks();
});

describe('formas de pergunta', () => {
    it('texto: só o campo de resposta, sem opções; documento: a lista de anexos escapada e o campo de arquivo', () => {
        expect(campo('t').querySelectorAll('input[type="radio"]')).toHaveLength(0);
        expect(campo('t').querySelector('textarea').value).toBe('AES-256');
        expect(campo('d').querySelectorAll('input[type="radio"]')).toHaveLength(0);
        expect(campo('d').querySelector('.hq-anexos').textContent).toContain('politica <v2>.pdf');
        expect(campo('d').querySelector('.hq-anexos b, .hq-anexos v2')).toBeNull();
        expect(campo('d').querySelector('input[type="file"]').accept).toBe('.pdf,.doc,.docx,.png,.jpg,.jpeg');
        expect(campo('e').querySelectorAll('input[type="radio"]')).toHaveLength(4);
    });
    it('o progresso conta o texto preenchido e o documento com anexo', () => {
        expect($('hq-progresso').textContent).toBe('2 de 3 respondidas');
    });
    it('salvar manda a escolha como antes e, do texto e do documento, só a justificativa', async () => {
        campo('e').querySelector('input[value="sim"]').checked = true;
        $('hq-salvar').click();
        await espera();
        const corpo = JSON.parse(fetchMock.mock.calls.find(([u]) => String(u).endsWith('/salvar'))[1].body);
        expect(corpo.respostas).toEqual({ e: { resposta: 'sim' }, t: { justificativa: 'AES-256' } });
    });
    it('escolher um arquivo o envia em multipart, com o token e a pergunta no corpo, e o anexo novo entra na lista', async () => {
        const entrada = campo('d').querySelector('input[type="file"]');
        Object.defineProperty(entrada, 'files', { value: [new File(['x'], 'tela.png', { type: 'image/png' })] });
        entrada.dispatchEvent(new Event('change', { bubbles: true }));
        await espera();
        const [, opcoes] = fetchMock.mock.calls.find(([u]) => String(u).endsWith('/anexar'));
        expect(opcoes.body).toBeInstanceOf(FormData);
        expect(opcoes.body.get('token')).toBe(TOKEN);
        expect(opcoes.body.get('pergunta_id')).toBe('d');
        expect(opcoes.body.get('arquivo').name).toBe('tela.png');
        expect(opcoes.headers).toBeUndefined();
        expect(campo('d').querySelector('.hq-anexos').textContent).toContain('tela.png');
    });
    it('arquivo acima de 10 MB nem sai do navegador: a mensagem aparece ao lado do campo', async () => {
        const entrada = campo('d').querySelector('input[type="file"]');
        const grande = new File(['x'], 'grande.pdf');
        Object.defineProperty(grande, 'size', { value: 10 * 1024 * 1024 + 1 });
        Object.defineProperty(entrada, 'files', { value: [grande] });
        entrada.dispatchEvent(new Event('change', { bubbles: true }));
        await espera();
        expect(fetchMock.mock.calls.some(([u]) => String(u).endsWith('/anexar'))).toBe(false);
        expect(campo('d').querySelector('.hq-anexo-erro').textContent).toContain('10 MB');
    });
    it('remover tira o anexo da lista e o documento deixa de contar', async () => {
        campo('d').querySelector('button[data-remover="a1"]').click();
        await espera();
        const corpo = JSON.parse(fetchMock.mock.calls.find(([u]) => String(u).endsWith('/anexo/remover'))[1].body);
        expect(corpo).toEqual({ token: TOKEN, anexo_id: 'a1' });
        expect(campo('d').querySelector('.hq-anexos').textContent).not.toContain('politica');
        expect($('hq-progresso').textContent).toBe('1 de 3 respondidas');
    });
});

describe('painel de confirmação e acessibilidade', () => {
    it('mudar uma resposta com o painel aberto fecha o painel (a lista de faltantes não fica velha)', () => {
        $('hq-enviar').click();
        expect($('hq-confirma').hidden).toBe(false);
        const r = campo('e').querySelector('input[value="sim"]');
        r.checked = true;
        r.dispatchEvent(new Event('change', { bubbles: true }));
        expect($('hq-confirma').hidden).toBe(true);
        $('hq-enviar').click();
        expect($('hq-confirma').hidden).toBe(false);
        campo('t').querySelector('textarea').dispatchEvent(new Event('input', { bubbles: true }));
        expect($('hq-confirma').hidden).toBe(true);
    });
    it('o painel conta o texto e o documento como respondidos (uma só regra)', () => {
        $('hq-enviar').click();
        expect($('hq-confirma-titulo').textContent).toBe('Falta 1 pergunta sem resposta');
    });
    it('o botão Remover tem nome acessível com o arquivo, e o foco vai ao campo de arquivo depois de remover', async () => {
        const b = campo('d').querySelector('button[data-remover="a1"]');
        expect(b.getAttribute('aria-label')).toBe('Remover politica <v2>.pdf');
        b.click();
        await espera();
        expect(document.activeElement).toBe(campo('d').querySelector('input[type="file"]'));
    });
    it('durante o envio o campo fica desabilitado e o status é anunciado; ao fim, limpo', async () => {
        let solta;
        fetchMock.mockImplementationOnce(() => new Promise((r) => { solta = () => r(json({ ok: true, id: 'a2', file_name: 'tela.png', file_size: 100 }, 201)); }));
        const entrada = campo('d').querySelector('input[type="file"]');
        Object.defineProperty(entrada, 'files', { value: [new File(['x'], 'tela.png')] });
        entrada.dispatchEvent(new Event('change', { bubbles: true }));
        expect(entrada.disabled).toBe(true);
        expect($('hq-msg').textContent).toBe('Enviando arquivo…');
        solta();
        await espera();
        expect(entrada.disabled).toBe(false);
        expect($('hq-msg').textContent).toBe('');
    });
    it('erro do servidor aparece em texto puro no alerta do campo', async () => {
        fetchMock.mockImplementationOnce(async () => json({ error: '<b>Tipo não aceito</b>' }, 400));
        const entrada = campo('d').querySelector('input[type="file"]');
        Object.defineProperty(entrada, 'files', { value: [new File(['x'], 'a.exe')] });
        entrada.dispatchEvent(new Event('change', { bubbles: true }));
        await espera();
        const erro = campo('d').querySelector('.hq-anexo-erro');
        expect(erro.getAttribute('role')).toBe('alert');
        expect(erro.textContent).toBe('<b>Tipo não aceito</b>');
        expect(erro.querySelector('b')).toBeNull();
    });
});
