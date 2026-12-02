import { escapeHTML } from './ui.js';

// Editor da condição de uma pergunta do questionário de fornecedor (migration 0123), comum aos modelos da consultoria
// (prefixo `mf`) e às perguntas do projeto (prefixo `qf`).
export const ABRE_COM = [['positiva', 'Resposta positiva (sim ou parcial)'], ['negativa', 'Resposta negativa (não)']];
export const FORMAS = [['escolha', 'Sim, não, parcial ou não se aplica'], ['texto', 'Resposta escrita'], ['documento', 'Anexo']];
export const seletorDeForma = (id, atual, rotulo) => `<select class="form-input" id="${id}" aria-label="${escapeHTML(rotulo)}">
    ${FORMAS.map(([v, r]) => `<option value="${v}"${v === (atual || 'escolha') ? ' selected' : ''}>${r}</option>`).join('')}</select>`;
export const rotuloDaForma = (f) => (FORMAS.find(([v]) => v === f) || FORMAS[0])[1];
const curto = (t) => (t.length > 60 ? `${t.slice(0, 60)}…` : t);
/** Seletores "Depende de" e "Abre com" de uma pergunta. Só pergunta de escolha pode ser mãe, e nunca a própria. */
export function camposDaCondicao(prefixo, p, todas) {
    const maes = todas.filter((x) => x.id !== p.id && x.forma === 'escolha');
    // mãe gravada que esta lista não oferece (vale para outro tipo): fica escolhida, senão salvar apagaria a condição
    const fora = p.depende_de && !maes.some((x) => x.id === p.depende_de)
        ? `<option value="${escapeHTML(p.depende_de)}" selected>Outra pergunta (não listada aqui)</option>` : '';
    return `<td><select class="form-input" id="${prefixo}-mae-${escapeHTML(p.id)}" aria-label="${escapeHTML(`Depende de: ${p.texto}`)}">
            <option value="">Nenhuma</option>${fora}${maes.map((x) => `<option value="${escapeHTML(x.id)}"${x.id === p.depende_de ? ' selected' : ''}>${escapeHTML(curto(x.texto))}</option>`).join('')}</select></td>
        <td><select class="form-input" id="${prefixo}-abre-${escapeHTML(p.id)}" aria-label="${escapeHTML(`Abre com: ${p.texto}`)}">
            ${ABRE_COM.map(([v, r]) => `<option value="${v}"${v === (p.abre_com || 'positiva') ? ' selected' : ''}>${r}</option>`).join('')}</select></td>`;
}
/** O que o seletor diz: sem mãe, os dois nulos; com mãe, a mãe e a resposta que abre. */
export function condicaoLida(prefixo, id) {
    const mae = document.getElementById(`${prefixo}-mae-${id}`);
    if (!mae) return {};
    return mae.value ? { depende_de: mae.value, abre_com: document.getElementById(`${prefixo}-abre-${id}`).value } : { depende_de: null, abre_com: null };
}
export const textoDaCondicao = (p, todas) => {
    const mae = todas.find((x) => x.id === p.depende_de);
    return mae ? `Abre com ${p.abre_com === 'negativa' ? 'não' : 'sim ou parcial'} em: ${curto(mae.texto)}` : '';
};
