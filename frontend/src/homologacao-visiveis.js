// Terceira cópia de `visiveis` (as outras: src/services/homologacao-condicao.ts e frontend/public/homologacao.js). As três são conferidas
// com os mesmos casos (test/fixtures/homologacao-visiveis.json): mudar a regra é mudar as três.
const ABRE = { positiva: ['sim', 'parcial'], negativa: ['nao'] };
const MAX_NIVEIS = 5;

export function visiveis(perguntas, respostas) {
    const porId = new Map(perguntas.map((p) => [p.id, p]));
    const ve = (p, nivel) => {
        if (!p.depende_de || !p.abre_com) return true;
        if (nivel >= MAX_NIVEIS) return false;
        const mae = porId.get(p.depende_de);
        return !!mae && (ABRE[p.abre_com] || []).includes((respostas[mae.id] || {}).resposta || '') && ve(mae, nivel + 1);
    };
    return new Set(perguntas.filter((p) => ve(p, 0)).map((p) => p.id));
}
