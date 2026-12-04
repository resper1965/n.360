// Papéis que o servidor recusa em toda escrita fora da lista fechada (src/middleware/auth.ts, "Read-only role cannot perform write operations").
// Só decide o que MOSTRAR; quem barra é o servidor. D-30 pode mudar a escrita do leitor no servidor: mude aqui junto.
export const PAPEIS_SOMENTE_LEITURA = ['org_user', 'client'];
export const somenteLeitura = (user) => !!user && PAPEIS_SOMENTE_LEITURA.includes(user.role);
export const AVISO_SOMENTE_LEITURA = '<span class="somente-leitura t-sm t-dim">Somente leitura</span>';
