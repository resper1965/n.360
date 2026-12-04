// Página do fornecedor (homologação por questionário, F5). Sem sessão, na internet: a credencial é o token do link, que chega
// no CORPO (nunca no caminho nem na query, que vão para o log de requisição) e é procurado pelo SHA-256 (homologacaoDoToken).
// Token desconhecido, vencido, já enviado ou cancelado: o MESMO 404. Tudo preso à homologação do token. Montado antes do
// authMiddleware (index.ts); molde de public-auditor.ts.
import { Hono } from 'hono';
import type { Bindings } from '../index';
import { rateLimitD1, erro500 } from '../helpers';
import { validateBody, homologacaoAnexoRemoverSchema, homologacaoEnviarSchema, homologacaoRespostasSchema, homologacaoTokenSchema } from '../schemas';
import { avisarEnvio, gravarRespostas, homologacaoDoToken, visaoDoFornecedor } from '../services/homologacao';
import { anexar, apagarObjetos, removerAnexo, MAX_ANEXO_HOMOLOGACAO } from '../services/homologacao-anexos';
import { lerBytesComTeto } from '../middleware/body-guard';
import { log } from '../observability';

/** Folga sobre o teto do arquivo para os campos e as bordas do multipart. */
export const FOLGA_MULTIPART = 64 * 1024;

export const publicHomologacaoApp = new Hono<{ Bindings: Bindings }>();

const INVALIDO = { error: 'Link inválido ou expirado' };
const JANELA_SEG = 600; // src/manutencao.ts (MAIOR_JANELA_SEG) acompanha esta janela
// Um questionário é respondido por uma pessoa, salvando de vez em quando. Contra adivinhar token segura o espaço de 256 bits.
const MAX_POR_IP = 120;

publicHomologacaoApp.use('*', async (c, next) => {
  const ip = c.req.header('CF-Connecting-IP') || 'sem-ip';
  if (!(await rateLimitD1(c.env.DB, `homologacao-publica:ip:${ip}`, MAX_POR_IP, JANELA_SEG))) {
    return c.json({ error: 'Muitas tentativas. Tente novamente mais tarde.' }, 429);
  }
  await next();
});

publicHomologacaoApp.post('/ver', async (c) => {
  try {
    const v = await validateBody(c, homologacaoTokenSchema);
    if (!v.success) return v.response;
    const h = await homologacaoDoToken(c.env.DB, v.data.token);
    if (!h) return c.json(INVALIDO, 404);
    return c.json(await visaoDoFornecedor(c.env.DB, h));
  } catch (e) { return erro500(c, 'Falha ao abrir o questionário', e); }
});

publicHomologacaoApp.post('/salvar', async (c) => {
  try {
    const v = await validateBody(c, homologacaoRespostasSchema);
    if (!v.success) return v.response;
    const h = await homologacaoDoToken(c.env.DB, v.data.token);
    if (!h) return c.json(INVALIDO, 404);
    const r = await gravarRespostas(c.env.DB, h, v.data.respostas, false);
    if (!r) return c.json(INVALIDO, 404);
    if (!r.ok) return c.json({ error: r.error }, r.status);
    const { chaves_orfas: _c, ...resposta } = r;
    return c.json(resposta);
  } catch (e) { return erro500(c, 'Falha ao salvar as respostas', e); }
});

/** Envia (com as respostas do corpo, se vierem): a homologação fica `respondida` e imutável, e o link deixa de valer. */
publicHomologacaoApp.post('/enviar', async (c) => {
  try {
    const v = await validateBody(c, homologacaoEnviarSchema);
    if (!v.success) return v.response;
    const h = await homologacaoDoToken(c.env.DB, v.data.token);
    if (!h) return c.json(INVALIDO, 404);
    const r = await gravarRespostas(c.env.DB, h, v.data.respostas ?? {}, true);
    if (!r) return c.json(INVALIDO, 404);
    if (!r.ok) return c.json({ error: r.error }, r.status);
    const { chaves_orfas, ...resposta } = r;
    // os objetos dos anexos de pergunta escondida; a linha do banco já saiu no mesmo batch do envio
    await apagarObjetos(c.env, chaves_orfas, h.id);
    // O aviso à equipe (sino e e-mail) nunca derruba o envio, que já está gravado.
    try { await avisarEnvio(c.env, h, r); } catch (e) {
      log('error', { msg: 'homologacao_aviso_falhou', homologacao_id: h.id, projeto: h.project_id, erro: e instanceof Error ? e.message : String(e) });
    }
    return c.json(resposta);
  } catch (e) { return erro500(c, 'Falha ao enviar as respostas', e); }
});

/**
 * Anexo de uma pergunta de documento. Multipart: `token`, `pergunta_id` e `arquivo` vão no CORPO. O bodyGuard isenta multipart, então o
 * teto é daqui: o Content-Length barra o grande antes de ler, e o tamanho real é conferido de novo no serviço.
 */
publicHomologacaoApp.post('/anexar', async (c) => {
  try {
    if (Number(c.req.header('content-length') || 0) > MAX_ANEXO_HOMOLOGACAO + FOLGA_MULTIPART) return c.json({ error: 'Máximo de 10 MB por arquivo' }, 400);
    // o bodyGuard isenta multipart: sem Content-Length (chunked) o teto é daqui, lendo o corpo com limite ANTES de montar o formulário
    const bytesCorpo = await lerBytesComTeto(c.req.raw, MAX_ANEXO_HOMOLOGACAO + FOLGA_MULTIPART);
    if (!bytesCorpo) return c.json({ error: 'Máximo de 10 MB por arquivo' }, 400);
    const corpo = await new Response(bytesCorpo, { headers: { 'Content-Type': c.req.header('content-type') ?? '' } }).formData()
      .then((f) => Object.fromEntries(f.entries()) as Record<string, unknown>).catch(() => null);
    if (!corpo) return c.json({ error: 'Envie o arquivo e a pergunta' }, 400);
    const token = typeof corpo.token === 'string' ? corpo.token : '';
    const perguntaId = typeof corpo.pergunta_id === 'string' ? corpo.pergunta_id : '';
    const arquivo = corpo.arquivo;
    if (!token || token.length > 200 || !perguntaId || perguntaId.length > 200 || !(arquivo instanceof File)) return c.json({ error: 'Envie o arquivo e a pergunta' }, 400);
    if (arquivo.size > MAX_ANEXO_HOMOLOGACAO) return c.json({ error: 'Máximo de 10 MB por arquivo' }, 400);
    const h = await homologacaoDoToken(c.env.DB, token);
    if (!h) return c.json(INVALIDO, 404);
    const r = await anexar(c.env, h, perguntaId, { name: arquivo.name, bytes: await arquivo.arrayBuffer() });
    if (!r.ok) return c.json(r.status === 404 ? INVALIDO : { error: r.error }, r.status);
    return c.json(r, 201);
  } catch (e) { return erro500(c, 'Falha ao anexar o arquivo', e); }
});

publicHomologacaoApp.post('/anexo/remover', async (c) => {
  try {
    const v = await validateBody(c, homologacaoAnexoRemoverSchema);
    if (!v.success) return v.response;
    const h = await homologacaoDoToken(c.env.DB, v.data.token);
    if (!h) return c.json(INVALIDO, 404);
    return (await removerAnexo(c.env, h.id, v.data.anexo_id)) ? c.json({ ok: true }) : c.json(INVALIDO, 404);
  } catch (e) { return erro500(c, 'Falha ao remover o arquivo', e); }
});
