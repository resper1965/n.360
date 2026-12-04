import { S } from '../state.js';
import { api } from '../api.js';
import { escapeHTML, showToast } from '../ui.js';
import { abrirPrevia } from '../questionario-previa.js';
import { montarQuestionario, contagem, abrirEditor, descendentes } from '../questionario-editor.js';

// Questionários de fornecedor do projeto (n.privacy > Fornecedores; migration 0106, spec 2026-11-09-ciclo-avaliacao-fornecedor-design).
// O questionário de cada tipo é o modelo VIVO da consultoria (só leitura aqui, com "Usar neste projeto" para desligar uma pergunta)
// mais as perguntas próprias do projeto. O envio congela o que estiver valendo. A equipe edita; o administrador do cliente só vê.

const TIPOS = [['critico', 'Crítico'], ['medio', 'Médio'], ['pequeno', 'Pequeno']];

const podeEditar = () => !!S.user && ['platform_admin', 'consultant', 'consultor', 'consultoria_admin'].includes(S.user.role);
const projetoAtivo = () => S.activeProject || (S.projects || [])[0];
const args = (...v) => escapeHTML(JSON.stringify(v));
const el = (id) => document.getElementById(id);
const falha = (e, padrao) => showToast((e && e.message) || padrao, 'error');

let estado = { aba: 'medio', dados: null, projeto: null };

function desenhar(c) {
    const { dados, aba } = estado;
    const editar = podeEditar();
    c.innerHTML = `<p class="t-dim mb-4">O tipo do fornecedor escolhe o questionário. As perguntas do modelo vêm da consultoria; aqui você escolhe
        se usa cada uma neste projeto e acrescenta as próprias. Um envio já feito guarda as perguntas da época.</p>
        <div class="at-abas" role="tablist" aria-label="Tipos de fornecedor">${TIPOS.map(([id, r]) =>
            `<button type="button" role="tab" class="at-aba" id="qf-aba-${id}" aria-controls="qf-painel" aria-selected="${id === aba}" tabindex="${id === aba ? 0 : -1}"
                data-action="questionariosAba" data-action-keydown="questionariosTecla" data-arg-event data-args='${args(id)}'>${escapeHTML(r)}</button>`).join('')}</div>
        <div role="tabpanel" id="qf-painel" aria-labelledby="qf-aba-${aba}" tabindex="0">
            <p>Validade máxima da avaliação deste tipo: ${escapeHTML(String(dados.prazo_meses))} meses.</p>
            <div class="qe-topo"><span>${escapeHTML(contagem(dados.perguntas, 'projeto'))}</span>
                ${editar ? '<button type="button" class="btn btn-sm" id="qf-nova" data-action="qfNovaPergunta">Nova pergunta deste projeto</button>' : ''}
                <button type="button" class="btn btn-primary btn-sm" id="qf-previa" data-action="qfPrevia">Ver como o fornecedor</button></div>
            <div id="qf-lista-alvo"></div>
        </div>`;
    montarQuestionario(el('qf-lista-alvo'), { id: 'qf-lista', modo: 'projeto', perguntas: dados.perguntas, editar });
}

async function carregar() {
    estado.dados = await api('GET', `/api/v1/projects/${estado.projeto}/homologacoes/perguntas?tipo=${estado.aba}`);
}

const redesenhar = async () => {
    try { await carregar(); } catch (e) { falha(e, 'Não foi possível recarregar o questionário'); return; }
    const c = document.getElementById('content');
    if (c) desenhar(c);
};

window.renderQuestionariosFornecedor = async function (c, h, a) {
    h.textContent = 'Questionários';
    a.innerHTML = '';
    const proj = projetoAtivo();
    if (!proj) { c.innerHTML = window.renderSemProjeto(); return; }
    estado.projeto = proj.id;
    try { await carregar(); } catch (e) { window.falhaDeCarga(c, a, 'Não foi possível carregar o questionário.', e); return; }
    desenhar(c);
};

async function irParaAba(tipo) {
    estado.aba = tipo;
    await redesenhar();
    const botao = el(`qf-aba-${tipo}`);
    if (botao) botao.focus();
}
// Clique e teclado passam pela delegação com o evento primeiro (`data-arg-event`); setas, Home e End trocam de aba.
window.questionariosAba = (_e, tipo) => irParaAba(tipo);
window.questionariosTecla = function (e, atual) {
    const i = TIPOS.findIndex(([x]) => x === atual);
    const n = TIPOS.length;
    const proxima = { ArrowRight: (i + 1) % n, ArrowLeft: (i + n - 1) % n, Home: 0, End: n - 1 }[e.key];
    if (proxima === undefined) return undefined;
    e.preventDefault();
    return irParaAba(TIPOS[proxima][0]);
};

const proprias = () => estado.dados.perguntas.filter((p) => p.fonte === 'projeto');
const avisoDeFilhas = (n) => `${n === 1 ? 'Uma pergunta depende' : `${n} perguntas dependem`} desta e ${n === 1 ? 'sai' : 'saem'} do questionário junto.`;

window.questionarioUsar = async function (id, usar) {
    const usadas = estado.dados.perguntas.filter((x) => x.fonte === 'modelo' && x.usada);
    const filhas = usar ? 0 : descendentes(usadas, id);
    if (filhas && !(await window.confirmar(avisoDeFilhas(filhas), { titulo: 'Tirar a pergunta deste projeto', rotulo: 'Tirar' }))) return;
    try { await api('PUT', `/api/v1/projects/${estado.projeto}/homologacoes/perguntas/modelo/${id}`, { ativa: usar }); }
    catch (e) { falha(e, 'Não foi possível ajustar a pergunta'); return; }
    showToast(usar ? 'Pergunta usada neste projeto.' : 'Pergunta fora deste projeto.', 'success');
    await redesenhar();
};

// Pergunta própria: os campos e, se a posição mudou entre as próprias, o mover. A posição só ordena entre as próprias (o modelo vem antes no envio).
// `criada` guarda o id da pergunta nova depois do POST: se o mover falhar, tentar de novo não cria outra.
async function gravarPropria(pergunta, corpo, depoisDe, criada = {}) {
    const lista = proprias();
    if (!pergunta && !criada.id) criada.id = (await api('POST', `/api/v1/projects/${estado.projeto}/homologacoes/perguntas`, { ...corpo, tipo: estado.aba })).id;
    const id = pergunta ? pergunta.id : criada.id;
    if ((pergunta && Object.keys(corpo).length) || criada.refeita) await api('PUT', `/api/v1/projects/${estado.projeto}/homologacoes/perguntas/${id}`, corpo);
    criada.refeita = !pergunta;
    const i = lista.findIndex((x) => x.id === id);
    const antes = pergunta ? (lista[i - 1] || null) : null;
    if (!pergunta || (antes ? antes.id : null) !== depoisDe) await api('POST', `/api/v1/projects/${estado.projeto}/homologacoes/perguntas/${id}/mover`, { depois_de: depoisDe });
    showToast(pergunta ? 'Pergunta salva.' : 'Pergunta adicionada.', 'success');
    await redesenhar();
}

window.qfPrevia = async () => {
    try { abrirPrevia((await api('GET', `/api/v1/projects/${estado.projeto}/homologacoes/perguntas/previa?tipo=${estado.aba}`)).perguntas); }
    catch (e) { falha(e, 'Não foi possível montar a pré-visualização'); }
};

window.qfNovaPergunta = () => {
    const criada = {};
    abrirEditor({ pergunta: null, todas: proprias(), titulo: 'Nova pergunta deste projeto', salvar: (corpo, d) => gravarPropria(null, corpo, d, criada), notaPosicao: NOTA_POSICAO });
};
const NOTA_POSICAO = 'As perguntas do projeto vão depois das perguntas do modelo.';
const editores = (window.__editoresQuestionario ||= {});
editores['qf-lista'] = (id) => {
    const p = proprias().find((x) => x.id === id);
    if (p) abrirEditor({ pergunta: p, todas: proprias(), titulo: 'Editar pergunta deste projeto', salvar: (corpo, d) => gravarPropria(p, corpo, d), notaPosicao: NOTA_POSICAO });
};
window.questionarioEditar = (lista, id) => (window.__editoresQuestionario[lista] || (() => {}))(id);
