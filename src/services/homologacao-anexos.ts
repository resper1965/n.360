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
const ACEITOS: readonly TipoArquivo[] = ['pdf', 'doc', 'docx', 'png', 'jpg'];

type Env = Pick<Bindings, 'DB' | 'STORAGE'>;
type Falha = { ok: false; status: 400 | 404; error: string };
const falha = (status: Falha['status'], error: string): Falha => ({ ok: false, status, error });
export type AnexoLido = { id: string; pergunta_id: string; file_name: string; file_type: TipoArquivo; file_size: number };

export async function anexar(env: Env, h: { id: string; project_id: string; perguntas_json: string }, perguntaId: string, arq: { name: string; bytes: ArrayBuffer }):
  Promise<Falha | { ok: true; id: string; file_name: string; file_size: number }> {
  if (arq.bytes.byteLength > MAX_ANEXO_HOMOLOGACAO) return falha(400, 'Máximo de 10 MB por arquivo');
  const pergunta = lerCongelado(h.perguntas_json).perguntas.find((p) => p.id === perguntaId);
  if (!pergunta || (pergunta.forma ?? 'escolha') !== 'documento') return falha(400, 'Esta pergunta não recebe arquivo');
  const tipo = tipoDoArquivo(arq.name, new Uint8Array(arq.bytes.slice(0, 8)), ACEITOS);
  if (!tipo) return falha(400, 'Envie um arquivo PDF, DOC, DOCX, PNG ou JPG válido');
  // shortcut: contar e depois inserir deixa dois envios simultâneos passarem um arquivo do teto; trocar por INSERT condicional se isso importar
  const t = await env.DB.prepare(`SELECT count(*) AS arquivos, COALESCE(sum(file_size), 0) AS bytes, COALESCE(sum(pergunta_id = ?2), 0) AS da_pergunta
     FROM homologacao_anexos WHERE homologacao_id = ?1`).bind(h.id, perguntaId).first<{ arquivos: number; bytes: number; da_pergunta: number }>();
  if ((t?.da_pergunta ?? 0) >= MAX_POR_PERGUNTA) return falha(400, `No máximo ${MAX_POR_PERGUNTA} arquivos por pergunta: remova um para enviar outro`);
  if ((t?.arquivos ?? 0) >= MAX_ARQUIVOS) return falha(400, `No máximo ${MAX_ARQUIVOS} arquivos por questionário`);
  if ((t?.bytes ?? 0) + arq.bytes.byteLength > MAX_BYTES) return falha(400, 'O questionário chegou ao limite de 300 MB de anexos');
  const id = genId();
  const chave = `homologacoes/${h.project_id}/${h.id}/${id}`;
  const nome = arq.name.slice(0, 255);
  await env.STORAGE.put(chave, arq.bytes, { httpMetadata: { contentType: MIME_ANEXO[tipo] } });
  try {
    await env.DB.prepare(`INSERT INTO homologacao_anexos (id, project_id, homologacao_id, pergunta_id, file_name, r2_key, file_hash, file_type, file_size) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(id, h.project_id, h.id, perguntaId, nome, chave, await sha256Bytes(arq.bytes), tipo, arq.bytes.byteLength).run();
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
