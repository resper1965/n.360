// D-30: o leitor (`client`) não aceita nem revoga aceite de risco. Regra única do servidor.
// Afastamento de D-30: pedido o leitor continua decidindo quando é o DESTINATÁRIO designado (portal do aprovador, Etapa 6).

/** Leitor é a pessoa com papel `client`; chave de API e agente MCP também entram como `client`, mas não são leitor. */
export const ehLeitor = (user: { role?: string | null; id?: string | null; agente?: boolean } | null | undefined) =>
  user?.role === 'client' && user.agente !== true && !String(user.id ?? '').startsWith('apikey:');

/** Aceite de risco residual (e sua revogação): decisão, nunca do leitor. */
export const ACEITE_DE_RISCO = [
  /^\/api\/v1\/risks\/[^/]+\/aceite(\/revogar)?$/,
  /^\/api\/v1\/projects\/[^/]+\/ropa\/[^/]+\/riscos\/[^/]+\/aceite(\/revogar)?$/,
];

export const RECUSA_LEITOR_ACEITE = 'Leitor não aceita risco: peça a quem tem a alçada (colaborador ou gestor).';
