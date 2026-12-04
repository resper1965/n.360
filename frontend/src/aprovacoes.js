// "Aprovações" (D-07): um caminho só para decidir. A lista dos pedidos que esperam a pessoa vem de `GET /api/v1/pedidos`
// e alimenta a contagem do menu e a faixa "Aguardando você" na tela de origem. Nada aqui bloqueia tela: falha deixa sem contagem.
import { S } from './state.js';
import { api } from './api.js';
import { escapeHTML } from './ui.js';

/** Papéis que podem ser destinatários de pedido (platform_admin e comercial não decidem pedido de cliente). */
export const PAPEIS_QUE_DECIDEM = ['org_admin', 'org_user', 'client', 'consultor', 'consultant', 'consultoria_admin', 'stakeholder'];
export const esperaPorMim = (pedidos) => (Array.isArray(pedidos) ? pedidos : []).filter((p) => p.meu_status === 'pendente' && p.status === 'aberto');

const textoSelo = (n) => `${n} ${n === 1 ? 'aprovação aguarda' : 'aprovações aguardam'} você`;

function pintar(doc = document) {
    const n = (S.aprovacoes || []).length;
    const selo = doc.getElementById('selo-aprovacoes');
    if (selo) {
        selo.hidden = !n;
        selo.textContent = n > 99 ? '99+' : n ? String(n) : '';
        if (n) selo.setAttribute('aria-label', textoSelo(n)); else selo.removeAttribute('aria-label');
    }
    if (typeof window.renderAccountMenu === 'function') window.renderAccountMenu();
}

/** Recarrega os pedidos que esperam a pessoa e repinta a contagem. Só para papel que pode decidir; erro apaga a contagem, não a tela. */
export async function carregarAprovacoes(doc = document) {
    if (!S.user || !PAPEIS_QUE_DECIDEM.includes(S.user.role)) { S.aprovacoes = []; return []; }
    try {
        S.aprovacoes = esperaPorMim((await api('GET', '/api/v1/pedidos')).pedidos);
    } catch {
        S.aprovacoes = [];
    }
    pintar(doc);
    return S.aprovacoes;
}

/** Faixa no topo da tela de origem (documento, risco) quando há pedido esperando a pessoa para aquele registro. */
export function faixaAguardando(tipo, refId) {
    const p = (S.aprovacoes || []).find((x) => x.tipo === tipo && x.ref_id === refId);
    if (!p) return '';
    return `<div class="faixa-aguardando" role="status"><span><strong>Aguardando você:</strong> ${escapeHTML(p.titulo)}</span>
        <button type="button" class="btn btn-sm btn-primary" data-action="abrirPedido" data-args='${escapeHTML(JSON.stringify([p.id]))}'>Abrir o pedido</button></div>`;
}
