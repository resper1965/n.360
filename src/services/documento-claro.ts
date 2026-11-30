/**
 * Tokens do tema claro do design system ness. v2 para as telas HTML que o servidor devolve já prontas (relatórios
 * ROPA e RIPD/DPIA): documento claro, quadrado (raio 0), sem sombra. Mesmos valores do bloco
 * `[data-theme="light"]` de frontend/src/style.css (contraste WCAG calculado lá). Destaque é barra lateral de 2px.
 */
export const TOKENS_CLAROS = `:root { --bg: #ffffff; --surface: #f8fafc; --border: #e2e8f0; --text: #0f172a; --text-2: #334155; --text-dim: #475569;
  --accent: #00ade8; --accent-text: #006a8f; --success: #065f46; --warning: #92400e; --danger: #b91c1c; color-scheme: light; }
body { background: var(--bg); color: var(--text); font-family: 'Inter', sans-serif; margin: 0; padding: 2rem; line-height: 1.6; }
h1, h3 { font-family: 'Montserrat', sans-serif; color: var(--text); }
:focus-visible { outline: 2px solid var(--accent-text); outline-offset: 2px; }
a { color: var(--accent-text); }`;
