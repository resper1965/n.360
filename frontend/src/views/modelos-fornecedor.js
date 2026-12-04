import { S } from '../state.js';
import { api } from '../api.js';
import { escapeHTML, showToast, tituloDaTela } from '../ui.js';
import { abrirPrevia } from '../questionario-previa.js';
import { montarQuestionario, contagem, abrirEditor } from '../questionario-editor.js';

// Modelos de avaliação de fornecedor (Conta e acessos, n.360; migration 0106, spec 2026-11-09-ciclo-avaliacao-fornecedor-design).
// A consultoria mantém um modelo por tipo: crítico, médio e pequeno são o questionário que vai ao fornecedor; o grande provedor é o
// roteiro de conferência do trust center. Os projetos herdam o modelo vivo. Edita o administrador da consultoria (`pode_editar` vem do
// servidor); o consultor só lê. Texto do servidor escapado.

export const TIPOS_MODELO = [['critico', 'Crítico'], ['medio', 'Médio'], ['pequeno', 'Pequeno'], ['grande_provedor', 'Grande provedor']];

const args = (...v) => escapeHTML(JSON.stringify(v));
const el = (id) => document.getElementById(id);
const falha = (e, padrao) => showToast((e && e.message) || padrao, 'error');

let estado = { aba: 'critico', dados: null };

function painel(m, editar) {
    const roteiro = m.tipo === 'grande_provedor';
    const naoRevisadas = m.perguntas.filter((p) => p.ativa && p.origem === 'padrao').length;
    const prazo = editar
        ? `<div class="d-flex flex-wrap items-end gap-3 mb-4"><div class="form-group"><label class="form-label" for="mf-prazo">Validade máxima da avaliação (meses)</label>
            <input class="form-input" id="mf-prazo" type="number" min="1" max="60" value="${escapeHTML(String(m.prazo_meses))}"></div>
            <button class="btn btn-sm" data-action="salvarPrazoModelo" data-args='${args(m.tipo)}'>Salvar prazo</button></div>`
        : `<p>Validade máxima da avaliação: ${escapeHTML(String(m.prazo_meses))} meses.</p>`;
    return `<p class="t-dim">${roteiro ? 'Roteiro que a equipe confere no trust center do grande provedor. Não vai ao fornecedor.'
        : 'O fornecedor deste tipo recebe este questionário. Um envio já feito guarda as perguntas da época.'}</p>
        ${prazo}
        ${m.origem === 'padrao' ? '<p class="t-aviso">Prazo padrão, ainda não revisado.</p>' : ''}
        ${naoRevisadas ? `<p class="t-aviso">${naoRevisadas === 1 ? '1 pergunta ainda não revisada' : `${naoRevisadas} perguntas ainda não revisadas`}.
            <button type="button" class="btn btn-ghost btn-sm" id="mf-ver-nao-revisadas" data-action="mfVerNaoRevisadas">Ver quais</button></p>` : ''}
        <div class="qe-topo"><span>${escapeHTML(contagem(m.perguntas, 'modelo'))}</span>
            ${editar ? `<button type="button" class="btn btn-sm" id="mf-nova" data-action="mfNovaPergunta">${roteiro ? 'Novo item' : 'Nova pergunta'}</button>` : ''}
            ${roteiro ? '' : '<button type="button" class="btn btn-primary btn-sm" id="mf-previa" data-action="mfPrevia">Ver como o fornecedor</button>'}</div>
        <div id="mf-lista-alvo"></div>`;
}

function desenhar(c) {
    const { dados, aba } = estado;
    const m = dados.modelos.find((x) => x.tipo === aba) || dados.modelos[0];
    c.innerHTML = `<p class="t-dim mb-4">O tipo do fornecedor escolhe o modelo. Cada projeto herda o modelo e pode desligar perguntas ou acrescentar as próprias, em Fornecedores &gt; Questionários.</p>
        <div class="at-abas" role="tablist" aria-label="Tipos de fornecedor">${TIPOS_MODELO.map(([id, r]) =>
            `<button type="button" role="tab" class="at-aba" id="mf-aba-${id}" aria-controls="mf-painel" aria-selected="${id === m.tipo}" tabindex="${id === m.tipo ? 0 : -1}"
                data-action="modelosFornecedorAba" data-action-keydown="modelosFornecedorTecla" data-arg-event data-args='${args(id)}'>${escapeHTML(r)}</button>`).join('')}</div>
        <div role="tabpanel" id="mf-painel" aria-labelledby="mf-aba-${m.tipo}" tabindex="0">${painel(m, !!dados.pode_editar)}</div>`;
    montarQuestionario(el('mf-lista-alvo'), { id: 'mf-lista', modo: 'modelo', perguntas: m.perguntas, editar: !!dados.pode_editar, roteiro: m.tipo === 'grande_provedor' });
}

async function carregar() {
    estado.dados = await api('GET', '/api/v1/fornecedor-modelos');
}

window.renderModelosFornecedor = async function (c, h, a) {
    h.textContent = tituloDaTela('nav-modelos-fornecedor', 'Modelos de avaliação de fornecedor');
    a.innerHTML = '';
    try { await carregar(); } catch (e) { window.falhaDeCarga(c, a, 'Não foi possível carregar os modelos de fornecedor.', e); return; }
    desenhar(c);
};

const redesenhar = async () => {
    try { await carregar(); } catch (e) { falha(e, 'Não foi possível recarregar os modelos'); return; }
    const c = document.getElementById('content');
    if (c) desenhar(c);
};

function irParaAba(tipo) {
    estado.aba = tipo;
    const c = document.getElementById('content');
    if (c && estado.dados) desenhar(c);
    const botao = el(`mf-aba-${tipo}`);
    if (botao) botao.focus();
}
// Clique e teclado passam pela delegação com o evento primeiro (`data-arg-event`); setas, Home e End trocam de aba.
window.modelosFornecedorAba = (_e, tipo) => irParaAba(tipo);
window.modelosFornecedorTecla = function (e, atual) {
    const i = TIPOS_MODELO.findIndex(([x]) => x === atual);
    const n = TIPOS_MODELO.length;
    const proxima = { ArrowRight: (i + 1) % n, ArrowLeft: (i + n - 1) % n, Home: 0, End: n - 1 }[e.key];
    if (proxima === undefined) return;
    e.preventDefault();
    irParaAba(TIPOS_MODELO[proxima][0]);
};

window.salvarPrazoModelo = async function (tipo) {
    const prazo = Number(el('mf-prazo').value);
    if (!Number.isInteger(prazo) || prazo < 1 || prazo > 60) { showToast('Informe um prazo entre 1 e 60 meses.', 'error'); return; }
    try { await api('PUT', `/api/v1/fornecedor-modelos/${tipo}`, { prazo_meses: prazo }); } catch (e) { falha(e, 'Não foi possível salvar o prazo'); return; }
    showToast('Prazo salvo.', 'success');
    await redesenhar();
};

const modeloAtual = () => estado.dados.modelos.find((x) => x.tipo === estado.aba) || estado.dados.modelos[0];

window.mfVerNaoRevisadas = () => {
    el('mf-lista-f-situacao').value = 'nao_revisada';
    window.listaFiltrar('mf-lista', 'situacao', 'nao_revisada');
};

/** Grava os campos e, se a posição mudou, move. Erro sobe para a janela (`abrirEditor` mostra a mensagem). */
// `criada` guarda o id da pergunta nova depois do POST: se o mover falhar, tentar de novo não cria outra.
async function gravarModelo(m, pergunta, corpo, depoisDe, criada = {}) {
    if (!pergunta && !criada.id) criada.id = (await api('POST', `/api/v1/fornecedor-modelos/${m.tipo}/perguntas`, corpo)).id;
    const id = pergunta ? pergunta.id : criada.id;
    if ((pergunta && Object.keys(corpo).length) || criada.refeita) await api('PUT', `/api/v1/fornecedor-modelos/${m.tipo}/perguntas/${id}`, corpo);
    criada.refeita = !pergunta;
    const i = m.perguntas.findIndex((x) => x.id === id);
    const antes = pergunta ? (m.perguntas[i - 1] || null) : null;
    if (!pergunta || (antes ? antes.id : null) !== depoisDe) await api('POST', `/api/v1/fornecedor-modelos/${m.tipo}/perguntas/${id}/mover`, { depois_de: depoisDe });
    showToast(pergunta ? 'Pergunta salva.' : 'Pergunta adicionada.', 'success');
    await redesenhar();
}

window.mfPrevia = async () => {
    try { abrirPrevia((await api('GET', `/api/v1/fornecedor-modelos/${modeloAtual().tipo}/previa`)).perguntas); }
    catch (e) { showToast((e && e.message) || 'Não foi possível montar a pré-visualização', 'error'); }
};

window.mfNovaPergunta = () => {
    const m = modeloAtual();
    const roteiro = m.tipo === 'grande_provedor';
    const criada = {};
    abrirEditor({ pergunta: null, todas: m.perguntas, roteiro, titulo: roteiro ? 'Novo item' : 'Nova pergunta', salvar: (corpo, depoisDe) => gravarModelo(m, null, corpo, depoisDe, criada) });
};

// "Editar" da linha: a lista é a mesma das duas telas, então a ação despacha pelo id da lista.
const editores = (window.__editoresQuestionario ||= {});
editores['mf-lista'] = (id) => {
    const m = modeloAtual();
    const p = m.perguntas.find((x) => x.id === id);
    if (!p) return;
    const roteiro = m.tipo === 'grande_provedor';
    abrirEditor({ pergunta: p, todas: m.perguntas, roteiro, titulo: roteiro ? 'Editar item' : 'Editar pergunta', salvar: (corpo, depoisDe) => gravarModelo(m, p, corpo, depoisDe) });
};
window.questionarioEditar = (lista, id) => (window.__editoresQuestionario[lista] || (() => {}))(id);

export const _estadoModelos = () => estado;
