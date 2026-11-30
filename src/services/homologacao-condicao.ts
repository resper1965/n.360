// src/services/homologacao-condicao.ts
/**
 * Pergunta condicionada do questionário do fornecedor (spec 2026-11-30-questionario-condicionado-e-anexo-design). Funções puras, sem
 * banco: o servidor decide com elas o que o fornecedor vê e o que conta; `frontend/public/homologacao.js` tem o espelho de `visiveis`,
 * conferido com os mesmos casos (`test/fixtures/homologacao-visiveis.json`).
 */
export type Forma = 'escolha' | 'texto' | 'documento';
export type AbreCom = 'positiva' | 'negativa';
export type PerguntaCondicionada = { id: string; forma?: Forma; depende_de?: string | null; abre_com?: AbreCom | null };
export type RespostaDada = { resposta?: string; justificativa?: string | null };

/** Quem diz que atende em parte também mostra o que tem; "não se aplica" nunca abre. */
export const ABRE: Record<AbreCom, readonly string[]> = { positiva: ['sim', 'parcial'], negativa: ['nao'] };
const ESCOLHAS: readonly string[] = ['sim', 'nao', 'parcial', 'na'];
/** Cadeia mais funda que isto é dado estragado (o editor recusa ciclo): a pergunta fica escondida. */
export const MAX_NIVEIS = 5;

/** Ids das perguntas que o fornecedor vê com estas respostas. Filha de mãe escondida fica escondida, mesmo com resposta guardada. */
export function visiveis(perguntas: PerguntaCondicionada[], respostas: Record<string, RespostaDada>): Set<string> {
  const porId = new Map(perguntas.map((p) => [p.id, p]));
  const ve = (p: PerguntaCondicionada, nivel: number): boolean => {
    if (!p.depende_de || !p.abre_com) return true;
    if (nivel >= MAX_NIVEIS) return false;
    const mae = porId.get(p.depende_de);
    return !!mae && (ABRE[p.abre_com] ?? []).includes(respostas[mae.id]?.resposta ?? '') && ve(mae, nivel + 1);
  };
  return new Set(perguntas.filter((p) => ve(p, 0)).map((p) => p.id));
}

/** Conta como respondida: escolha com uma das quatro respostas, texto com texto, documento com ao menos um anexo. */
export function respondida(p: PerguntaCondicionada, r: RespostaDada | undefined, anexos: number): boolean {
  const forma = p.forma ?? 'escolha';
  if (forma === 'documento') return anexos > 0;
  if (forma === 'texto') return !!r?.justificativa?.trim();
  return ESCOLHAS.includes(r?.resposta ?? '');
}

/** O envio não leva filha cuja mãe ficou de fora (inativa, desligada no projeto, filtrada). Repete até estabilizar, por causa da cadeia. */
export function semOrfas<T extends PerguntaCondicionada>(perguntas: T[]): T[] {
  let atual = perguntas;
  for (;;) {
    const ids = new Set(atual.map((p) => p.id));
    const proxima = atual.filter((p) => !p.depende_de || ids.has(p.depende_de));
    if (proxima.length === atual.length) return proxima;
    atual = proxima;
  }
}
