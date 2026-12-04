import { log } from './observability';
import { arquivarDia, diaAtras } from './trilha';
import { ligarControles, semearCatalogo } from './services/requisitos';
import { devolverRecusados } from './services/ot-coleta';
import type { Bindings } from './index';

/**
 * Manutenção periódica do banco — o que o produto acumula e nunca limpava.
 *
 * Antes desta rotina não havia execução periódica nenhuma no sistema: nenhum
 * handler `scheduled`, nenhum cron. Duas tabelas cresciam para sempre, cada uma
 * por um motivo diferente, e as duas são varridas aqui.
 *
 * O que NÃO mora aqui: o backup do D1. Um Worker não consegue exportar o banco
 * (não existe API de export no binding D1) — quem faz isso é o `wrangler d1
 * export`, então o backup diário é um workflow agendado do GitHub Actions
 * (`.github/workflows/db-backup.yml`), não este cron. O plano tratava as duas
 * coisas como um item só; são mecanismos diferentes.
 */

/**
 * Maior janela de rate limit em uso hoje (`routes/public-propostas.ts`: 600 s).
 *
 * A purga precisa deste número porque a linha de `rate_limits` é REAPROVEITADA:
 * não há TTL, e apagar uma linha de janela ABERTA zeraria o contador de quem
 * está sendo limitado naquele instante — exatamente o oposto do que a tabela
 * existe para fazer. O teto abaixo é ~1000× esta janela, então nenhuma linha
 * viva é alcançada. Se alguém usar `rateLimitD1` com janela maior que esta,
 * atualize as duas constantes juntas.
 */
const MAIOR_JANELA_SEG = 600;

/** Linha de rate limit parada há mais de 7 dias não tem contador vivo a proteger. */
const PURGA_RATE_LIMIT_SEG = 7 * 24 * 60 * 60;

/**
 * Carência antes de apagar token de auditor vencido.
 *
 * Token vencido já não autentica nada — a consulta filtra por `expires_at >
 * datetime('now')`. Some-se por RETENÇÃO, não por segurança: é credencial de
 * acesso externo a dado de cliente, e guardar credencial morta para sempre é o
 * que a onda 6 do plano quer eliminar.
 *
 * A carência existe porque este é um produto de GRC: se alguém investigar um
 * acesso de auditor do mês passado, a linha ainda precisa estar lá. Noventa dias
 * cobre o ciclo de uma auditoria; a criação e a revogação seguem registradas em
 * `audit_logs`, que esta rotina não toca.
 */
const CARENCIA_TOKEN_AUDITOR_DIAS = 90;

/** Anexo de questionário NUNCA enviado, cancelado ou vencido sem resposta (o enviado é evidência e fica): 30 dias de carência (a equipe pode prorrogar o vencido nesse prazo). */
const CARENCIA_ANEXO_HOMOLOGACAO_DIAS = 30;

/**
 * POLÍTICA DE RETENÇÃO (item 4.5 do `enterprise-grade-plan.md`).
 *
 * A tabela abaixo é a política EXECUTADA — não um documento que descreve
 * intenção. `docs/retencao.md` explica cada prazo; aqui ficam os números que o
 * cron de fato aplica, para os dois não poderem divergir.
 *
 * O critério de entrada nesta lista é estreito de propósito: só dado
 * OPERACIONAL ou DERIVADO. Registro de GRC — evidência, risco, controle, ROPA,
 * auditoria, CAPA — **nunca** entra. Esses são a razão de o produto existir, o
 * prazo deles é decisão do cliente (e frequentemente de norma: certificação
 * exige histórico de ciclos anteriores), e apagá-los por rotina de plataforma
 * seria destruir o trabalho pelo qual o cliente paga.
 *
 * `audit_logs` também não entra, por dois motivos que se somam: os triggers da
 * migration 0018 barram DELETE no nível do banco, e a trilha é o último lugar
 * onde apagar por conveniência faz sentido. O crescimento dela é contido pelo
 * arquivamento em R2 (`src/trilha.ts`), não por purga.
 */
const RETENCAO: { tabela: string; dias: number; coluna: string; motivo: string }[] = [
  {
    tabela: 'notifications',
    dias: 180,
    coluna: 'created_at',
    motivo: 'aviso de interface; perde utilidade em dias, e guardar por anos é acúmulo sem uso',
  },
  {
    tabela: 'avisos_prazo',
    dias: 400,
    coluna: 'criado_em',
    motivo: 'registro de idempotência dos avisos de prazo; 400 dias cobrem o ciclo anual de revisão de política com folga',
  },
];

export type ResultadoManutencao = {
  rate_limits_removidos: number;
  tokens_auditor_removidos: number;
  /** Dia da trilha arquivado nesta execução, ou null se não houve. */
  trilha_arquivada: string | null;
  /** Linhas removidas por política de retenção, por tabela. */
  retencao: Record<string, number>;
  /** O que a semeadura do catálogo de requisitos criou nesta execução, ou null se falhou. */
  catalogo: { fontes: number; requisitos: number; mapeamentos: number } | null;
  /** Controles ligados ao requisito da sua norma nesta execução (só os que estavam sem `requisito_id`). */
  controles_ligados: number;
  falhas: string[];
};

/**
 * Executa as tarefas de manutenção. Cada uma é independente: uma falha não
 * impede as outras, e o que falhou vai no resultado em vez de derrubar o cron
 * inteiro — perder a purga de hoje é aceitável, perder o registro do porquê não.
 */
export async function manutencaoDiaria(env: Bindings): Promise<ResultadoManutencao> {
  const resultado: ResultadoManutencao = {
    rate_limits_removidos: 0,
    tokens_auditor_removidos: 0,
    trilha_arquivada: null,
    retencao: {},
    catalogo: null,
    controles_ligados: 0,
    falhas: [],
  };

  const agoraSeg = Math.floor(Date.now() / 1000);

  try {
    const corte = agoraSeg - PURGA_RATE_LIMIT_SEG;
    // `window_start + MAIOR_JANELA_SEG < corte`: a janela desta linha fechou há
    // pelo menos 7 dias. Escrito assim, e não como `window_start < corte`, para
    // a margem ficar explícita no SQL em vez de embutida na constante.
    const r = await env.DB.prepare(
      'DELETE FROM rate_limits WHERE window_start + ? < ?'
    ).bind(MAIOR_JANELA_SEG, corte).run();
    resultado.rate_limits_removidos = r.meta?.changes ?? 0;
  } catch (e: any) {
    resultado.falhas.push(`rate_limits: ${e?.message ?? e}`);
  }

  try {
    const r = await env.DB.prepare(
      `DELETE FROM auditor_tokens WHERE expires_at < datetime('now', ?)`
    ).bind(`-${CARENCIA_TOKEN_AUDITOR_DIAS} days`).run();
    resultado.tokens_auditor_removidos = r.meta?.changes ?? 0;
  } catch (e: any) {
    resultado.falhas.push(`auditor_tokens: ${e?.message ?? e}`);
  }

  for (const r of RETENCAO) {
    try {
      // Nome de tabela e coluna vêm da constante acima, nunca do chamador; o
      // prazo vai por bind. Interpolar identificador é inevitável (SQLite não
      // aceita bind para isso) e seguro por essa procedência.
      const res = await env.DB.prepare(
        `DELETE FROM "${r.tabela}" WHERE "${r.coluna}" < datetime('now', ?)`
      ).bind(`-${r.dias} days`).run();
      resultado.retencao[r.tabela] = res.meta?.changes ?? 0;
    } catch (e: any) {
      resultado.falhas.push(`retencao ${r.tabela}: ${e?.message ?? e}`);
    }
  }

  // n.ot (modelo de ameaças P0-3): lote de coleta não concluído expira em 7 dias; os itens (IP/MAC cifrados) vão junto pela FK.
  try {
    const r = await env.DB.prepare(`DELETE FROM ot_lotes WHERE status <> 'concluido' AND created_at < datetime('now', '-7 days')`).run();
    resultado.retencao.ot_lotes = r.meta?.changes ?? 0;
  } catch (e: unknown) {
    resultado.falhas.push(`retencao ot_lotes: ${e instanceof Error ? e.message : String(e)}`);
  }

  try {
    // Enviado sem lote (envio interrompido), de lote rejeitado ou de lote já apagado pela retenção de 7 dias volta a rascunho
    // e segue a regra de 30 dias abaixo; sem isto ficaria órfão para sempre, sem expirar nem poder ser reenviado.
    const r = await env.DB.prepare(`UPDATE ot_achados SET situacao = 'rascunho', lote_id = NULL, updated_at = CURRENT_TIMESTAMP
      WHERE situacao = 'enviado' AND (lote_id IS NULL OR lote_id NOT IN (SELECT id FROM ot_lotes WHERE status <> 'rejeitado'))
        AND updated_at < datetime('now', '-1 day')`).run();
    resultado.retencao.ot_achados_revertidos = r.meta?.changes ?? 0;
  } catch (e) {
    resultado.falhas.push(`retencao ot_achados_revertidos: ${e instanceof Error ? e.message : String(e)}`);
  }

  try {
    // Rede de segurança: a recusa já devolve o achado na hora (`devolverRecusados`); isto pega o que escapou (lote vencido).
    const { results } = await env.DB.prepare(`SELECT DISTINCT lote_id FROM ot_lote_itens WHERE decisao IN ('recusado', 'descartado')
      AND id IN (SELECT lote_item_id FROM ot_achados WHERE situacao = 'enviado') LIMIT 500`).all<{ lote_id: string }>();
    let n = 0;
    for (const l of results) n += await devolverRecusados(env.DB, l.lote_id);
    resultado.retencao.ot_achados_recusados = n;
  } catch (e) {
    resultado.falhas.push(`retencao ot_achados_recusados: ${e instanceof Error ? e.message : String(e)}`);
  }

  try {
    // Descoberta operacional (spec 2026-11-01 §10): achado descartado (90 dias se tem `chave_sensor`: o filtro de novidade da sonda depende dele), ou rascunho de sessão encerrada, sai em 30 dias.
    // Rascunho de sessão aberta não expira: é trabalho em andamento.
    const r = await env.DB.prepare(`DELETE FROM ot_achados WHERE (situacao = 'descartado' AND updated_at < datetime('now', CASE WHEN chave_sensor IS NOT NULL THEN '-90 days' ELSE '-30 days' END))
      OR (situacao = 'rascunho' AND levantamento_id IN (SELECT id FROM ot_levantamentos WHERE situacao = 'encerrado' AND encerrado_em < datetime('now', '-30 days')))`).run();
    resultado.retencao.ot_achados = r.meta?.changes ?? 0;
  } catch (e) {
    resultado.falhas.push(`retencao ot_achados: ${e instanceof Error ? e.message : String(e)}`);
  }

  try {
    const r = await env.DB.prepare(`DELETE FROM ot_sensor_envios WHERE created_at < datetime('now', '-400 days')`).run();
    resultado.retencao.ot_sensor_envios = r.meta?.changes ?? 0;
  } catch (e) {
    resultado.falhas.push(`retencao ot_sensor_envios: ${e instanceof Error ? e.message : String(e)}`);
  }

  try {
    // n.ot L3: fluxo do sensor cuja ponta interna não apareceu no inventário em 90 dias é descartado (só hash, mas não fica para sempre).
    const r = await env.DB.prepare(`DELETE FROM ot_fluxos_pendentes WHERE created_at < datetime('now', '-90 days')`).run();
    resultado.retencao.ot_fluxos_pendentes = r.meta?.changes ?? 0;
  } catch (e) {
    resultado.falhas.push(`retencao ot_fluxos_pendentes: ${e instanceof Error ? e.message : String(e)}`);
  }

  try {
    // O respondido e o concluído guardam os anexos (são a evidência da avaliação; o gatilho nem deixa apagar). 500 por noite basta e limita a rodada.
    const { results } = await env.DB.prepare(`SELECT a.id, a.r2_key FROM homologacao_anexos a JOIN homologacoes h ON h.id = a.homologacao_id
       WHERE (h.status = 'cancelada' AND h.enviada_em IS NULL AND datetime(h.updated_at) <= datetime('now', ?1))
          OR (h.status = 'aberta' AND h.enviada_em IS NULL AND datetime(h.expira_em) <= datetime('now', ?1)) LIMIT 500`)
      .bind(`-${CARENCIA_ANEXO_HOMOLOGACAO_DIAS} days`).all<{ id: string; r2_key: string }>();
    let apagados = 0;
    for (const a of results) {
      // um objeto que falha não para os outros: a linha fica e a próxima rodada tenta de novo
      try {
        // o objeto primeiro: se a linha saísse antes e o R2 falhasse, o arquivo ficaria sem dono para sempre
        await env.STORAGE.delete(a.r2_key);
        await env.DB.prepare('DELETE FROM homologacao_anexos WHERE id = ?').bind(a.id).run();
        apagados++;
      } catch (e) {
        resultado.falhas.push(`retencao homologacao_anexos ${a.id}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
    resultado.retencao.homologacao_anexos = apagados;
  } catch (e) {
    resultado.falhas.push(`retencao homologacao_anexos: ${e instanceof Error ? e.message : String(e)}`);
  }

  /*
   * Arquiva a trilha de ONTEM, não a de hoje: o dia corrente ainda recebe
   * registro, e arquivá-lo produziria um objeto incompleto que a idempotência
   * depois se recusaria a corrigir — a cadeia guardaria um dia truncado para
   * sempre. Um dia inteiro de atraso é o preço de o arquivo ser definitivo.
   */
  try {
    if ((env as any).TRILHA) {
      const r = await arquivarDia(env, diaAtras(1));
      resultado.trilha_arquivada = r.ja_existia ? null : r.dia;
    }
  } catch (e: any) {
    resultado.falhas.push(`trilha: ${e?.message ?? e}`);
  }

  /*
   * Catálogo de requisitos (ISO, LGPD, ANPD e o mapeamento proposto): o código traz o catálogo, o banco o recebe aqui,
   * sem depender de alguém chamar a rota de semeadura depois do deploy. Idempotente: requisito e mapeamento existentes
   * ficam como estão (INSERT OR IGNORE), então mapeamento validado nunca volta a proposto.
   */
  try {
    resultado.catalogo = await semearCatalogo(env.DB);
  } catch (e) {
    resultado.falhas.push(`catalogo: ${e instanceof Error ? e.message : e}`);
  }

  // Depois da semeadura: o controle criado antes do requisito existir ganha o vínculo aqui. Idempotente (só requisito_id nulo).
  try {
    resultado.controles_ligados = await ligarControles(env.DB);
  } catch (e) {
    resultado.falhas.push(`catalogo_ligacao: ${e instanceof Error ? e.message : e}`);
  }

  log(resultado.falhas.length ? 'error' : 'info', {
    msg: 'manutencao_diaria',
    ...resultado,
  });

  return resultado;
}
