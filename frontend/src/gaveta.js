// Menu como gaveta modal no celular (até 640px, NESS Design System 2.5): não há trilha. O botão "Abrir menu" do cabeçalho abre a
// navegação por cima do conteúdo; scrim, foco preso, Esc, clique fora e escolha de item fecham e devolvem o foco ao botão.
// O CSS cobre o layout; aqui ficam o estado inicial, o scrim, o inert e o foco. Sem animação: a gaveta abre e fecha também pelo teclado.
const FOCAVEL = 'a[href], button:not([disabled]), select:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';
// Fora da vista = não recebe foco: grupo de menu recolhido, hidden ou display:none inline (itens que o papel não usa).
const visivel = (el) => !el.closest('[hidden], [style*="display:none"], [style*="display: none"]') && el.closest('.sidebar-group')?.classList.contains('expanded') !== false;

export function iniciarGaveta(doc = document, mq = window.matchMedia('(max-width: 640px)')) {
    const menu = doc.getElementById('sidebar');
    if (!menu) return;
    const botao = () => doc.getElementById('abrir-menu') || doc.getElementById('toggle-sidebar');
    const aberta = () => mq.matches && !menu.classList.contains('collapsed');
    // devolve o foco ao botão que abriu a gaveta
    const fechar = () => { if (!aberta()) return; window.toggleSidebar(); botao()?.focus(); };
    // Aberta, a gaveta escurece o resto (scrim) e tira o conteúdo do alcance do teclado e do leitor de tela (inert).
    const principal = doc.querySelector('.main');
    const scrim = doc.createElement('div');
    scrim.className = 'gaveta-scrim';
    scrim.hidden = true;
    menu.after(scrim);
    const sincronizar = () => {
        const a = aberta();
        scrim.hidden = !a;
        principal?.toggleAttribute('inert', a);
        doc.getElementById('abrir-menu')?.setAttribute('aria-expanded', String(a));
        const fecha = doc.getElementById('toggle-sidebar');
        if (fecha && mq.matches) fecha.setAttribute('aria-label', 'Fechar menu');
        if (a && !menu.contains(doc.activeElement)) menu.querySelector(FOCAVEL)?.focus();
    };
    const fim = new AbortController(); // devolvido a quem chama: desfaz os ouvintes (testes recriam o documento)
    const { signal } = fim;
    const obs = new MutationObserver(sincronizar);
    obs.observe(menu, { attributes: true, attributeFilter: ['class'] });
    signal.addEventListener('abort', () => obs.disconnect());
    mq.addEventListener?.('change', sincronizar, { signal });
    if (mq.matches) window.toggleSidebar();
    menu.addEventListener('click', (e) => { if (aberta() && e.target.closest('.sidebar-nav')) setTimeout(fechar, 0); }, { signal });
    doc.addEventListener('keydown', (e) => {
        if (!aberta()) return;
        if (e.key === 'Escape') { fechar(); return; }
        if (e.key !== 'Tab') return;
        // foco preso: Tab no último volta ao primeiro, Shift+Tab no primeiro vai ao último
        const itens = [...menu.querySelectorAll(FOCAVEL)].filter(visivel);
        if (!itens.length) return;
        const [primeiro, ultimo] = [itens[0], itens[itens.length - 1]];
        if (!menu.contains(doc.activeElement)) { e.preventDefault(); primeiro.focus(); }
        else if (e.shiftKey && doc.activeElement === primeiro) { e.preventDefault(); ultimo.focus(); }
        else if (!e.shiftKey && doc.activeElement === ultimo) { e.preventDefault(); primeiro.focus(); }
    }, { signal });
    doc.addEventListener('click', (e) => { if (aberta() && !menu.contains(e.target) && !e.target.closest('#abrir-menu')) fechar(); }, { signal });
    return () => fim.abort();
}
