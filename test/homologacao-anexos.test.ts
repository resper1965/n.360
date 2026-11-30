import { describe, it, expect, beforeAll } from 'vitest';
import { env } from 'cloudflare:test';
import app from '../src/index';
import { applySchema, sessionFor, workerEnv, habilitarPrivacy } from './helpers/d1';

/** Anexo do fornecedor pelo link público: tipos, limites, imutabilidade depois do envio e limpeza do que ficou escondido. Dados fictícios. */
const P = 'ax-proj';
const IP = { 'CF-Connecting-IP': '203.0.113.12' };
const chamar = (h: Record<string, string>, metodo: string, caminho: string, corpo?: unknown) =>
  app.fetch(new Request('http://localhost' + caminho, { method: metodo, headers: { 'Content-Type': 'application/json', ...IP, ...h }, body: metodo === 'GET' ? undefined : JSON.stringify(corpo ?? {}) }), workerEnv());
const json = async <T>(r: Response) => (await r.json()) as T;
const publico = (acao: string, corpo: unknown) => chamar({}, 'POST', `/api/v1/public/homologacao/${acao}`, corpo);
const arquivo = (magia: number[], n = 2048) => { const b = new Uint8Array(n); b.set(magia); return b; };
const PDF = [0x25, 0x50, 0x44, 0x46], PNG = [0x89, 0x50, 0x4e, 0x47], EXE = [0x4d, 0x5a];
const anexar = (token: string, pergunta: string, nome: string, bytes: Uint8Array) => {
  const f = new FormData();
  f.append('token', token);
  f.append('pergunta_id', pergunta);
  f.append('arquivo', new File([bytes], nome));
  return app.fetch(new Request('http://localhost/api/v1/public/homologacao/anexar', { method: 'POST', headers: IP, body: f }), workerEnv());
};
const base = `/api/v1/projects/${P}/homologacoes`;
let admin: Record<string, string>;
const novoEnvio = async () => {
  const r = await json<{ id: string; url: string }>(await chamar(admin, 'POST', base, { parte_id: 'ax-f' }));
  return { id: r.id, token: r.url.split('#')[1] };
};
type Ver = { respondidas: number; anexos: Record<string, { id: string; file_name: string; file_size: number }[]> };

beforeAll(async () => {
  await applySchema();
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO projects (id, client_name, standards, org_role, status, org_id) VALUES (?, 'Cliente', 'LGPD', 'Controller', 'Active', 'org_ness')`).bind(P),
    env.DB.prepare(`INSERT INTO users (id, email, password_hash, name, role, org_id) VALUES ('ax-adm', 'adm@ax.lat', 'x', 'Adm', 'consultoria_admin', 'org_ness')`),
    env.DB.prepare(`INSERT INTO partes (id, project_id, tipo, nome, terceiro_tipo) VALUES ('ax-f', ?, 'organizacao', 'Fornecedor', 'medio')`).bind(P),
    env.DB.prepare(`INSERT INTO homologacao_perguntas (id, project_id, tema, texto, ordem, forma, depende_de, abre_com) VALUES
      ('ax-mae', ?1, 'Política', 'Tem política?', 10, 'escolha', NULL, NULL), ('ax-doc', ?1, 'Política', 'Envie a política', 20, 'documento', 'ax-mae', 'positiva'),
      ('ax-solto', ?1, 'Política', 'Envie o organograma', 30, 'documento', NULL, NULL)`).bind(P),
  ]);
  await habilitarPrivacy(P);
  admin = await sessionFor({ id: 'ax-adm', email: 'adm@ax.lat', role: 'consultoria_admin', org_id: 'org_ness' });
});

describe('anexar', () => {
  it('PDF e PNG entram, contam a pergunta como respondida e aparecem no /ver só com id, nome e tamanho', async () => {
    const { token } = await novoEnvio();
    const antes = await json<Ver>(await publico('ver', { token }));
    const r = await anexar(token, 'ax-solto', 'organograma.pdf', arquivo(PDF));
    expect(r.status).toBe(201);
    expect(await json(r)).toMatchObject({ ok: true, file_name: 'organograma.pdf', file_size: 2048 });
    expect((await anexar(token, 'ax-solto', 'tela.png', arquivo(PNG))).status).toBe(201);
    const depois = await json<Ver>(await publico('ver', { token }));
    expect(depois.respondidas).toBe(antes.respondidas + 1);
    expect(depois.anexos['ax-solto'].map((a) => Object.keys(a).sort())).toEqual([['file_name', 'file_size', 'id'], ['file_name', 'file_size', 'id']]);
    const linha = await env.DB.prepare(`SELECT r2_key, file_type FROM homologacao_anexos WHERE file_name = 'organograma.pdf'`).first<{ r2_key: string; file_type: string }>();
    expect(linha!.file_type).toBe('pdf');
    expect(await env.STORAGE.head(linha!.r2_key)).not.toBeNull();
  });

  it('recusa executável renomeado, pergunta que não é de documento, pergunta de outro envio e o quarto arquivo da pergunta', async () => {
    const { token } = await novoEnvio();
    expect((await anexar(token, 'ax-solto', 'virus.pdf', arquivo(EXE))).status).toBe(400);
    expect((await anexar(token, 'ax-mae', 'a.pdf', arquivo(PDF))).status).toBe(400);
    expect((await anexar(token, 'nao-existe', 'a.pdf', arquivo(PDF))).status).toBe(400);
    for (const n of [1, 2, 3]) expect((await anexar(token, 'ax-solto', `a${n}.pdf`, arquivo(PDF))).status).toBe(201);
    const quarto = await anexar(token, 'ax-solto', 'a4.pdf', arquivo(PDF));
    expect(quarto.status).toBe(400);
    expect((await json<{ error: string }>(quarto)).error).toContain('3');
  });

  it('arquivo acima de 10 MB é 400 e nada fica no R2', async () => {
    const { id, token } = await novoEnvio();
    expect((await anexar(token, 'ax-solto', 'grande.pdf', arquivo(PDF, 10 * 1024 * 1024 + 1))).status).toBe(400);
    expect((await env.STORAGE.list({ prefix: `homologacoes/${P}/${id}/` })).objects).toHaveLength(0);
  });

  it('token inválido é o mesmo 404; sem arquivo é 400', async () => {
    const r = await anexar('x'.repeat(64), 'ax-solto', 'a.pdf', arquivo(PDF));
    expect(r.status).toBe(404);
    expect(await json(r)).toEqual({ error: 'Link inválido ou expirado' });
    const { token } = await novoEnvio();
    const f = new FormData();
    f.append('token', token);
    f.append('pergunta_id', 'ax-solto');
    expect((await app.fetch(new Request('http://localhost/api/v1/public/homologacao/anexar', { method: 'POST', headers: IP, body: f }), workerEnv())).status).toBe(400);
  });
});

describe('remover e enviar', () => {
  it('o fornecedor remove o próprio anexo; o de outro envio é 404', async () => {
    const a = await novoEnvio();
    const b = await novoEnvio();
    const { id } = await json<{ id: string }>(await anexar(a.token, 'ax-solto', 'a.pdf', arquivo(PDF)));
    expect((await publico('anexo/remover', { token: b.token, anexo_id: id })).status).toBe(404);
    const chave = await env.DB.prepare('SELECT r2_key FROM homologacao_anexos WHERE id = ?').bind(id).first<string>('r2_key');
    expect((await publico('anexo/remover', { token: a.token, anexo_id: id })).status).toBe(200);
    expect(await env.DB.prepare('SELECT 1 FROM homologacao_anexos WHERE id = ?').bind(id).first()).toBeNull();
    expect(await env.STORAGE.head(chave!)).toBeNull();
  });

  it('ao enviar, o anexo de pergunta escondida some (linha e objeto) e o da visível fica; depois do envio nada entra nem sai', async () => {
    const { id, token } = await novoEnvio();
    await publico('salvar', { token, respostas: { 'ax-mae': { resposta: 'sim' } } });
    const escondido = await json<{ id: string }>(await anexar(token, 'ax-doc', 'politica.pdf', arquivo(PDF)));
    const visivel = await json<{ id: string }>(await anexar(token, 'ax-solto', 'organograma.pdf', arquivo(PDF)));
    const chaveEscondida = await env.DB.prepare('SELECT r2_key FROM homologacao_anexos WHERE id = ?').bind(escondido.id).first<string>('r2_key');
    const r = await publico('enviar', { token, respostas: { 'ax-mae': { resposta: 'nao' } } });
    expect(r.status).toBe(200);
    expect(await json(r)).not.toHaveProperty('chaves_orfas');
    const restam = (await env.DB.prepare('SELECT id FROM homologacao_anexos WHERE homologacao_id = ?').bind(id).all<{ id: string }>()).results.map((l) => l.id);
    expect(restam).toEqual([visivel.id]);
    expect(await env.STORAGE.head(chaveEscondida!)).toBeNull();
    expect((await anexar(token, 'ax-solto', 'tarde.pdf', arquivo(PDF))).status).toBe(404);
    expect((await publico('anexo/remover', { token, anexo_id: visivel.id })).status).toBe(404);
  });

  it('a lista de homologações e a ficha contam o documento com anexo como respondido', async () => {
    const { id, token } = await novoEnvio();
    await anexar(token, 'ax-solto', 'organograma.pdf', arquivo(PDF));
    const ficha = await json<{ respondidas: number; perguntas: { id: string; anexos: { id: string; file_name: string }[] }[] }>(await chamar(admin, 'GET', `${base}/${id}`));
    expect(ficha.respondidas).toBe(1);
    expect(ficha.perguntas.find((p) => p.id === 'ax-solto')!.anexos.map((a) => a.file_name)).toEqual(['organograma.pdf']);
    const lista = await json<{ id: string; respondidas: number }[]>(await chamar(admin, 'GET', `${base}?parte_id=ax-f`));
    expect(lista.find((h) => h.id === id)!.respondidas).toBe(1);
  });
});
