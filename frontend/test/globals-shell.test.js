// Shell: seletor de tenant (uma linha) e menu de conta (que substituiu o botão
// de logout solto). São as duas peças da casca com lógica de verdade — o resto
// da etapa é CSS. Mesmo preâmbulo de globals-ui.test.js: o módulo roda
// `initApp()` no import, então o overlay tem de existir antes.
import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';

vi.mock('../src/api.js', () => ({ api: vi.fn(async () => ([])), API_BASE: 'http://api.test' }));

import { S } from '../src/state.js';

beforeAll(async () => {
  vi.stubGlobal('MutationObserver', class { observe() {} disconnect() {} takeRecords() { return []; } });
  document.body.innerHTML = '<div id="login-overlay" class="hidden"></div>';
  await import('../src/globals.js');
});

function montaShell() {
  document.body.innerHTML = `
    <div id="login-overlay" class="hidden"></div>
    <nav class="sidebar" id="sidebar">
      <div class="sidebar-logo">
        <button id="toggle-sidebar" aria-expanded="true" title="Recolher"><span id="toggle-sidebar-svg">&#171;</span></button>
      </div>
      <div id="sidebar-project-selector-container">
        <select id="sidebar-project-select"></select>
        <div class="tenant-face">
          <span id="tenant-initials">-</span>
          <span id="tenant-name"></span>
          <span id="tenant-norm"></span>
        </div>
      </div>
      <div class="sidebar-bottom">
        <button id="sidebar-user-card" aria-expanded="false"></button>
        <div class="account-menu" id="account-menu" hidden></div>
      </div>
    </nav>`;
}

beforeEach(() => {
  montaShell();
  S.user = { name: 'Ana Prado', email: 'ana@acme.com.br', role: 'consultor' };
  S.projects = [
    { id: 'p1', project_name: 'Acme', standard: 'ISO 27001:2022' },
    { id: 'p2', client_name: 'Alup', standard: 'ISO 27701' },
  ];
  S.activeProject = S.projects[0];
});

describe('seletor de tenant', () => {
  it('mostra nome, norma e iniciais numa linha só (no n.iso)', () => {
    history.replaceState(null, '', '/iso');
    try {
      window.updateSidebarProjectSelector();
      expect(document.getElementById('tenant-name').textContent).toBe('Acme');
      expect(document.getElementById('tenant-norm').textContent).toBe('ISO 27001:2022');
      expect(document.getElementById('tenant-initials').textContent).toBe('AC');
    } finally { history.replaceState(null, '', '/'); }
  });

  it('no início do n.360 mostra os módulos do projeto no lugar da norma', () => {
    S.activeProject = { id: 'p1', project_name: 'Acme', standard: 'ISO 27001:2022', modulos: ['iso', 'privacy'] };
    window.updateSidebarProjectSelector();
    expect(document.getElementById('tenant-norm').textContent).toBe('n.iso · n.privacy');
  });

  it('não imprime fase, prazo nem percentual — esse contexto é da Jornada', () => {
    S.activeProject = { id: 'p1', project_name: 'Acme', standard: 'ISO 27001:2022', phase: 14, progress: 62 };
    window.updateSidebarProjectSelector();
    const texto = document.querySelector('.tenant-face').textContent;
    expect(texto).not.toMatch(/14|62|%|Fase/);
  });

  it('o nome inteiro fica acessível: title da face e rótulo do select (o corte é só visual)', () => {
    S.activeProject = { id: 'p1', project_name: 'Programa ISO 27001 e LGPD 2026 da Metalúrgica Exemplo' };
    window.updateSidebarProjectSelector();
    const nome = 'Programa ISO 27001 e LGPD 2026 da Metalúrgica Exemplo';
    expect(document.querySelector('.tenant-face').getAttribute('title')).toBe(nome);
    expect(document.getElementById('sidebar-project-select').getAttribute('aria-label')).toBe(`Projeto ativo: ${nome}. Trocar de projeto`);
  });

  it('sem projeto ativo: "Nenhum projeto escolhido", e o último usado (lembrado, não aplicado) vem primeiro na lista', () => {
    S.activeProject = null;
    localStorage.setItem('niso_activeProject', JSON.stringify({ id: 'p2' }));
    try {
      window.updateSidebarProjectSelector();
      expect(document.getElementById('tenant-name').textContent).toBe('Nenhum projeto escolhido');
      expect(document.getElementById('tenant-norm').textContent).toBe('');
      expect(document.getElementById('sidebar-project-select').getAttribute('aria-label')).toBe('Nenhum projeto escolhido. Escolher o projeto');
      expect([...document.querySelectorAll('#sidebar-project-select option')].map((o) => o.value)).toEqual(['', 'p2', 'p1']);
      expect(document.getElementById('sidebar-project-select').value).toBe('');
      expect(S.activeProject).toBeNull();
    } finally { localStorage.removeItem('niso_activeProject'); }
  });

  it('id com aspas e "&" no seletor: o value escapado devolve o id original (o data-arg-val lê el.value)', () => {
    const id = 'p"x&amp;y<z';
    S.projects = [{ id, project_name: 'Esquisito' }, { id: 'p2', client_name: 'Alup' }];
    S.activeProject = S.projects[0];
    window.updateSidebarProjectSelector();
    const sel = document.getElementById('sidebar-project-select');
    expect([...sel.options].map((o) => o.value)).toEqual(['', id, 'p2']);
    expect(sel.value).toBe(id);
  });

  it('com projeto ativo, a ordem é a da lista', () => {
    localStorage.setItem('niso_activeProject', JSON.stringify({ id: 'p2' }));
    try {
      window.updateSidebarProjectSelector();
      expect([...document.querySelectorAll('#sidebar-project-select option')].map((o) => o.value)).toEqual(['', 'p1', 'p2']);
    } finally { localStorage.removeItem('niso_activeProject'); }
  });
});

describe('"Selecionar projeto" do vazio', () => {
  it('sem projeto ativo, leva ao seletor da barra lateral (o lugar canônico), em vez de um aviso', async () => {
    S.activeProject = null;
    document.getElementById('sidebar').classList.add('collapsed');
    window.openActiveProjectModal();
    expect(document.getElementById('sidebar').classList.contains('collapsed')).toBe(false);
    await new Promise((r) => setTimeout(r, 0)); // o foco vem depois do clique (a gaveta do celular ainda está inert nele)
    expect(document.activeElement).toBe(document.getElementById('sidebar-project-select'));
  });
});

describe('menu de conta', () => {
  it('abre pelo card, marca aria-expanded e lista identidade e encerrar sessão', () => {
    window.toggleAccountMenu();
    const box = document.getElementById('account-menu');
    expect(box.hidden).toBe(false);
    expect(document.getElementById('sidebar-user-card').getAttribute('aria-expanded')).toBe('true');
    expect(box.textContent).toContain('ana@acme.com.br');
    expect(box.textContent).toContain('Minha conta e MFA');
    expect(box.textContent).toContain('Encerrar sessão');
  });

  it('não repete o projeto: a troca mora só no seletor da barra lateral (sem "Tenant")', () => {
    window.toggleAccountMenu();
    const box = document.getElementById('account-menu');
    expect(box.textContent).not.toMatch(/tenant/i);
    expect(box.textContent).not.toContain('Alup');
    expect(box.querySelector('[role="menuitemradio"]')).toBeNull();
  });

  it('oferece "Trocar senha", que abre o modal de troca (F7)', () => {
    window.toggleAccountMenu();
    const item = [...document.querySelectorAll('#account-menu .account-item')].find((b) => b.textContent.includes('Trocar senha'));
    expect(item, 'o menu não tem "Trocar senha"').toBeTruthy();
    expect(item.getAttribute('data-action')).toBe('accountMenuAction');
    expect(JSON.parse(item.getAttribute('data-args'))).toEqual(['openChangePasswordModal']);
  });

  it('não oferece "Tema": não existe tema claro para trocar', () => {
    window.toggleAccountMenu();
    expect(document.getElementById('account-menu').textContent).not.toContain('Tema');
  });

  it('fecha com Esc', () => {
    window.toggleAccountMenu();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(document.getElementById('account-menu').hidden).toBe(true);
    expect(document.getElementById('sidebar-user-card').getAttribute('aria-expanded')).toBe('false');
  });

  it('fecha com clique fora, mas não com clique dentro', () => {
    window.toggleAccountMenu();
    document.getElementById('account-menu').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(document.getElementById('account-menu').hidden).toBe(false);
    document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(document.getElementById('account-menu').hidden).toBe(true);
  });

  it('recolhida, expande a sidebar antes de abrir — o popover não cabe na trilha', () => {
    document.getElementById('sidebar').classList.add('collapsed');
    window.toggleAccountMenu();
    expect(document.getElementById('sidebar').classList.contains('collapsed')).toBe(false);
    expect(document.getElementById('account-menu').hidden).toBe(false);
  });
});

describe('toggleSidebar', () => {
  it('alterna a classe, o glifo e o estado anunciado; fecha o menu ao recolher', () => {
    window.toggleAccountMenu();
    window.toggleSidebar();
    const sb = document.getElementById('sidebar');
    expect(sb.classList.contains('collapsed')).toBe(true);
    expect(document.getElementById('toggle-sidebar-svg').textContent).toBe('»');
    expect(document.getElementById('toggle-sidebar').getAttribute('aria-expanded')).toBe('false');
    expect(document.getElementById('account-menu').hidden).toBe(true);

    window.toggleSidebar();
    expect(sb.classList.contains('collapsed')).toBe(false);
    expect(document.getElementById('toggle-sidebar-svg').textContent).toBe('«');
  });
});

describe('notificação de proposta (fatia 4)', () => {
  it('link /propostas/:id abre a tela de Propostas na ficha da proposta', async () => {
    const { api } = await import('../src/api.js');
    await import('../src/views/propostas.js');
    document.body.innerHTML += '<div id="notif-dropdown"></div><h1 id="header-title"></h1><div id="header-actions"></div><div id="content"></div>';
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('<html></html>', { headers: { 'content-type': 'text/html' } }));
    api.mockImplementation(async (m, p) => (p === '/api/v1/propostas/p1'
      ? { id: 'p1', numero: 'N-1', revisao: 1, status: 'visualizada', cliente: 'Acme', itens: [] }
      : []));
    S.notifications = [{ id: 'n1', read: 0, title: 'Proposta visualizada: Acme', link: '/propostas/p1', action_type: 'proposta_visualizada', target_id: 'p1' }];
    S.user = { ...S.user, comercial_ativo: true };
    // Propostas é tela do n.iso: no n.360 o aviso levaria ao módulo (test/casca-router.test.js).
    history.replaceState(null, '', '/iso');
    try {
      await window.handleNotificationClick('n1');
      await vi.waitFor(() => expect(api).toHaveBeenCalledWith('GET', '/api/v1/propostas/p1'));
      expect(S.view).toBe('proposals');
      await vi.waitFor(() => expect(document.querySelector('[data-action="__prpEnviar"]')).toBeTruthy());
    } finally { history.replaceState(null, '', '/'); }
  });
  // Área comercial desligada: o aviso antigo não abre tela comercial (o servidor daria 404); cai no painel.
  it('área comercial desligada: o aviso da proposta leva ao painel', async () => {
    document.body.innerHTML += '<div id="notif-dropdown"></div><h1 id="header-title"></h1><div id="header-actions"></div><div id="content"></div>';
    S.notifications = [{ id: 'n2', read: 0, title: 'Proposta visualizada: Acme', link: '/propostas/p1', action_type: 'proposta_visualizada', target_id: 'p1' }];
    S.user = { ...S.user, comercial_ativo: false };
    history.replaceState(null, '', '/iso');
    const antes = window.renderDashboard;
    window.renderDashboard = vi.fn();
    try {
      await window.handleNotificationClick('n2');
      expect(S.view).toBe('dashboard');
      expect(window.renderDashboard).toHaveBeenCalled();
    } finally { window.renderDashboard = antes; history.replaceState(null, '', '/'); }
  });
});

describe('notificação de prazo (avisos de prazo)', () => {
  it.each([
    ['/projects/p9/capa', 'capa', 'renderCAPA'],
    ['/projects/p9/audits', 'audits', 'renderAudits'],
    ['/projects/p9/certification', 'project-detail', 'renderProjectDetail'],
    ['/projects/p9/policies', 'documentos', 'renderDocumentos'],
  ])('%s abre %s no projeto do aviso, não no projeto ativo', async (link, view, tela) => {
    const { api } = await import('../src/api.js');
    api.mockImplementation(async () => []);
    document.body.innerHTML += '<div id="notif-dropdown"></div><h1 id="header-title"></h1><div id="header-actions"></div><div id="content"></div>';
    const desenhar = vi.fn();
    globalThis[tela] = desenhar;
    S.projects = [{ id: 'p1', client_name: 'Outro' }, { id: 'p9', client_name: 'Acme' }];
    S.activeProject = S.projects[0];
    S.currentProject = S.projects[0];
    S.notifications = [{ id: 'n9', read: 0, type: 'prazo_capa', title: 'CAPA vence hoje', link }];
    history.replaceState(null, '', '/iso'); // telas do n.iso: dentro do módulo navegam local
    try {
      await window.handleNotificationClick('n9');
      expect(S.view).toBe(view);
      if (link.endsWith('/certification')) expect(S.jornadaAba).toBe('prontidao');
      expect(S.activeProject.id).toBe('p9');
      expect(S.currentProject.id).toBe('p9');
      expect(desenhar).toHaveBeenCalled();
    } finally {
      delete globalThis[tela];
      history.replaceState(null, '', '/');
    }
  });
});
