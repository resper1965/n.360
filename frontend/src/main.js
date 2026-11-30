import './style.css';
import { S } from './state.js';
import { api } from './api.js';
import './ui.js';
import { navigate } from './router.js';
import { initDelegation } from './delegation.js';
import { aplicarCasca } from './produto.js';
import './data/assessment.js';

import './views/commercial.js';
import './views/project.js';
import './views/bancada.js';
import './views/empresa.js';
import './views/grc.js';
import './views/partes.js';
import './views/areas.js';
import './views/documentos-arquivo.js';
import './views/sistemas.js';
import './views/padronizar-nomes.js';
import './views/documentos.js';
import './views/politica.js';
import './views/organizar-politicas.js';
import './views/requisitos.js';
import './views/referencia-juridica.js';
import './views/terceiros.js';
import './views/ripd-ficha.js';
import './views/lia-ficha.js';
import './views/avaliacoes-terceiros.js';
import './views/questionarios-fornecedor.js';
import './views/modelos-fornecedor.js';
import './views/catalogos.js';
import './views/parceiros.js';
import './views/mapa-de-risco.js';
import './views/gaps.js';
import './views/lia.js';
import './views/titular.js';
import './views/encarregado.js';
import './views/importacao.js';
import './views/ponto-de-partida.js';
import './views/painel.js';
import './views/tratamento-ligacoes.js';
import './views/compliance.js';
import './views/monitor.js';
import './views/prontidao.js';
import './views/jornada.js';

// View Modules
import './views/dashboard.js';
import './views/admin.js';
import './views/conectar-agente.js';
import './views/seguranca-projeto.js';
import './views/catalogo.js';
import './views/config-comercial.js';
import './views/organizacoes.js';
import './views/propostas.js';
import './views/trocar-senha.js';
import './views/meus-pedidos.js';
import './views/aprovacao-lote.js';
import './views/ai.js';
import './views/privacy.js';
import './views/ot.js';
import './views/security.js';

// The rest of the app code will be migrated in subsequent phases
// For now, import remaining inline code below
console.log('[nISO] Modules loaded:', { S, api, navigate });
import './globals.js';

// S2: delegação de eventos (substitui onclick inline, view a view). Um listener
// no document cobre todo conteúdo renderizado.
initDelegation();

// n.360, n.iso, n.privacy ou n.ot, pelo caminho: marca, título e menu antes do primeiro desenho.
aplicarCasca();

// Celular: o menu nasce recolhido (a gaveta abre pelo botão do cabeçalho do menu) e fecha sozinho depois de escolher um item.
const celular = window.matchMedia('(max-width: 640px)');
const menu = document.getElementById('sidebar');
if (menu && celular.matches) window.toggleSidebar();
menu?.addEventListener('click', (e) => { if (celular.matches && !menu.classList.contains('collapsed') && e.target.closest('.sidebar-nav')) setTimeout(window.toggleSidebar, 0); });
