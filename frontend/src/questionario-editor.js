import { escapeHTML, openModal, forceCloseModal, renderStatusBadge } from './ui.js';
import { montarLista, colunasDe } from './lista.js';
import { ABRE_COM, FORMAS, rotuloDaForma } from './pergunta-condicao.js';

// Lista e janela de edição do questionário de fornecedor, comuns a Modelos (Conta e acessos) e Questionários (n.privacy).
// Spec docs/superpowers/specs/2026-12-02-editor-questionario-fornecedor-design.md. Texto do servidor sempre escapado.

const MAX_NIVEIS = 5;
const curto = (t) => (t.length > 80 ? `${t.slice(0, 80)}…` : t);
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

/** Profundidade de cada pergunta na cadeia de condição (0 = sem mãe), limitada a MAX_NIVEIS. */
export function niveis(perguntas) {
    const porId = new Map(perguntas.map((p) => [p.id, p]));
    const nivel = (p, n = 0) => (!p.depende_de || n >= MAX_NIVEIS || !porId.has(p.depende_de) ? n : nivel(porId.get(p.depende_de), n + 1));
    return new Map(perguntas.map((p) => [p.id, nivel(p)]));
}

const idsDescendentes = (perguntas, id) => {
    const vistas = new Set([id]);
    for (let fila = [id]; fila.length;) {
        const mae = fila.shift();
        for (const x of perguntas) if (x.depende_de === mae && !vistas.has(x.id)) { vistas.add(x.id); fila.push(x.id); }
    }
    return vistas;
};
/** Quantas perguntas descendem de `id` (A→B→C: tirar A tira B e C, como faz `semOrfas` no envio). */
export const descendentes = (perguntas, id) => idsDescendentes(perguntas, id).size - 1;

const ligada = (p, modo) => (modo === 'projeto' ? !!p.usada : !!p.ativa);
export function situacoesDe(p, modo) {
    if (modo === 'projeto') return [p.usada ? 'usada' : 'fora', p.fonte === 'modelo' ? 'do_modelo' : 'do_projeto', ...(p.fonte === 'projeto' && p.tipo === null ? ['todos_tipos'] : [])];
    return [p.ativa ? 'ativa' : 'desativada', ...(p.ativa && p.origem === 'padrao' ? ['nao_revisada'] : [])];
}
const OPCOES = {
    modelo: [['ativa', 'Ativas'], ['desativada', 'Desativadas'], ['nao_revisada', 'Não revisadas']],
    projeto: [['usada', 'Usadas neste projeto'], ['fora', 'Fora deste projeto'], ['do_modelo', 'Do modelo'], ['do_projeto', 'Do projeto']],
};
const SELO = {
    ativa: ['Ativa', 'success'], desativada: ['Desativada', 'neutral'], nao_revisada: ['Não revisada', 'warning'],
    usada: ['Usada', 'success'], todos_tipos: ['Todos os tipos', 'info'], fora: ['Fora deste projeto', 'neutral'], do_modelo: ['Do modelo', 'info'], do_projeto: ['Do projeto', 'info'],
};

export function contagem(perguntas, modo) {
    const on = perguntas.filter((p) => ligada(p, modo)).length;
    const cond = perguntas.filter((p) => ligada(p, modo) && p.depende_de).length;
    const anexo = perguntas.filter((p) => ligada(p, modo) && p.forma === 'documento').length;
    const partes = modo === 'projeto'
        ? [plural(on, 'usada', 'usadas'), plural(perguntas.length - on, 'fora deste projeto', 'fora deste projeto')]
        : [plural(on, 'ativa', 'ativas'), plural(perguntas.length - on, 'desativada', 'desativadas')];
    return [...partes, plural(cond, 'condicional', 'condicionais'), `${anexo} ${anexo === 1 ? 'pede' : 'pedem'} anexo`].join(' · ');
}

function frase(p, porId) {
    const mae = porId.get(p.depende_de);
    return mae ? `Aparece quando a resposta a "${curto(mae.texto)}" for ${p.abre_com === 'negativa' ? 'não' : 'sim ou parcial'}` : '';
}

/** A lista do questionário. modo 'modelo' | 'projeto'. `roteiro` (grande provedor): sem forma nem condição. */
export function montarQuestionario(alvo, { id, modo, perguntas, editar, roteiro = false }) {
    const porId = new Map(perguntas.map((p) => [p.id, p]));
    const nivel = niveis(perguntas);
    const args = (...v) => escapeHTML(JSON.stringify(v));
    const acao = (p) => {
        if (!editar) return '';
        if (modo === 'projeto' && p.fonte === 'modelo') {
            return p.ativa ? `<button type="button" class="btn btn-ghost btn-sm" data-action="questionarioUsar" data-args='${args(p.id, !p.usada)}'>${p.usada ? 'Tirar deste projeto' : 'Usar neste projeto'}</button>` : '';
        }
        return `<button type="button" class="btn btn-ghost btn-sm" data-action="questionarioEditar" data-args='${args(id, p.id)}' aria-label="${escapeHTML(`Editar: ${p.texto}`)}">Editar</button>`;
    };
    const celulas = (p) => [
        escapeHTML(p.tema),
        `<div class="qe-nivel-${nivel.get(p.id)}">${escapeHTML(p.texto)}${p.depende_de ? `<div class="qe-condicao t-dim">${escapeHTML(frase(p, porId))}</div>` : ''}</div>`,
        ...(roteiro ? [] : [escapeHTML(rotuloDaForma(p.forma))]),
        situacoesDe(p, modo).map((s) => renderStatusBadge(...SELO[s])).join(' '),
        acao(p),
    ];
    const rotulos = ['Tema', roteiro ? 'Item' : 'Pergunta', ...(roteiro ? [] : ['Resposta']), 'Situação', ''];
    return montarLista(alvo, {
        id, linhas: perguntas, colunas: colunasDe(rotulos, celulas),
        busca: (p) => `${p.tema} ${p.texto}`, buscaDica: 'Tema ou texto da pergunta',
        filtros: [
            { chave: 'situacao', rotulo: 'Situação', valor: (p) => situacoesDe(p, modo), opcoes: OPCOES[modo], padrao: modo === 'projeto' ? 'usada' : 'ativa' },
            { chave: 'tema', rotulo: 'Tema', valor: (p) => p.tema, opcoes: [...new Set(perguntas.map((p) => p.tema))].map((t) => [t, t]) },
            ...(roteiro ? [] : [
                { chave: 'forma', rotulo: 'Resposta', valor: (p) => p.forma, opcoes: FORMAS },
                { chave: 'cond', rotulo: 'Condição', valor: (p) => (p.depende_de ? 'sim' : 'nao'), opcoes: [['sim', 'Só condicionais'], ['nao', 'Só sempre visíveis']] },
            ]),
        ],
        vazio: { titulo: 'Nenhuma pergunta neste questionário.' },
    });
}

let editor = null; // { pergunta, todas, salvar, roteiro, salvando }

/** Janela de edição de uma pergunta (null = nova). `salvar(corpo, depoisDe)` grava; se rejeitar, a mensagem fica na janela. */
const v = (id) => document.getElementById(id);
export function abrirEditor({ pergunta, todas, roteiro = false, titulo, salvar, notaPosicao = '' }) {
    editor = { pergunta, todas, salvar, roteiro };
    const p = pergunta || { tema: '', texto: '', forma: 'escolha', depende_de: null, abre_com: null, ativa: 1 };
    const proibidas = pergunta ? idsDescendentes(todas, pergunta.id) : new Set();
    const maes = todas.filter((x) => !proibidas.has(x.id) && x.forma === 'escolha');
    const temFilhas = pergunta && descendentes(todas, pergunta.id) > 0;
    const semMae = maes.length === 0;
    const anterior = pergunta ? todas[todas.findIndex((x) => x.id === pergunta.id) - 1] : todas.at(-1);
    const forma = roteiro ? '' : `<fieldset class="form-group"><legend class="form-label">Resposta</legend>
        ${FORMAS.map(([v, r]) => `<label class="d-block"><input type="radio" name="qe-forma" id="qe-forma-${v}" value="${v}"${v === (p.forma || 'escolha') ? ' checked' : ''}${temFilhas && v !== 'escolha' ? ' disabled' : ''}> ${r}</label>`).join('')}
        ${temFilhas ? '<p class="t-dim">Esta pergunta tem perguntas que dependem dela: a resposta fica sim, não, parcial ou não se aplica.</p>' : ''}</fieldset>
        <fieldset class="form-group"><legend class="form-label">Quando mostrar</legend>
        <label class="d-block"><input type="radio" name="qe-quando" id="qe-quando-sempre" value="sempre"${p.depende_de ? '' : ' checked'}> Sempre</label>
        <label class="d-block"><input type="radio" name="qe-quando" id="qe-quando-condicao" value="condicao"${p.depende_de && !semMae ? ' checked' : ''}${semMae ? ' disabled' : ''}> Só quando a resposta a</label>
        ${semMae ? '<p class="t-dim">Não há outra pergunta de escolha que possa decidir esta.</p>' : ''}
        <select class="form-input" id="qe-mae" aria-label="Pergunta que decide"${semMae ? ' disabled' : ''}>${maes.map((x) => `<option value="${escapeHTML(x.id)}"${x.id === p.depende_de ? ' selected' : ''}>${escapeHTML(curto(x.texto))}</option>`).join('')}</select>
        <label class="form-label" for="qe-abre">for</label>
        <select class="form-input" id="qe-abre"${semMae ? ' disabled' : ''}>${ABRE_COM.map(([v]) => `<option value="${v}"${v === (p.abre_com || 'positiva') ? ' selected' : ''}>${v === 'negativa' ? 'não' : 'sim ou parcial'}</option>`).join('')}</select></fieldset>`;
    const outras = todas.filter((x) => !pergunta || x.id !== pergunta.id);
    openModal(`<h2 class="modal-title">${escapeHTML(titulo)}</h2>
        <div class="form-group"><label class="form-label" for="qe-tema">Tema</label><input class="form-input" id="qe-tema" maxlength="80" value="${escapeHTML(p.tema)}"></div>
        ${pergunta && pergunta.tipo === null && !roteiro ? '<p class="t-dim">Vale para todos os tipos de fornecedor.</p>' : ''}
        <div class="form-group"><label class="form-label" for="qe-texto">${roteiro ? 'Item' : 'Pergunta'}</label><textarea class="form-input" id="qe-texto" maxlength="500" rows="3">${escapeHTML(p.texto)}</textarea>
            <p class="t-dim" id="qe-contador" aria-live="polite">${p.texto.length} de 500</p></div>
        ${forma}
        <div class="form-group"><label class="form-label" for="qe-depois">Posição</label><select class="form-input" id="qe-depois">
            <option value="">No início</option>${outras.map((x) => `<option value="${escapeHTML(x.id)}"${anterior && x.id === anterior.id ? ' selected' : ''}>Depois de: ${escapeHTML(curto(x.texto))}</option>`).join('')}</select>${notaPosicao ? `<p class="t-dim">${escapeHTML(notaPosicao)}</p>` : ''}</div>
        <label class="d-block mb-4"><input type="checkbox" id="qe-ativa"${p.ativa ? ' checked' : ''}> Usar no questionário</label>
        <p class="t-erro" id="qe-erro" role="alert"></p>
        <div class="d-flex gap-3"><button type="button" class="btn btn-primary" data-action="questionarioSalvarEditor">Salvar</button>
        <button type="button" class="btn" data-action="closeModal">Cancelar</button></div>`, 'modal-large');
    v('qe-texto').addEventListener('input', (e) => { v('qe-contador').textContent = `${e.target.value.length} de 500`; });
}

const nulo = (x) => x || null;
const IGUAL = {
    tema: (a, b) => a === b, texto: (a, b) => a === b, forma: (a, b) => (a || 'escolha') === (b || 'escolha'),
    ativa: (a, b) => !!a === !!b, depende_de: (a, b) => nulo(a) === nulo(b),
    abre_com: (a, b, o) => (o.depende_de ? nulo(a) === nulo(b) : true), // sem mãe, a resposta que abre não conta
};
/** Pergunta existente: só o que mudou (o servidor marca "revisada" quando tema, texto, forma ou condição vêm no PUT). */
function soOQueMudou(corpo, p) {
    if (!p) return corpo;
    const m = Object.keys(corpo).filter((k) => !IGUAL[k](corpo[k], p[k], corpo));
    if (m.includes('depende_de') || m.includes('abre_com')) for (const k of ['depende_de', 'abre_com']) if (!m.includes(k)) m.push(k);
    return Object.fromEntries(m.map((k) => [k, corpo[k]]));
}

window.questionarioSalvarEditor = async function () {
    if (!editor) return;
    const tema = v('qe-tema').value.trim();
    const texto = v('qe-texto').value.trim();
    if (!tema || !texto) { v('qe-erro').textContent = 'Informe o tema e o texto.'; return; }
    const corpo = { tema, texto, ativa: v('qe-ativa').checked };
    if (!editor.roteiro) {
        corpo.forma = document.querySelector('input[name="qe-forma"]:checked').value;
        const cond = v('qe-quando-condicao').checked && v('qe-mae').value;
        Object.assign(corpo, cond ? { depende_de: v('qe-mae').value, abre_com: v('qe-abre').value } : { depende_de: null, abre_com: null });
    }
    if (editor.salvando) return; // duplo clique: um pedido só enquanto o primeiro não termina
    editor.salvando = true;
    const botao = document.querySelector('[data-action="questionarioSalvarEditor"]');
    if (botao) botao.disabled = true;
    const liberar = () => { editor.salvando = false; if (botao) botao.disabled = false; };
    // desligar uma mãe que ainda está ligada tira as filhas do questionário: confirma com a contagem
    const p = editor.pergunta;
    const filhas = p && p.ativa && !corpo.ativa ? descendentes(editor.todas.filter((x) => x.ativa), p.id) : 0;
    if (filhas && !(await window.confirmar(`${filhas === 1 ? 'Uma pergunta depende' : `${filhas} perguntas dependem`} desta e ${filhas === 1 ? 'sai' : 'saem'} do questionário junto.`,
        { titulo: 'Desativar a pergunta', rotulo: 'Desativar' }))) { liberar(); return; }
    try { await editor.salvar(soOQueMudou(corpo, p), v('qe-depois').value || null); }
    catch (e) {
        v('qe-erro').textContent = (e && e.message) || 'Não foi possível salvar.';
        liberar();
        return;
    }
    editor = null;
    forceCloseModal();
};
