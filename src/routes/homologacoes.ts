import { Hono } from 'hono';
import type { Bindings, Variables } from '../index';
import { ehEquipeNess, erro500, logAudit, sendEmail } from '../helpers';
import { baixarAnexoDaHomologacao } from '../services/homologacao-anexos';
import { remetente } from '../services/email-layout';
import { emailHomologacao } from '../services/emails';
import { appUrl } from '../config/url';
import {
  atualizarPergunta, cancelarHomologacao, concluirHomologacao, criarHomologacao, criarPergunta, lerHomologacao, listarHomologacoes, listarPerguntas,
  moverPergunta, novoLinkHomologacao, perguntasParaEnvio, prorrogarHomologacao,
} from '../services/homologacao';
import { TIPOS_MODELO, ajustarPerguntaDoModelo, type TipoModelo, type TipoQuestionario } from '../services/fornecedor-modelos';
import type { Context } from 'hono';
import {
  validateBody, homologacaoAjusteSchema, homologacaoConcluirSchema, homologacaoCriarSchema, homologacaoNovoLinkSchema, homologacaoPerguntaAtualizarSchema, perguntaMoverSchema,
  homologacaoPerguntaCriarSchema, homologacaoPrazoSchema,
} from '../schemas';

/**
 * F5: homologação de fornecedor por questionário. Montado em `/api/v1/projects/:projectId/homologacoes` (faixa privacy), então o
 * `projectAccessMiddleware` já cortou projeto e módulo. Ler: quem tem o projeto. Escrever (perguntas, criar o link, concluir,
 * cancelar): só a equipe da consultoria, como o link do auditor; o agente MCP escreve aqui só pela decisão confirmada (`niso_avaliar_fornecedor`).
 */
export const homologacoesApp = new Hono<{ Bindings: Bindings; Variables: Variables }>();

const SO_CONSULTORIA = { error: 'Somente a consultoria conduz a homologação de fornecedor' };
const pid = (c: { req: { param: (k: string) => string | undefined } }) => c.req.param('projectId')!;

// O questionário de um tipo (crítico, médio ou pequeno): o modelo vivo da consultoria, os ajustes e as perguntas próprias do projeto.
homologacoesApp.get('/perguntas/previa', async (c) => {
  try {
    const tipo = c.req.query('tipo') || 'medio';
    if (!['critico', 'medio', 'pequeno'].includes(tipo)) return c.json({ error: 'tipo deve ser critico, medio ou pequeno' }, 400);
    // sem as perguntas de OT: elas dependem de o fornecedor estar ligado ao n.ot, e a tela não escolhe fornecedor
    return c.json({ perguntas: await perguntasParaEnvio(c.env.DB, pid(c), tipo as TipoQuestionario, false) });
  } catch (e) { return erro500(c, 'Falha ao montar a pré-visualização', e); }
});

homologacoesApp.get('/perguntas', async (c) => {
  try {
    // grande_provedor devolve o roteiro de conferência do trust center (só do modelo), que a ficha mostra
    const tipo = c.req.query('tipo') || 'medio';
    if (!(TIPOS_MODELO as readonly string[]).includes(tipo)) return c.json({ error: 'tipo deve ser critico, medio, pequeno ou grande_provedor' }, 400);
    return c.json(await listarPerguntas(c.env.DB, pid(c), tipo as TipoModelo));
  } catch (e) { return erro500(c, 'Falha ao listar as perguntas', e); }
});

homologacoesApp.post('/perguntas', async (c) => {
  try {
    if (!ehEquipeNess(c.get('user'))) return c.json(SO_CONSULTORIA, 403);
    const v = await validateBody(c, homologacaoPerguntaCriarSchema);
    if (!v.success) return v.response;
    const r = await criarPergunta(c.env.DB, pid(c), c.get('user').email, v.data);
    return r.ok ? c.json({ id: r.id }, 201) : c.json({ error: r.error }, r.status);
  } catch (e) { return erro500(c, 'Falha ao criar a pergunta', e); }
});

// Liga ou desliga, só neste projeto, uma pergunta do modelo da consultoria (o texto do modelo não se edita aqui).
homologacoesApp.put('/perguntas/modelo/:perguntaId', async (c) => {
  try {
    if (!ehEquipeNess(c.get('user'))) return c.json(SO_CONSULTORIA, 403);
    const v = await validateBody(c, homologacaoAjusteSchema);
    if (!v.success) return v.response;
    const ok = await ajustarPerguntaDoModelo(c.env.DB, pid(c), c.req.param('perguntaId'), v.data.ativa, c.get('user').email);
    return ok ? c.json({ ok: true }) : c.json({ error: 'Pergunta não encontrada no modelo desta consultoria' }, 404);
  } catch (e) { return erro500(c, 'Falha ao ajustar a pergunta', e); }
});

homologacoesApp.post('/perguntas/:perguntaId/mover', async (c) => {
  try {
    if (!ehEquipeNess(c.get('user'))) return c.json(SO_CONSULTORIA, 403);
    const v = await validateBody(c, perguntaMoverSchema);
    if (!v.success) return v.response;
    const r = await moverPergunta(c.env.DB, pid(c), c.req.param('perguntaId'), v.data.depois_de, c.get('user').email);
    if (!r) return c.json({ error: 'Pergunta não encontrada' }, 404);
    return r.ok ? c.json({ ok: true }) : c.json({ error: r.error }, r.status);
  } catch (e) { return erro500(c, 'Falha ao mover a pergunta', e); }
});

homologacoesApp.put('/perguntas/:perguntaId', async (c) => {
  try {
    if (!ehEquipeNess(c.get('user'))) return c.json(SO_CONSULTORIA, 403);
    const v = await validateBody(c, homologacaoPerguntaAtualizarSchema);
    if (!v.success) return v.response;
    const r = await atualizarPergunta(c.env.DB, pid(c), c.req.param('perguntaId'), c.get('user').email, v.data);
    if (!r) return c.json({ error: 'Pergunta não encontrada' }, 404);
    return r.ok ? c.json({ ok: true }) : c.json({ error: r.error }, r.status);
  } catch (e) { return erro500(c, 'Falha ao alterar a pergunta', e); }
});

homologacoesApp.get('/', async (c) => {
  try { return c.json(await listarHomologacoes(c.env.DB, pid(c), c.req.query('parte_id') || undefined)); } catch (e) { return erro500(c, 'Falha ao listar as homologações', e); }
});

/** Cria o envio. O link (com o token) sai UMA vez nesta resposta; no banco fica só o hash. */
homologacoesApp.post('/', async (c) => {
  try {
    if (!ehEquipeNess(c.get('user'))) return c.json(SO_CONSULTORIA, 403);
    const v = await validateBody(c, homologacaoCriarSchema);
    if (!v.success) return v.response;
    const r = await criarHomologacao(c.env.DB, pid(c), c.get('user').email, { parte_id: v.data.parte_id, dias: v.data.dias ?? 15, email: v.data.email });
    if (!r.ok) return c.json({ error: r.error }, r.status);
    return c.json(await comLink(c, r, v.data.email), 201);
  } catch (e) { return erro500(c, 'Falha ao criar a homologação', e); }
});

type Criada = { id: string; token: string; expira_em: string; parte_nome: string };
/** O link (com o token) sai UMA vez, nesta resposta; com e-mail e o envio configurado de verdade, também vai por e-mail. */
async function comLink(c: Context<{ Bindings: Bindings; Variables: Variables }>, r: Criada, email?: string) {
  const url = `${appUrl(c.env)}/homologacao#${r.token}`;
  // Só com o envio configurado de verdade: sem a chave, a tela mostra o link para copiar.
  let email_enviado = false;
  if (email && c.env.RESEND_API_KEY) {
    const db = c.env.DB;
    const cliente = (await db.prepare('SELECT client_name FROM projects WHERE id = ?').bind(pid(c)).first<string>('client_name')) ?? '';
    const user = c.get('user');
    const consultoria = await db.prepare('SELECT o.name FROM users u JOIN organizations o ON o.id = u.org_id WHERE u.id = ?').bind(user.id).first<string>('name');
    const quem = { nome: user.name ?? null, email: user.email, organizacao: consultoria ?? null };
    const m = emailHomologacao({ cliente, fornecedor: r.parte_nome, expiraEm: r.expira_em, link: url, quem });
    email_enviado = await sendEmail(c, email, m.assunto, m, { from: remetente('n.privacy', cliente), replyTo: user.email });
  }
  return { id: r.id, url, expira_em: r.expira_em, email_enviado };
}

homologacoesApp.get('/:id', async (c) => {
  try {
    const h = await lerHomologacao(c.env.DB, pid(c), c.req.param('id'));
    return h ? c.json(h) : c.json({ error: 'Homologação não encontrada' }, 404);
  } catch (e) { return erro500(c, 'Falha ao abrir a homologação', e); }
});

/** O arquivo que o fornecedor anexou. Lê quem lê a homologação; sai sempre como download. Fora do agente (`FORA_DO_AGENTE`). */
homologacoesApp.get('/:id/anexos/:anexoId', async (c) => {
  try {
    const r = await baixarAnexoDaHomologacao(c.env, pid(c), c.req.param('id'), c.req.param('anexoId'));
    if (!r) return c.json({ error: 'Anexo não encontrado' }, 404);
    await logAudit(c.env.DB, 'homologacao.anexo_baixado', c.get('user').email, `Anexo ${c.req.param('anexoId')} da homologação ${c.req.param('id')} baixado`, '', '', pid(c));
    return r;
  } catch (e) { return erro500(c, 'Falha ao baixar o anexo', e); }
});

homologacoesApp.post('/:id/concluir', async (c) => {
  try {
    if (!ehEquipeNess(c.get('user'))) return c.json(SO_CONSULTORIA, 403);
    const v = await validateBody(c, homologacaoConcluirSchema);
    if (!v.success) return v.response;
    const r = await concluirHomologacao(c.env.DB, pid(c), c.req.param('id'), c.get('user').email, v.data);
    return r.ok ? c.json({ ok: true, avaliacao_id: r.avaliacao_id }) : c.json({ error: r.error }, r.status);
  } catch (e) { return erro500(c, 'Falha ao concluir a homologação', e); }
});

homologacoesApp.post('/:id/cancelar', async (c) => {
  try {
    if (!ehEquipeNess(c.get('user'))) return c.json(SO_CONSULTORIA, 403);
    const r = await cancelarHomologacao(c.env.DB, pid(c), c.req.param('id'), c.get('user').email);
    return r.ok ? c.json({ ok: true }) : c.json({ error: r.error }, r.status);
  } catch (e) { return erro500(c, 'Falha ao cancelar a homologação', e); }
});

/** Fatia 4: prorrogar o link aberto (inclusive vencido sem resposta); o prazo conta de agora. */
homologacoesApp.put('/:id/prazo', async (c) => {
  try {
    if (!ehEquipeNess(c.get('user'))) return c.json(SO_CONSULTORIA, 403);
    const v = await validateBody(c, homologacaoPrazoSchema);
    if (!v.success) return v.response;
    const r = await prorrogarHomologacao(c.env.DB, pid(c), c.req.param('id'), v.data.dias, c.get('user').email);
    return r.ok ? c.json({ ok: true, expira_em: r.expira_em }) : c.json({ error: r.error }, r.status);
  } catch (e) { return erro500(c, 'Falha ao prorrogar a homologação', e); }
});

/** Fatia 4: cancela o link aberto e cria outro, com as perguntas atuais; o link novo sai uma vez, como na criação. */
homologacoesApp.post('/:id/novo-link', async (c) => {
  try {
    if (!ehEquipeNess(c.get('user'))) return c.json(SO_CONSULTORIA, 403);
    const v = await validateBody(c, homologacaoNovoLinkSchema);
    if (!v.success) return v.response;
    const r = await novoLinkHomologacao(c.env.DB, pid(c), c.req.param('id'), c.get('user').email, { dias: v.data.dias ?? 15, email: v.data.email });
    if (!r.ok) return c.json({ error: r.error }, r.status);
    return c.json(await comLink(c, r, v.data.email), 201);
  } catch (e) { return erro500(c, 'Falha ao gerar o link novo', e); }
});
