// Menu lateral como gaveta no celular (até 640px). O CSS cobre o layout; aqui ficam o estado inicial e o fechamento.
export function iniciarGaveta(doc = document, mq = window.matchMedia('(max-width: 640px)')) {
    const menu = doc.getElementById('sidebar');
    if (!menu) return;
    const aberta = () => mq.matches && !menu.classList.contains('collapsed');
    // devolve o foco ao botão que abriu a gaveta
    const fechar = () => { if (!aberta()) return; window.toggleSidebar(); doc.getElementById('toggle-sidebar')?.focus(); };
    // Aberta, a gaveta escurece o resto (scrim) e tira o conteúdo do alcance do teclado e do leitor de tela (inert).
    const principal = doc.querySelector('.main');
    const scrim = doc.createElement('div');
    scrim.className = 'gaveta-scrim';
    scrim.hidden = true;
    menu.after(scrim);
    const sincronizar = () => { scrim.hidden = !aberta(); principal?.toggleAttribute('inert', aberta()); };
    new MutationObserver(sincronizar).observe(menu, { attributes: true, attributeFilter: ['class'] });
    mq.addEventListener?.('change', sincronizar);
    if (mq.matches) window.toggleSidebar();
    menu.addEventListener('click', (e) => { if (aberta() && e.target.closest('.sidebar-nav')) setTimeout(window.toggleSidebar, 0); });
    doc.addEventListener('keydown', (e) => { if (e.key === 'Escape') fechar(); });
    doc.addEventListener('click', (e) => { if (aberta() && !menu.contains(e.target)) fechar(); });
}
