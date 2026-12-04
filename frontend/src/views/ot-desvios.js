import { S } from '../state.js';
import { api } from '../api.js';
import { escapeHTML, renderCartoes, renderMaisAcoes, renderStatusBadge, openModal, showToast, confirmar, formatarData, falhaDeCarga } from '../ui.js';
import { mensagemDeErro, podeEditarOt, ehGestor, pode, lista, opcoes, semRepetir } from '../ot-comum.js';
import { hojeSP, emDiasSP } from '../hoje.js';
import { navigate } from '../router.js';

// n.ot, aba "Desvios" (spec n-ot-desvio §5) sobre /ot/desvios (src/routes/ot.ts). A API decide o que cada pessoa vê (IP só a quem vê
// o inventário completo); aqui só se escondem as ações que ela recusaria. Aceitar é do Gestor ARCiber (org_admin) e não substitui a exceção 5.1.1.

const el = (id) => document.getElementById(id);
const proj = () => S.activeProject;
const args = (...xs) => escapeHTML(JSON.stringify(xs));
const falhou = (e, padrao) => showToast(mensagemDeErro(e, padrao), 'error');
const SITUACAO = { aberto: ['warning', 'Aberto'], tratado: ['info', 'Tratado'], aceito: ['neutral', 'Aceito'], regularizado: ['success', 'Regularizado'] };
const TIPO = { fluxo: 'Fluxo', ativo: 'Ativo' };
const PRAZO_MAXIMO = 90; // dias, o mesmo teto do servidor
let desvios = [];

const ponta = (p) => (p ? `${escapeHTML(p.ativo || '—')}${p.zona ? ` <span class="org-dica">(${escapeHTML(p.zona)})</span>` : ''}` : '—');

// `siteFixo`: tela do site (sem filtro de site). `destacar`: id do desvio a marcar e levar à vista (deep link).
export async function montarDesvios(c, a, p, { siteFixo, destacar } = {}) {
    const f = S.otDesvioFiltro || (S.otDesvioFiltro = { situacao: 'aberto', site_id: '', tipo: '' });
    if (siteFixo) f.site_id = siteFixo;
    const q = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString();
    let sites;
    try {
        const [s, d] = await Promise.all([api('GET', `/api/v1/projects/${p.id}/ot/sites`), api('GET', `/api/v1/projects/${p.id}/ot/desvios${q ? `?${q}` : ''}`)]);
        sites = lista(s, 'sites'); desvios = lista(d, 'desvios');
    } catch (e) { falhaDeCarga(c, a, 'Não foi possível carregar os desvios do n.ot.', e); return; }
    // Sem sonda no site, o vazio vira o próximo passo; a falha da leitura (inclui 403) deixa o texto neutro.
    const abertoPuro = f.situacao === 'aberto' && !f.tipo; // só aí "vazio" quer dizer "nenhum aberto"
    const semSonda = siteFixo && abertoPuro && !desvios.length
        && await api('GET', `/api/v1/projects/${p.id}/ot/sites/${encodeURIComponent(siteFixo)}/sensores`).then((r) => !lista(r, 'sensores').length, () => false);
    const vazio = !siteFixo || !abertoPuro || desvios.length ? { emptyMessage: 'Nenhum desvio neste recorte.', emptyHint: 'Os desvios aparecem quando uma sonda vê tráfego fora do inventário aprovado.' }
        : semSonda ? { emptyMessage: 'Sem vigilância de rede neste site', emptyHint: 'Cadastre uma sonda para ver o tráfego fora do inventário aprovado.' }
            : { emptyMessage: 'Nenhum desvio aberto', emptyHint: 'Os desvios aparecem quando uma sonda vê tráfego fora do inventário aprovado.' };
    const filtro = (id, rotulo, campo, itens) => `<div class="form-group"><label class="form-label" for="${id}">${rotulo}</label>
        <select class="form-input" id="${id}" data-action-change="otFiltrarDesvios" data-args='${args(campo)}'>${opcoes([['', 'Todos'], ...itens], f[campo])}</select></div>`;
    const sit = Object.entries(SITUACAO).map(([v, [, r]]) => [v, r]);
    c.innerHTML = `<p class="org-header-intro">Tráfego que a sonda viu e que o inventário aprovado não prevê. Trate ou aceite cada desvio; o que ficar fora do inventário continua aparecendo.</p>
        <div class="d-flex gap-3">${filtro('des-f-situacao', 'Situação', 'situacao', sit)}${siteFixo ? '' : filtro('des-f-site', 'Site', 'site_id', sites.map((s) => [s.id, s.nome]))}${filtro('des-f-tipo', 'Tipo', 'tipo', Object.entries(TIPO))}</div>
        ${renderCartoes(['Tipo', 'Site', 'Origem', 'Destino', 'Protocolo', 'Visto', 'Ocorrências', 'Situação', 'Ações'], desvios.map(linha),
        { ...vazio, acao: 8, prazo: 7, rotulo: 'Desvios' })}${semSonda && podeEditarOt() ? '<p><button class="btn" data-action="otTela" data-args=\'["sondas"]\'>Cadastrar sonda</button></p>' : ''}`;
    const alvo = destacar && c.querySelectorAll('tbody tr')[desvios.findIndex((d) => d.id === destacar)];
    if (alvo) { alvo.setAttribute('aria-current', 'true'); alvo.scrollIntoView?.({ block: 'center' }); }
}

function linha(d) {
    const nome = `${TIPO[d.tipo] || d.tipo} em ${d.site_nome}`;
    const ativo = d.tipo === 'ativo';
    const aberto = d.situacao === 'aberto';
    // Um verbo visível (Tratar, o caminho comum); os outros ficam em "Mais ações", cada um com a consequência numa linha (D-21).
    const mais = [aberto && pode('acao_corretiva') && { rotulo: 'Criar ação corretiva', sub: 'Abre uma ação no n.iso e acompanha o prazo.', action: 'otCriarAcaoDesvio', args: [d.id] },
        aberto && ehGestor() && { rotulo: 'Aceitar temporariamente', sub: 'Fecha por até 90 dias; volta a abrir se o prazo vencer.', action: 'otAceitarDesvio', args: [d.id] },
        aberto && podeEditarOt() && (d.achado_id ? { rotulo: 'Regularizar', sub: 'Envia o achado para aprovação; ao aprovar, o desvio fecha.', action: 'otRegularizarDesvio', args: [d.site_id, d.achado_id] }
            : { rotulo: 'Registrar achado', sub: 'Registre num levantamento pontual para poder regularizar.', action: 'otTela', args: ['site', d.site_id, 'levantar'] }),
        d.achado_id && { rotulo: 'Ver achado', sub: 'Abre o levantamento em que ele está.', action: 'otVerAchadoDesvio', args: [d.achado_levantamento_id, d.site_id] }];
    const tratar = aberto && podeEditarOt() ? `<button class="btn btn-primary btn-sm" data-action="otTratarDesvio" data-args='${args(d.id)}' aria-label="${escapeHTML(`Tratar ${nome}`)}">Tratar</button>` : '';
    const menu = renderMaisAcoes(mais, { nome });
    const identidade = ativo ? `<strong>Ativo fora do inventário</strong><div class="org-dica">${escapeHTML([d.ip, d.fabricante || 'Fabricante não identificado', d.origem?.zona].filter(Boolean).join(' · '))}</div>`
        + (d.protocolos_portas?.length ? `<div class="org-dica f-mono">${escapeHTML(d.protocolos_portas.map((x) => (x.porta == null ? x.protocolo : `${x.protocolo}:${x.porta}`)).join(', '))}</div>` : '') : ponta(d.origem);
    return [escapeHTML(TIPO[d.tipo] || d.tipo), escapeHTML(d.site_nome),
        identidade,
        ativo ? '—' : ponta(d.destino),
        ativo ? '—' : escapeHTML(`${d.protocolo || '—'}${d.porta == null ? '' : `:${d.porta}`}${d.externo ? ' · externo' : ''}`),
        `${escapeHTML(formatarData(d.primeira_vez))} a ${escapeHTML(formatarData(d.ultima_vez))}`, escapeHTML(String(d.ocorrencias ?? 0)),
        renderStatusBadge(...(SITUACAO[d.situacao] || ['neutral', d.situacao]))
        + (d.aceito_ate ? `<div class="org-dica">até ${escapeHTML(formatarData(d.aceito_ate))}</div>` : '') + (d.nota ? `<div class="org-dica">${escapeHTML(d.nota)}</div>` : ''),
        tratar || menu ? `<div class="d-flex gap-2">${tratar}${menu}</div>` : '—'];
}

window.otFiltrarDesvios = async (campo) => {
    const id = { situacao: 'des-f-situacao', site_id: 'des-f-site', tipo: 'des-f-tipo' }[campo];
    S.otDesvioFiltro = { ...S.otDesvioFiltro, [campo]: el(id).value };
    await window.render();
    el(id)?.focus(); // a tela é refeita: sem isto o foco cai no corpo
};

// Abre o levantamento em que está o achado rascunho do desvio (na tela do site).
window.otVerAchadoDesvio = (levId, siteId) => {
    return window.otTela('site', siteId || S.otSite, 'levantar', { otLevantamento: levId || null });
};

window.otRegularizarDesvio = (site, achado) => semRepetir('otRegularizarDesvio', async () => {
    if (!await confirmar('Enviar o achado deste desvio para aprovação? Quando o lote for aprovado, o desvio fecha como regularizado.', { rotulo: 'Regularizar' })) return;
    let lote;
    try { lote = await api('POST', `/api/v1/projects/${proj().id}/ot/sites/${encodeURIComponent(site)}/enviar`, { achados: [achado] }); }
    catch (e) { falhou(e, 'Não foi possível enviar o achado para aprovação.'); window.render(); return; }
    window.otIrParaLote(site, lote.id);
});

function modal(titulo, campos, acao, id, rotulo) {
    openModal(`<div class="modal-header"><span class="modal-title">${titulo}</span></div>${campos}
        <div class="acoes-rodape"><button class="btn" data-action="closeModal">Cancelar</button><button class="btn btn-primary" data-action="${acao}" data-args='${args(id)}'>${rotulo}</button></div>`);
}

window.otTratarDesvio = (id) => modal('Tratar desvio', `<div class="form-group"><label class="form-label" for="des-nota">Nota</label>
    <textarea class="form-input" id="des-nota" rows="3" maxlength="500" autofocus></textarea><p class="org-dica">O que foi feito. Não escreva IP, nomes ou dados pessoais.</p></div>`, 'otSalvarTratar', id, 'Tratar');

window.otAceitarDesvio = (id) => {
    modal('Aceitar temporariamente', `<p class="org-dica mb-3">Não substitui a exceção formal 5.1.1. O desvio volta a abrir se o prazo vencer.</p>
        <div class="form-group"><label class="form-label" for="des-just">Justificativa</label><textarea class="form-input" id="des-just" rows="3" maxlength="500" autofocus></textarea></div>
        <div class="form-group"><label class="form-label" for="des-ate">Aceito até</label><input class="form-input" type="date" id="des-ate" min="${hojeSP()}" max="${emDiasSP(PRAZO_MAXIMO)}">
        <p class="org-dica">No máximo ${PRAZO_MAXIMO} dias.</p></div>`, 'otSalvarAceite', id, 'Aceitar');
};

const enviar = (acao, id, corpo, ok, erro) => semRepetir(acao, async () => {
    // Um literal por ação: o contrato tela-API (varredura estática) precisa enxergar cada caminho.
    try {
        if (acao === 'otSalvarTratar') await api('POST', `/api/v1/projects/${proj().id}/ot/desvios/${encodeURIComponent(id)}/tratar`, corpo);
        else await api('POST', `/api/v1/projects/${proj().id}/ot/desvios/${encodeURIComponent(id)}/aceitar`, corpo);
    } catch (e) {
        if (e?.status === 409) { window.closeModal?.(); showToast('Este desvio já não está aberto.', 'error'); window.render(); return; }
        falhou(e, erro); return;
    }
    window.closeModal?.(); showToast(ok, 'success'); window.render();
});

window.otSalvarTratar = (id) => {
    const nota = el('des-nota').value.trim();
    if (!nota) { showToast('Escreva a nota do tratamento.', 'error'); return; }
    return enviar('otSalvarTratar', id, { nota }, 'Desvio tratado.', 'Não foi possível tratar o desvio.');
};

window.otSalvarAceite = (id) => {
    const justificativa = el('des-just').value.trim();
    const ate = el('des-ate').value;
    if (!justificativa) { showToast('Escreva a justificativa do aceite.', 'error'); return; }
    if (!ate) { showToast(`Informe até quando (no máximo ${PRAZO_MAXIMO} dias).`, 'error'); return; }
    return enviar('otSalvarAceite', id, { justificativa, ate }, 'Desvio aceito.', 'Não foi possível aceitar o desvio.');
};

// Ação corretiva do núcleo a partir do desvio (POST /ot/desvios/:id/acao). O título vai para quem não tem o n.ot: nada do desvio entra nele.
window.otCriarAcaoDesvio = (id) => modal('Criar ação corretiva', `<div class="form-group"><label class="form-label" for="des-acao-titulo">Título</label>
    <input class="form-input" id="des-acao-titulo" maxlength="200" autofocus><p class="org-dica">Não use IP, e-mail nem o nome de ativos, zonas ou sites, nem no título nem no responsável</p></div>
    <div class="form-group"><label class="form-label" for="des-acao-resp">Responsável</label><input class="form-input" id="des-acao-resp" maxlength="200"></div>
    <div class="form-group"><label class="form-label" for="des-acao-prazo">Prazo</label><input class="form-input" type="date" id="des-acao-prazo" min="${hojeSP()}"></div>
    <div id="des-acao-erro" class="org-dica" role="alert"></div>`, 'otSalvarAcaoDesvio', id, 'Criar ação');

// Só abre depois de ler a lista de ações (S.capa): o detalhe lê dela e a tela de CAPA a recarrega por conta própria.
window.otAbrirAcaoCriada = async (acao) => {
    if (!acao) return;
    let itens;
    try { itens = await api('GET', `/api/v1/projects/${proj().id}/capa`); } catch (e) { falhou(e, 'Não foi possível abrir a ação.'); return; }
    if (!Array.isArray(itens) || !itens.some((x) => x.id === acao)) { showToast('Não foi possível abrir a ação.', 'error'); return; }
    S.capa = itens; window.closeModal?.(); navigate('capa'); window.openCAPADetailsModal?.(acao);
};

window.otSalvarAcaoDesvio = (id) => semRepetir('otSalvarAcaoDesvio', async () => {
    const titulo = el('des-acao-titulo').value.trim();
    const assigned_to = el('des-acao-resp').value.trim();
    const prazo = el('des-acao-prazo').value;
    const erro = (m) => { el('des-acao-erro').textContent = m; };
    if (!titulo) { erro('Escreva o título da ação.'); return; }
    if (!assigned_to) { erro('Informe o responsável.'); return; }
    let r;
    try { r = await api('POST', `/api/v1/projects/${proj().id}/ot/desvios/${encodeURIComponent(id)}/acao`, { titulo, assigned_to, ...(prazo ? { prazo } : {}) }); }
    catch (e) { erro(mensagemDeErro(e, 'Não foi possível criar a ação corretiva.')); return; } // 409 (n.iso, desvio já tratado), 400, 403: o texto é do servidor
    openModal(`<div class="modal-header"><span class="modal-title">Ação criada</span></div>
        <p>A ação corretiva foi criada${r?.ja_existia ? ' antes (este desvio já tinha uma)' : ''}.</p>
        <div class="acoes-rodape"><button class="btn" data-action="closeModal">Fechar</button>${r?.acao_id ? `<button class="btn btn-primary" data-action="otAbrirAcaoCriada" data-args='${args(r.acao_id)}'>Ver a ação</button>` : ''}</div>`);
    window.render();
});
