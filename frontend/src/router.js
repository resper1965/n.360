import { S } from './state.js';
import { renderCarregando, falhaDeCarga } from './ui.js';
import { produtoAtual, TELAS_DO_HUB, moduloPara, enderecoNoModulo, aliasDaTela, irPara, semAcesso, abrirGrupo, limparFichaDoEndereco, FICHAS_NO_ENDERECO, atualizarSeletorDeModulo, projetoPendente } from './produto.js';

/** Telas da área comercial: somem com o interruptor desligado (o servidor responde 404 às rotas delas). */
export const TELAS_COMERCIAIS = ['comercial', 'leads', 'assessments', 'assessment-detail', 'proposals', 'catalogo', 'config-comercial', 'settings'];

export     function navigate(view, data) {
        // Tela que saiu do menu (Monitor): o endereço antigo vai à tela que a substitui (produto.js, ALIAS_DE_TELA).
        const alias = aliasDaTela(view);
        let targetView = alias ? alias.tela : view;
        // A entrevista em passos saiu (spec 2026-10-16, PR3): o endereço dela cai na ficha em abas, no modo guiado. Sem registro
        // gravado (Nova atividade ainda não criou a atividade), volta à lista do RoPA.
        if (view === 'ropa-entrevista') {
            const e = S.ropaEntrevista || {};
            S.ropaEntrevista = null;
            if (!e.projectId || !e.recordId) return navigate('ropa');
            S.atividade = { projectId: e.projectId, ropaId: e.recordId };
            const u = new URL(window.location.href);
            u.searchParams.delete('aba');
            u.searchParams.set('modo', 'guiado');
            window.history.replaceState(null, '', u);
            return navigate('ropa-atividade');
        }
        // O filtro do painel (filtro-painel.js) vale só para a navegação que o trouxe: qualquer outra o apaga.
        S.filtroPainel = (data && data.filtroPainel) || null;
        const isClient = S.user && (S.user.role === 'org_admin' || S.user.role === 'org_user' || S.user.role === 'client');
        // O cliente não vê a lista de projetos (só tem o dele): vai à Jornada. O Painel ele vê, na visão de cliente.
        if (isClient && view === 'projects') {
            targetView = 'project-detail';
        }
        // O comercial não alcança projeto: a entrada dele no n.iso é a tela Comercial, não o painel do projeto.
        if (S.user && S.user.role === 'comercial' && view === 'dashboard') targetView = 'comercial';
        // Área comercial desligada (COMERCIAL_ATIVO) ou organização direta (sem área comercial; o servidor recusa): tela comercial
        // pedida por link, aviso ou atalho antigo cai no painel.
        if (TELAS_COMERCIAIS.includes(targetView) && (!(typeof window.comercialAtivo === 'function' && window.comercialAtivo()) || S.user?.org_tipo === 'direta')) targetView = 'dashboard';
        const produto = produtoAtual();
        // O n.360 é o hub: tela de módulo leva ao módulo, na própria tela (`?tela=`, lido no boot dele); a dos dois módulos vai a um
        // que o projeto tem. Sem módulo para ela, fica no início do portal. Nada de tela de módulo desenhada dentro do portal.
        if (produto === 'n360' && !TELAS_DO_HUB.includes(targetView)) {
            const proj = (data && (data.activeProject || data.currentProject)) || S.activeProject;
            if (data && data.bancadaAlvo) S.bancadaAlvo = data.bancadaAlvo; // o endereço no módulo leva o passo da Bancada
            const modulo = moduloPara(targetView, proj);
            if (modulo) { irPara(enderecoNoModulo(modulo, alias ? view : targetView, proj)); return; }
            targetView = 'inicio';
        }
        // Fornecedores é a tela ISO (KYV, Trust Score); no n.privacy o cadastro deles é Terceiros.
        if (produto === 'privacy' && targetView === 'vendors') targetView = 'terceiros';
        
        // A ficha do fornecedor vive no endereço; qualquer outra tela a tira de lá.
        if (!FICHAS_NO_ENDERECO.includes(targetView)) limparFichaDoEndereco();
        // A Jornada tem duas abas (views/jornada.js): o endereço antigo da Prontidão abre a dela; qualquer outra ida, o plano de trabalho.
        if (targetView === 'project-detail') S.jornadaAba = (data && data.jornadaAba) || (alias && alias.jornadaAba) || 'trabalho';
        S.view = targetView;
        if (data) Object.assign(S, data);
        atualizarSeletorDeModulo(); // na barra lateral, em toda tela de módulo
        
        // Update active states in sidebar. aria-current expõe a página atual a
        // leitores de tela — antes o estado ativo era só cor (invisível para AT).
        document.querySelectorAll('.sidebar-nav').forEach(el => {
            el.classList.remove('active');
            el.removeAttribute('aria-current');
        });
        // No n.iso a tela titular é só Incidentes (nav-titular fica oculto): destaca o item que levou até ela.
        // Nos módulos, Projetos é do n.360 (fora do menu): a lista, aberta pelo Voltar da Jornada, destaca a Jornada.
        // No n.privacy as abas de incidentes e de consentimentos têm item próprio.
        const navId = targetView === 'titular' && produto === 'iso' ? 'nav-incidentes'
            : targetView === 'titular' && produto === 'privacy' ? ({ incidentes: 'nav-incidentes-privacy', consentimentos: 'nav-consentimentos' }[S.titularAba] || 'nav-titular')
            : targetView === 'projects' && produto !== 'n360' ? 'nav-project'
            : targetView === 'management-review' ? 'nav-mgmt'
            : targetView === 'terceiro' ? 'nav-terceiros'
            : targetView === 'ripd-ficha' ? 'nav-dpia'
            : targetView === 'lia-ficha' ? 'nav-lia'
            : targetView === 'incidente-ficha' ? (produto === 'iso' ? 'nav-incidentes' : 'nav-incidentes-privacy')
            // O id inteiro vence o prefixo: 'audit-trail' é nav-audit-trail (nav-audit não existe).
            : document.getElementById(`nav-${targetView}`) ? `nav-${targetView}` : `nav-${targetView.split('-')[0]}`;
        const el = document.getElementById(navId);
        if (el) {
            el.classList.add('active');
            el.setAttribute('aria-current', 'page');
            // O grupo do item ativo abre sozinho: sem isto a página atual ficava dentro de um grupo recolhido.
            abrirGrupo(el.closest('.sidebar-group'));
            el.scrollIntoView?.({ block: 'nearest' }); // a lista do menu rola: o ativo não pode ficar fora da vista
        }

        render();
    }

    // Desenha a tela atual. Aqui, e só aqui, vivem os estados que toda tela tem: ao TROCAR de tela o conteúdo antigo dá lugar a um
    // skeleton (a view que espera a API não fica com a tela anterior nem em branco) e a exceção que a view deixou escapar vira o
    // erro com "Tentar de novo". Refazer a mesma tela (depois de salvar) não apaga nada: sem piscar, sem perder rolagem nem foco.
    let telaDesenhada = null;
    let desenho = 0;
    export function render() {
        const c = document.getElementById('content');
        const h = document.getElementById('header-title');
        const a = document.getElementById('header-actions');
        const minha = ++desenho;
        const retomada = !!c?.querySelector(':scope > .error-state');
        if (S.view !== telaDesenhada || retomada) {
            telaDesenhada = S.view;
            if (c) { c.innerHTML = renderCarregando(); if (retomada) { c.tabIndex = -1; c.focus({ preventScroll: true }); } } // o botão saiu do DOM: o foco não cai no body
        }
        const falhou = (e) => { if (minha === desenho && c) falhaDeCarga(c, a, 'Não foi possível carregar esta tela.', e); };
        let pronto; // quem refaz a tela e precisa devolver o foco espera por ele (filtro de Desvios)
        try {
            const r = desenharTela(c, h, a);
            if (r === SEM_VIEW) falhou(new Error(`sem view para a tela ${S.view}`)); // nome sem view: erro com saída, nunca skeleton nem tela em branco
            else pronto = Promise.resolve(r).catch(falhou);
        } catch (e) { falhou(e); }
        updateActiveProjectWidget();
        updateHeaderUser();
        return pronto;
    }

    const SEM_VIEW = Symbol('sem-view');

    function desenharTela(c, h, a) {
        // Sem projeto escolhido a tela não lê nem grava em outro: pergunta qual (E-3; antes caía em `S.projects[0]`).
        if (projetoPendente()) { h.textContent = 'Escolha um projeto'; a.innerHTML = ''; c.innerHTML = window.renderSemProjeto('Você tem vários projetos. Escolha qual abrir para continuar.'); return; }

        // Entradas: o painel (views/painel.js) no n.360 (inicio), no n.iso (dashboard) e no n.privacy (encarregado).
        if (S.view === 'inicio') return renderInicio(c, h, a);
        else if (S.view === 'dashboard') return renderDashboard(c, h, a);
        else if (S.view === 'comercial') return renderComercial(c, h, a);
        else if (S.view === 'leads') return renderLeads(c, h, a);
        else if (S.view === 'assessments') return renderAssessments(c, h, a);
        else if (S.view === 'proposals') return renderPropostas(c, h, a);  // o fluxo antigo (renderProposals) saiu na fatia 4
        else if (S.view === 'projects') return renderProjects(c, h, a);
        else if (S.view === 'assets') return renderAssets(c, h, a);
        else if (S.view === 'metrics') return renderMetrics(c, h, a);
        else if (S.view === 'audit-trail') return renderAuditTrail(c, h, a);
        else if (S.view === 'acknowledgments') return renderAcknowledgments(c, h, a);
        else if (S.view === 'risks') return renderRisks(c, h, a);
        else if (S.view === 'vendors') return renderVendors(c, h, a);
        else if (S.view === 'partes') return renderPartes(c, h, a);
        else if (S.view === 'areas') return renderAreas(c, h, a);
        else if (S.view === 'sistemas') return renderSistemas(c, h, a);
        else if (S.view === 'documentos') return renderDocumentos(c, h, a);
        else if (S.view === 'politica') return renderPolitica(c, h, a);
        else if (S.view === 'organizar-politicas') return renderOrganizarPoliticas(c, h, a);
        else if (S.view === 'documentos-arquivo') return renderDocumentosArquivo(c, h, a);
        else if (S.view === 'requisitos') return renderRequisitos(c, h, a);
        else if (S.view === 'referencia-juridica') return renderReferenciaJuridica(c, h, a);
        else if (S.view === 'terceiros') return renderTerceiros(c, h, a);
        else if (S.view === 'terceiro') return renderTerceiro(c, h, a);
        else if (S.view === 'avaliacoes-terceiros') return renderAvaliacoesTerceiros(c, h, a);
        else if (S.view === 'questionarios-fornecedor') return window.renderQuestionariosFornecedor(c, h, a);
        else if (S.view === 'modelos-fornecedor') return window.renderModelosFornecedor(c, h, a);
        else if (S.view === 'titulares') return renderTitulares(c, h, a);
        else if (S.view === 'dados-titular') return renderDadosTitular(c, h, a);
        else if (S.view === 'parceiros') return renderParceiros(c, h, a);
        else if (S.view === 'empresas') return renderEmpresas(c, h, a);
        else if (S.view === 'mapa-de-risco') return renderMapaDeRisco(c, h, a);
        else if (S.view === 'gaps') return renderGaps(c, h, a);
        else if (S.view === 'lia') return renderLia(c, h, a);
        else if (S.view === 'ot') return renderOt(c, h, a);
        else if (S.view === 'titular') return renderTitular(c, h, a);
        else if (S.view === 'encarregado') return renderEncarregado(c, h, a);
        else if (S.view === 'importacao') return renderImportacao(c, h, a);
        else if (S.view === 'training') return renderTraining(c, h, a);
        else if (S.view === 'ropa') return renderROPA(c, h, a);
        else if (S.view === 'ropa-atividade') return renderAtividade(c, h, a);
        else if (S.view === 'dpia') return renderDPIA(c, h, a);
        else if (S.view === 'ripd-ficha') return renderRipdFicha(c, h, a);
        else if (S.view === 'lia-ficha') return renderLiaFicha(c, h, a);
        else if (S.view === 'incidente-ficha') return window.renderIncidenteFicha(c, h, a);
        else if (S.view === 'audits') return renderAudits(c, h, a);
        else if (S.view === 'capa') return renderCAPA(c, h, a);
        else if (S.view === 'evidence') return renderEvidence(c, h, a);
        else if (S.view === 'controls') return renderControls(c, h, a);
        else if (S.view === 'governance') return renderGovernance(c, h, a);
        else if (S.view === 'ai-chat') return renderAIChat(c, h, a);
        else if (S.view === 'settings') return renderSettings(c, h, a);
        else if (S.view === 'sem-acesso-produto') return semAcesso(c);
        else if (S.view === 'meus-pedidos') return renderMeusPedidos(c, h, a);
        else if (S.view === 'users') return renderUsers(c, h, a);
        else if (S.view === 'api-keys') return renderApiKeys(c, h, a);
        else if (S.view === 'conectar-agente') return renderConectarAgente(c, h, a);
        else if (S.view === 'seguranca-projeto') return renderSegurancaProjeto(c, h, a);
        else if (S.view === 'catalogo') return renderCatalogo(c, h, a);
        else if (S.view === 'config-comercial' || S.view === 'identidade-org') return renderConfigComercial(c, h, a);
        else if (S.view === 'organizacoes') return renderOrganizacoes(c, h, a);
        else if (S.view === 'assessment-detail') return renderAssessmentDetail(c, h, a);
        else if (S.view === 'project-detail') return renderProjectDetail(c, h, a);
        else if (S.view === 'soa') return renderSoA(c, h, a);
        else if (S.view === 'stakeholders') return renderStakeholders(c, h, a);
        else if (S.view === 'context') return renderContext(c, h, a);
        else if (S.view === 'audit-execution') return renderAuditExecution(c, h, a);
        else if (S.view === 'management-review') return renderManagementReview(c, h, a);
        return SEM_VIEW;
    }

window.navigate = navigate;
window.render = render;
