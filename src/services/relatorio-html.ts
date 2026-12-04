// Metadados dos relatórios HTML do servidor (D-27): quem gerou, quando, e o selo de pendência de assinatura.
import { escapeHtml } from '../helpers';
import { dataHoraBr } from './email-layout';

/** "Gerado em 04/12/2026 às 13:30 (Brasília) por A. Usuário." — o relatório vira anexo de auditoria e precisa dizer de quando é. */
export function linhaGeracao(user: { name?: string | null; email?: string | null } | undefined, agora = new Date()): string {
  return `<p class="gerado">Gerado em ${dataHoraBr(agora)} por ${escapeHtml(user?.name || user?.email || 'usuário não identificado')}.</p>`;
}

/** Selo no topo quando falta assinatura; vazio quando está tudo assinado. */
export const seloPendencia = (texto: string | null): string => (texto ? `<p class="selo-pendencia" role="status">Rascunho: ${escapeHtml(texto)}</p>` : '');

export const CSS_METADADOS = `.gerado { color: var(--text-dim); font-size: 0.85rem; }
.selo-pendencia { display: inline-block; margin: 0 0 1rem; padding: 4px 10px; border-left: 2px solid var(--warning); background: var(--surface); color: var(--warning); font-weight: 600; }`;
