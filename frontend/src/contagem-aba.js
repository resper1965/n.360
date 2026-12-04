import { diaSP, emDiasSP } from './hoje.js';

// O que a aba (Pedidos do titular, Incidentes) conta como "a tratar": a mesma regra do selo do menu (src/services/encarregado.ts,
// `exigem_atencao` e `comunicacoes_pendentes`). test/contagem-aba-contrato.test.ts compara as duas sobre os mesmos dados.
export const ABERTO = ['recebido', 'em_andamento'];
const comunicacoes = (i) => [i.situacao_anpd, i.situacao_titular];
/** Pedido aberto com prazo vencido ou em até 7 dias (sem prazo fica de fora). */
export const pedidosATratar = (pedidos, agora = new Date()) => (pedidos || []).filter((p) => ABERTO.includes(p.status) && p.prazo_em && diaSP(p.prazo_em, p.recebido_em) <= emDiasSP(7, agora)).length;
/** Comunicações pendentes (ANPD e titular) dos incidentes não encerrados; a unidade é a comunicação, como no selo. */
export const comunicacoesATratar = (incidentes) => (incidentes || []).filter((i) => i.status !== 'encerrado').reduce((n, i) => n + comunicacoes(i).filter((x) => x !== 'comunicado' && x !== 'nao_exigida').length, 0);
export const comunicacoesAtrasadas = (incidentes) => (incidentes || []).filter((i) => i.status !== 'encerrado').reduce((n, i) => n + comunicacoes(i).filter((x) => x === 'atrasado').length, 0);
