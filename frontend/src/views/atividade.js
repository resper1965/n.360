import { S } from '../state.js';
import { escapeHTML, renderEmptyState, renderMaisAcoes, falhaDeCarga } from '../ui.js';
import { navigate } from '../router.js';
import { ABAS } from '../atividade/contrato.js';
import { carregarFicha, carregarRegistro, abaDoEndereco, gravarAbaNoEndereco, podeEscrever, esvaziarTudo, limparAutosaves } from '../atividade/estado.js';
import { desenharAbas, abaParaTecla, desenharProgresso } from '../atividade/abas.js';
import { desenharCabecalho, montarCabecalho } from '../atividade/cabecalho.js';
import { itensDoMenu } from '../atividade/acoes.js';
import { modoDoEndereco, gravarModoNoEndereco, painelGuiado, focarCampo, perguntaAtual } from '../atividade/guiado.js';
import { montar as montarEscopo } from '../atividade/aba-escopo.js';
import { montar as montarTratamento } from '../atividade/aba-tratamento.js';
import { montar as montarAgentes } from '../atividade/aba-agentes.js';
import { montar as montarMedidas } from '../atividade/aba-medidas.js';
import { montar as montarLogs } from '../atividade/aba-logs.js';

// A atividade de tratamento como FICHA EM ABAS (n.privacy, spec 2026-10-16): cabeçalho, nove abas livres e o menu "Ações". Sem
// assistente e sem botão "Salvar" global: cada aba grava sozinha ou ao confirmar o próprio modal. Toda regra é do servidor
// (`GET .../ficha`); a casca só mostra. Um módulo por aba em `frontend/src/atividade/`.

// As abas com modal (pacote D) entram sozinhas quando o arquivo existe: sem importação fixa, a casca não depende da ordem dos merges.
const DO_PACOTE_D = import.meta.glob('../atividade/aba-{base,gaps,impacto,riscos}.js', { eager: true });
const externa = (arq) => { const m = DO_PACOTE_D[`../atividade/${arq}.js`]; return m && m.montar; };
const montadores = () => ({
    escopo: montarEscopo, tratamento: montarTratamento, agentes: montarAgentes, medidas: montarMedidas, logs: montarLogs,
    base_juridica: externa('aba-base'), gaps: externa('aba-gaps'), impacto: externa('aba-impacto'), riscos: externa('aba-riscos'),
});

const voltar = '<button type="button" class="btn" data-action="atVoltar">Voltar aos tratamentos</button>';
let sequencia = 0;
let ultimo = null;
// O que a aba montada devolveu ({ esvaziar }): a casca o chama antes de trocar de aba, além dos autosaves registrados.
let abaMontada = null;

export async function renderAtividade(c, h, a) {
    ultimo = { c, h, a };
    // O link da atividade (`?tela=ropa-atividade&ropa=<id>`) abre a ficha mesmo sem ter passado pela lista.
    const doLink = new URLSearchParams(window.location.search).get('ropa');
    const projeto = S.activeProject || (S.projects || [])[0];
    if (!S.atividade && doLink && projeto) S.atividade = { projectId: projeto.id, ropaId: doLink };
    const pedido = S.atividade;
    a.innerHTML = voltar;
    if (!pedido) {
        h.textContent = 'Atividade';
        c.innerHTML = renderEmptyState({ titulo: 'Nenhuma atividade aberta', texto: 'Abra uma atividade pela lista de tratamentos.',
            acao: '<button type="button" class="btn" data-action="atVoltar">Voltar aos tratamentos</button>' });
        return;
    }
    const { projectId: pid, ropaId: rid } = pedido;
    const u = new URL(window.location.href);
    if (u.searchParams.get('tela') !== 'ropa-atividade' || u.searchParams.get('ropa') !== rid) { u.searchParams.set('tela', 'ropa-atividade'); u.searchParams.set('ropa', rid); window.history.replaceState(null, '', u); }
    const minha = ++sequencia;
    const viva = () => minha === sequencia && S.view === 'ropa-atividade';
    await esvaziarAba();
    await esvaziarTudo();
    limparAutosaves();
    if (!c.querySelector('.at')) c.innerHTML = '<p class="at-nota" role="status">Carregando a atividade...</p>';
    let ficha; let registro;
    try { [ficha, registro] = await Promise.all([carregarFicha(pid, rid), carregarRegistro(pid, rid)]); }
    catch (e) {
        if (!viva()) return;
        if (e && e.status === 404) {
            h.textContent = 'Atividade';
            c.innerHTML = renderEmptyState({ titulo: 'Atividade não encontrada', texto: 'Ela pode ter sido excluída.', acao: '<button type="button" class="btn" data-action="atVoltar">Voltar aos tratamentos</button>' });
        } else falhaDeCarga(c, a, 'Não foi possível carregar a atividade.', e);
        return;
    }
    if (!viva()) return;
    // Modo guiado (PR3): o painel é uma segunda porta para as mesmas abas. A aba segue a próxima pergunta ao entrar e a cada
    // "Continuar" (`avancou`); entre um e outro, a pessoa navega pelas abas livremente.
    const guiado = modoDoEndereco() || pedido.modo === 'guiado';
    const avancou = !!pedido.avancou;
    pedido.avancou = false;
    pedido.ficha = ficha;
    if (guiado) {
        gravarModoNoEndereco(true);
        const atual = perguntaAtual(ficha, pedido.ropaId);
        if (atual && (avancou || !new URLSearchParams(window.location.search).has('aba'))) gravarAbaNoEndereco(atual.aba);
    }
    const aba = abaDoEndereco();
    const editavel = podeEscrever(ficha);
    const cancelada = ficha.situacao.codigo === 'cancelada';
    const rotulo = ABAS.find((x) => x.id === aba).rotulo;
    h.textContent = ficha.registro.nome;
    a.innerHTML = voltar + renderMaisAcoes(itensDoMenu(ficha), { rotulo: 'Ações', nome: ficha.registro.nome });
    c.innerHTML = `<div class="at">
        ${cancelada ? '<p class="at-faixa-cancelada" role="status">Atividade cancelada. Reative para editar.</p>' : ''}
        ${desenharCabecalho(ficha, editavel)}
        <div class="at-nav">${desenharProgresso(ficha)}${desenharAbas(ficha, aba)}</div>
        <div class="at-area${guiado ? ' at-area-guiada' : ''}">
            <div role="tabpanel" id="at-painel" aria-labelledby="at-aba-${aba}" tabindex="0"><h2 class="at-painel-titulo">${escapeHTML(rotulo)}</h2><div id="at-corpo"></div></div>
            ${guiado ? painelGuiado(ficha, rid) : ''}
        </div>
    </div>`;
    // A coluna do guiado gruda logo abaixo da faixa (progresso + abas), que também gruda; a altura dela muda se as abas quebram linha.
    const nav = c.querySelector('.at-nav');
    if (nav) c.querySelector('.at').style.setProperty('--at-nav-h', `${nav.offsetHeight}px`);
    const ctx = { projectId: pid, ropaId: rid, ficha, registro: registro || {}, editavel, recarregarFicha: repintar };
    montarCabecalho(c, ctx);
    const montar = montadores()[aba];
    const corpo = c.querySelector('#at-corpo');
    if (montar) abaMontada = (await montar(corpo, ctx)) || null;
    else corpo.innerHTML = renderEmptyState({ titulo: 'Esta aba ainda não está disponível', texto: 'Ela chega na próxima atualização. Os dados desta atividade não são afetados.' });
    if (guiado && avancou) focarCampo(corpo, perguntaAtual(ficha, rid), abaMontada);
}

const repintar = () => (ultimo ? renderAtividade(ultimo.c, ultimo.h, ultimo.a) : undefined);
window.atRepintar = repintar;

window.abrirAtividade = function (projectId, ropaId, aba) {
    if (typeof window.forceCloseModal === 'function') window.forceCloseModal();
    S.atividade = { projectId, ropaId };
    // Uma atividade nova abre no Escopo, não na aba em que a anterior ficou; as listas do n.privacy (Gaps, Riscos, LIA) pedem a aba delas.
    const u = new URL(window.location.href);
    if (ABAS.some((x) => x.id === aba)) { u.searchParams.set('aba', aba); window.history.replaceState(null, '', u); }
    else if (u.searchParams.has('aba')) { u.searchParams.delete('aba'); window.history.replaceState(null, '', u); }
    navigate('ropa-atividade');
};
window.atVoltar = function () { S.atividade = null; navigate('ropa'); };

// Aba: o id vem do `data-aba` do botão (a delegação chama a função com `this` = o botão). Antes de trocar, o que estiver pendente grava.
async function esvaziarAba() {
    const a = abaMontada;
    abaMontada = null;
    if (a && typeof a.esvaziar === 'function') await a.esvaziar();
}
async function irParaAba(id) {
    await esvaziarAba();
    await esvaziarTudo();
    gravarAbaNoEndereco(id);
    await repintar();
    const botao = document.getElementById(`at-aba-${id}`);
    if (botao) botao.focus();
}
window.atIrParaAba = function () { return irParaAba(this.dataset.aba); };
// Próxima pendência: a aba e, no Tratamento de Dados, a primeira etapa pendente aberta (o foco vai ao botão dela).
window.atIrParaPendencia = async function () {
    await irParaAba(this.dataset.aba);
    if (abaMontada && typeof abaMontada.abrirPendente === 'function') abaMontada.abrirPendente();
};
window.atTeclaAba = function (e) {
    const proxima = abaParaTecla(this.dataset.aba, e.key);
    if (!proxima) return;
    e.preventDefault();
    return irParaAba(proxima);
};

window.renderAtividade = renderAtividade;
