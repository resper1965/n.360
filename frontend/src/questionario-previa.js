import { escapeHTML, openModal } from './ui.js';
import { visiveis } from './homologacao-visiveis.js';

// "Ver como o fornecedor" (spec 2026-12-02): o questionário montado como no envio, com respostas que só abrem e fecham perguntas.
// Nada é gravado; fechar descarta. A lista vem do servidor (as rotas `previa`), então é a mesma que o envio congelaria.
const OPCOES = [['sim', 'Sim'], ['nao', 'Não'], ['parcial', 'Parcial'], ['na', 'Não se aplica']];
let perguntas = [];

function controle(p) {
    if (p.forma === 'texto') return `<textarea class="form-input" rows="2" aria-label="${escapeHTML(p.texto)}"></textarea>`;
    if (p.forma === 'documento') return `<input type="file" disabled aria-label="${escapeHTML(p.texto)}"><p class="t-dim">Na página real o fornecedor anexa o arquivo aqui.</p>`;
    return OPCOES.map(([v, r]) => `<label class="d-block"><input type="radio" name="qp-${escapeHTML(p.id)}" value="${v}" data-action-change="questionarioPreviaMudou"> ${r}</label>`).join('');
}

function atualizar() {
    const respostas = {};
    for (const p of perguntas) {
        const marcada = document.querySelector(`input[name="qp-${CSS.escape(p.id)}"]:checked`);
        if (marcada) respostas[p.id] = { resposta: marcada.value };
    }
    const ve = visiveis(perguntas, respostas);
    for (const p of perguntas) document.querySelector(`[data-previa="${CSS.escape(p.id)}"]`).hidden = !ve.has(p.id);
    document.getElementById('qp-contagem').textContent = `${ve.size} ${ve.size === 1 ? 'pergunta visível' : 'perguntas visíveis'}`;
}

export function abrirPrevia(lista) {
    perguntas = lista;
    const corpo = lista.length
        ? `<p class="t-dim">Responda para ver as perguntas que abrem e fecham. Nada é gravado.</p>
        <p id="qp-contagem" role="status"></p>
        ${lista.map((p) => `<fieldset class="form-group" data-previa="${escapeHTML(p.id)}"><legend class="form-label">${escapeHTML(p.tema)}: ${escapeHTML(p.texto)}</legend>${controle(p)}</fieldset>`).join('')}`
        : '<p>Nenhuma pergunta ativa neste questionário.</p>';
    openModal(`<div data-sem-rascunho><h2 class="modal-title">Como o fornecedor vê</h2>${corpo}</div>`, 'modal-large');
    if (lista.length) atualizar();
}

window.questionarioPreviaMudou = () => atualizar();
