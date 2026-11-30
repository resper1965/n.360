// `?tema=claro` mostra o tema claro (data-theme="light") só nesta carga: não guarda nada. Preferência de usuário é decisão pendente do dono.
export function aplicarTemaPedido(search = '', raiz = document.documentElement) {
    if (new URLSearchParams(search).get('tema') === 'claro') raiz.setAttribute('data-theme', 'light');
}
