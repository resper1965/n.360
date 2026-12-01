import { S } from '../state.js';
import { api, API_BASE, cabecalhosAuth, sessaoTerminada } from '../api.js';
import { escapeHTML, renderDataTable, falhaDeCarga, renderStatusBadge, openModal, forceCloseModal, showToast, formatarData, confirmar, pedirTexto } from '../ui.js';
import { podeEditarOt, podeCriarLote, podeAprovarOt, mensagemDeErro, lista, opcoes, nomeDe, camposDoAtivo, lerCamposDoAtivo, listaDeErros, nomeDoAtivo, rotaDoFluxo, rotuloDoAlvo, ROTULO_CAMPO, semRepetir, classePrimario } from '../ot-comum.js';
import { hojeSP } from '../hoje.js';
import { preencherCartoes } from './ot-sensores.js';

// Levantamento do n.ot (L1, descoberta operacional): sessões de entrevista, visita de campo e documento, com o roteiro guiado e os
// achados que viram lote da coleta (a aprovação continua na Coleta). O operador é só função e turno. IP/MAC aparecem como a API
// devolve; o confronto com o inventário (`confronto`) só chega a quem vê completo, e só então é mostrado.

const el = (id) => document.getElementById(id);
const args = (...xs) => escapeHTML(JSON.stringify(xs));
const falhou = (e, padrao) => showToast(mensagemDeErro(e, padrao), 'error');

const TIPO = { entrevista: 'Entrevista', visita: 'Visita de campo', documento: 'Documento' };
const RESPOSTA = { sim: 'Sim', nao: 'Não', nao_perguntado: 'Não perguntado' };
const ACHADO = { rascunho: ['neutral', 'Rascunho'], enviado: ['info', 'Enviado para aprovação'], descartado: ['warning', 'Descartado'] };
const SELO_ORIGEM = { ia: 'Sugerido pela IA', agente: 'Enviado pelo agente' };
// O sensor de rede grava origem 'consultor'; a fonte fica na evidência (EVIDENCIA_SENSOR, src/services/ot-rede.ts).
export const seloDoAchado = (x) => SELO_ORIGEM[x.origem] || (String(x.evidencia || '').startsWith('Sensor de rede (Zeek): ') ? 'Sonda de rede' : ''); // o prefixo é o gravado na evidência; o selo, o nome da tela
/** Desfecho do achado no lote (a API só o devolve depois da decisão); sem ele, `enviado` é lote ainda em revisão. */
const seloDaSituacao = (x, site) => (x.desfecho === 'no_inventario' ? `${renderStatusBadge('success', 'No inventário')} <button class="btn btn-sm" data-action="otVerNoInventario" data-args='${args(site)}'>Ver no inventário</button>`
    : x.desfecho === 'recusado' ? renderStatusBadge('danger', `Recusado: ${x.motivo || '—'}`) : selo(ACHADO, x.situacao));
const selo = (mapa, v) => renderStatusBadge(...(mapa[v] || ['neutral', v || '—']));
const situacao = (l) => (l.situacao === 'encerrado' ? renderStatusBadge('neutral', 'Encerrado') : renderStatusBadge('info', 'Aberto'));
const quem = (l, vazio = '—') => (l.tipo === 'documento' ? escapeHTML(l.documento_titulo || vazio)
    : [l.funcao, l.turno && `turno ${l.turno}`].filter(Boolean).map(escapeHTML).join(' · ') || vazio);

let sites = [];
let atual = null;
let perguntas = [];
let achados = [];
let nomesPontas = {}; // `nomes_pontas` da sessão: id → nome das pontas dos fluxos (nunca de /ativos, que traria IP/MAC)
let nomesAlvos = {}; // `nomes_alvos`: id → nome do ativo ou fluxo que o achado altera ou remove
let ativosDoSite = []; // `ativos_do_site`: { id, nome } para escolher a ponta
let perguntaDoAchado = null;

let fixo = null; // site fixo da tela do site: recorta a lista e tira o seletor de site do formulário

let semPri = false;
export async function montarLevantamento(c, a, p, { siteFixo, semPrimario } = {}) {
    fixo = siteFixo || null; semPri = !!semPrimario;
    if (S.otLevantamento) { await montarSessao(c, a, p, S.otLevantamento); return; }
    let levs;
    try {
        const [s, l] = await Promise.all([api('GET', `/api/v1/projects/${p.id}/ot/sites`), api('GET', `/api/v1/projects/${p.id}/ot/levantamentos`)]);
        sites = lista(s, 'sites'); levs = lista(l, 'levantamentos');
        if (fixo) { sites = sites.filter((x) => x.id === fixo); levs = levs.filter((x) => x.site_id === fixo); }
    } catch (e) { falhaDeCarga(c, a, 'Não foi possível carregar os levantamentos do n.ot.', e); return; }
    if (podeCriarLote() && sites.length) a.innerHTML = '<button class="btn" data-action="otTrazerDados">Trazer dados</button>' + `<button class="${classePrimario(semPri)}" data-action="otNovoLevantamento">+ Novo levantamento</button>`;
    c.innerHTML = `<div id="ot-cartoes-slot"></div><p class="org-header-intro">Entrevistas, visitas de campo e documentos do site. O operador é registrado só por função e turno: não escreva nomes, IP, MAC, e-mail ou telefone nas notas.</p>
        ${renderDataTable(['Tipo', 'Data', 'Quem ou documento', 'Site', 'Achados', 'Situação', 'Ações'], levs.map((l) => [
        escapeHTML(TIPO[l.tipo] || l.tipo), escapeHTML(formatarData(l.realizado_em)), quem(l), escapeHTML(nomeDe(sites, l.site_id)), escapeHTML(String(l.achados ?? 0)), situacao(l),
        `<button class="btn btn-sm" data-action="otAbrirLevantamento" data-args='${args(l.id)}' aria-label="${escapeHTML(`Abrir ${TIPO[l.tipo] || l.tipo} de ${formatarData(l.realizado_em)}`)}">Abrir</button>`,
    ]), { emptyMessage: 'Nenhum levantamento registrado.', emptyHint: 'Comece por uma entrevista ou visita de campo no site.' })}`;
    preencherCartoes(p, sites); // sem await: a lista não espera os cartões
}

window.otAbrirLevantamento = (id) => { S.otLevantamento = id; window.render(); };
window.otVoltarLevantamentos = async () => { await esvaziarNotas(); S.otLevantamento = null; window.render(); };

// ─── nova sessão ───────────────────────────────────────────────────────────
window.otNovoLevantamento = (siteId) => {
    const travado = siteId || fixo;
    const campo = (id, rotulo, tipo = 'text', extra = '') => `<div class="form-group"><label class="form-label" for="${id}">${rotulo}</label><input class="form-input" type="${tipo}" id="${id}"${extra}></div>`;
    openModal(`<div class="modal-header"><span class="modal-title">Novo levantamento</span></div>
        ${travado ? `<input type="hidden" id="lev-f-site" value="${escapeHTML(travado)}">` : `<div class="form-group"><label class="form-label" for="lev-f-site">Site</label><select class="form-input" id="lev-f-site">${opcoes(sites.map((s) => [s.id, s.nome]), S.otSite)}</select></div>`}
        <div class="form-group"><label class="form-label" for="lev-f-tipo">Tipo</label><select class="form-input" id="lev-f-tipo" data-action-change="otTipoLevantamento" data-arg-val>${opcoes(Object.entries(TIPO), 'entrevista')}</select></div>
        ${campo('lev-f-data', 'Data', 'date', ` value="${hojeSP()}"`)}
        <div id="lev-f-pessoa">${campo('lev-f-funcao', 'Função (sem nome da pessoa)', 'text', ' maxlength="100"')}${campo('lev-f-turno', 'Turno', 'text', ' maxlength="50"')}</div>
        <div id="lev-f-doc" hidden>${campo('lev-f-titulo', 'Título do documento', 'text', ' maxlength="200"')}${campo('lev-f-doc-data', 'Data do documento', 'date')}</div>
        <div class="acoes-rodape"><button class="btn" data-action="closeModal">Cancelar</button><button class="btn btn-primary" data-action="otCriarLevantamento">Criar levantamento</button></div>`);
};
// "Trazer dados": escolhe o arquivo, abre um levantamento documental de hoje com o nome dele e segue o fluxo de "Importar arquivo".
window.otTrazerDados = () => {
    el('lev-trazer-arquivo')?.remove();
    const input = document.createElement('input');
    input.type = 'file'; input.id = 'lev-trazer-arquivo'; input.hidden = true; input.accept = ACEITA_ARQUIVO();
    input.addEventListener('change', async () => { const f = input.files?.[0]; input.remove(); if (f) await trazerDados(f); });
    document.body.appendChild(input);
    input.click();
};
const CONFIRMA_IA = ['A IA vai ler o texto mascarado e sugerir achados. Revise cada um antes de enviar para aprovação.', { titulo: 'Ler documento', rotulo: 'Ler com a IA' }];
async function trazerDados(file) {
    // Valida e confirma ANTES de criar: cancelar aqui não deixa levantamento vazio.
    const ext = file.name.split('.').pop().toLowerCase();
    if (!ACEITA_ARQUIVO().split(',').includes(`.${ext}`)) return showToast(`Use ${ofereceRede() ? 'CSV, XLSX, TXT, DOCX ou JSON' : 'CSV, XLSX, TXT ou DOCX'}.`, 'error');
    if (file.size > 5 * 1024 * 1024) return showToast('Arquivo acima de 5 MB.', 'error');
    if ((ext === 'txt' || ext === 'docx') && !await confirmar(...CONFIRMA_IA)) return;
    const site = fixo || S.otSite || sites[0]?.id;
    try {
        const r = await api('POST', `/api/v1/projects/${S.activeProject.id}/ot/levantamentos`, { site_id: site, tipo: 'documento', realizado_em: hojeSP(), documento_titulo: file.name.slice(0, 200) });
        S.otLevantamento = r.id;
        atual = { id: r.id, site_id: site };
        importacao = null;
        window.render();
    } catch (e) { return falhou(e, 'Não foi possível criar o levantamento.'); }
    await lerArquivo(file, true);
}
window.otTipoLevantamento = (tipo) => { el('lev-f-pessoa').hidden = tipo === 'documento'; el('lev-f-doc').hidden = tipo !== 'documento'; };
window.otCriarLevantamento = async () => {
    const v = (id) => el(id)?.value.trim() || '';
    const tipo = v('lev-f-tipo');
    const corpo = { site_id: v('lev-f-site'), tipo, realizado_em: v('lev-f-data') };
    const extra = tipo === 'documento' ? { documento_titulo: v('lev-f-titulo'), documento_data: v('lev-f-doc-data') } : { funcao: v('lev-f-funcao'), turno: v('lev-f-turno') };
    for (const [k, x] of Object.entries(extra)) if (x) corpo[k] = x;
    if (tipo === 'documento' && !corpo.documento_titulo) return showToast('Informe o título do documento.', 'error');
    try {
        const r = await api('POST', `/api/v1/projects/${S.activeProject.id}/ot/levantamentos`, corpo);
        forceCloseModal();
        S.otLevantamento = r.id;
        window.render();
    } catch (e) { falhou(e, 'Não foi possível criar o levantamento.'); }
};

// ─── a sessão ──────────────────────────────────────────────────────────────
async function montarSessao(c, a, p, id) {
    let r;
    try {
        const [lv, rot] = await Promise.all([api('GET', `/api/v1/projects/${p.id}/ot/levantamentos/${encodeURIComponent(id)}`), api('GET', `/api/v1/projects/${p.id}/ot/roteiro`)]);
        r = lv; perguntas = lista(rot, 'perguntas');
    } catch (e) { falhaDeCarga(c, a, 'Não foi possível carregar o levantamento.', e, { acao: 'otVoltarLevantamentos' }); return; }
    const l = r.levantamento;
    atual = l;
    atualPid = p.id;
    achados = lista(r, 'achados');
    nomesPontas = r.nomes_pontas || {};
    nomesAlvos = r.nomes_alvos || {};
    ativosDoSite = lista(r, 'ativos_do_site');
    const editar = podeCriarLote(); // o técnico faz tudo, menos Reabrir
    const aberto = l.situacao !== 'encerrado';
    const rascunhos = achados.filter((x) => x.situacao === 'rascunho');
    a.innerHTML = '<button class="btn" data-action="otVoltarLevantamentos">Voltar aos levantamentos</button>'
        + ((aberto ? editar : podeEditarOt()) ? `<button class="btn" data-action="otEncerrarLevantamento" data-args='${args(aberto ? 'encerrado' : 'aberto')}'>${aberto ? 'Encerrar' : 'Reabrir'}</button>` : '')
        + (editar && aberto ? '<button class="btn" data-action="otNovoAchado">Registrar achado</button>' : '')
        + (podeCriarLote() && aberto && l.tipo === 'documento' ? '<button class="btn" data-action="otImportarArquivo">Importar arquivo</button>' : '')
        + (editar && rascunhos.length ? `<button class="${classePrimario(semPri)}" data-action="otEnviarAchados" aria-describedby="lev-envio-dica" disabled>Enviar para aprovação</button>` : '');

    const doTipo = perguntas.filter((q) => Array.isArray(q.tipos_sessao) && q.tipos_sessao.includes(l.tipo));
    const roteiro = !doTipo.length ? '' : `<h3 class="mb-3">Roteiro</h3>
        ${renderDataTable(['Pergunta', 'Item da norma', 'Resposta', ...(editar ? ['Responder'] : [])], doTipo.map((q) => {
        const resp = l.roteiro?.[q.id]?.resposta;
        return [escapeHTML(q.texto), `<span class="badge">${escapeHTML(q.item_norma || '—')}</span>`, escapeHTML(RESPOSTA[resp] || '—'),
            ...(editar ? [`<div class="d-flex gap-2 ot-resposta">${Object.entries(RESPOSTA).map(([v, rot]) => `<button class="btn btn-sm" data-action="otResponderRoteiro" data-args='${args(q.id, v)}' aria-pressed="${resp === v}">${rot}</button>`).join('')}</div>`] : [])];
    }))}`;

    const comConfronto = achados.some((x) => 'confronto' in x);
    const tabela = renderDataTable([...(editar ? ['Enviar'] : []), 'Tipo', 'Nome', 'IP', 'MAC', 'Evidência', ...(comConfronto ? ['Confronto'] : []), 'Avisos', 'Situação', ...(editar ? ['Ações'] : [])],
        achados.map((x) => {
            const d = x.dados || {};
            const fluxo = x.entidade === 'fluxo';
            const nome = nomeDoAchado(x.id, 'achado');
            const rasc = x.situacao === 'rascunho';
            return [...(editar ? [rasc ? `<input type="checkbox" id="ach-sel-${escapeHTML(x.id)}" data-action-change="otMarcarAchado" aria-label="${escapeHTML(`Enviar ${nome} para aprovação`)}">` : '—'] : []),
                fluxo ? 'Fluxo' : 'Ativo', escapeHTML(nome) + (seloDoAchado(x) ? ` <span class="badge selo-info">${seloDoAchado(x)}</span>` : ''), `<span class="f-mono">${escapeHTML(fluxo ? '—' : d.ip ?? '—')}</span>`, `<span class="f-mono">${escapeHTML(fluxo ? '—' : d.mac ?? '—')}</span>`, escapeHTML(x.evidencia || '—'),
                ...(comConfronto ? [confronto(x)] : []), listaDeErros(x.erros), seloDaSituacao(x, l.site_id),
                ...(editar ? [rasc ? `<div class="d-flex gap-2">${x.desfecho === 'recusado' ? `<button class="btn btn-sm" data-action="otCorrigirAchado" data-args='${args(x.id)}' aria-label="${escapeHTML(`Corrigir e enviar de novo ${nome}`)}">Corrigir e enviar de novo</button>` : ''}<button class="btn btn-sm" data-action="otDescartarAchado" data-args='${args(x.id)}' aria-label="${escapeHTML(`Descartar ${nome}`)}">Descartar</button></div>` : '—'] : [])];
        }), { emptyMessage: 'Nenhum achado registrado.', emptyHint: editar && aberto ? 'Registre cada equipamento ou acesso visto ou relatado neste levantamento.' : '' });

    c.innerHTML = `<h3 class="mb-2">${[escapeHTML(TIPO[l.tipo] || l.tipo), quem(l, ''), escapeHTML(nomeDe(sites, l.site_id))].filter(Boolean).join(' · ')} ${situacao(l)}</h3>
        <p class="org-dica mb-3">Realizado em ${escapeHTML(formatarData(l.realizado_em))}.${l.documento_data ? ` Documento de ${escapeHTML(formatarData(l.documento_data))}.` : ''} Os achados enviados viram um Lote de aprovação, que outra pessoa aprova antes do inventário.</p>
        <div class="bloco mb-4"><h3 class="mb-3">Notas</h3>
            <div class="form-group"><label class="form-label" for="lev-notas">Notas do levantamento (sem nomes, IP, MAC, e-mail ou telefone)</label>
            <textarea class="form-input" id="lev-notas" rows="5" maxlength="20000"${editar ? ' data-action-input="otNotasDigitadas" data-action-blur="otSalvarNotas" aria-describedby="lev-notas-status"' : ' readonly'}>${escapeHTML(notasNaTela(l))}</textarea></div>
            ${editar ? '<div class="d-flex gap-2 items-center"><p class="at-salvo" id="lev-notas-status" role="status"></p><span id="lev-notas-tentar"></span></div>' : ''}</div>
        ${roteiro}
        <h3 class="mb-3">Achados</h3>
        ${editar && rascunhos.length ? '<p class="org-dica mb-2" id="lev-envio-dica">Marque os achados que vão para aprovação.</p>' : ''}${tabela}`;
    if (editar) mostrarStatusNotas();
}

const CONTRADIZ = 'O inventário registra esse fluxo de outro jeito (externo ou VPN)';
function confronto(x) {
    // achado que aponta um registro existente (alvo_id nos dados) é alteração ou remoção, nunca "novo": o confronto do servidor compara só a chave
    if (x.dados?.alvo_id) return escapeHTML(`${x.dados.remover ? 'Remoção' : 'Alteração'}${x.entidade === 'fluxo' ? '' : ` de ${nomeDoAtivo(x.dados.alvo_id)}`}`);
    if (x.confronto === 'contradiz') return `<span class="badge selo-warning" title="${escapeHTML(CONTRADIZ)}">Contradiz</span>`;
    if (x.confronto === 'confirma') return escapeHTML(x.entidade === 'fluxo' ? 'Confirma' : `Confirma ${nomeDoAtivo(x.alvo_id)}`);
    return x.confronto === 'novo' ? (x.entidade === 'fluxo' ? 'Novo' : 'Novo no inventário') : '—';
}

// ─── notas: gravam sozinhas e nunca se perdem num redesenho ──────────────────
// O texto digitado vive aqui até o servidor aceitar: responder o roteiro, registrar achado ou encerrar redesenham a tela a partir da
// API, e o rascunho volta ao campo. Recusa do servidor (IP, MAC, CPF, e-mail, telefone) aparece no status e o texto fica.
const ESPERA_NOTAS = 1500;
// Tudo por sessão (chave projeto|levantamento): o texto de uma sessão nunca substitui o de outra, e o projeto é o do momento em que se
// digitou (trocar de projeto com a gravação agendada não manda as notas ao projeto novo).
let atualPid = null;
const pendentes = new Map(); // chave → { pid, lid, texto } ainda não aceito pelo servidor
const recusados = new Map(); // chave → texto que o servidor recusou (400): não se reenvia enquanto não mudar
const status = new Map(); // chave → { texto, erro, tentar }
let timerNotas = null;
let emVoo = null;
const chave = (pid, lid) => `${pid}|${lid}`;
const chaveAtual = () => (atual ? chave(atualPid, atual.id) : '');
const notasNaTela = (l) => pendentes.get(chave(atualPid, l.id))?.texto ?? (l.notas || '');
const hora = () => new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

function mostrarStatusNotas(busy = false) {
    const st = el('lev-notas-status');
    if (!st) return;
    const e = status.get(chaveAtual()) || { texto: '', erro: false, tentar: false };
    st.textContent = e.texto;
    st.classList.toggle('t-perigo', e.erro);
    st.setAttribute('aria-busy', String(busy));
    const t = el('lev-notas-tentar');
    if (t) t.innerHTML = e.tentar ? '<button class="btn btn-sm" data-action="otSalvarNotas">Tentar de novo</button>' : '';
}

/** O campo na tela vira rascunho da sessão aberta, se difere do que o servidor tem. */
function lerCampo() {
    const campo = el('lev-notas');
    if (!campo || !atual || campo.readOnly) return;
    const k = chaveAtual();
    if (campo.value !== (atual.notas || '') || pendentes.has(k)) pendentes.set(k, { pid: atualPid, lid: atual.id, texto: campo.value });
}

window.otNotasDigitadas = () => {
    lerCampo();
    clearTimeout(timerNotas);
    timerNotas = setTimeout(() => { esvaziarNotas(); }, ESPERA_NOTAS);
};

async function gravar(k, { pid, lid, texto }) {
    status.set(k, { texto: 'Salvando…', erro: false, tentar: false });
    if (k === chaveAtual()) mostrarStatusNotas(true);
    try {
        await api('PUT', `/api/v1/projects/${pid}/ot/levantamentos/${encodeURIComponent(lid)}`, { notas: texto });
        if (atual && k === chaveAtual()) atual.notas = texto;
        if (pendentes.get(k)?.texto === texto) pendentes.delete(k);
        recusados.delete(k);
        status.set(k, { texto: `Salvo às ${hora()}`, erro: false, tentar: false });
        return true;
    } catch (e) {
        if (e && e.status === 400) {
            // 400 é o texto que o servidor recusa: repetir daria o mesmo; a pessoa corrige. O motivo vem em `details` (src/schemas/index.ts).
            recusados.set(k, texto);
            const motivo = e.body?.details?.map((d) => d.message).join('. ') || mensagemDeErro(e, 'O servidor recusou as notas');
            status.set(k, { texto: `${motivo}${motivo.endsWith('.') ? '' : '.'} O texto continua aqui: corrija e saia do campo.`, erro: true, tentar: false });
        } else status.set(k, { texto: 'Não foi possível salvar. Tente de novo.', erro: true, tentar: true });
        return false;
    } finally { if (k === chaveAtual()) mostrarStatusNotas(); }
}

/**
 * Grava, em fila, as notas pendentes de todas as sessões (a recusada só depois de mudar). Devolve true se nada da sessão aberta ficou
 * pendente. Chamado antes de todo redesenho, troca de aba, de sessão ou de projeto.
 */
export async function esvaziarNotas() {
    clearTimeout(timerNotas); timerNotas = null;
    while (emVoo) await emVoo; // uma gravação por vez: a mais antiga nunca chega depois da mais nova
    lerCampo();
    const p = (async () => {
        let ok = true;
        for (const [k, r] of [...pendentes]) {
            if (recusados.get(k) === r.texto) { if (k === chaveAtual()) ok = false; continue; }
            if (!await gravar(k, r) && k === chaveAtual()) ok = false;
        }
        return ok;
    })();
    emVoo = p;
    try { return await p; } finally { if (emVoo === p) emVoo = null; }
}

// Fechar ou recarregar a página com notas pendentes: o PUT segue com keepalive, com o mesmo cabeçalho de autenticação de api().
// O navegador recusa keepalive acima de 64 KB somados: manda as notas que cabem; as demais ficam como estavam no servidor.
const TETO_KEEPALIVE = 64 * 1024;
window.addEventListener('pagehide', () => {
    lerCampo();
    let soma = 0;
    for (const [k, { pid, lid, texto }] of pendentes) {
        if (recusados.get(k) === texto) continue;
        const body = JSON.stringify({ notas: texto });
        const bytes = new TextEncoder().encode(body).length;
        if (soma + bytes > TETO_KEEPALIVE) continue;
        soma += bytes;
        fetch(`${API_BASE}/api/v1/projects/${pid}/ot/levantamentos/${encodeURIComponent(lid)}`, {
            method: 'PUT', keepalive: true, headers: { 'Content-Type': 'application/json', ...cabecalhosAuth() }, body,
        }).catch(() => {});
    }
});
const redesenhar = async () => { await esvaziarNotas(); window.render(); };

const salvar = async (corpo, padrao, ok) => {
    await esvaziarNotas();
    try {
        await api('PUT', `/api/v1/projects/${S.activeProject.id}/ot/levantamentos/${encodeURIComponent(atual.id)}`, corpo);
        if (ok) showToast(ok, 'success');
        window.render();
        return true;
    } catch (e) { falhou(e, padrao); return false; }
};
window.otSalvarNotas = () => esvaziarNotas();
// "Sim" numa pergunta que espera um achado abre o registro já com a pergunta na evidência (editável).
window.otResponderRoteiro = async (pergunta, resposta) => {
    const ok = await salvar({ roteiro: { ...atual.roteiro, [pergunta]: { ...atual.roteiro?.[pergunta], resposta } } }, 'Não foi possível registrar a resposta.');
    const q = perguntas.find((x) => x.id === pergunta);
    if (ok && resposta === 'sim' && q?.entidade_esperada && atual.situacao !== 'encerrado') {
        await window.otNovoAchado(`Roteiro: ${q.texto} Resposta: sim. `, q.id, q.entidade_esperada === 'fluxo' ? 'fluxo' : 'ativo');
    }
};
window.otEncerrarLevantamento = (situacao) => salvar({ situacao }, 'Não foi possível alterar a situação do levantamento.', situacao === 'encerrado' ? 'Levantamento encerrado.' : 'Levantamento reaberto.');

// Pontas do fluxo num select só: "a:<id>" ativo, "z:<id>" zona, "fora" fora da empresa (marca Externo = Sim e não vai ao servidor).
// `d` (alteração): o fluxo como a API devolve; a ponta vazia fica "—" (o Externo diz se sai da empresa).
const pontaDe = (d, lado) => (d[`${lado}_ativo_id`] ? `a:${d[`${lado}_ativo_id`]}` : d[`${lado}_zona_id`] ? `z:${d[`${lado}_zona_id`]}` : '');
const selectPonta = (id, rotulo, zonas, atual = '', travado = false) => `<div class="form-group"><label class="form-label" for="${id}">${rotulo}</label><select class="form-input" id="${id}"${travado ? ' disabled' : ''} data-action-change="otPontaFluxo" data-arg-val><option value="">—</option>
    <optgroup label="Ativos">${opcoes(ativosDoSite.map((x) => [`a:${x.id}`, x.nome]), atual)}</optgroup>
    <optgroup label="Zonas">${opcoes(zonas.map((x) => [`z:${x.id}`, x.nome]), atual)}</optgroup>
    <option value="fora">Fora da empresa</option></select></div>`;
// Externo e Via VPN: "Não informado" não vai ao servidor, que então não compara nem grava o campo (nunca vira "não" por omissão).
const simNao = (id, rotulo, v) => `<div class="form-group"><label class="form-label" for="${id}">${rotulo}</label><select class="form-input" id="${id}"><option value="">Não informado</option>${opcoes([['sim', 'Sim'], ['nao', 'Não']], v === undefined || v === null ? '' : v ? 'sim' : 'nao')}</select></div>`;
const valor = (v) => escapeHTML(v ?? '');
// `travado` (alteração): o servidor não muda ponta de fluxo existente, então os selects ficam desabilitados com a dica.
const camposDoFluxo = (zonas, d = {}, travado = false) => `${selectPonta('lev-fx-origem', 'Origem', zonas, pontaDe(d, 'origem'), travado)}${selectPonta('lev-fx-destino', 'Destino', zonas, pontaDe(d, 'destino'), travado)}${travado ? '<p class="org-dica mb-3">Para mudar as pontas, proponha a remoção e registre outro fluxo.</p>' : ''}
    <div class="form-group"><label class="form-label" for="lev-fx-protocolo">Protocolo</label><input class="form-input" id="lev-fx-protocolo" maxlength="50" value="${valor(d.protocolo)}"></div>
    <div class="form-group"><label class="form-label" for="lev-fx-porta">Porta</label><input class="form-input" type="number" id="lev-fx-porta" min="0" max="65535" step="1" value="${valor(d.porta)}"></div>
    <div class="form-group"><label class="form-label" for="lev-fx-direcao">Direção</label><select class="form-input" id="lev-fx-direcao"><option value="">—</option>${opcoes([['unidirecional', 'Unidirecional'], ['bidirecional', 'Bidirecional']], d.direcao)}</select></div>
    <div class="form-group"><label class="form-label" for="lev-fx-finalidade">Finalidade</label><input class="form-input" id="lev-fx-finalidade" maxlength="500" value="${valor(d.finalidade)}"></div>
    ${simNao('lev-fx-externo', 'Externo', d.externo)}${simNao('lev-fx-vpn', 'Via VPN', d.via_vpn)}`;
window.otPontaFluxo = (v) => { if (v === 'fora') el('lev-fx-externo').value = 'sim'; };
window.otEntidadeAchado = (v) => {
    el('lev-ach-ativo').hidden = v === 'fluxo';
    el('lev-ach-fluxo').hidden = v !== 'fluxo';
    const r = document.querySelector(`input[name="ach-entidade"][value="${v === 'fluxo' ? 'fluxo' : 'ativo'}"]`);
    if (r) r.checked = true;
};
// Para onde vai o achado: { site, levantamento (id; nulo cria um de visita ao gravar), alvo_id e original (alteração), daTela (veio do inventário) }.
let destino = null;
const semMascara = (d) => Object.fromEntries(Object.entries(d).filter(([, v]) => !String(v).includes('•'))); // valor mascarado nunca vai para o campo
async function formAchado({ evidencia = '', entidade = 'ativo', dados = {}, ativos } = {}) {
    if (ativos) ativosDoSite = ativos;
    destino.entidade = entidade;
    const corrigir = !!destino.corrigirId;
    const alterar = !!destino.alvo_id;
    const fixa = alterar || corrigir; // a entidade não muda depois de registrada
    const zonas = lista(await api('GET', `/api/v1/projects/${S.activeProject.id}/ot/zonas?site_id=${encodeURIComponent(destino.site)}`).catch(() => null), 'zonas');
    const radio = (v, rot) => `<label class="d-flex gap-2 items-center"><input type="radio" name="ach-entidade" value="${v}" data-action-change="otEntidadeAchado" data-arg-val${v === entidade ? ' checked' : ''}> ${rot}</label>`;
    const mascarado = corrigir && JSON.stringify(dados).includes('•');
    const dica = corrigir ? `Corrija o que o Gestor recusou: o achado volta como rascunho, e você o envia de novo em Revisar.${mascarado ? ' IP e MAC que você não vê continuam como estavam; preencha só se quiser trocá-los.' : ''}`
        : alterar ? `Mude só o que está diferente no campo: só os campos alterados vão para o lote.${entidade === 'fluxo' ? '' : ' IP e MAC em branco mantêm o valor registrado.'}`
        : destino.levantamento ? 'O achado fica neste levantamento até ser enviado para aprovação. O que impede a aprovação aparece como erro no próprio achado.'
            : 'O achado entra num levantamento de visita novo, de hoje, e fica lá até ser enviado para aprovação. O que impede a aprovação aparece como erro no próprio achado.';
    openModal(`<div class="modal-header"><span class="modal-title">${corrigir ? 'Corrigir achado' : alterar ? 'Propor alteração' : 'Registrar achado'}</span></div>
        <p class="org-dica mb-3">${dica}</p>
        <div class="form-group"><label class="form-label" for="lev-evidencia">Evidência (o que foi visto ou relatado, sem nomes, IP ou MAC)</label><textarea class="form-input" id="lev-evidencia" rows="3" maxlength="2000" autofocus>${escapeHTML(evidencia)}</textarea></div>
        ${fixa ? '' : `<fieldset class="form-group"><legend class="form-label">O que foi achado</legend><div class="d-flex gap-4">${radio('ativo', 'Ativo')}${radio('fluxo', 'Fluxo')}</div></fieldset>`}
        <div id="lev-ach-ativo"${entidade === 'fluxo' ? ' hidden' : ''}>${camposDoAtivo(entidade === 'fluxo' ? {} : semMascara(dados), { zonas, recolher: !fixa, edicao: alterar })}</div>
        <div id="lev-ach-fluxo"${entidade === 'fluxo' ? '' : ' hidden'}>${camposDoFluxo(zonas, entidade === 'fluxo' ? dados : {}, alterar && entidade === 'fluxo')}</div>
        <div class="acoes-rodape"><button class="btn" data-action="closeModal">Cancelar</button><button class="btn btn-primary" data-action="otSalvarAchado">${corrigir ? 'Salvar correção' : 'Registrar'}</button></div>`, 'modal-large');
}
window.otNovoAchado = async (evidencia = '', perguntaId = null, entidade = 'ativo') => {
    perguntaDoAchado = perguntaId;
    destino = { site: atual.site_id, levantamento: atual.id };
    await formAchado({ evidencia, entidade });
};
/**
 * Achado fora da sessão (inventário, IA): vai ao levantamento indicado (o aberto na tela) ou a um de visita novo, nunca a outra sessão do site.
 * `alvo_id` + `original`: alteração (só os campos mudados); `remover`: pede a evidência e grava { alvo_id, remover: true }.
 */
window.otRegistrarAchado = async (siteId, { entidade = 'ativo', dados = {}, alvo_id = null, remover = false, original = null, evidencia = '', ativos, avisoRemocao = '' } = {}, { levantamento = null, viaMudancas = false } = {}) => {
    perguntaDoAchado = null;
    destino = { site: siteId, levantamento, alvo_id, original, daTela: true, viaMudancas };
    if (!remover) return formAchado({ evidencia, entidade, dados, ativos });
    const motivo = await pedirTexto(`O que mostra que ${entidade === 'fluxo' ? 'este fluxo' : 'este ativo'} saiu do site? Isso vira a evidência do achado; a remoção só acontece quando outra pessoa aprovar o lote.${avisoRemocao ? ` ${avisoRemocao}` : entidade === 'fluxo' ? '' : ' Ativo que ainda tem fluxo ativo é recusado no lote até o fluxo ser removido.'}`,
        { titulo: 'Propor remoção', rotulo: 'Propor remoção' });
    if (motivo === null) return;
    if (!motivo.trim()) return showToast('Descreva a evidência da remoção.', 'error');
    await gravarAchado(entidade, { alvo_id, remover: true }, motivo.trim());
};
// Mudança em operação: sempre um levantamento de visita novo, aberto na tela; o "Enviar" dele é a mudança (um lote).
window.otRegistrarMudanca = async (siteId) => {
    try {
        // reaproveita a visita aberta e ainda vazia do site: clicar de novo não empilha levantamentos
        const todos = lista(await api('GET', `/api/v1/projects/${S.activeProject.id}/ot/levantamentos`).catch(() => null), 'levantamentos');
        const vazia = todos.find((l) => l.site_id === siteId && l.tipo === 'visita' && l.situacao !== 'encerrado' && !l.achados && l.criado_por === S.user?.id); // só a minha: a de outra pessoa não
        const id = vazia ? vazia.id : (await api('POST', `/api/v1/projects/${S.activeProject.id}/ot/levantamentos`, { site_id: siteId, tipo: 'visita', realizado_em: hojeSP() })).id;
        await window.otTela('site', siteId, 'levantar', { otLevantamento: id });
    } catch (e) { falhou(e, 'Não foi possível abrir o levantamento da mudança.'); }
};
// A visita que o próprio inventário criou (desta pessoa, deste projeto e site) recebe os achados seguintes enquanto a tela do site
// segue aberta (otTela a esquece ao sair); falha no achado logo depois de criá-la não deixa outra visita vazia: a próxima tentativa a usa.
const visitaDoInventario = (site) => {
    const v = S.otVisitaInventario;
    return v && v.projeto === S.activeProject.id && v.usuario === S.user?.id && v.site === site ? v.id : null;
};
/** O servidor diz `impede_aprovar`: o achado ficou como rascunho com erro e precisa de correção para entrar no lote. Sem o campo, vale o aviso de antes. */
const textoComErro = (r) => (r?.impede_aprovar === true
    ? `Achado registrado como RASCUNHO COM ERRO: o item será recusado na aprovação se isto não for corrigido. ${(r.erros || []).map((x) => `${ROTULO_CAMPO[x.campo] || 'Campo'}: ${x.motivo}`).join('; ')}`.trim() : '');
async function gravarAchado(entidade, dados, evidencia) {
    const d = destino;
    let reusada = false;
    try {
        if (!d.levantamento && d.daTela) { d.levantamento = visitaDoInventario(d.site); reusada = !!d.levantamento; }
        if (!d.levantamento) {
            d.levantamento = (await api('POST', `/api/v1/projects/${S.activeProject.id}/ot/levantamentos`, { site_id: d.site, tipo: 'visita', realizado_em: hojeSP() })).id;
            if (d.daTela) S.otVisitaInventario = { projeto: S.activeProject.id, usuario: S.user?.id ?? null, site: d.site, id: d.levantamento };
        }
        const r = await api('POST', `/api/v1/projects/${S.activeProject.id}/ot/levantamentos/${encodeURIComponent(d.levantamento)}/achados`,
            { entidade, dados, evidencia, ...(perguntaDoAchado ? { pergunta_id: perguntaDoAchado } : {}) });
        forceCloseModal();
        const avisos = r.erros?.length && r.impede_aprovar !== true ? ` com ${r.erros.length} aviso(s)` : '';
        const erro = textoComErro(r); // impede_aprovar: rascunho com erro, não entra no lote até corrigir
        // até o PR7 (assistente com "3. Revisar"), a aba de hoje
        if (d.daTela && d.viaMudancas) { showToast(erro || `Achado registrado${avisos}: envie a mudança pela aba Mudanças.`, erro ? 'error' : 'success'); await window.otTela('site', d.site, 'mudancas', { otLevantamento: d.levantamento }); return; }
        if (d.daTela) { showToast(erro || `Achado registrado${avisos}: envie para revisão em Revisar.`, erro ? 'error' : 'success'); window.render(); return; }
        showToast(erro || `Achado registrado${avisos}.`, erro ? 'error' : 'success');
        await redesenhar();
    } catch (e) {
        // a visita reaproveitada pode ter sido encerrada ou enviada: esquece-a, e a próxima tentativa cria outra
        if (reusada) { S.otVisitaInventario = null; d.levantamento = null; }
        falhou(e, 'Não foi possível registrar o achado.');
    }
}
// Alteração: só o que difere do registro. IP/MAC só se digitados e nunca o mascarado.
// shortcut: campo apagado no formulário não vira proposta (o lote não limpa campo). Ponta de fluxo nunca vai: o servidor não a muda
// por alteração (erro do item); para mudar, remover e registrar outro.
const PONTAS_FLUXO = ['origem_ativo_id', 'origem_zona_id', 'destino_ativo_id', 'destino_zona_id'];
function soOQueMudou(dados, o) {
    const antes = (k) => (['no_arciber', 'firmware_nao_aplicavel', 'externo', 'via_vpn'].includes(k) ? !!o[k] : o[k] ?? null);
    return Object.fromEntries(Object.entries(dados).filter(([k, v]) => !PONTAS_FLUXO.includes(k) && !((k === 'ip' || k === 'mac') && String(v).includes('•')) && JSON.stringify(v) !== JSON.stringify(antes(k))));
}
// Fluxo: só o que foi preenchido; externo e via_vpn só se escolhidos (Sim/Não). Devolve { erro } se a porta não for inteiro de 0 a 65535.
function lerCamposDoFluxo() {
    const v = (id) => el(id)?.value.trim() || '';
    const d = {};
    for (const [k, id] of [['externo', 'lev-fx-externo'], ['via_vpn', 'lev-fx-vpn']]) if (v(id)) d[k] = v(id) === 'sim';
    for (const lado of ['origem', 'destino']) {
        const x = v(`lev-fx-${lado}`);
        if (x === 'fora') d.externo = true;
        else if (x) d[`${lado}_${x[0] === 'a' ? 'ativo' : 'zona'}_id`] = x.slice(2);
    }
    for (const k of ['protocolo', 'direcao', 'finalidade']) if (v(`lev-fx-${k}`)) d[k] = v(`lev-fx-${k}`);
    const porta = v('lev-fx-porta');
    if (porta) {
        if (!/^\d+$/.test(porta) || Number(porta) > 65535) return { erro: 'Porta: número inteiro de 0 a 65535.' };
        d.porta = Number(porta);
    }
    return { dados: d };
}
/** Achado recusado (item do lote ou lote rejeitado): o rascunho segue editável pela API; reabre o formulário com o que foi registrado. */
export async function corrigirAchado(site, lev, x) {
    perguntaDoAchado = null;
    destino = { site, levantamento: lev, corrigirId: x.id, original: x.dados || {}, daTela: true };
    if (x.dados?.remover) { // remoção: só a evidência muda
        const motivo = await pedirTexto('O que mostra que este registro saiu do site? Isso vira a evidência do achado.', { titulo: 'Corrigir a remoção', rotulo: 'Salvar correção', padrao: x.evidencia || '' });
        if (motivo === null) return;
        if (!motivo.trim()) return showToast('Descreva a evidência da remoção.', 'error');
        return gravarCorrecao({ evidencia: motivo.trim() });
    }
    await formAchado({ evidencia: x.evidencia || '', entidade: x.entidade, dados: x.dados || {} });
}
window.otCorrigirAchado = (id) => { const x = achados.find((a) => a.id === id); if (x) return corrigirAchado(atual.site_id, atual.id, x); };
async function gravarCorrecao(corpo) {
    try {
        const r = await api('PUT', `/api/v1/projects/${S.activeProject.id}/ot/levantamentos/${encodeURIComponent(destino.levantamento)}/achados/${encodeURIComponent(destino.corrigirId)}`, corpo);
        forceCloseModal();
        const erro = textoComErro(r);
        showToast(erro || 'Achado corrigido: marque-o em Revisar e envie de novo.', erro ? 'error' : 'success');
        await redesenhar();
    } catch (e) { falhou(e, 'Não foi possível corrigir o achado.'); }
}
window.otSalvarAchado = async () => {
    if (destino.corrigirId) {
        const entidade = destino.entidade;
        const { dados, erro } = entidade === 'fluxo' ? lerCamposDoFluxo() : lerCamposDoAtivo({ vazio: 'omitir' });
        if (erro) return showToast(erro, 'error');
        const evidencia = el('lev-evidencia').value.trim();
        if (!evidencia) return showToast('Descreva a evidência do achado.', 'error');
        if (destino.original.alvo_id) { // continua sendo alteração do mesmo registro. A API devolve o achado com padrões (false, null, []) em tudo que ele não alterava, e o lote os aplicaria: só vai a chave com valor ou que desmarcou um booleano que era verdadeiro (texto esvaziado é omitido: o achado deixa de propor esse campo, o valor do ativo não é apagado)
            const vazio = (v) => v === false || v === 0 || v === '' || v === null || v === undefined || (Array.isArray(v) && !v.length);
            for (const [k, v] of Object.entries(dados)) if (vazio(v) && vazio(destino.original[k])) delete dados[k];
            dados.alvo_id = destino.original.alvo_id;
        }
        return gravarCorrecao({ dados, evidencia });
    }
    const entidade = destino.alvo_id ? destino.entidade : document.querySelector('input[name="ach-entidade"]:checked')?.value === 'fluxo' ? 'fluxo' : 'ativo';
    let { dados, erro } = entidade === 'fluxo' ? lerCamposDoFluxo() : lerCamposDoAtivo({ vazio: 'omitir' });
    if (erro) return showToast(erro, 'error');
    const evidencia = el('lev-evidencia').value.trim();
    if (!evidencia) return showToast('Descreva a evidência do achado.', 'error');
    if (destino.alvo_id) {
        dados = soOQueMudou(dados, destino.original || {});
        if (!Object.keys(dados).length) return showToast('Nenhum campo mudou.', 'error');
        dados.alvo_id = destino.alvo_id;
    }
    await gravarAchado(entidade, dados, evidencia);
};
window.otDescartarAchado = async (id) => {
    try {
        await api('PUT', `/api/v1/projects/${S.activeProject.id}/ot/levantamentos/${encodeURIComponent(atual.id)}/achados/${encodeURIComponent(id)}`, { situacao: 'descartado' });
        showToast('Achado descartado.', 'success');
        await redesenhar();
    } catch (e) { falhou(e, 'Não foi possível descartar o achado.'); }
};
const marcados = () => [...document.querySelectorAll('input[id^="ach-sel-"]:checked')].map((x) => x.id.slice('ach-sel-'.length));
function nomeDoAchado(id, padrao = 'achado sem nome') {
    const x = achados.find((a) => a.id === id);
    return rotuloDoAlvo(x?.dados, nomesAlvos) || (x?.entidade === 'fluxo' ? rotaDoFluxo(x.dados, nomesPontas) : x?.dados?.nome || padrao);
}
window.otMarcarAchado = () => {
    const n = marcados().length;
    const b = document.querySelector('[data-action="otEnviarAchados"]');
    if (b) b.disabled = !n;
    const dica = el('lev-envio-dica');
    if (dica) dica.textContent = n ? `${n} ${n === 1 ? 'achado marcado' : 'achados marcados'} para aprovação.` : 'Marque os achados que vão para aprovação.';
};
window.otEnviarAchados = async () => {
    const ids = marcados();
    if (!ids.length) return;
    const fl = ids.filter((id) => achados.find((x) => x.id === id)?.entidade === 'fluxo').length;
    const at = ids.length - fl;
    const conta = [at && `${at} ${at === 1 ? 'ativo' : 'ativos'}`, fl && `${fl} ${fl === 1 ? 'fluxo' : 'fluxos'}`].filter(Boolean).join(' e ');
    if (!await confirmar(`Enviar ${ids.length} ${ids.length === 1 ? 'achado' : 'achados'} para aprovação (${conta}): ${ids.map((id) => nomeDoAchado(id)).join(', ')}. No Lote de aprovação, outra pessoa aprova antes do inventário.`,
        { titulo: 'Enviar para aprovação', rotulo: 'Enviar para aprovação' })) return;
    await esvaziarNotas();
    try {
        const r = await api('POST', `/api/v1/projects/${S.activeProject.id}/ot/levantamentos/${encodeURIComponent(atual.id)}/enviar`, { achados: ids });
        showToast(`Lote criado com ${r.itens} item(ns). A aprovação é do Gestor ARCiber.`, 'success');
        await window.otTela('site', atual.site_id || S.otSite, 'revisar', { otLote: r.id });
    } catch (e) { falhou(e, 'Não foi possível enviar os achados para aprovação.'); }
};

// ─── importar arquivo (L4, de-para): o arquivo fica só na memória desta tela e vai de novo, o mesmo, ao aplicar ─────
const CAMPOS_DEPARA = ['nome', 'ip', 'mac', 'fabricante', 'modelo', 'tipo_dispositivo', 'funcao', 'protocolos_portas', 'firmware_so_versao',
    'no_arciber', 'categoria_arciber', 'firmware_nao_aplicavel', 'zona']; // src/services/ot-depara.ts
const ORIGEM_DEPARA = { ia: 'Sugerido pela IA', cabecalho: 'Pelo nome da coluna', nozomi: 'Perfil Nozomi (export de ativos)' };
let importacao = null; // { file, cabecalho }
let observador = null;
let fechamentos = 0; // conta os fechamentos do modal: a proposta que chega depois de um fechamento é descartada
const conta = (k, um, varios) => `${k} ${k === 1 ? um : varios}`;

/** Fechar o modal por qualquer caminho (Cancelar, Fechar, Esc, fundo) solta o arquivo guardado na memória da tela. */
function soltarAoFechar() {
    observador?.disconnect();
    const ov = el('modal-overlay');
    observador = new MutationObserver(() => {
        if (ov.classList.contains('open')) return;
        importacao = null;
        fechamentos++;
        const input = el('lev-imp-arquivo');
        if (input) input.value = '';
        observador.disconnect(); observador = null;
    });
    observador.observe(ov, { attributes: true, attributeFilter: ['class'] });
}

/** Multipart (o api() só manda JSON): `enviar` faz o fetch, com o caminho literal (catraca contrato-tela-api). Devolve o corpo do 2xx ou lança Error para a tela. */
async function enviarArquivo(enviar, rota) {
    let r, corpo;
    try {
        r = await enviar();
        corpo = await r.json().catch(() => ({}));
    } catch { throw new Error('Não foi possível enviar o arquivo. Verifique a conexão e tente de novo.'); }
    if (r.status === 401) throw await sessaoTerminada(corpo, '401 no de-para do n.ot', rota);
    if (r.status === 429) throw new Error('Limite por hora do de-para atingido; tente mais tarde.');
    if (r.status === 422) throw new Error(`${String(corpo.error || 'A IA não respondeu').replace(/\.$/, '')}. Registre os achados à mão.`);
    if (!r.ok) throw Object.assign(new Error(corpo.error || ''), { status: r.status, body: corpo });
    return corpo;
}

// O resumo de rede só vai a quem vê o inventário completo (a rota recusa os demais com 403); podeAprovar = podeVerCompleto no servidor.
const ofereceRede = () => podeAprovarOt();
const ACEITA_ARQUIVO = () => `.csv,.xlsx,.txt,.docx${ofereceRede() ? ',.json' : ''}`;

window.otImportarArquivo = () => {
    importacao = null;
    const rede = ofereceRede();
    openModal(`<div class="modal-header"><span class="modal-title">Importar arquivo</span></div>
        <p class="org-dica mb-3">O arquivo é lido e descartado; não fica guardado. IP, MAC e dados pessoais são mascarados antes da IA.</p>
        <div class="form-group"><label class="form-label" for="lev-imp-arquivo">${rede ? 'Planilha (CSV ou XLSX), documento (TXT ou DOCX) ou resumo de rede (JSON)' : 'Planilha (CSV ou XLSX) ou documento (TXT ou DOCX)'}</label>
        <input class="form-input" type="file" id="lev-imp-arquivo" accept="${ACEITA_ARQUIVO()}"></div>
        <div class="acoes-rodape"><button class="btn" data-action="closeModal">Cancelar</button><button class="btn btn-primary" data-action="otLerArquivo">Continuar</button></div>`);
    soltarAoFechar();
};

window.otLerArquivo = () => semRepetir('otLerArquivo', lerArquivo);
async function lerArquivo(escolhido, jaConfirmou = false) {
    const file = escolhido || el('lev-imp-arquivo')?.files?.[0];
    if (!file) return showToast('Escolha o arquivo.', 'error');
    const ext = file.name.split('.').pop().toLowerCase();
    const fd = new FormData();
    fd.append('file', file);
    if (ext === 'txt' || ext === 'docx') {
        if (!jaConfirmou && !await confirmar(...CONFIRMA_IA)) return;
        try {
            const r = await enviarArquivo(() => fetch(`${API_BASE}/api/v1/projects/${S.activeProject.id}/ot/levantamentos/${encodeURIComponent(atual.id)}/depara/texto`,
            { method: 'POST', headers: cabecalhosAuth(), body: fd, signal: AbortSignal.timeout(120000) }), '/api/v1/projects/:id/ot/levantamentos/:id/depara/texto');
            forceCloseModal();
            showToast(`${conta(r.criados, 'achado sugerido', 'achados sugeridos')} pela IA. ${conta(r.descartados, 'descartado', 'descartados')} por evidência ausente.`
                + (r.trechos_pulados > 0 ? ` ${conta(r.trechos_pulados, 'trecho pulado', 'trechos pulados')} por endereço sem máscara.` : ''), 'success');
            await redesenhar();
        } catch (e) { falhou(e, 'Não foi possível ler o documento.'); }
        return;
    }
    if (ext === 'json' && ofereceRede()) return lerResumoRede(file);
    if (ext !== 'csv' && ext !== 'xlsx') return showToast('Use CSV, XLSX, TXT ou DOCX.', 'error');
    let p;
    const aberto = fechamentos;
    try { p = await enviarArquivo(() => fetch(`${API_BASE}/api/v1/projects/${S.activeProject.id}/ot/levantamentos/${encodeURIComponent(atual.id)}/depara/planilha/proposta`,
            { method: 'POST', headers: cabecalhosAuth(), body: fd, signal: AbortSignal.timeout(120000) }), '/api/v1/projects/:id/ot/levantamentos/:id/depara/planilha/proposta'); }
    catch (e) { return falhou(e, 'Não foi possível ler a planilha.'); }
    if (aberto !== fechamentos) return; // fechou durante a leitura: não reabre o mapeamento nem guarda o arquivo
    importacao = { file, cabecalho: p.cabecalho || [] };
    const seloOrigem = p.origem === 'perfil' ? `Perfil salvo: ${p.perfil?.nome || ''}` : ORIGEM_DEPARA[p.origem] || p.origem;
    const linhas = importacao.cabecalho.map((c, i) => {
        const rotulo = c.trim() || `Coluna ${i + 1}`;
        return [escapeHTML(rotulo), `<select class="form-input" id="lev-map-${i}" aria-label="${escapeHTML(`Campo do n.ot para ${rotulo}`)}"><option value="">Ignorar</option>${opcoes(CAMPOS_DEPARA.map((k) => [k, ROTULO_CAMPO[k]]), p.mapeamento?.[i])}</select>`];
    });
    openModal(`<div class="modal-header"><span class="modal-title">Importar planilha</span></div>
        <p class="d-flex gap-2 items-center mb-2"><span class="badge selo-info">${escapeHTML(seloOrigem)}</span> <span>${escapeHTML(conta(p.linhas, 'linha', 'linhas'))}</span></p>
        ${p.aviso ? `<p class="org-dica mb-3" role="status">${escapeHTML(p.aviso)}</p>` : ''}
        ${renderDataTable(['Coluna da planilha', 'Campo do n.ot'], linhas)}
        <label class="opcao-check mb-3" for="lev-imp-perfil"><input type="checkbox" id="lev-imp-perfil"> Salvar como perfil</label>
        <div class="form-group"><label class="form-label" for="lev-imp-perfil-nome">Nome do perfil</label><input class="form-input" id="lev-imp-perfil-nome" maxlength="100" value="${escapeHTML(p.perfil?.nome || '')}"></div>
        <div class="form-group"><label class="form-label" for="lev-imp-perfil-fonte">Fonte (sistema que gera a planilha)</label><input class="form-input" id="lev-imp-perfil-fonte" maxlength="200" value="${escapeHTML(p.perfil?.fonte || '')}"></div>
        <div class="acoes-rodape"><button class="btn" data-action="closeModal">Cancelar</button><button class="btn btn-primary" data-action="otAplicarDepara">Criar achados</button></div>`, 'modal-large');
}

window.otAplicarDepara = () => semRepetir('otAplicarDepara', aplicarDepara);
async function aplicarDepara() {
    if (!importacao) return;
    const mapeamento = {};
    importacao.cabecalho.forEach((_, i) => { const v = el(`lev-map-${i}`)?.value; if (v) mapeamento[i] = v; });
    const campos = Object.values(mapeamento);
    if (!campos.length) return showToast('Escolha o campo de ao menos uma coluna.', 'error');
    const repetido = campos.find((c, i) => campos.indexOf(c) !== i);
    if (repetido) return showToast(`O campo "${ROTULO_CAMPO[repetido]}" está em mais de uma coluna. Deixe só uma.`, 'error');
    const fd = new FormData();
    fd.append('file', importacao.file);
    fd.append('mapeamento', JSON.stringify(mapeamento));
    if (el('lev-imp-perfil')?.checked) {
        const nome = el('lev-imp-perfil-nome').value.trim();
        if (!nome) return showToast('Dê um nome ao perfil.', 'error');
        fd.append('perfil_nome', nome);
        const fonte = el('lev-imp-perfil-fonte').value.trim();
        if (fonte) fd.append('perfil_fonte', fonte);
    }
    try {
        const r = await enviarArquivo(() => fetch(`${API_BASE}/api/v1/projects/${S.activeProject.id}/ot/levantamentos/${encodeURIComponent(atual.id)}/depara/planilha/aplicar`,
            { method: 'POST', headers: cabecalhosAuth(), body: fd, signal: AbortSignal.timeout(120000) }), '/api/v1/projects/:id/ot/levantamentos/:id/depara/planilha/aplicar');
        importacao = null;
        forceCloseModal();
        showToast(`${conta(r.criados, 'achado criado', 'achados criados')} (${r.com_aviso} com aviso).`
            + (r.macs_gateway > 0 ? ` ${conta(r.macs_gateway, 'MAC de roteador ignorado', 'MACs de roteador ignorados')}.` : ''), 'success');
        await redesenhar();
    } catch (e) { falhou(e, 'Não foi possível criar os achados.'); }
}

// ─── resumo do sensor de rede (L3): a tela só confere o formato e conta; quem valida, cifra e cruza com o inventário é o servidor ─────
async function lerResumoRede(file) {
    // mesmo teto do servidor (sessaoEArquivo): não lê para a memória um arquivo que seria recusado
    if (file.size > 5 * 1024 * 1024) return showToast('Resumo acima de 5 MB: gere de novo com o script atual, que corta as conexões menos frequentes', 'error');
    const aberto = fechamentos;
    let j = null;
    try { j = JSON.parse(await file.text()); } catch { /* cai na recusa abaixo */ }
    if (aberto !== fechamentos) return;
    if (j?.formato !== 'n.ot-resumo-rede/1' || !Array.isArray(j.ativos) || !Array.isArray(j.conexoes)) return showToast('Arquivo não é um resumo de rede do n.ot', 'error');
    importacao = { file };
    const periodo = j.periodo ? `Período: ${formatarData(j.periodo.inicio, { hora: true })} a ${formatarData(j.periodo.fim, { hora: true })}.` : 'Sem período no resumo.';
    openModal(`<div class="modal-header"><span class="modal-title">Importar resumo de rede</span></div>
        <p class="org-dica mb-3">IP e MAC entram cifrados; o arquivo não fica guardado.</p>
        <p class="mb-2">${escapeHTML(periodo)}</p>
        <p class="mb-3">${escapeHTML(`${conta(j.ativos.length, 'ativo', 'ativos')} e ${conta(j.conexoes.length, 'conexão', 'conexões')} no resumo.`)}</p>
        <div class="acoes-rodape"><button class="btn" data-action="closeModal">Cancelar</button><button class="btn btn-primary" data-action="otImportarRede">Criar achados</button></div>`);
}

window.otImportarRede = () => semRepetir('otImportarRede', importarRede);
async function importarRede() {
    if (!importacao?.file) return;
    const fd = new FormData();
    fd.append('file', importacao.file);
    try {
        const r = await enviarArquivo(() => fetch(`${API_BASE}/api/v1/projects/${S.activeProject.id}/ot/levantamentos/${encodeURIComponent(atual.id)}/depara/rede`,
            { method: 'POST', headers: cabecalhosAuth(), body: fd, signal: AbortSignal.timeout(120000) }), '/api/v1/projects/:id/ot/levantamentos/:id/depara/rede');
        importacao = null;
        forceCloseModal();
        const fora = (r.nao_importados || 0) + (r.pendentes_nao_importados || 0);
        showToast(`Achados criados: ${conta(r.ativos_novos, 'ativo novo', 'ativos novos')}, ${conta(r.macs_completados, 'MAC completado', 'MACs completados')}, `
            + `${conta(r.fluxos_criados, 'fluxo criado', 'fluxos criados')}.`
            + (r.ativos_conhecidos > 0 ? ` ${conta(r.ativos_conhecidos, 'ativo já estava', 'ativos já estavam')} no inventário.` : '')
            + (r.fluxos_pendentes > 0 ? ` ${conta(r.fluxos_pendentes, 'fluxo aguardando ativo', 'fluxos aguardando ativo')}, até a aprovação dos ativos novos.` : '')
            + (fora > 0 ? ` ${conta(fora, 'item ficou', 'itens ficaram')} de fora pelo limite do levantamento.` : ''), 'success');
        await redesenhar();
    } catch (e) { falhou(e, 'Não foi possível importar o resumo de rede.'); }
}
