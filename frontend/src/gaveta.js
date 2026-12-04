// Menu como gaveta modal no celular (até 640px, NESS Design System 2.5): não há trilha. O botão "Abrir menu" do cabeçalho abre a
// navegação por cima do conteúdo; scrim, foco preso, Esc, clique fora e escolha de item fecham e devolvem o foco ao botão.
// O CSS cobre o layout; aqui ficam o estado inicial, o scrim, o inert e o foco. A saída animada (150 ms) é só CSS e só com ponteiro; pelo teclado a gaveta abre e fecha sem animação.
const FOCAVEL = 'a[href], button:not([disabled]), select:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';
// Fora da vista = não recebe foco: grupo de menu recolhido, hidden ou display:none inline (itens que o papel não usa).
const visivel = (el) => !el.closest('[hidden], [style*="display:none"], [style*="display: none"]') && el.closest('.sidebar-group')?.classList.contains('expanded') !== false;

export function iniciarGaveta(doc = document, mq = window.matchMedia('(max-width: 640px)')) {
    const menu = doc.getElementById('sidebar');
    if (!menu) return;
    const botao = () => doc.getElementById('abrir-menu') || doc.getElementById('toggle-sidebar');
    const aberta = () => mq.matches && !menu.classList.contains('collapsed');
    // O foco volta ao botão em `sincronizar`, depois de o inert sair do conteúdo: focar um elemento ainda inert deixa o foco no body.
    const fechar = () => { if (aberta()) window.toggleSidebar(); };
    // Aberta, a gaveta escurece o resto (scrim) e tira o conteúdo do alcance do teclado e do leitor de tela (inert).
    const principal = doc.querySelector('.main');
    const scrim = doc.createElement('div');
    scrim.className = 'gaveta-scrim';
    scrim.hidden = true;
    menu.after(scrim);
    const sincronizar = () => {
        const a = aberta();
        const veio = principal?.hasAttribute('inert');
        const dentro = menu.contains(doc.activeElement) || doc.activeElement === doc.body; // antes do inert: ele tira o foco de dentro
        scrim.hidden = !a;
        principal?.toggleAttribute('inert', a);
        // Fechada no celular a gaveta sai do Tab e do leitor de tela: visibility só some depois da saída de 150 ms e o foco entrava.
        menu.toggleAttribute('inert', mq.matches && !a);
        doc.getElementById('abrir-menu')?.setAttribute('aria-expanded', String(a));
        // o rótulo do botão « é "Fechar menu" na gaveta; no desktop volta ao de recolher/expandir
        doc.getElementById('toggle-sidebar')?.setAttribute('aria-label', mq.matches ? 'Fechar menu' : `${menu.classList.contains('collapsed') ? 'Expandir' : 'Recolher'} navegação`);
        if (a) {
            doc.getElementById('notif-dropdown')?.classList.remove('open'); doc.getElementById('notif-badge')?.setAttribute('aria-expanded', 'false'); // o painel de avisos (z-index 500) ficaria por cima da gaveta
            if (!menu.contains(doc.activeElement)) menu.querySelector(FOCAVEL)?.focus();
        } else if (veio && dentro) botao()?.focus();
    };
    const fim = new AbortController(); // devolvido a quem chama: desfaz os ouvintes (testes recriam o documento)
    const { signal } = fim;
    const obs = new MutationObserver(sincronizar);
    obs.observe(menu, { attributes: true, attributeFilter: ['class'] });
    signal.addEventListener('abort', () => obs.disconnect());
    // Girar o tablet (>640 -> <=640) com o menu expandido: a gaveta não pode abrir sozinha.
    mq.addEventListener?.('change', () => { if (mq.matches && !menu.classList.contains('collapsed')) window.toggleSidebar(); sincronizar(); }, { signal });
    if (mq.matches) window.toggleSidebar();
    sincronizar(); // já recolhida ao iniciar: sem mutação de classe, o inert não viria
    // Item desabilitado não navega: o clique abre o seletor de projeto, e a gaveta fica aberta para ele.
    menu.addEventListener('click', (e) => { if (aberta() && e.target.closest('.sidebar-nav:not([aria-disabled="true"])')) setTimeout(fechar, 0); }, { signal });
    doc.addEventListener('keydown', (e) => {
        // com modal ou pergunta de descarte aberto (menu de conta), o Esc e o Tab são deles
        // idem a entrada/reautenticação (#login-overlay visível): o Tab e o Esc são dela, a barra está inert
        const entrada = doc.getElementById('login-overlay');
        if (!aberta() || e.defaultPrevented || doc.querySelector('.modal-overlay.open, .confirmar') || (entrada && !entrada.classList.contains('hidden'))) return;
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
    // "Selecionar projeto" abre a gaveta com o mesmo clique que sobe até aqui: não é clique fora.
    doc.addEventListener('click', (e) => { if (aberta() && !menu.contains(e.target) && !e.target.closest('#abrir-menu, [data-action="openActiveProjectModal"]')) fechar(); }, { signal });
    return () => fim.abort();
}
