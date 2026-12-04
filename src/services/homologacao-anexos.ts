import type { Bindings } from '../index';
import { genId } from '../helpers';
import { log } from '../observability';
import { MIME_ANEXO, sha256Bytes, tipoDoArquivo, type TipoArquivo } from './ropa-abas/anexos';
import { lerCongelado } from './homologacao';

/**
 * Anexos do questionário do fornecedor (migration 0123, spec 2026-11-30-questionario-condicionado-e-anexo-design). O arquivo vem da
 * internet, de quem tem o link: tipo conferido pelo conteúdo, tetos por arquivo, pergunta e homologação, e só enquanto a homologação
 * está aberta (o gatilho do banco recusa depois do envio). Não há antivírus: o arquivo só sai como download, nunca é aberto pelo servidor.
 */
export const MAX_ANEXO_HOMOLOGACAO = 10 * 1024 * 1024;
export const MAX_POR_PERGUNTA = 3;
export const MAX_ARQUIVOS = 100;
export const MAX_BYTES = 300 * 1024 * 1024;
/** Nome guardado, em pontos de código; o que passa disso perde o fim da base e mantém a extensão. */
export const MAX_NOME_ANEXO = 255;
const ACEITOS: readonly TipoArquivo[] = ['pdf', 'doc', 'docx', 'png', 'jpg'];

type Env = Pick<Bindings, 'DB' | 'STORAGE'>;
type Falha = { ok: false; status: 400 | 404; error: string };
const falha = (status: Falha['status'], error: string): Falha => ({ ok: false, status, error });
export type AnexoLido = { id: string; pergunta_id: string; file_name: string; file_type: TipoArquivo; file_size: number };

async function limiteEstourado(db: D1Database, homologacaoId: string, perguntaId: string, tamanho: number): Promise<string | null> {
  const t = await db.prepare(`SELECT count(*) AS arquivos, COALESCE(sum(file_size), 0) AS bytes, COALESCE(sum(pergunta_id = ?2), 0) AS da_pergunta
     FROM homologacao_anexos WHERE homologacao_id = ?1`).bind(homologacaoId, perguntaId).first<{ arquivos: number; bytes: number; da_pergunta: number }>();
  if ((t?.da_pergunta ?? 0) >= MAX_POR_PERGUNTA) return `No máximo ${MAX_POR_PERGUNTA} arquivos por pergunta: remova um para enviar outro`;
  if ((t?.arquivos ?? 0) >= MAX_ARQUIVOS) return `No máximo ${MAX_ARQUIVOS} arquivos por questionário`;
  if ((t?.bytes ?? 0) + tamanho > MAX_BYTES) return 'O questionário chegou ao limite de 300 MB de anexos';
  return null;
}

function cortarNome(nome: string): string {
  const c = Array.from(nome);
  if (c.length <= MAX_NOME_ANEXO) return nome;
  const ponto = nome.lastIndexOf('.');
  const ext = ponto > 0 ? Array.from(nome.slice(ponto)) : [];
  return c.slice(0, MAX_NOME_ANEXO - ext.length).join('') + ext.join('');
}

export async function anexar(env: Env, h: { id: string; project_id: string; perguntas_json: string }, perguntaId: string, arq: { name: string; bytes: ArrayBuffer }):
  Promise<Falha | { ok: true; id: string; file_name: string; file_size: number }> {
  if (arq.bytes.byteLength > MAX_ANEXO_HOMOLOGACAO) return falha(400, 'Máximo de 10 MB por arquivo');
  const pergunta = lerCongelado(h.perguntas_json).perguntas.find((p) => p.id === perguntaId);
  if (!pergunta || (pergunta.forma ?? 'escolha') !== 'documento') return falha(400, 'Esta pergunta não recebe arquivo');
  // sem controle nem formato (quebra de linha vira cabeçalho torto; a inversão de direção disfarça o nome na tela da equipe)
  const limpo = arq.name.replace(/[\p{Cc}\p{Cf}]/gu, '').trim();
  // o tipo é conferido no nome inteiro; só depois se corta, por ponto de código (nunca no meio de um par substituto), guardando a extensão
  const tipo = limpo ? tipoDoArquivo(limpo, new Uint8Array(arq.bytes.slice(0, 8)), ACEITOS) : null;
  const nome = cortarNome(limpo);
  if (!tipo) return falha(400, 'Envie um arquivo PDF, DOC, DOCX, PNG ou JPG válido');
  // saída antecipada, antes de gravar no R2; a trava de verdade é a condição do INSERT, que vale também sob envios simultâneos
  const msg = await limiteEstourado(env.DB, h.id, perguntaId, arq.bytes.byteLength);
  if (msg) return falha(400, msg);
  const id = genId();
  const chave = `homologacoes/${h.project_id}/${h.id}/${id}`;
  await env.STORAGE.put(chave, arq.bytes, { httpMetadata: { contentType: MIME_ANEXO[tipo] } });
  try {
    const r = await env.DB.prepare(`INSERT INTO homologacao_anexos (id, project_id, homologacao_id, pergunta_id, file_name, r2_key, file_hash, file_type, file_size)
       SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9
        WHERE (SELECT count(*) FROM homologacao_anexos WHERE homologacao_id = ?3) < ?10
          AND (SELECT count(*) FROM homologacao_anexos WHERE homologacao_id = ?3 AND pergunta_id = ?4) < ?11
          AND (SELECT COALESCE(sum(file_size), 0) FROM homologacao_anexos WHERE homologacao_id = ?3) + ?9 <= ?12`)
      .bind(id, h.project_id, h.id, perguntaId, nome, chave, await sha256Bytes(arq.bytes), tipo, arq.bytes.byteLength, MAX_ARQUIVOS, MAX_POR_PERGUNTA, MAX_BYTES).run();
    if (!r.meta.changes) {
      await env.STORAGE.delete(chave).catch(() => undefined);
      return falha(400, (await limiteEstourado(env.DB, h.id, perguntaId, arq.bytes.byteLength)) ?? 'O questionário chegou ao limite de anexos');
    }
  } catch (e) {
    await env.STORAGE.delete(chave).catch(() => undefined);
    // o gatilho recusou: o questionário foi enviado ou cancelado enquanto o arquivo subia
    if (e instanceof Error && e.message.includes('homologacao: anexo')) return falha(404, 'Link inválido ou expirado');
    throw e;
  }
  return { ok: true, id, file_name: nome, file_size: arq.bytes.byteLength };
}

/** false = o anexo não é desta homologação (a rota dá o mesmo 404 do link). */
export async function removerAnexo(env: Env, homologacaoId: string, anexoId: string): Promise<boolean> {
  const chave = await env.DB.prepare('SELECT r2_key FROM homologacao_anexos WHERE id = ? AND homologacao_id = ?').bind(anexoId, homologacaoId).first<string>('r2_key');
  if (!chave) return false;
  await env.DB.prepare('DELETE FROM homologacao_anexos WHERE id = ? AND homologacao_id = ?').bind(anexoId, homologacaoId).run();
  await apagarObjetos(env, [chave], homologacaoId);
  return true;
}

export async function anexosDaHomologacao(db: D1Database, homologacaoId: string): Promise<AnexoLido[]> {
  return (await db.prepare(`SELECT id, pergunta_id, file_name, file_type, file_size FROM homologacao_anexos WHERE homologacao_id = ? ORDER BY created_at, rowid`)
    .bind(homologacaoId).all<AnexoLido>()).results;
}

export function contagemPorPergunta(anexos: { pergunta_id: string }[]): Record<string, number> {
  const n: Record<string, number> = {};
  for (const a of anexos) n[a.pergunta_id] = (n[a.pergunta_id] ?? 0) + 1;
  return n;
}

/** Objeto que não apagou vira log (`homologacao_anexo_orfao`), nunca erro: a linha do banco já saiu. */
export async function apagarObjetos(env: Env, chaves: string[], homologacaoId: string): Promise<void> {
  for (const chave of chaves) {
    try { await env.STORAGE.delete(chave); } catch (e) {
      log('error', { msg: 'homologacao_anexo_orfao', homologacao_id: homologacaoId, chave, erro: e instanceof Error ? e.message : String(e) });
    }
  }
}

/** null = o anexo não é desta homologação deste projeto, ou o objeto sumiu do R2. Sempre download, nunca aberto no navegador. */
export async function baixarAnexoDaHomologacao(env: Env, projectId: string, homologacaoId: string, anexoId: string): Promise<Response | null> {
  const l = await env.DB.prepare(`SELECT file_name, file_type, r2_key FROM homologacao_anexos WHERE id = ? AND homologacao_id = ? AND project_id = ?`)
    .bind(anexoId, homologacaoId, projectId).first<{ file_name: string; file_type: TipoArquivo; r2_key: string }>();
  if (!l) return null;
  const obj = await env.STORAGE.get(l.r2_key);
  if (!obj) return null;
  return new Response(obj.body, {
    headers: {
      'Content-Type': MIME_ANEXO[l.file_type] ?? 'application/octet-stream',
      'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(l.file_name)}`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    },
  });
}
