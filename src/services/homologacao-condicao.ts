// src/services/homologacao-condicao.ts
/**
 * Pergunta condicionada do questionário do fornecedor (spec 2026-11-30-questionario-condicionado-e-anexo-design). Funções puras, sem
 * banco: o servidor decide com elas o que o fornecedor vê e o que conta; `visiveis` tem mais duas cópias (`frontend/public/homologacao.js` e
 * `frontend/src/homologacao-visiveis.js`), conferidas com os mesmos casos (`test/fixtures/homologacao-visiveis.json`).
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

export type LinhaCondicao = { id: string; forma: Forma; depende_de: string | null; abre_com: AbreCom | null };
export type MudancaCondicao = { forma?: Forma; depende_de?: string | null; abre_com?: AbreCom | null };
export type Recusa = { ok: false; status: 400 | 409; error: string };
const recusa = (status: Recusa['status'], error: string): Recusa => ({ ok: false, status, error });

/**
 * A condição que ficaria gravada vale? `irmas` são as perguntas do mesmo questionário (o modelo, ou as próprias do projeto), com a
 * pergunta em edição dentro; `id` nulo = pergunta nova. Campo ausente em `d` mantém o gravado.
 */
export function recusaDaCondicao(irmas: LinhaCondicao[], id: string | null, d: MudancaCondicao): Recusa | null {
  const atual = id ? irmas.find((p) => p.id === id) : undefined;
  const forma = d.forma ?? atual?.forma ?? 'escolha';
  const mae = d.depende_de !== undefined ? d.depende_de : atual?.depende_de ?? null;
  const abre = d.abre_com !== undefined ? d.abre_com : atual?.abre_com ?? null;
  if ((mae === null) !== (abre === null)) return recusa(400, 'Informe a pergunta-mãe e a resposta que abre, ou nenhuma das duas');
  if (mae !== null) {
    if (mae === id) return recusa(400, 'A pergunta não pode depender dela mesma');
    const porId = new Map(irmas.map((p) => [p.id, p]));
    const linhaMae = porId.get(mae);
    if (!linhaMae) return recusa(400, 'A pergunta-mãe precisa ser do mesmo questionário');
    if (linhaMae.forma !== 'escolha') return recusa(400, 'Só pergunta de escolha (sim, não, parcial) pode ser mãe');
    // ancestrais da mãe (a mãe não conta); a pergunta terá um a mais. Passo limitado: dado estragado nunca prende o laço.
    let ancestrais = 0;
    for (let acima = linhaMae; acima.depende_de && ancestrais <= MAX_NIVEIS; ancestrais++) {
      if (acima.depende_de === id) return recusa(400, 'Esta condição fecha um ciclo: a pergunta-mãe já depende desta pergunta');
      const prox = porId.get(acima.depende_de);
      if (!prox) { ancestrais++; break; }
      acima = prox;
    }
    // altura do que já pende desta pergunta (0 sem filhas), também limitada
    const filhasDe = (pais: string[]) => irmas.filter((p) => p.depende_de && pais.includes(p.depende_de)).map((p) => p.id);
    let altura = 0;
    for (let nivel = id ? filhasDe([id]) : []; nivel.length && altura <= MAX_NIVEIS; nivel = filhasDe(nivel)) altura++;
    if (ancestrais + 1 + altura > MAX_NIVEIS) return recusa(400, `A cadeia de perguntas condicionadas passa de ${MAX_NIVEIS} níveis`);
  }
  if (id && forma !== 'escolha') {
    const filhas = irmas.filter((p) => p.depende_de === id).length;
    if (filhas) return recusa(409, `Esta pergunta abre ${filhas} ${filhas === 1 ? 'outra' : 'outras'}: só pergunta de escolha pode ser mãe`);
  }
  return null;
}

/** A ordem nova de um conjunto: `id` sai do lugar e entra logo depois de `depoisDe` (null = no início). null = id ou depoisDe fora do conjunto. */
export function reordenar(ids: string[], id: string, depoisDe: string | null): string[] | null {
  if (!ids.includes(id) || depoisDe === id || (depoisDe !== null && !ids.includes(depoisDe))) return null;
  const resto = ids.filter((x) => x !== id);
  const pos = depoisDe === null ? 0 : resto.indexOf(depoisDe) + 1;
  return [...resto.slice(0, pos), id, ...resto.slice(pos)];
}
