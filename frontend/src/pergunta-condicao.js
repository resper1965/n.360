// Editor da condição de uma pergunta do questionário de fornecedor (migration 0123), comum aos modelos da consultoria
// e às perguntas do projeto.
export const ABRE_COM = [['positiva', 'Resposta positiva (sim ou parcial)'], ['negativa', 'Resposta negativa (não)']];
export const FORMAS = [['escolha', 'Sim, não, parcial ou não se aplica'], ['texto', 'Resposta escrita'], ['documento', 'Anexo']];
export const rotuloDaForma = (f) => (FORMAS.find(([v]) => v === f) || FORMAS[0])[1];
