// Papéis que o servidor recusa em toda escrita fora da lista fechada (src/middleware/auth.ts, "Read-only role cannot perform write operations").
// Só decide o que MOSTRAR; quem barra é o servidor (src/leitor-escritas.ts, D-30: o leitor só dá ciência, não decide pedido nem aceita risco). Mude as duas juntas.
export const PAPEIS_SOMENTE_LEITURA = ['org_user', 'client'];
export const somenteLeitura = (user) => !!user && PAPEIS_SOMENTE_LEITURA.includes(user.role);
export const AVISO_SOMENTE_LEITURA = '<span class="somente-leitura t-sm t-dim">Somente leitura</span>';
export const ehLeitor = (user) => user?.role === 'client';
/** O leitor só decide pedido de ciência, e só para dar a ciência (aprovar). Quem não é leitor decide como antes. */
export const podeDecidirPedido = (user, papelExigido, decisao) => !ehLeitor(user) || (papelExigido === 'ciente' && decisao === 'aprovar');
