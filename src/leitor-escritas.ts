// D-30: o leitor (`client`) escreve só o que não decide. Regra única do servidor; o front espelha em
// frontend/src/somente-leitura.js e `frontend/test/somente-leitura.test.js` compara as duas.
export const PAPEL_LEITOR = 'client';
export const ehLeitor = (user: { role?: string | null } | null | undefined) => user?.role === PAPEL_LEITOR;

/** Aceite de risco residual (e sua revogação): decisão, nunca do leitor. */
export const ACEITE_DE_RISCO = [
  /^\/api\/v1\/risks\/[^/]+\/aceite(\/revogar)?$/,
  /^\/api\/v1\/projects\/[^/]+\/ropa\/[^/]+\/riscos\/[^/]+\/aceite(\/revogar)?$/,
];

export const RECUSA_LEITOR_ACEITE = 'Leitor não aceita risco: peça a quem tem a alçada (colaborador ou gestor).';
export const RECUSA_LEITOR_DECISAO = 'Leitor só dá ciência: aprovar e recusar pedido é do colaborador ou do gestor.';

/** O leitor só decide pedido de ciência, e só para dar a ciência (aprovar). */
export const leitorPodeDecidir = (papelExigido: string, decisao: 'aprovar' | 'recusar') => papelExigido === 'ciente' && decisao === 'aprovar';
