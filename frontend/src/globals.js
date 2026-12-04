import { PRODUTOS, aterrissagem, esquecerAterrissagem, lembrarModulo, marcarAterrissagem, atualizarItemOt, produtoAtual, projetosDoProduto, semAcesso, atualizarLinkCruzado, atualizarSeletorDeModulo, destinoDoAviso, destinoLegado, irPara, modulosVisiveis, enderecoNoModulo, telaPedida, pedidoDoHub, alvoDaBancada, projetoDaEntrada } from './produto.js';
import { nomeDoMenu, rotuloDoPapel } from './rotulos.js';
import { S } from './state.js';
import { atualizarSelos } from './selos-menu.js';
import { carregarAprovacoes, PAPEIS_QUE_DECIDEM } from './aprovacoes.js';
import { api, API_BASE } from './api.js';
import { render, navigate } from './router.js';
import { showToast, openModal, escapeHTML, formatarData, marcarErro, limparErro } from './ui.js';

// ponytail: o toggle de tema foi removido — o design system da ness. é OLED Dark
// nativo (design.md §2) e não havia CSS [data-theme], então o controle não fazia
// nada além de trocar o próprio ícone (enganoso). Sem tema claro, sem toggle.

// __noop: ação de despacho vazia. Substitui os antigos `data-action="__noop"`
// usados só para impedir que o clique num filho dispare o handler do container pai.
// No modelo de delegação (despacho único do `closest([data-action])`), marcar o
// próprio elemento com esta ação já impede o pai de ser acionado — sem stopPropagation.
window.__noop = function () {};

// Wrappers S2 para handlers de eventos que não eram simples chamadas de função.
// __setFilter: substitui os `onchange/oninput="S.<campo> = this.value; render();"`.
window.__setFilter = function (field, value) { S[field] = value; render(); };
// __syncSiblingText: substitui `oninput="this.nextElementSibling.textContent = this.value"`
// (slider que mostra o próprio valor no elemento seguinte). Usa `this` (o dispatcher
// chama com fn.apply(elemento,...)) e ignora args — o mesmo elemento também tem um
// data-action-change cujos data-args não devem interferir aqui.
window.__syncSiblingText = function () { if (this.nextElementSibling) this.nextElementSibling.textContent = this.value; };
// __saveSoAJustification: substitui o onblur composto (salva a justificativa e
// marca/desmarca visualmente o campo obrigatório vazio quando o controle é aplicável).
// Fila por campo: cada salvamento espera o anterior, então as respostas voltam na ordem do envio, e a comparação usa o último
// valor que o servidor confirmou (data-gravado; sem ele, o carregado). Sair sem mudar não grava (CL-glob-03: nem dá 403 ao leitor).
window.__saveSoAJustification = function (id, isNA, el) {
    const fila = (el._soaFila || Promise.resolve()).catch(() => {}).then(async () => {
        const valor = el.value;
        if (valor !== (el.dataset.gravado ?? el.defaultValue)) {
            if (await window.saveSoAJustification(id, valor) === true) el.dataset.gravado = valor; // após erro, o próximo sair tenta de novo
        }
        if (el.value.trim() !== '') el.classList.remove('required-missing');
        else if (isNA) el.classList.add('required-missing');
    });
    el._soaFila = fila;
    return fila;
};

window.viewEvidence = async function viewEvidence(id) {
        try {
            openModal(`
                <div style="padding: 2rem; text-align: center;">
                    <h3>Carregando Evidência...</h3>
                    <p style="color: var(--muted); font-size: 0.85rem;">Buscando arquivo e preparando pré-visualização...</p>
                </div>
            `);
            const ev = await api('GET', `/api/v1/evidence/${id}/detail`);
            const projectId = S.activeProject?.id || S.currentProject?.id;
            const res = await fetch(`${API_BASE}/api/v1/projects/${projectId}/evidence/${id}/download`, {
                headers: { 'Authorization': 'Bearer ' + S.token }
            });
            if (!res.ok) throw new Error('Erro ao baixar arquivo');
            const blob = await res.blob();
            
            if (window.activePreviewUrl) {
                window.URL.revokeObjectURL(window.activePreviewUrl);
            }
            const objectUrl = window.URL.createObjectURL(blob);
            window.activePreviewUrl = objectUrl;
            
            const fileType = ev.file_type || blob.type || '';
            const fileName = ev.file_name || '';
            const ext = fileName.split('.').pop().toLowerCase();
            
            let previewHtml = '';
            let isLarge = false;
            
            if (fileType.startsWith('image/') || ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'].includes(ext)) {
                previewHtml = `<div style="text-align: center; margin-top: 1rem;"><img src="${objectUrl}" style="max-width: 100%; max-height: 450px; border: 1px solid var(--border);" /></div>`;
            } else if (fileType === 'application/pdf' || ext === 'pdf') {
                isLarge = true;
                previewHtml = `<iframe src="${objectUrl}" style="width: 100%; height: 550px; border: none; margin-top: 1rem;"></iframe>`;
            } else if (ext === 'md') {
                isLarge = true;
                const text = await blob.text();
                const rendered = window.markdownSeguro(text);
                previewHtml = `<div style="max-height: 450px; overflow: auto; background: rgb(var(--wash) / 0.03); padding: 1.25rem; border: 1px solid var(--border); font-family: 'Inter', sans-serif; font-size: 0.8rem; line-height: 1.6; color: var(--text); text-align: left; margin-top: 1rem;" class="markdown-body">${rendered}</div>`;
            } else if (fileType.startsWith('text/') || ['txt', 'csv', 'json', 'xml', 'log'].includes(ext)) {
                const text = await blob.text();
                previewHtml = `<pre style="max-height: 400px; overflow: auto; background: rgb(var(--shade) / 0.3); padding: 1rem; border: 1px solid var(--border); font-family: monospace; font-size: 0.75rem; margin-top: 1rem; white-space: pre-wrap; word-break: break-all; color: var(--text); text-align: left;">${escapeHTML(text)}</pre>`;
            } else {
                previewHtml = `<div style="text-align: center; padding: 2rem; background: rgb(var(--wash) / 0.02); border: 1px dashed var(--border); margin-top: 1rem; color: var(--text-dim); font-size: 0.8rem;">Visualização direta não suportada para o formato (.${ext}). Use o botão abaixo para baixar.</div>`;
            }
            
            let sealHtml = '';
            if (ev.ciso_approved_by || ev.ceo_approved_by) {
                const cisoText = ev.ciso_approved_by ? `Assinado por ${escapeHTML(ev.ciso_approved_by)} em ${formatarData(ev.ciso_approved_at, { hora: true })}` : 'Pendente';
                const ceoText = ev.ceo_approved_by ? `Assinado por ${escapeHTML(ev.ceo_approved_by)} em ${formatarData(ev.ceo_approved_at, { hora: true })}` : 'Pendente';
                
                sealHtml = `
                    <div style="background: rgba(0, 173, 232, 0.02); border: 1px solid rgba(0, 173, 232, 0.15); padding: 1rem; margin-top: 1rem;">
                        <div style="display: flex; align-items: center; gap: 8px; border-bottom: 1px solid rgb(var(--wash) / 0.06); padding-bottom: 0.4rem; margin-bottom: 0.5rem;">
                            <div style="width: 6px; height: 6px; background: var(--accent);"></div>
                            <span style="font-family: 'Montserrat', sans-serif; font-size:var(--fs-xs); font-weight:600; color: var(--text); text-transform: uppercase; letter-spacing: 0.05em;">Selo de Assinatura da Evidência</span>
                        </div>
                        <div style="font-size: 0.75rem; color: var(--text-dim); display: flex; flex-direction: column; gap: 4px;">
                            <div><strong>DPO:</strong> <span style="color: ${ev.ciso_approved_by ? 'var(--success)' : 'var(--text-dim)'}">${cisoText}</span></div>
                            <div><strong>CEO:</strong> <span style="color: ${ev.ceo_approved_by ? 'var(--success)' : 'var(--text-dim)'}">${ceoText}</span></div>
                        </div>
                    </div>
                `;
            }

            const html = `
                <div style="padding: 1.5rem">
                    <h2 style="font-family:'Montserrat',sans-serif; font-weight:600; color:var(--accent-text); font-size:1.2rem; margin-bottom:0.5rem">Detalhes da Evidência</h2>
                    <p style="font-size:0.85rem; margin:0.25rem 0;"><strong>Arquivo:</strong> ${escapeHTML(fileName)}</p>
                    <p style="font-size:0.85rem; margin:0.25rem 0;"><strong>Hash SHA-256:</strong> <code style="word-break: break-all">${escapeHTML(ev.file_hash || ev.sha256_hash || '')}</code></p>
                    <p style="font-size:0.85rem; margin:0.25rem 0;"><strong>Data de Envio:</strong> ${formatarData(ev.created_at, { hora: true })}</p>
                    
                    ${previewHtml}
                    ${sealHtml}
                    
                    <div style="margin-top: 1.5rem; display:flex; gap:0.5rem; justify-content: flex-end;">
                        <button class="btn" data-action="forceCloseModal">Fechar</button>
                        <button class="btn btn-primary" data-action="downloadEvidenceFile" data-args='["${id}"]'>Baixar Arquivo</button>
                    </div>
                </div>
            `;
            openModal(html, isLarge ? 'modal-large' : '');
        } catch (e) { 
            showToast('Erro ao carregar detalhe da evidência: ' + e.message, 'error'); 
        }
    }


/**
 * Mostra ou esconde a tela de entrada. Escondida, ela só ficava transparente (opacity 0) por cima do app: o Tab entrava nos
 * campos invisíveis e o leitor de tela lia o login (e um segundo h1). Agora sai da árvore com `inert`/`aria-hidden`; à
 * mostra, é o app por baixo que fica inert.
 */
function mostrarEntrada(visivel) {
    const o = document.getElementById('login-overlay');
    if (o) {
        o.classList.toggle('hidden', !visivel);
        o.toggleAttribute('inert', !visivel);
        if (visivel) o.removeAttribute('aria-hidden'); else o.setAttribute('aria-hidden', 'true');
    }
    for (const app of [document.getElementById('sidebar'), document.querySelector('main')]) {
        if (app) app.toggleAttribute('inert', visivel);
    }
}
window.mostrarEntrada = mostrarEntrada;

// Barra lateral pelo teclado: o item é um link real (Enter nativo); o rótulo de grupo (role=button) é div com tabindex, e Enter e
// Espaço viram o clique, que a delegação despacha.
document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const alvo = e.target && e.target.closest ? e.target.closest('.sidebar-nav[tabindex], .sidebar-label[tabindex]') : null;
    if (!alvo || alvo !== e.target) return;
    e.preventDefault();
    alvo.click();
});

/** Titular: o menu do n.privacy abre a tela já na aba (Titular e pedidos, Incidentes). */
window.abrirAbaTitular = function abrirAbaTitular(aba) { S.titularAba = aba; navigate('titular'); };

window.toggleGroup = function toggleGroup(groupId) {
        const groups = document.querySelectorAll('.sidebar-group');
        const labels = document.querySelectorAll('.sidebar-label');
        const target = document.getElementById(groupId);
        const label = target.previousElementSibling;
        const isExpanded = target.classList.contains('expanded');

        groups.forEach(g => g.classList.remove('expanded'));
        // aria-expanded acompanha o estado real: um valor estático mentiria
        // para o leitor de tela depois do primeiro toggle.
        labels.forEach(l => {
            l.classList.add('collapsed');
            l.setAttribute('aria-expanded', 'false');
        });

        if (!isExpanded) {
            target.classList.add('expanded');
            label.classList.remove('collapsed');
            label.setAttribute('aria-expanded', 'true');
        }
    }

// ——— Autenticação: caminho de conta local ————————————————————————————
// O caminho federado (SSO) fica para quando a federação entrar: hoje toda
// conta é local, então não há segunda rota a descobrir.

/** Token do desafio anti-abuso resolvido, quando existe verificação ativa. */
let desafioResolvido = null;
/** Handle do contador do bloqueio temporário. */
let bloqueioTimer = null;

window.setLoginChallengeToken = function setLoginChallengeToken(token) {
        desafioResolvido = token || null;
        const btn = document.getElementById('login-submit');
        if (btn) btn.disabled = !desafioResolvido;
    };

/** Promessa do script do Turnstile: carregado uma vez, sob demanda. */
let turnstilePromessa = null;
/** Handle do widget montado, para poder reiniciá-lo. */
let turnstileWidget = null;

/**
 * Carrega o script do Turnstile. Só quando o servidor pede desafio — não faz
 * sentido buscar script de terceiro em toda visita à tela de entrada, e a
 * maioria dos logins nunca chega aqui.
 */
function carregaTurnstile() {
        if (turnstilePromessa) return turnstilePromessa;
        turnstilePromessa = new Promise((resolve, reject) => {
            if (window.turnstile) return resolve();
            const tag = document.createElement('script');
            // `render=explicit`: quem decide quando montar é o código, não o
            // script varrendo o DOM — o bloco começa escondido.
            tag.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
            tag.async = true;
            tag.onload = () => resolve();
            tag.onerror = () => reject(new Error('turnstile indisponível'));
            document.head.appendChild(tag);
        });
        return turnstilePromessa;
    }

/**
 * Mostra o bloco de verificação e monta (ou reinicia) o widget.
 *
 * REINICIAR é a parte que não pode faltar: o token do Turnstile é de uso único
 * e o desafio é conferido ANTES da senha, então uma tentativa com senha errada
 * já gastou o token. Sem o reset, a tentativa seguinte é recusada por "token já
 * usado" e a pessoa fica presa — o mesmo sintoma de não haver widget nenhum.
 *
 * Se o widget não puder ser montado (script bloqueado, sem site key), o botão
 * NÃO fica travado: deixar `Entrar` desabilitado sem ter como resolver o desafio
 * seria trancar o usuário para fora. Ele tenta, o servidor recusa, e a mensagem
 * do servidor é que explica.
 */
async function mostraDesafio(siteKey) {
        const bloco = document.getElementById('login-challenge');
        if (!bloco) return;
        bloco.hidden = false;
        const btn = document.getElementById('login-submit');

        if (!siteKey || !window.document.getElementById('login-challenge-widget')) {
            if (btn) btn.disabled = false;
            return;
        }

        if (btn) btn.disabled = true;
        try {
            await carregaTurnstile();
            if (turnstileWidget === null) {
                turnstileWidget = window.turnstile.render('#login-challenge-widget', {
                    sitekey: siteKey,
                    theme: 'dark',
                    callback: (token) => window.setLoginChallengeToken(token),
                    // Token do Turnstile expira sozinho depois de alguns minutos.
                    'expired-callback': () => window.setLoginChallengeToken(null),
                    'error-callback': () => {
                        window.setLoginChallengeToken(null);
                        if (btn) btn.disabled = false;
                    },
                });
            } else {
                window.turnstile.reset(turnstileWidget);
            }
        } catch (e) {
            if (btn) btn.disabled = false;
        }
    }

function escondeDesafio() {
        const bloco = document.getElementById('login-challenge');
        if (bloco) bloco.hidden = true;
        const btn = document.getElementById('login-submit');
        if (btn) btn.disabled = false;
        // Login deu certo: o widget montado não vale para a próxima sessão.
        if (turnstileWidget !== null && window.turnstile) {
            try { window.turnstile.remove(turnstileWidget); } catch (e) { /* já foi */ }
            turnstileWidget = null;
        }
    }

/** Borda vermelha e tremor: dizem "recomece" sem dizer QUAL campo errou. */
function sinalizaCredencialInvalida() {
        const campos = [document.getElementById('login-email'), document.getElementById('login-password')];
        campos.forEach(el => {
            if (!el) return;
            el.classList.add('is-invalid', 'shake');
            el.setAttribute('aria-invalid', 'true');
            el.setAttribute('aria-describedby', 'login-error'); // mensagem geral: não diz qual dos dois campos errou
            setTimeout(() => el.classList.remove('shake'), 300);
        });
        const senha = document.getElementById('login-password');
        if (senha) { senha.value = ''; senha.focus(); }
    }

function limpaSinalDeErro() {
        ['login-email', 'login-password'].forEach(id => {
            const el = document.getElementById(id);
            if (!el) return;
            el.classList.remove('is-invalid');
            el.removeAttribute('aria-invalid');
            el.removeAttribute('aria-describedby');
        });
    }

/** Bloqueio temporário: o formulário para, com contagem visível. */
function aplicaBloqueio(mensagem) {
        const btn = document.getElementById('login-submit');
        const err = document.getElementById('login-error');
        const rotulo = btn ? btn.textContent : '';
        let restam = 15 * 60;
        clearInterval(bloqueioTimer);

        const tick = () => {
            if (restam <= 0) {
                clearInterval(bloqueioTimer);
                bloqueioTimer = null;
                if (btn) { btn.disabled = false; btn.textContent = rotulo; }
                if (err) err.style.display = 'none';
                return;
            }
            const m = Math.floor(restam / 60);
            const s = String(restam % 60).padStart(2, '0');
            if (btn) { btn.disabled = true; btn.textContent = `Bloqueado — ${m}:${s}`; }
            restam--;
        };
        if (err) { err.style.display = 'block'; err.textContent = mensagem; }
        tick();
        bloqueioTimer = setInterval(tick, 1000);
    }

// ——— Entrada federada (SSO) ————————————————————————————————————————————
// Mensagens FIXAS por motivo conhecido do callback: o `#sso_erro` vem da URL e,
// no caso do erro devolvido pelo IdP, de fora — nunca vai para a tela como veio.
const MOTIVOS_SSO = {
    'pedido de login expirado ou já usado': 'O pedido de login expirou ou já foi usado. Tente entrar novamente.',
    'SSO não está ativo para este cliente': 'O SSO não está ativo para a sua empresa. Entre com e-mail e senha.',
    'resposta do IdP incompleta': 'O provedor de identidade da sua empresa não completou o login. Tente novamente.',
};
const MOTIVO_SSO_GENERICO = 'Não foi possível entrar pelo SSO da sua empresa. Tente novamente ou use e-mail e senha.';

function mostraErroLogin(msg) {
    const err = document.getElementById('login-error');
    if (!err) return;
    err.style.display = 'block';
    err.textContent = msg;
}

/** Pergunta ao servidor se o domínio do e-mail entra por SSO; se sim, leva o navegador ao provedor. */
async function iniciarSso(email, quandoSemSso) {
    if (!email) { mostraErroLogin('Informe o e-mail da sua conta.'); return; }
    try {
        const r = await api('POST', '/api/v1/public/sso/iniciar', { email });
        if (r && r.sso && r.autorizacao) {
            // Só segue para https: o destino vem do servidor, mas um esquema estranho nunca deve ser navegado.
            if (!/^https:\/\//i.test(String(r.autorizacao))) { mostraErroLogin(MOTIVO_SSO_GENERICO); return; }
            // Marca que ESTE navegador iniciou um login SSO; o retorno só vale com a marca (evita login CSRF por link).
            try { sessionStorage.setItem('sso_pendente', '1'); } catch { /* sem storage: o retorno será recusado */ }
            location.assign(r.autorizacao);
            return;
        }
        mostraErroLogin(quandoSemSso);
    } catch (e) {
        mostraErroLogin('Não foi possível consultar o SSO agora. Tente novamente.');
    }
}

window.entrarComSso = async function entrarComSso() {
    document.getElementById('login-error').style.display = 'none';
    await iniciarSso(document.getElementById('login-email').value,
        'Seu domínio não tem SSO configurado. Entre com e-mail e senha.');
};

/** Boot: devolve o token do callback à sessão (mesmo armazenamento do login por senha) ou mostra o erro. */
window.consumirRetornoSso = function consumirRetornoSso() {
    const h = location.hash || '';
    const m = h.match(/^#(sso_token|sso_erro)=(.*)$/);
    if (!m) return;
    history.replaceState(null, '', location.pathname + location.search);
    let valor = '';
    try { valor = decodeURIComponent(m[2]); } catch { /* valor malformado: cai no genérico */ }
    let pendente = false;
    try { pendente = sessionStorage.getItem('sso_pendente') === '1'; sessionStorage.removeItem('sso_pendente'); } catch { /* sem storage */ }
    if (m[1] === 'sso_token' && valor && pendente) {
        S.token = valor;
        localStorage.setItem('niso_token', valor);
    } else {
        mostraErroLogin(Object.hasOwn(MOTIVOS_SSO, valor) ? MOTIVOS_SSO[valor] : MOTIVO_SSO_GENERICO);
    }
};

// ——— Convite: criar a senha pelo link do e-mail ————————————————————————————————
// O token chega no FRAGMENTO (`#convite=`), que o navegador não manda ao servidor nem no Referer; sai do endereço na hora e vai
// só no corpo do POST /auth/criar-senha. Depois de criar, entra pelo login normal (MFA, termos e o resto seguem valendo).
let tokenConvite = null;

/** Boot: com `#convite=<token>` no endereço, mostra o formulário de criar senha. Devolve true se mostrou. */
window.consumirConvite = function consumirConvite() {
    const m = (location.hash || '').match(/^#convite=([0-9a-f]{64})$/);
    if (!m) return false;
    history.replaceState(null, '', location.pathname + location.search);
    tokenConvite = m[1];
    ['standard-login-box', 'first-login-reset-box', 'mfa-login-box', 'forgot-password-box', 'legal-accept-box', 'reauth-box']
        .forEach(id => { const el = document.getElementById(id); if (el) el.style.display = 'none'; });
    document.getElementById('criar-senha-box').style.display = 'flex';
    mostrarEntrada(true);
    document.getElementById('convite-senha')?.focus();
    return true;
};

function erroNoCampo(campoId, erroId, msg) {
    const campo = document.getElementById(campoId);
    const erro = document.getElementById(erroId);
    if (campo) { if (msg) campo.setAttribute('aria-invalid', 'true'); else campo.removeAttribute('aria-invalid'); }
    if (erro) { erro.textContent = msg || ''; erro.style.display = msg ? 'block' : 'none'; }
}

window.doCriarSenha = async function doCriarSenha() {
    const senha = document.getElementById('convite-senha').value;
    const confirma = document.getElementById('convite-confirma').value;
    const geral = document.getElementById('convite-erro');
    geral.style.display = 'none';
    // A mesma política do servidor (senhaNovaSchema): de 8 a 200 caracteres.
    const erroSenha = senha.length < 8 ? 'A senha precisa de pelo menos 8 caracteres.' : senha.length > 200 ? 'Senha longa demais.' : '';
    const erroConfirma = !erroSenha && senha !== confirma ? 'As senhas não coincidem.' : '';
    erroNoCampo('convite-senha', 'convite-senha-erro', erroSenha);
    erroNoCampo('convite-confirma', 'convite-confirma-erro', erroConfirma);
    if (erroSenha) { document.getElementById('convite-senha').focus(); return; }
    if (erroConfirma) { document.getElementById('convite-confirma').focus(); return; }
    if (!tokenConvite) { geral.textContent = 'Este link não vale mais. Peça um convite novo a quem convidou ou use "Esqueci a senha".'; geral.style.display = 'block'; return; }
    let res;
    try {
        res = await api('POST', '/api/v1/auth/criar-senha', { token: tokenConvite, newPassword: senha });
    } catch (e) {
        geral.textContent = e.message || 'Não foi possível criar a senha.';
        geral.style.display = 'block';
        return;
    }
    tokenConvite = null;
    document.getElementById('criar-senha-box').style.display = 'none';
    document.getElementById('standard-login-box').style.display = 'flex';
    document.getElementById('login-email').value = (res && res.email) || '';
    document.getElementById('login-password').value = senha;
    document.getElementById('convite-senha').value = '';
    document.getElementById('convite-confirma').value = '';
    await window.doLogin();
};

window.doLogin = async function doLogin() {
        const email = document.getElementById('login-email').value;
        const pass = document.getElementById('login-password').value;
        const err = document.getElementById('login-error');
        err.style.display = 'none';
        limpaSinalDeErro();
        // Sem senha: o e-mail pode ser de uma empresa com SSO. `required` saiu do campo no HTML por isso.
        if (!pass) { await iniciarSso(email, 'Informe a sua senha.'); return; }
        try {
            const corpo = { email, password: pass };
            if (desafioResolvido) corpo.challengeToken = desafioResolvido;
            const res = await api('POST', '/api/v1/auth/login', corpo);
            escondeDesafio();
            desafioResolvido = null;
            S.token = res.token; S.user = res.user; S.otPermissoes = null;
            localStorage.setItem('niso_token', res.token);
            localStorage.setItem('niso_user', JSON.stringify(res.user));
            
            if (res.requiresMfa) {
                // A sessão nasce PENDENTE: o token já está no S/localStorage, mas o
                // authMiddleware só libera /auth/mfa/verify e /status até o código
                // ser conferido. Chamar initApp() aqui daria 401 em tudo.
                document.getElementById('standard-login-box').style.display = 'none';
                document.getElementById('first-login-reset-box').style.display = 'none';
                document.getElementById('forgot-password-box').style.display = 'none';
                document.getElementById('mfa-login-box').style.display = 'flex';
                limparErro(document.getElementById('mfa-login-code'));
                document.getElementById('mfa-login-code').value = '';
                document.getElementById('mfa-login-code').focus();
                iniciaContadorMfa();
                // Uma conta pode exigir as DUAS coisas: segundo fator e troca de
                // senha temporária. O segundo fator vem primeiro, mas a troca não
                // pode se perder no caminho — senão a senha provisória vira
                // definitiva e a tela obrigatória nunca mais aparece.
                window._pendenteTrocaSenha = !!res.requiresPasswordChange;
            } else if (res.requiresPasswordChange) {
                document.getElementById('standard-login-box').style.display = 'none';
                document.getElementById('first-login-reset-box').style.display = 'flex';
                document.getElementById('forgot-password-box').style.display = 'none';
                document.getElementById('first-reset-error').style.display = 'none';
            } else {
                mostrarEntrada(false);
                initApp();
            }
        } catch(e) {
            const corpo = e.body || {};
            // O token de desafio é de uso único: resolvido ou não, não vale
            // para a próxima tentativa.
            desafioResolvido = null;
            if (corpo.locked) {
                aplicaBloqueio(e.message);
                limpaSinalDeErro();
                return;
            }
            if (corpo.challengeRequired) mostraDesafio(corpo.challengeSiteKey);
            // Falha de rede não é credencial errada: não vale tremer o campo.
            err.style.display = 'block';
            err.textContent = e.message;
            if (e.status === 401) sinalizaCredencialInvalida();
        }
    }

/**
 * Confere o segundo fator logo após o login com senha.
 *
 * Aceita tanto o código de 6 dígitos do autenticador quanto um código de
 * recuperação — o backend tenta o TOTP primeiro e cai para a lista de
 * recuperação, então aqui é um campo só.
 */
// ——— Segundo fator ————————————————————————————————————————————————————
// TOTP, sem SMS. O campo é um só, de 6 dígitos, que valida ao completar: o
// código tem tamanho fixo e conhecido, então exigir um clique a mais depois do
// sexto dígito é trabalho sem informação nova.

/** true enquanto o usuário está digitando um código de recuperação. */
let usandoRecuperacao = false;
let mfaTimer = null;

/** Janela do TOTP: 30 s alinhados ao relógio, como o autenticador mostra. */
function iniciaContadorMfa() {
        const el = document.getElementById('mfa-countdown');
        if (!el) return;
        clearInterval(mfaTimer);
        const tick = () => {
            if (usandoRecuperacao) { el.textContent = ''; return; }
            const restam = 30 - (Math.floor(Date.now() / 1000) % 30);
            el.textContent = `expira em ${restam}s`;
            el.classList.toggle('is-urgent', restam <= 10);
        };
        tick();
        mfaTimer = setInterval(tick, 1000);
    }

function paraContadorMfa() {
        clearInterval(mfaTimer);
        mfaTimer = null;
    }
window.iniciaContadorMfa = iniciaContadorMfa;

/** Valida sozinho ao completar os 6 dígitos. Recuperação não tem tamanho fixo. */
window.onMfaCodeInput = function onMfaCodeInput() {
        const campo = document.getElementById('mfa-login-code');
        if (!campo) return;
        if (!usandoRecuperacao) {
            campo.value = campo.value.replace(/\D/g, '').slice(0, 6);
            if (campo.value.length === 6) window.doMfaLogin();
        }
    };

/** O código de recuperação é a alternativa quando o aparelho se perdeu. */
window.toggleRecoveryCode = function toggleRecoveryCode() {
        usandoRecuperacao = !usandoRecuperacao;
        const campo = document.getElementById('mfa-login-code');
        const rotulo = document.getElementById('mfa-login-label');
        const lede = document.getElementById('mfa-login-lede');
        const botao = document.getElementById('mfa-toggle-recovery');
        const contador = document.getElementById('mfa-countdown');
        if (!campo) return;

        campo.value = '';
        campo.classList.toggle('mfa-code', !usandoRecuperacao);
        campo.setAttribute('maxlength', usandoRecuperacao ? '20' : '6');
        campo.setAttribute('inputmode', usandoRecuperacao ? 'text' : 'numeric');
        if (rotulo) rotulo.textContent = usandoRecuperacao ? 'Código de recuperação' : 'Código';
        if (lede) lede.textContent = usandoRecuperacao
            ? 'Use um dos códigos de recuperação guardados na ativação do segundo fator. Cada um vale uma vez.'
            : 'Digite o código de 6 dígitos do seu autenticador.';
        if (botao) botao.textContent = usandoRecuperacao ? 'Usar o autenticador' : 'Usar código de recuperação';
        if (contador) { contador.textContent = ''; contador.classList.remove('is-urgent'); }
        campo.focus();
    };

window.doMfaLogin = async function doMfaLogin() {
        const codigo = (document.getElementById('mfa-login-code').value || '').trim();
        const campo = document.getElementById('mfa-login-code');
        limparErro(campo);
        if (!codigo) return marcarErro(campo, 'Informe o código.');
        try {
            paraContadorMfa();
            await api('POST', '/api/v1/auth/mfa/verify', { codigo });
            // O backend reescreveu a sessão removendo `mfa_pending`; o token é o
            // mesmo, então não há nada a regravar no localStorage.
            document.getElementById('mfa-login-box').style.display = 'none';

            // Retoma a troca obrigatória de senha, se havia. Entrar direto aqui
            // deixaria a conta usando a senha temporária para sempre.
            if (window._pendenteTrocaSenha) {
                window._pendenteTrocaSenha = false;
                document.getElementById('standard-login-box').style.display = 'none';
                document.getElementById('first-login-reset-box').style.display = 'flex';
                document.getElementById('first-reset-error').style.display = 'none';
                document.getElementById('first-new-password').focus();
                return;
            }

            document.getElementById('standard-login-box').style.display = 'flex';
            mostrarEntrada(false);
            initApp();
        } catch(e) {
            marcarErro(campo, e.message);
            campo.select();
            // O código errado pode ser só o da janela anterior: o contador volta
            // para o usuário saber quanto falta para o próximo.
            if (!usandoRecuperacao) iniciaContadorMfa();
        }
    }

/** Volta do segundo fator para o login: a sessão pendente não serve para nada. */
window.cancelMfaLogin = function cancelMfaLogin() {
        S.token = null; S.user = null;
        window._pendenteTrocaSenha = false;
        paraContadorMfa();
        if (usandoRecuperacao) window.toggleRecoveryCode();
        localStorage.removeItem('niso_token');
        localStorage.removeItem('niso_user');
        document.getElementById('mfa-login-box').style.display = 'none';
        document.getElementById('standard-login-box').style.display = 'flex';
        document.getElementById('login-password').value = '';
    }

// Retorno depois de uma sessão que terminou à força (ENT-05): a tela e o projeto, para a MESMA pessoa no MESMO módulo. Vive em
// sessionStorage (some com a aba) e é apagado ao ser lido, venha quem vier: outra pessoa nunca herda tela nem projeto.
window.consumirRetorno = function consumirRetorno() {
    let r = null;
    try { const bruto = sessionStorage.getItem('niso_retorno'); sessionStorage.removeItem('niso_retorno'); r = JSON.parse(bruto || 'null'); } catch { return null; }
    if (!r || !S.user || r.userId !== S.user.id || r.produto !== produtoAtual()) return null;
    const projeto = r.projectId ? (S.projects || []).find((p) => p.id === r.projectId) : null;
    if (r.projectId && !projeto) return null;
    return { view: r.view, projeto };
};

// `doLogout()` é a saída da pessoa (botão, atalho: o despacho de data-action passa argumentos, por isso o gatilho é este objeto
// exato). `{ forcado: true }` é a sessão que terminou (401 confirmado em /auth/me, teto de 24 h): avisa na entrada e guarda o retorno.
window.doLogout = function doLogout(opcoes) {
        const forcado = !!opcoes && opcoes.forcado === true && Object.getPrototypeOf(opcoes) === Object.prototype;
        // Só guarda quando ainda há quem guardar: a segunda chamada (chamadas em voo) não apaga o retorno da primeira.
        if (forcado && S.user && S.user.id) {
            try { sessionStorage.setItem('niso_retorno', JSON.stringify({ userId: S.user.id, view: S.view, projectId: S.activeProject?.id || null, produto: produtoAtual() })); } catch { /* sem storage: sem retorno */ }
        } else if (!forcado) {
            try { sessionStorage.removeItem('niso_retorno'); } catch { /* sem storage */ }
        }
        // Encerra a sessão no servidor: POST /auth/logout apaga a chave no KV. Antes só o
        // navegador esquecia o token, e quem o tivesse copiado seguia usando até expirar.
        // `fetch` direto, não `api()`: um 401 ali chamaria doLogout de novo. Sem `await`: sair
        // não espera a rede; `keepalive` deixa a requisição terminar se a página fechar.
        if (S.token) {
            fetch(API_BASE + '/api/v1/auth/logout', {
                method: 'POST', headers: { Authorization: `Bearer ${S.token}` }, keepalive: true,
            }).catch(() => {});
        }
        // Sem isto o poll seguia rodando apos o logout: cada ciclo tomava 401 e
        // chamava doLogout de novo.
        clearInterval(window._notifPoll);
        S.token = null; S.user = null; S.activeProject = null; S.orgAtuacao = null; S.painel = {}; S.otPermissoes = null;
        esquecerAterrissagem(); // sempre: outra pessoa na mesma aba aterrissa (o retorno da mesma pessoa regrava a marca)
        try { sessionStorage.removeItem('niso_orgAtuacao'); sessionStorage.removeItem('niso_aterrissou'); } catch { /* sem storage */ }
        try { localStorage.removeItem('niso_ultimoModulo'); } catch { /* sem storage */ }
        localStorage.removeItem('niso_token');
        localStorage.removeItem('niso_user');
        localStorage.removeItem('niso_activeProject');
        if (forcado) {
            // A entrada volta ao formulário de senha (pode ter sido a reautenticação que estava aberta) e diz por que.
            for (const [id, d] of [['standard-login-box', 'flex'], ['reauth-box', 'none'], ['mfa-login-box', 'none'], ['first-login-reset-box', 'none'], ['forgot-password-box', 'none'], ['legal-accept-box', 'none'], ['criar-senha-box', 'none']]) {
                const el = document.getElementById(id); if (el) el.style.display = d;
            }
            // Entrada e elemento visíveis ANTES do texto: o leitor de tela anuncia o role=alert quando o conteúdo muda numa região já exibida.
            const aviso = document.getElementById('login-error');
            if (aviso) aviso.style.display = 'block';
            mostrarEntrada(true);
            if (aviso) aviso.textContent = 'Sua sessão terminou. Entre de novo para continuar.';
        }
        mostrarEntrada(true);
    }

window.openPricingOverrideModal = function openPricingOverrideModal(id) {
        const a = S.assessments.find(x => x.id === id);
        // XSS armazenado (S7): pricing_notas é texto livre gravado por qualquer
        // escritor do assessment (PUT /assessments/:id/pricing, sem sanitização),
        // e este HTML vira innerHTML via openModal. Sem escape, um valor como
        // `</textarea><img src=x onerror=...>` quebra o textarea e executa quando
        // OUTRO operador abre o modal — e o CSP com unsafe-inline permite. Os
        // numéricos são escapados por robustez (o backend não valida o tipo).
        const notas = escapeHTML(a.pricing_notas || '');
        const preco = escapeHTML(a.pricing_override || 0);
        const desconto = escapeHTML(a.pricing_desconto || 0);
        const html = `
            <div style="padding: 2rem">
                <h2 style="margin-bottom: 1.5rem">Ajustar Precificação</h2>
                <div class="form-group">
                    <label class="form-label">Preço Final Sugerido (R$)</label>
                    <input type="number" id="p-price" class="form-input" value="${preco}">
                </div>
                <div class="form-group">
                    <label class="form-label">Desconto (%)</label>
                    <input type="number" id="p-discount" class="form-input" value="${desconto}">
                </div>
                <div class="form-group">
                    <label class="form-label">Notas de Ajuste</label>
                    <textarea id="p-notes" class="form-input" rows="3">${notas}</textarea>
                </div>
                <div style="display: flex; gap: 1rem; margin-top: 2rem">
                    <button class="btn btn-primary" data-action="savePricingOverride" data-args='["${id}"]'>Salvar Ajustes</button>
                    <button class="btn" data-action="closeModal">Cancelar</button>
                </div>
            </div>
        `;
        openModal(html);
    }

window.toggleSidebar = function toggleSidebar() {
        const sb = document.getElementById('sidebar');
        sb.classList.toggle('collapsed');
        const collapsed = sb.classList.contains('collapsed');
        const btn = document.getElementById('toggle-sidebar');
        const glyphEl = document.getElementById('toggle-sidebar-svg');
        const label = collapsed ? 'Expandir' : 'Recolher';
        if (glyphEl) glyphEl.textContent = collapsed ? '»' : '«';
        if (btn) {
            btn.title = label;
            btn.setAttribute('aria-label', label + ' navegação');
            btn.setAttribute('aria-expanded', String(!collapsed));
        }
        document.getElementById('abrir-menu')?.setAttribute('aria-expanded', String(!collapsed));
        // Recolhida o menu de conta não cabe ancorado no rodapé estreito.
        if (collapsed && typeof closeAccountMenu === 'function') closeAccountMenu();
        const dica = document.getElementById('sidebar-dica');
        if (dica) dica.hidden = true;
    }

// Barra recolhida: o nome do item aparece ao lado ao passar o mouse e ao focar. O nome acessível já está no item (o texto
// fica só visualmente escondido); a dica é para quem enxerga. Fica fora da barra, em position:fixed, porque a barra corta o
// que vaza dela.
function dicaDaBarra(e) {
    const dica = document.getElementById('sidebar-dica');
    if (!dica) return;
    const item = e.type === 'focusout' || !e.target.closest ? null : e.target.closest('#sidebar.collapsed .sidebar-nav');
    if (!item) { dica.hidden = true; return; }
    const r = item.getBoundingClientRect();
    const texto = item.querySelector('.sidebar-nav-text');
    dica.textContent = texto ? texto.textContent : '';
    dica.style.top = `${r.top + r.height / 2}px`;
    dica.style.left = `${r.right + 4}px`;
    dica.hidden = !dica.textContent;
}
['mouseover', 'focusin', 'focusout'].forEach((t) => document.addEventListener(t, dicaDaBarra));

window.toggleContext = function toggleContext() {
        const ctx = document.getElementById('context-panel');
        ctx.classList.toggle('collapsed');
    }

// O projeto ativo mora num lugar só: o seletor do topo da barra lateral. O selo do cabeçalho e o grupo "Tenant" do menu de
// conta repetiam o mesmo nome, truncado, e eram mais dois jeitos de trocar de projeto (diagnóstico de 15/10, P1 4).
window.updateActiveProjectWidget = function updateActiveProjectWidget() {
        document.querySelectorAll('.group-project-only').forEach(el => { el.style.display = S.activeProject ? '' : 'none'; });

        if (typeof updateSidebarProjectSelector === 'function') {
            updateSidebarProjectSelector();
        }
        // Item que precisa de projeto fica desabilitado, com a explicação, enquanto não há um escolhido (UX-T09).
        // No n.360 os itens ficam ativos: a tela pergunta qual projeto (router, `projetoPendente`).
        ['nav-seguranca-projeto', 'nav-audit-trail'].forEach((id) => {
            const el = document.getElementById(id);
            if (!el) return;
            const desabilitar = !S.activeProject && produtoAtual() !== 'n360';
            if (desabilitar) { el.setAttribute('aria-disabled', 'true'); el.title = 'Escolha um projeto para abrir esta tela.'; } else { el.removeAttribute('aria-disabled'); el.removeAttribute('title'); }
        });
        atualizarLinkCruzado();
        atualizarSeletorDeModulo();
        atualizarItemOt();
        atualizarSelos();
        carregarAprovacoes();
    }

window.updateSidebarProjectSelector = function updateSidebarProjectSelector() {
        const selectEl = document.getElementById('sidebar-project-select');
        if (!selectEl) return;
        // Sem projeto ativo (o Início do n.360), o último usado vem primeiro: lembrado para oferecer, nunca aplicado sozinho.
        let lembrado = null;
        if (!S.activeProject) { try { lembrado = (JSON.parse(localStorage.getItem('niso_activeProject') || 'null') || {}).id || null; } catch (e) { lembrado = null; } }
        const todos = Array.isArray(S.projects) ? S.projects : [];
        const lista = [...todos.filter((p) => p.id === lembrado), ...todos.filter((p) => p.id !== lembrado)];
        const optionsHtml = ['<option value="">Selecione um projeto...</option>'];
        lista.forEach(p => {
            const name = p.project_name || p.client_name || p.id;
            optionsHtml.push(`<option value="${escapeHTML(p.id)}">${escapeHTML(name)}</option>`);
        });
        selectEl.innerHTML = optionsHtml.join('');
        selectEl.value = S.activeProject ? S.activeProject.id : '';
        // No Início do n.360 cada projeto tem a sua linha ("Abrir"): o seletor repetiria a escolha (E-3, 5a.4).
        const caixa = document.getElementById('sidebar-project-selector-container');
        if (caixa) caixa.hidden = produtoAtual() === 'n360' && S.view === 'inicio';
        updateTenantFace();
    }

// A face visível do seletor: uma linha de 34px com nome + norma + caret. O
// <select> nativo continua por cima, invisível, para não reimplementar um
// combobox acessível. Fase, prazo e percentual NÃO entram aqui: esse contexto
// pertence à Jornada e ao Dashboard.
window.updateTenantFace = function updateTenantFace() {
        const nameEl = document.getElementById('tenant-name');
        if (!nameEl) return;
        const normEl = document.getElementById('tenant-norm');
        const initialsEl = document.getElementById('tenant-initials');
        const p = S.activeProject;
        const name = p ? (p.project_name || p.client_name || 'Projeto') : 'Nenhum projeto escolhido';
        nameEl.textContent = name;
        // O corte do nome é só visual (duas linhas no CSS): o nome inteiro fica no title e no rótulo do select.
        const face = nameEl.closest('.tenant-face');
        if (face) { if (p) face.setAttribute('title', name); else face.removeAttribute('title'); }
        const sel = document.getElementById('sidebar-project-select');
        if (sel) sel.setAttribute('aria-label', p ? `Projeto ativo: ${name}. Trocar de projeto` : 'Nenhum projeto escolhido. Escolher o projeto');
        // Só no n.iso a norma do projeto diz algo; no n.privacy mostra o módulo e no início do n.360 os módulos do projeto.
        const prod = produtoAtual();
        if (normEl) normEl.textContent = !p ? '' : prod === 'iso' ? (p.standard || p.standards || 'ISO 27001:2022') : prod !== 'n360' ? `n.${prod}` : modulosVisiveis(p).map((m) => `n.${m}`).join(' · ');
        if (initialsEl) initialsEl.textContent = p ? name.slice(0, 2).toUpperCase() : '—';
    }

// ——— Menu de conta ——————————————————————————————————————————————————
// Substitui o botão de logout solto no card: encerrar sessão é uma decisão,
// não um alvo de 28px ao lado do nome. Abre pelo card, fecha com Esc e com
// clique fora.
// ponytail: sem item "Tema". O toggle foi removido de propósito (ver o topo
// deste arquivo) — não existe CSS de tema claro, e item que não faz nada é
// pior que item ausente.
const NISO_VERSION = 'n.iso 1.8.0';
const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || '');
const LOGOUT_SHORTCUT = IS_MAC ? '⇧⌘Q' : '⇧Ctrl+Q';

const ICON_KEY = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 8.5-8.5"/><path d="m17 6 3 3"/></svg>';
const ICON_LOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
const ICON_HISTORY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/></svg>';
const ICON_LOGOUT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>';
const ICON_APROVACOES = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M9 15l2 2 4-4"/></svg>';
const ICON_TRILHA = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18"/><line x1="9" y1="9" x2="15" y2="9"/><line x1="9" y1="13" x2="15" y2="13"/><line x1="9" y1="17" x2="11" y2="17"/></svg>';
// No n.privacy, Aprovações e Trilha de auditoria moram no menu de conta (fora do menu do módulo). Quem vê cada um é o papel,
// a mesma regra do item escondido do menu (updateHeaderUser): aqui só se lê o estilo dele.
const NO_MENU_DE_CONTA = [['nav-meus', 'meus-pedidos', 'Aprovações', ICON_APROVACOES], ['nav-audit-trail', 'audit-trail', 'Trilha de auditoria', ICON_TRILHA]];

window.renderAccountMenu = function renderAccountMenu() {
        const box = document.getElementById('account-menu');
        if (!box) return;
        const u = S.user || {};
        const name = u.name || u.email || 'Consultor';
        const initials = name.trim().slice(0, 2).toUpperCase();
        const doModulo = produtoAtual() !== 'privacy' ? '' : NO_MENU_DE_CONTA.filter(([id]) => { const el = document.getElementById(id); return el && el.style.display !== 'none'; })
            .map(([, tela, rotulo, icone]) => `<button type="button" role="menuitem" class="account-item" id="conta-${tela}" data-action="accountMenuAction" data-args='${escapeHTML(JSON.stringify(['navigate', tela]))}'>
                ${icone}<span class="account-item-label">${rotulo}${tela === 'meus-pedidos' && (S.aprovacoes || []).length ? ` (${(S.aprovacoes || []).length})` : ''}</span>
            </button>`).join('');

        box.innerHTML = `
            <div class="account-id">
                <span class="account-id-tile">${escapeHTML(initials)}</span>
                <span class="account-id-text">
                    <span class="account-id-name">${escapeHTML(name)}</span>
                    <span class="account-id-mail">${escapeHTML(u.email || '')}</span>
                </span>
            </div>
            <div class="account-rule"></div>
            ${doModulo ? `${doModulo}<div class="account-rule"></div>` : ''}
            <button type="button" role="menuitem" class="account-item" data-action="accountMenuAction" data-args='["openProfileModal"]'>
                ${ICON_KEY}<span class="account-item-label">Minha conta e MFA</span>
            </button>
            <button type="button" role="menuitem" class="account-item" data-action="accountMenuAction" data-args='["openChangePasswordModal"]'>
                ${ICON_LOCK}<span class="account-item-label">Trocar senha</span>
            </button>
            <button type="button" role="menuitem" class="account-item" data-action="accountMenuAction" data-args='["openSessionTrail"]'>
                ${ICON_HISTORY}<span class="account-item-label">Trilha da minha sessão</span>
            </button>
            <div class="account-rule"></div>
            <button type="button" role="menuitem" class="account-item danger" data-action="accountMenuAction" data-args='["doLogout"]'>
                ${ICON_LOGOUT}<span class="account-item-label">Encerrar sessão</span>
                <span class="account-item-aside">${LOGOUT_SHORTCUT}</span>
            </button>
            <div class="account-rule"></div>
            <div class="account-sign">
                <span class="account-sign-house">ness<span>.</span></span>
                <span class="account-sign-ver">${{ privacy: 'n.privacy', ot: 'n.ot', n360: 'n.360' }[produtoAtual()] || NISO_VERSION}</span>
            </div>`;
    }

/**
 * O percurso desta sessão: senha, segundo fator, bloqueio, aceite. Só o do
 * próprio usuário — o servidor filtra pelo ator, e não há parâmetro para pedir
 * o de outra conta.
 */
window.openSessionTrail = async function openSessionTrail() {
        openModal('<div style="padding:1.5rem"><p style="color:var(--text-dim);font-size:0.8rem">Carregando trilha da sessão...</p></div>');
        let registros = [];
        try {
            const res = await api('GET', '/api/v1/auth/sessao/trilha');
            registros = Array.isArray(res) ? res : (res.registros || []);
        } catch (e) {
            openModal(`<div style="padding:1.5rem"><p class="login-error">${escapeHTML(e.message)}</p></div>`);
            return;
        }

        const badge = tipo => {
            const cor = tipo.includes('lockout') ? 'danger'
                : tipo.includes('password') ? 'warning'
                : 'info';
            return window.renderStatusBadge(cor, tipo);
        };

        openModal(`
            <div style="padding:1.5rem 1.75rem;max-width:560px">
                <h3 style="font-family:var(--font-head);font-weight:600;font-size:17px;margin:0 0 4px">Trilha da minha sessão</h3>
                <p style="font-size:12.5px;color:var(--text-2);margin:0 0 16px">Os eventos de autenticação da sua conta, do mais recente para o mais antigo.</p>
                ${registros.length ? `
                    <div style="border:1px solid var(--border)">
                        ${registros.map(r => `
                            <div style="padding:10px 12px;border-bottom:1px solid var(--border);display:flex;gap:10px;align-items:flex-start">
                                <span style="flex-shrink:0">${badge(r.tipo || 'evento')}</span>
                                <span style="flex:1;min-width:0;font-size:12.5px;color:var(--text-2);line-height:1.5">
                                    ${escapeHTML(r.descricao || '')}
                                    <span style="display:block;font-family:var(--font-mono);font-size:var(--fs-xs);color:var(--text-dim);margin-top:2px">${formatarData(r.quando, { hora: true, vazio: '' })}</span>
                                </span>
                            </div>`).join('')}
                    </div>`
                    : '<p style="font-size:12.5px;color:var(--text-dim)">Nenhum evento de autenticação registrado ainda.</p>'}
                <div style="display:flex;justify-content:flex-end;margin-top:18px">
                    <button class="btn btn-secondary" data-action="closeModal">Fechar</button>
                </div>
            </div>`);
    };

// Item do menu de conta: fecha o popover e executa a ação. Um wrapper só,
// porque a delegação chama uma função por elemento e cada item fazia duas coisas.
window.accountMenuAction = function accountMenuAction(fn, ...args) {
    closeAccountMenu();
    // No celular o menu de conta mora na gaveta: fecha-a antes de abrir modal ou tela, senão o modal nasce sob a gaveta
    const sb = document.getElementById('sidebar');
    if (window.matchMedia?.('(max-width: 640px)').matches && sb && !sb.classList.contains('collapsed')) {
        window.toggleSidebar();
        // o inert só sairia no próximo tick; o modal guarda como retorno o elemento focado, e o item do menu de conta está na gaveta escondida
        document.querySelector('.main')?.removeAttribute('inert');
        document.getElementById('abrir-menu')?.focus();
    }
    if (typeof window[fn] === 'function') window[fn](...args);
};

window.closeAccountMenu = function closeAccountMenu() {
        const box = document.getElementById('account-menu');
        const card = document.getElementById('sidebar-user-card');
        if (box) box.hidden = true;
        if (card) card.setAttribute('aria-expanded', 'false');
    }

window.toggleAccountMenu = function toggleAccountMenu() {
        const box = document.getElementById('account-menu');
        const card = document.getElementById('sidebar-user-card');
        if (!box) return;
        if (!box.hidden) { closeAccountMenu(); return; }
        // Na trilha de 72px o popover não cabe: expande antes de abrir.
        const sb = document.getElementById('sidebar');
        if (sb && sb.classList.contains('collapsed')) toggleSidebar();
        renderAccountMenu();
        box.hidden = false;
        if (card) card.setAttribute('aria-expanded', 'true');
        const first = box.querySelector('.account-item');
        if (first) first.focus();
    }

document.addEventListener('click', (e) => {
        const box = document.getElementById('account-menu');
        if (!box || box.hidden) return;
        if (e.target.closest('#account-menu') || e.target.closest('#sidebar-user-card')) return;
        closeAccountMenu();
    });

document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            // O painel de avisos fecha com Esc e devolve o foco ao sino (aberto por teclado, o foco não pode ficar solto).
            const avisos = document.getElementById('notif-dropdown');
            if (avisos && avisos.classList.contains('open')) {
                window.toggleNotifications();
                document.getElementById('notif-badge')?.focus();
                e.stopImmediatePropagation();
                return;
            }
            const box = document.getElementById('account-menu');
            if (box && !box.hidden) {
                closeAccountMenu();
                const card = document.getElementById('sidebar-user-card');
                if (card) card.focus();
                // Cascata do Esc: o menu de conta é o primeiro da fila e
                // consome a tecla — não cai no fechamento de modal logo abaixo.
                e.stopImmediatePropagation();
            }
            return;
        }
        if ((e.metaKey || e.ctrlKey) && e.shiftKey && (e.key === 'Q' || e.key === 'q')) {
            e.preventDefault();
            closeAccountMenu();
            doLogout();
        }
    });

window.updateHeaderUser = function updateHeaderUser() {
        const avatarEl = document.getElementById('sidebar-user-avatar');
        const nameEl = document.getElementById('sidebar-user-name');
        const roleEl = document.getElementById('sidebar-user-role');
        if (S.user) {
            const initial = (S.user.name || S.user.email || 'C').charAt(0).toUpperCase();
            if (avatarEl) avatarEl.textContent = initial;
            if (nameEl) nameEl.textContent = S.user.name || S.user.email || 'Consultor';
            
            if (roleEl) {
                const roleText = rotuloDoPapel(S.user.role === 'admin' ? 'platform_admin' : S.user.role) || 'Usuário';
                roleEl.textContent = roleText;
            }
        }
        
        const isClient = S.user && (S.user.role === 'org_admin' || S.user.role === 'org_user' || S.user.role === 'client');
        
        // Ocultar Projetos para clientes. O Painel fica: no n.iso ele é a entrada do cliente ("Esperando a sua decisão").
        const navProjects = document.getElementById('nav-projects');
        const selectorContainer = document.getElementById('sidebar-project-selector-container');
        const projectSelect = document.getElementById('sidebar-project-select');
        
        if (navProjects) navProjects.style.display = isClient ? 'none' : '';
        if (selectorContainer) {
            const manageLink = selectorContainer.querySelector('a');
            if (manageLink) manageLink.style.display = isClient ? 'none' : '';
        }
        if (projectSelect) {
            projectSelect.disabled = isClient;
        }

        // Ocultar grupo comercial para clientes, e para todos com a área comercial desligada (COMERCIAL_ATIVO).
        const labelSales = document.getElementById('label-group-sales');
        const groupSales = document.getElementById('group-sales');
        // A organização direta não tem área comercial (o servidor recusa; `org_tipo` do /auth/me só decide o que mostrar).
        const semComercial = isClient || !window.comercialAtivo() || S.user?.org_tipo === 'direta';
        if (labelSales) labelSales.style.display = semComercial ? 'none' : '';
        if (groupSales) groupSales.style.display = semComercial ? 'none' : '';
        // Leads e propostas são do comercial (somenteComercial no servidor); o
        // consultor segue com Assessments e o resto do grupo.
        const comercial = window.ehComercial();
        ['nav-comercial', 'nav-leads', 'nav-proposals', 'nav-catalogo', 'nav-config'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.style.display = comercial ? '' : 'none';
        });
        // "Dados de titular" abre o catálogo de categorias de dados do projeto (GET /catalogos/dados, de quem lê o projeto), não a rota
        // /data-subject (que consulta dados de um titular e fica na tela Titular e pedidos): o item vale para todos os papéis.
        // Um nome por item: o da tela é o do menu (rotulos.js, nomeDoMenu).
        document.querySelectorAll('.sidebar-nav[id^="nav-"] .sidebar-nav-text').forEach((t) => { const n = nomeDoMenu(t.parentElement.id, S.user); if (n) t.textContent = n; });
        const navLevantamentos = document.getElementById('nav-assessments');
        if (navLevantamentos) navLevantamentos.style.display = window.comercialAtivo() && S.user?.org_tipo !== 'direta' ? '' : 'none';

        // Configurações do grupo de sistema
        const labelSystem = document.getElementById('label-group-system');
        const groupSystem = document.getElementById('group-system-config');
        const navAuditTrail = document.getElementById('nav-audit-trail');
        const navSettings = document.getElementById('nav-settings');
        const navUsers = document.getElementById('nav-users');
        const navApiKeys = document.getElementById('nav-api-keys');

        if (isClient) {
            if (labelSystem) labelSystem.style.display = 'none';
            if (navAuditTrail) navAuditTrail.style.display = 'none';
            if (navSettings) navSettings.style.display = 'none';
            if (navApiKeys) navApiKeys.style.display = 'none';

            // O gestor do cliente vê a equipe dele, no grupo Conta e acessos; o resto do Sistema não é do cliente.
            if (groupSystem) groupSystem.style.display = 'none';
            if (navUsers) {
                navUsers.style.display = S.user.role === 'org_admin' ? '' : 'none';
            }
        } else {
            if (labelSystem) labelSystem.style.display = '';
            if (groupSystem) {
                groupSystem.style.display = '';
                groupSystem.style.maxHeight = '';
            }
            if (navAuditTrail) navAuditTrail.style.display = '';
            // Configurações é a tabela de preços (custo interno, margem) da ness. (somenteOrgNess no
            // servidor): comercial e platform_admin, não o administrador de outra consultoria.
            if (navSettings) navSettings.style.display = window.ehComercial() && S.user.role !== 'consultoria_admin' ? '' : 'none';
            // Área comercial desligada: a identidade da organização (nome, CNPJ, cor, logo, que vão também nos documentos Word do
            // projeto) sai da Configuração comercial e fica em Conta e acessos, para quem a administra.
            const navIdentidade = document.getElementById('nav-identidade');
            // Na direta (sem comercial) a identidade é a única parte de configuração que sobra: o consultoria_admin a vê sempre
            // (GET /org/config devolve só nome, CNPJ, cor e selo). Nas demais, só com o comercial desligado.
            const ehAdminId = ['platform_admin', 'consultoria_admin'].includes(S.user?.role);
            const mostraId = S.user?.org_tipo === 'direta' ? S.user.role === 'consultoria_admin' : ehAdminId && !window.comercialAtivo();
            if (navIdentidade) navIdentidade.style.display = mostraId ? '' : 'none';
            // Modelos de avaliação de fornecedor: a equipe da consultoria lê; o administrador dela edita (o servidor decide).
            const navModelos = document.getElementById('nav-modelos-fornecedor');
            if (navModelos) navModelos.style.display = ['platform_admin', 'consultoria_admin', 'consultor', 'consultant'].includes(S.user?.role) ? '' : 'none';
            // Organizações: exclusivo do platform_admin (rotas /platform/orgs).
            const navOrgs = document.getElementById('nav-organizacoes');
            if (navOrgs) navOrgs.style.display = (S.user && S.user.role === 'platform_admin') ? '' : 'none';
            // API Keys: exclusivo do Platform Admin (nem consultor vê).
            if (navApiKeys) navApiKeys.style.display = (S.user && S.user.role === 'platform_admin') ? '' : 'none';
            const navConectar = document.getElementById('nav-conectar-agente');
            if (navConectar) navConectar.style.display = (S.user && ['consultor', 'consultant', 'platform_admin', 'consultoria_admin', 'comercial'].includes(S.user.role)) ? '' : 'none';
            const navImportacao = document.getElementById('nav-importacao');
            if (navImportacao) navImportacao.style.display = window.ehEquipeNess() ? '' : 'none';
            const navSegProj = document.getElementById('nav-seguranca-projeto');
            if (navSegProj) navSegProj.style.display = window.ehEquipeNess() ? '' : 'none';
            if (navUsers) {
                const canSeeUsers = S.user && ['platform_admin', 'admin', 'consultor', 'consultant', 'consultoria_admin'].includes(S.user.role);
                navUsers.style.display = canSeeUsers ? '' : 'none';
            }
        }

        // Implantação só tem Importar programa (equipe ness.): sem ele o grupo some com o rótulo, cliente inclusive.
        const semItem = window.ehEquipeNess() ? '' : '1';
        [document.getElementById('group-implantacao'), document.querySelector(`.sidebar-label[data-args='["group-implantacao"]']`)]
            .forEach(g => { if (g) g.dataset.semItem = semItem; });

        // Comercial não entrega adequação: o servidor recusa projeto, controle e
        // evidência a ele (não é staff em requireProjectAccess). O menu mostra só
        // o que ele alcança, em vez de telas que abririam vazias ou com erro.
        if (S.user && S.user.role === 'comercial') {
            // Com a área desligada, o comercial não tem tela (o servidor dá 404): sobra o que não é da área.
            const doComercial = new Set(window.comercialAtivo()
                ? ['nav-comercial', 'nav-leads', 'nav-assessments', 'nav-proposals', 'nav-catalogo', 'nav-config', 'nav-settings', 'nav-conectar-agente']
                : ['nav-conectar-agente']);
            document.querySelectorAll('.sidebar-nav[id^="nav-"]').forEach(el => {
                el.style.display = doComercial.has(el.id) ? '' : 'none';
            });
            ['group-impl', 'group-ops', 'group-privacy', 'group-provas', 'group-implantacao', 'group-intel'].forEach(id => {
                const g = document.getElementById(id);
                if (g) g.style.display = 'none';
                const rotulo = document.querySelector(`.sidebar-label[data-args='["${id}"]']`);
                if (rotulo) rotulo.style.display = 'none';
            });
        }

        // "Aprovações" para quem pode ser destinatário de pedido de aprovação/ciência (lista vazia mostra
        // o estado vazio). platform_admin e comercial não decidem pedido de cliente.
        const navMeus = document.getElementById('nav-meus');
        if (navMeus) navMeus.style.display = PAPEIS_QUE_DECIDEM.includes(S.user?.role) ? '' : 'none';

        // Conta e acessos sem nenhum item do papel (cliente sem gestão, comercial) some com o rótulo.
        const grupoConta = document.getElementById('group-conta');
        if (grupoConta) {
            const algum = [...grupoConta.querySelectorAll('.sidebar-nav')].some(el => el.style.display !== 'none');
            grupoConta.style.display = algum ? '' : 'none';
            const rotuloConta = document.getElementById('label-group-conta');
            if (rotuloConta) rotuloConta.style.display = algum ? '' : 'none';
        }

        // Stakeholder (mínimo privilégio): só "Aprovações" e o cartão de perfil (senha e MFA). O
        // servidor já recusa o resto (allow-list de caminhos); o menu só não oferece o que daria 403.
        if (S.user && S.user.role === 'stakeholder') {
            document.querySelectorAll('.sidebar-nav[id^="nav-"]').forEach(el => { el.style.display = el.id === 'nav-meus' ? '' : 'none'; });
            document.querySelectorAll('.sidebar-label, .sidebar-group').forEach(el => { el.style.display = 'none'; });
            if (selectorContainer) selectorContainer.style.display = 'none';
        }

        // Seção do n.privacy sem nenhum item do papel some com o título (cliente sem Importar programa ainda vê Mapear;
        // comercial e stakeholder não veem nenhuma).
        document.querySelectorAll('.sidebar-secao-lista').forEach(ul => {
            const vazia = ![...ul.querySelectorAll('.sidebar-nav')].some(el => el.style.display !== 'none') ? '1' : '';
            ul.dataset.semItem = vazia;
            const titulo = ul.getAttribute('aria-labelledby') && document.getElementById(ul.getAttribute('aria-labelledby'));
            if (titulo) titulo.dataset.semItem = vazia;
        });

        // Seletor de organização e faixa "Atuando em": só o platform_admin (views/organizacoes.js).
        if (window.atualizarSeletorOrg) window.atualizarSeletorOrg();
    }

window.loadNotifications = async function loadNotifications() {
        try {
            S.notifications = await api('GET', '/api/v1/notifications');
        } catch(e) { S.notifications = []; }
        updateNotifBadge();
    }

window.updateNotifBadge = function updateNotifBadge() {
        const unread = (S.notifications || []).filter(n => !n.read).length;
        const countEl = document.getElementById('notif-count');
        if (countEl) {
            countEl.textContent = unread;
            countEl.style.display = unread > 0 ? 'flex' : 'none';
        }
    }

/** Abre ou fecha o painel de avisos e mantém o `aria-expanded` do sino em dia (o gaveta.js também o fecha, por classe). */
window.toggleNotifications = function toggleNotifications() {
        const dd = document.getElementById('notif-dropdown');
        const aberto = dd.classList.toggle('open');
        document.getElementById('notif-badge')?.setAttribute('aria-expanded', String(aberto));
        if (aberto) renderNotifDropdown();
    }

window.renderNotifDropdown = function renderNotifDropdown() {
        const dd = document.getElementById('notif-dropdown');
        const items = S.notifications || [];
        if (!items.length) {
            dd.innerHTML = '<div style="padding:1.5rem;text-align:center;color:var(--muted);font-size:0.75rem">Sem notificações</div>';
            return;
        }
        dd.innerHTML = items.slice(0, 15).map(n => `
            <div class="notif-item ${n.read ? '' : 'unread'}" data-action="handleNotificationClick" data-args='["${n.id}"]'>
                <div style="font-weight:${n.read ? '400' : '600'}">${escapeHTML(n.title)}</div>
                <div style="font-size:0.7rem; color:var(--text-dim); margin-top:0.2rem">${escapeHTML(n.message || '')}</div>
                <div class="notif-time">${formatarData(n.created_at, { hora: true, vazio: '' })}</div>
            </div>
        `).join('') + (items.length > 15 ? `<div class="notif-time notif-resto">Mostrando 15 de ${items.length}</div>` : '');
    }

window.markNotifRead = async function markNotifRead(id) {
        try { await api('PUT', `/api/v1/notifications/${id}/read`); } catch (e) { /* marcar como lida é acessório: o aviso abre igual */ }
        await loadNotifications();
        renderNotifDropdown();
    }

// Telas abertas pelos avisos de prazo (src/services/avisos-prazo.ts, TELA). Elas leem S.activeProject:
// sem trocá-lo, o aviso do projeto B abria a lista do A.
// ponytail: troca só em memória; recarregar volta ao projeto salvo em localStorage.
const TELA_DO_AVISO = { ropa: 'ropa', capa: 'capa', audits: 'audits', certification: 'certification', policies: 'documentos', documentos: 'documentos', 'documentos-arquivo': 'documentos-arquivo', terceiros: 'terceiros', titular: 'titular', incidentes: 'titular', evidence: 'evidence' };
window.handleNotificationClick = async function handleNotificationClick(id) {
        const n = (S.notifications || []).find(x => x.id === id);
        
        // 1. Mark as read and reload list
        try { await api('PUT', `/api/v1/notifications/${id}/read`); } catch (e) { /* marcar como lida é acessório: o aviso abre igual */ }
        await loadNotifications();
        renderNotifDropdown();
        
        // Close dropdown
        const dd = document.getElementById('notif-dropdown');
        if (dd) dd.classList.remove('open');
        document.getElementById('notif-badge')?.setAttribute('aria-expanded', 'false');

        if (!n) return;
        // No n.360 a tela do aviso é de um módulo: o router leva a ele e guarda o aviso (enderecoNoModulo), que o módulo reabre no
        // boot (pedidoDoHub) com o modal, a linha ou a aba do aviso.
        S.avisoEmCurso = produtoAtual() === 'n360' ? n : null;
        try { await window.abrirAviso(n); } finally { S.avisoEmCurso = null; }
    };

/** Leva à tela do aviso (o link ou o tipo de ação dele). No n.360, a navegação sai para o módulo: o resto fica para lá. */
window.abrirAviso = async function abrirAviso(n) {
        const noHub = produtoAtual() === 'n360';
        // 2. Prioritize Action Type & Target ID (Deep-linking)
        if (n.action_type && n.target_id) {
            const actionType = n.action_type;
            const targetId = n.target_id;
            const projectId = S.activeProject ? S.activeProject.id : '';

            if (actionType === 'open_finding') {
                navigate('capa');
                if (projectId && !noHub) {
                    try {
                        const capas = await api('GET', `/api/v1/projects/${projectId}/capa`) || [];
                        const ca = capas.find(x => x.id === targetId);
                        if (ca) {
                            setTimeout(() => {
                                openEditCAPAModal(targetId, projectId, ca);
                            }, 150);
                        }
                    } catch (e) { /* o aviso só não abre o modal: a lista de CAPA já está na tela */ }
                }
                return;
            } else if (actionType === 'open_soa') {
                navigate('soa');
                if (noHub) return;
                setTimeout(() => {
                    const row = document.getElementById(`soa-row-${targetId}`);
                    if (row) {
                        row.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        row.classList.add('pulse-highlight');
                        setTimeout(() => {
                            row.classList.remove('pulse-highlight');
                        }, 3000);
                    }
                }, 200);
                return;
            }
        }

        // 3. Contextual navigation based on link or metadata
        const link = n.link || '';
        const title = n.title || '';
        const message = n.message || '';
        
        if (link) {
            const parts = link.split('/');
            if (parts[1] === 'projects') {
                const projectId = parts[2].split('?')[0];
                const subview = (parts[3] || '').split('?')[0] || undefined;
                // Aviso de prazo de passo da trilha (`...?passo=p3_3`): abre a Bancada naquele passo.
                const passo = (/[?&]passo=([A-Za-z0-9_]+)/.exec(link) || [])[1];
                
                let proj = S.projects.find(p => p.id === projectId);
                if (!proj && S.currentProject && S.currentProject.id === projectId) proj = S.currentProject;
                if (!proj) proj = { id: projectId };
                
                if (passo && modulosVisiveis(proj).includes('iso')) {
                    navigate('project-detail', { currentProject: proj, bancadaAlvo: { passo } });
                } else if (subview === 'evidence') {
                    navigate('evidence', { currentProject: proj });
                } else if (subview === 'controls') {
                    navigate('controls', { currentProject: proj });
                } else if (subview === 'soa') {
                    navigate('soa', { currentProject: proj });
                } else if (subview === 'ot' && modulosVisiveis(proj).includes('ot')) {
                    // ot_acesso_sensivel (src/services/ot-stepup.ts): a exportação abre Relatórios; a revelação, Sites (o aviso não traz o site).
                    // Aviso de prazo (src/services/avisos-prazo.ts): o link leva o alvo (obra: ?site=, aceite: ?desvio=, revisão: ?ot=assessment);
                    // aviso antigo (link só /ot): revisão no Assessment, aceite e obra em Sites.
                    const q = new URLSearchParams(link.split('?')[1] || '');
                    S.otPedido = q.get('site') ? { tela: 'site', site: q.get('site') } : q.get('desvio') ? { desvio: q.get('desvio') }
                        : { tela: q.get('ot') === 'assessment' || n.type === 'prazo_ot_revisao' ? 'assessment' : /\bexportou\b/.test(message) && !String(n.type).startsWith('prazo_ot_') ? 'relatorios' : 'sites' };
                    if (produtoAtual() === 'ot' || noHub) navigate('ot', { currentProject: proj, activeProject: proj });
                    else { S.avisoEmCurso = n; irPara(enderecoNoModulo('ot', 'ot', proj)); } // o n.ot reabre o aviso no boot (pedidoDoHub)
                } else if (Object.hasOwn(TELA_DO_AVISO, subview || '')) {
                    // Incidente é do núcleo: os dois módulos têm a tela (aba Incidentes), então navega local em qualquer um.
                    const destino = subview === 'incidentes' ? {} : destinoDoAviso(subview);
                    if (destino.href) irPara(destino.href);
                    else {
                        if (subview === 'incidentes') S.titularAba = 'incidentes';
                        navigate(TELA_DO_AVISO[subview], { currentProject: proj, activeProject: proj });
                    }
                } else {
                    // Projeto sem o n.iso (só n.privacy): a página do projeto é a do encarregado.
                    const semIso = !modulosVisiveis(proj).includes('iso');
                    navigate(semIso ? 'encarregado' : 'project-detail', { currentProject: proj });
                }
            } else if (parts[1] === 'proposals') {
                const proposalId = parts[2];
                navigate('proposals', { currentProposalId: proposalId });
            } else if (parts[1] === 'propostas') {
                // notificações da proposta (visualizada, recusada, ajuste): a tela de Propostas abre a ficha
                navigate('proposals', { propostaAbrir: parts[2] || null });
            } else if (parts[1] === 'assessments') {
                const assessmentId = parts[2];
                navigate('assessments', { currentAssessmentId: assessmentId });
            } else if (link === '/risks') {
                navigate('risks');
            } else if (link === '/vendors') {
                navigate('vendors');
            } else if (link === '/training') {
                navigate('training');
            } else if (link === '/ropa') {
                navigate('ropa');
            } else if (link === '/audits') {
                navigate('audits');
            } else if (link === '/capa') {
                navigate('capa');
            } else if (link === '/evidence') {
                navigate('evidence');
            } else if (link === '/controls') {
                navigate('controls');
            } else if (link.startsWith('/')) {
                navigate(link.substring(1));
            }
        } else {
            // Keyword fallback mapping (Phase 5 requirement)
            const lowerTitle = title.toLowerCase();
            const lowerMsg = (message || '').toLowerCase();
            
            if (lowerTitle.includes('pergunta') || lowerMsg.includes('pergunta') || lowerTitle.includes('pendência') || lowerMsg.includes('pendência') || lowerTitle.includes('evidência') || lowerMsg.includes('evidência')) {
                if (S.currentProject) {
                    navigate('evidence', { currentProject: S.currentProject });
                } else if (S.projects && S.projects.length > 0) {
                    navigate('evidence', { currentProject: S.projects[0] });
                } else {
                    navigate('evidence');
                }
            } else if (lowerTitle.includes('auditoria') || lowerMsg.includes('auditoria')) {
                navigate('audits');
            } else if (lowerTitle.includes('risco') || lowerMsg.includes('risco')) {
                navigate('risks');
            } else if (lowerTitle.includes('fornecedor') || lowerMsg.includes('fornecedor')) {
                navigate('vendors');
            } else if (lowerTitle.includes('treinamento') || lowerMsg.includes('treinamento')) {
                navigate('training');
            } else if (lowerTitle.includes('ação corretiva') || lowerMsg.includes('ação corretiva') || lowerTitle.includes('capa') || lowerMsg.includes('capa')) {
                navigate('capa');
            } else if (lowerTitle.includes('ropa') || lowerMsg.includes('ropa')) {
                navigate('ropa');
            } else if (lowerTitle.includes('proposta') || lowerMsg.includes('proposta')) {
                navigate('proposals');
            } else if (lowerTitle.includes('contrato') || lowerMsg.includes('contrato')) {
                navigate('projects');
            } else if (lowerTitle.includes('assessment') || lowerMsg.includes('assessment')) {
                navigate('assessments');
            }
        }
    }

window.openProfileModal = function openProfileModal() {
        var u = S.user || {};
        // A entrada da autenticação em duas etapas vive AQUI, e não em
        // Configurações: aquela página é escondida para papéis de cliente
        // (`nav-settings` some para org_admin, org_user e client), e segurança da
        // própria conta é de todo usuário. Este cartão todo papel enxerga.
        openModal('<div style="padding:1.5rem;max-width:380px">'
            + '<h3 style="font-family:Montserrat;margin-bottom:1rem">' + escapeHTML(u.name || 'Usuario') + '</h3>'
            + '<p style="color:var(--text-dim);font-size:0.8rem">' + escapeHTML(u.email || '') + '</p>'
            + '<p style="color:var(--text-dim);font-size:0.8rem;margin-top:0.5rem">Papel: ' + escapeHTML(rotuloDoPapel(u.role || 'consultor')) + '</p>'
            + '<div style="border-top:1px solid var(--border,rgb(var(--wash) / 0.08));margin:1.25rem 0 1rem"></div>'
            + '<div style="display:flex;justify-content:space-between;align-items:center;gap:1rem">'
            + '<div><div style="font-size:0.8rem">Autenticação em duas etapas</div>'
            + '<div style="font-size:0.7rem;color:var(--muted)">Exige um código do celular ao entrar</div></div>'
            + '<button class="btn btn-primary" data-action="openSecurityModal">Gerenciar</button>'
            + '</div>'
            + '<button class="btn" data-action="forceCloseModal" style="margin-top:1.5rem">Fechar</button></div>');
    }

window.openActiveProjectModal = function openActiveProjectModal() {
        var p = S.activeProject;
        if (!p) {
            // Sem projeto, "Selecionar projeto" leva ao único lugar onde se escolhe: o seletor da barra lateral.
            const sb = document.getElementById('sidebar');
            if (sb && sb.classList.contains('collapsed') && typeof window.toggleSidebar === 'function') window.toggleSidebar();
            // Depois do clique: a gaveta do celular acabou de abrir e ainda está inert neste instante.
            setTimeout(() => {
                const sel = document.getElementById('sidebar-project-select');
                if (sel) { sel.focus(); try { sel.showPicker && sel.showPicker(); } catch (e) { /* sem gesto do usuário: o foco basta */ } }
            }, 0);
            return;
        }
        navigate('project-detail', { currentProject: p });
    }

window.updateContextPanel = function updateContextPanel() {
        // ponytail: no-op stub
    }

// Espelho de `ehComercial` (src/helpers.ts). Só decide o que MOSTRAR; quem
// barra de verdade é o servidor.
window.ehComercial = function ehComercial() { return !!(S.user && ['platform_admin', 'comercial', 'consultoria_admin'].includes(S.user.role) && S.user.org_tipo !== 'direta') && window.comercialAtivo(); }
// Interruptor da área comercial (`comercial_ativo` do /auth/me; servidor: `comercialAtivo`, src/helpers.ts). Sem o campo, desligada.
window.comercialAtivo = function comercialAtivo() { return !!(S.user && S.user.comercial_ativo === true); }
// Espelho de `ehEquipeNess` (src/helpers.ts, PAPEIS_NESS): equipe da consultoria, não cliente. Só decide o que MOSTRAR; o servidor barra.
window.ehEquipeNess = function ehEquipeNess() { return !!(S.user && ['consultor', 'consultant', 'platform_admin', 'consultoria_admin'].includes(S.user.role)); }

// Leads são do comercial (somenteComercial no servidor): para os demais papéis
// não pede — evita o 403 a cada login do consultor.
window.loadLeads = async function loadLeads() { if (!window.ehComercial()) { S.leads = []; return; } try { S.leads = await api('GET', '/api/v1/leads'); } catch(e) { S.leads = []; } }

window.loadAssessments = async function loadAssessments() { if (!window.comercialAtivo() || !(window.ehEquipeNess() || window.ehComercial())) { S.assessments = []; return; } try { S.assessments = await api('GET', '/api/v1/assessments'); } catch(e) { S.assessments = []; } }

window.loadProjects = async function loadProjects() {
    try {
        // Só os projetos que têm o módulo do caminho (n.iso ou n.privacy); no início do n.360, todos. O servidor trava de qualquer jeito.
        const todos = await api('GET', '/api/v1/projects');
        S.projects = projetosDoProduto(todos);
        S.todosProjetos = Array.isArray(todos) ? todos : []; // o seletor de módulo olha todos; o de projeto, só os do módulo
        S.totalProjetos = Array.isArray(todos) ? todos.length : undefined; // zero de verdade: a entrada guiada do semAcesso
        // O projeto ativo guardado sai se é de OUTRO módulo ou não está na lista (falha da lista não apaga a escolha).
        // Também sai o que não está na lista: o lembrado de outra pessoa que usou este navegador.
        const ativo = S.activeProject && Array.isArray(todos) ? todos.find((p) => p.id === S.activeProject.id) : null;
        if (S.activeProject && Array.isArray(todos) && (!ativo || !S.projects.some((p) => p.id === ativo.id))) { S.activeProject = null; S.currentProject = null; try { localStorage.removeItem('niso_activeProject'); } catch (e) { /* sem storage */ } }
        if (typeof updateSidebarProjectSelector === 'function') { updateSidebarProjectSelector(); }
    } catch(e) { S.projects = []; S.totalProjetos = undefined; } // falha não é zero: nada de "Nenhum projeto ainda"
}

// A falha fica em S.controlesErro: a tela Controles mostra o erro, não "Nenhum controle carregado" com "Carregar catálogo".
window.loadControls = async function loadControls() {
    try { S.controls = await api('GET', '/api/v1/controls'); S.controlesErro = null; } catch (e) { S.controls = []; S.controlesErro = e; }
};
window.recarregarControles = async function recarregarControles() { await window.loadControls(); window.render(); };

window.loadDashboardStats = async function loadDashboardStats() { try { S.stats = await api('GET', '/api/v1/dashboard/stats'); } catch(e) { S.stats = {}; } }

window.loadAll = async function loadAll() {
        // O Início do n.360 e o n.ot não desenham controles nem estatísticas do n.iso: não os pedem (cada troca de módulo recarrega a página).
        const doIso = !['n360', 'ot'].includes(produtoAtual());
        await Promise.allSettled([loadLeads(), loadAssessments(), loadProjects(), loadNotifications(), ...(doIso ? [loadControls(), loadDashboardStats()] : [])]);
        if (window.comercialAtivo() && S.user && (S.user.role === 'org_admin' || S.user.role === 'org_user' || S.user.role === 'client') && !S.user.client_project_id) {
            try {
                const resA = await api('GET', '/api/v1/client/assessment');
                S.clientAssessmentId = resA.assessment_id;
            } catch (e) { /* secundário: o atalho do levantamento do cliente não aparece */ }
            try {
                const resP = await api('GET', '/api/v1/client/proposal');
                S.clientProposalId = resP.proposal_id;
                S.clientProposalStatus = resP.status;
            } catch (e) { /* secundário: o atalho da proposta do cliente não aparece */ }
        }
    }

// ——— Reautenticação após expirar por inatividade ——————————————————————
// Expirar por inatividade não é o mesmo que sessão inválida: o usuário continua
// sendo quem era e pode ter edição aberta. Derrubar tudo perderia o trabalho —
// por isso a reautenticação acontece AQUI, preservando o rascunho.

/** Rascunho preservado durante a reautenticação, em PT-BR e por registro. */
window.rascunhoPendente = null;

/**
 * Declara o que está sendo editado, para a tela de expiração poder dizer o que
 * está preservado. `campos` são RÓTULOS em português, nunca as chaves internas.
 */
window.registrarRascunho = function registrarRascunho(registro, campos) {
        window.rascunhoPendente = (campos && campos.length) ? { registro, campos } : null;
    };

/** Plural pela palavra inteira, não por sufixo: "alteração"/"alterações". */
function descreveRascunho(r) {
        if (!r || !r.campos || !r.campos.length) return '';
        const n = r.campos.length;
        const palavra = n === 1 ? 'alteração não salva' : 'alterações não salvas';
        return `${r.registro} · ${n} ${palavra} — ${r.campos.join(', ')}`;
    }
window.descreveRascunho = descreveRascunho;

window.pedirReautenticacao = function pedirReautenticacao() {
        const caixa = document.getElementById('reauth-box');
        if (!caixa || caixa.style.display === 'flex') return;

        const email = document.getElementById('reauth-email');
        if (email) email.textContent = (S.user && S.user.email) || 'sua conta';

        const linha = document.getElementById('reauth-draft');
        const texto = descreveRascunho(window.rascunhoPendente);
        if (linha) {
            linha.style.display = texto ? 'block' : 'none';
            linha.textContent = texto ? `Preservado: ${texto}` : '';
        }

        ['standard-login-box', 'first-login-reset-box', 'mfa-login-box', 'forgot-password-box', 'legal-accept-box']
            .forEach(id => { const el = document.getElementById(id); if (el) el.style.display = 'none'; });
        caixa.style.display = 'flex';
        // No celular a gaveta aberta ficaria com o inert do conteúdo e o Tab preso nela: fecha-a antes de mostrar a entrada
        const sb = document.getElementById('sidebar');
        if (window.matchMedia?.('(max-width: 640px)').matches && sb && !sb.classList.contains('collapsed')) window.toggleSidebar();
        document.querySelector('.main')?.removeAttribute('inert');
        mostrarEntrada(true);
        document.getElementById('reauth-password')?.focus();
    };

window.doReauth = async function doReauth() {
        const senha = document.getElementById('reauth-password').value;
        const err = document.getElementById('reauth-error');
        if (err) err.style.display = 'none';
        // Campo vazio (ou e-mail da sessão perdido) iria ao servidor e voltava como "Payload inválido", que não diz o que fazer.
        if (!senha || !S.user?.email) {
            if (err) { err.style.display = 'block'; err.textContent = senha ? 'Não foi possível identificar a conta. Use "Sair e descartar" e entre de novo.' : 'Digite a sua senha para continuar.'; }
            document.getElementById('reauth-password')?.focus();
            return;
        }
        try {
            const res = await api('POST', '/api/v1/auth/login', { email: S.user?.email, password: senha });
            S.token = res.token;
            S.user = res.user;
            localStorage.setItem('niso_token', res.token);
            localStorage.setItem('niso_user', JSON.stringify(res.user));
            document.getElementById('reauth-box').style.display = 'none';
            document.getElementById('standard-login-box').style.display = 'flex';
            document.getElementById('reauth-password').value = '';
            mostrarEntrada(false);
            // NÃO re-renderiza a view: o rascunho vive no DOM da tela por baixo,
            // e redesenhar seria justamente perdê-lo.
            showToast('Sessão retomada');
        } catch (e) {
            if (err) { err.style.display = 'block'; err.textContent = e.message; }
            document.getElementById('reauth-password').value = '';
        }
    };

// ——— Aceite de documentos legais ——————————————————————————————————————
// Versão nova apenas AVISA quando a mudança é comum, e BARRA o acesso quando é
// material (base legal ou retenção). Quem decide é a classificação gravada no
// documento; a tela só obedece.

let legalPendentes = [];

/**
 * Devolve true quando a entrada foi BARRADA e o cartão de aceite assumiu a
 * tela. Falha de rede não barra: o servidor recusa com 403 de qualquer forma,
 * e travar a entrada por indisponibilidade nossa seria pior que deixar passar.
 */
window.checkLegalGate = async function checkLegalGate() {
        let situacao;
        try {
            situacao = await api('GET', '/api/v1/legal/pending');
        } catch (e) {
            return false;
        }
        if (!situacao) return false;
        legalPendentes = situacao.pendentes || [];

        if (situacao.bloqueia) {
            renderLegalAcceptCard();
            return true;
        }
        if (situacao.avisa) renderLegalBanner();
        return false;
    };

function renderLegalAcceptCard() {
        const lista = document.getElementById('legal-accept-list');
        const caixa = document.getElementById('legal-accept-box');
        if (!lista || !caixa) return;

        lista.innerHTML = legalPendentes.map((d, i) => `
            <label style="display:flex;gap:10px;align-items:flex-start;cursor:pointer">
                <input type="checkbox" class="legal-check" data-id="${escapeHTML(String(d.id))}"
                       style="margin-top:3px;accent-color:var(--accent)"
                       data-action-change="updateLegalAcceptButton">
                <span style="font-size:12.5px;color:var(--text-2);line-height:1.5">
                    Li e aceito ${escapeHTML(d.title)}
                    <span style="font-family:var(--font-mono);font-size:var(--fs-xs);color:var(--text-dim)">${escapeHTML(d.version)}</span>
                    ${d.url ? `<br><a href="${escapeHTML(d.url)}" target="_blank" rel="noopener" class="login-link">ler o documento</a>` : ''}
                </span>
            </label>`).join('');

        ['standard-login-box', 'first-login-reset-box', 'mfa-login-box', 'forgot-password-box']
            .forEach(id => { const el = document.getElementById(id); if (el) el.style.display = 'none'; });
        caixa.style.display = 'flex';
        mostrarEntrada(true);
        window.updateLegalAcceptButton();
    }

/** Aceitar e entrar só habilita com TODOS marcados — aceite parcial não existe. */
window.updateLegalAcceptButton = function updateLegalAcceptButton() {
        const caixas = Array.from(document.querySelectorAll('.legal-check'));
        const btn = document.getElementById('legal-accept-submit');
        if (!btn) return;
        const todos = caixas.length > 0 && caixas.every(c => c.checked);
        btn.disabled = !todos;
        btn.title = todos ? 'Registra o aceite com data e IP' : 'Marque todos os documentos para continuar';
    };

window.doAcceptLegal = async function doAcceptLegal() {
        const ids = Array.from(document.querySelectorAll('.legal-check:checked')).map(c => c.dataset.id);
        const err = document.getElementById('legal-accept-error');
        if (err) err.style.display = 'none';
        try {
            await api('POST', '/api/v1/legal/accept', { documentIds: ids });
            document.getElementById('legal-accept-box').style.display = 'none';
            document.getElementById('standard-login-box').style.display = 'flex';
            await initApp();
        } catch (e) {
            if (err) { err.style.display = 'block'; err.textContent = e.message; }
        }
    };

/** Mudança comum: faixa de aviso, sem travar nada. */
function renderLegalBanner() {
        if (!legalPendentes.length || document.getElementById('legal-banner')) return;
        const alvo = document.getElementById('content');
        if (!alvo || !alvo.parentElement) return;
        const faixa = document.createElement('div');
        faixa.id = 'legal-banner';
        faixa.setAttribute('role', 'status');
        faixa.style.cssText = 'background:rgba(245,158,11,0.10);border-left:2px solid var(--warning);padding:12px 28px;display:flex;align-items:center;gap:16px;flex-wrap:wrap;font-size:12.5px;color:var(--text-2)';
        const nomes = legalPendentes.map(d => `${d.title} ${d.version}`).join(' · ');
        faixa.innerHTML = `<span style="flex:1;min-width:240px">Documentos atualizados: ${escapeHTML(nomes)}.</span>`;
        const btn = document.createElement('button');
        btn.className = 'btn btn-secondary';
        btn.textContent = 'Ler e aceitar';
        btn.onclick = () => renderLegalAcceptCard();
        faixa.appendChild(btn);
        alvo.parentElement.insertBefore(faixa, alvo);
    }

let saindo = false;
/** A entrada com aviso e "Tentar de novo" quando o boot não alcançou a rede; o token fica guardado. */
function semConexao() {
    mostrarEntrada(true);
    const erro = document.getElementById('login-error');
    if (!erro) return;
    erro.textContent = 'Sem conexão. Tente de novo.';
    erro.style.display = 'block';
    if (!document.getElementById('boot-retry')) {
        const b = document.createElement('button');
        b.type = 'button'; b.id = 'boot-retry'; b.className = 'btn btn-secondary'; b.dataset.action = 'initApp'; b.textContent = 'Tentar de novo';
        erro.after(b);
    }
}
// A rejeição do fetch abortado roda antes do pagehide: beforeunload cobre a saída por link, voltar e goto; pageshow persistido (bfcache) volta.
window.addEventListener('pagehide', () => { saindo = true; });
window.addEventListener('beforeunload', () => { saindo = true; });
window.addEventListener('pageshow', (ev) => { if (ev.persisted) saindo = false; });

window.initApp = async function initApp() {
        document.getElementById('boot-retry')?.remove();
        // Domínio antigo (niso, nprivacy): a raiz e o /login saem como arquivo estático antes do Worker, então o app se
        // leva ao endereço canônico (o `app_url` do /health) antes de qualquer outra coisa (inclusive do ?assessment, que
        // segue na query). Fora de domínio antigo não há chamada nenhuma aqui.
        const legado = await destinoLegado();
        if (legado) { irPara(legado, true); return; }

        window.consumirRetornoSso();
        if (window.consumirConvite()) return;

        // Sprint C: Check for public assessment self-service link
        const assessmentToken = new URLSearchParams(location.search).get('assessment');
        if (assessmentToken) {
            mostrarEntrada(false);
            renderSelfServiceAssessment(assessmentToken);
            return;
        }

        if (!S.token) {
            mostrarEntrada(true);
            return;
        }

        try {
            const me = await api('GET', '/api/v1/auth/me');
            if (me && me.user) {
                S.user = me.user;
                localStorage.setItem('niso_user', JSON.stringify(me.user));
            }
        } catch (e) {
            // 401: api() já encerrou a sessão com o aviso (codigo 'sessao'). Rede ou 5xx: a saída de sempre.
            // Página saindo: o fetch abortado não é sessão morta. Sem rede a sessão também não se decide: fica o token e a entrada diz o que
            // houve, com "Tentar de novo" (ninguém é deslogado por conexão caída). Só 5xx e afins seguem para a saída de sempre.
            if (e && ['rede', 'cancelado'].includes(e.codigo)) {
                if (!saindo) semConexao();
                return;
            }
            if (e && e.codigo !== 'sessao' && !saindo) doLogout();
            return;
        }

        // Pendência legal MATERIAL barra a entrada: o servidor já recusa tudo
        // com 403, então entrar na aplicação sem aceitar só renderia uma tela
        // de erro atrás da outra.
        if (await window.checkLegalGate()) return;

        S.painel = {};
        mostrarEntrada(false);
        const ehStakeholder = S.user && S.user.role === 'stakeholder';
        // O Início do n.360 (mesmo critério do destino abaixo) não tem projeto ativo: solta o hidratado do storage ANTES de
        // loadAll, senão o seletor o mostra por um instante. O lembrado fica no storage, só para o seletor oferecê-lo primeiro.
        // Sem `?tela=` (lido sem consumir o endereço) o destino é o Início: solta o hidratado antes de loadAll.
        const noInicio = produtoAtual() === 'n360' && !ehStakeholder && !new URLSearchParams(location.search).has('tela');
        if (noInicio) { S.activeProject = null; S.currentProject = null; }
        // Stakeholder não alcança leads, projetos nem controles (403 em todos): não os pede.
        if (!ehStakeholder) await loadAll();
        // A sessão caiu durante o carregamento (um 401 confirmado fez o logout forçado e o loader engoliu o erro): nada de consumir o
        // retorno guardado nem de iniciar o poll; o retorno fica para o próximo login.
        if (!S.token || !S.user) return;

        const isClient = S.user && (S.user.role === 'org_admin' || S.user.role === 'org_user' || S.user.role === 'client');
        if (isClient && S.user.client_project_id) {
            if (S.projects && S.projects.length > 0) {
                const myProj = S.projects.find(p => p.id === S.user.client_project_id);
                if (myProj) {
                    if (!noInicio) S.activeProject = myProj; // no Início o cliente usa o client_project_id, não o ativo
                    // Persiste sob a MESMA chave que o state hidrata no reload
                    // (niso_activeProject), senão o projeto ativo se perdia ao recarregar.
                    localStorage.setItem('niso_activeProject', JSON.stringify(myProj));
                }
            }
        }

        updateHeaderUser();
        updateActiveProjectWidget();

        const produto = produtoAtual();
        if (!ehStakeholder) lembrarModulo(produto);
        // Vindo do rodapé "Conta e acessos (n.360)" de um módulo: a tela pedida em vez do Início. Só depois de updateHeaderUser:
        // telaPedida lê o menu visível, e é ele que mostra os itens do papel (e limpa o endereço).
        const tela = produto === 'n360' && !ehStakeholder ? telaPedida() : null;
        // Vindo do n.360 numa tela de módulo (o router ou o sino de lá): a tela pedida, ou o aviso reaberto aqui.
        const doHub = produto !== 'n360' && !ehStakeholder ? pedidoDoHub() : null;
        // A Bancada abre no passo do endereço (`?fase=&passo=`); a própria tela o consome e mantém o endereço em dia.
        S.bancadaAlvo = produto === 'iso' && !ehStakeholder ? alvoDaBancada() : null;
        // Sessão que terminou à força: volta à tela e ao projeto de antes (só da mesma pessoa, no mesmo módulo). Um pedido explícito
        // (?tela=, aviso, Bancada) vale mais. O Início e o painel são o destino de sempre: só o projeto volta, e só dentro de um módulo.
        let retorno = window.consumirRetorno();
        if (retorno || produto !== 'n360') marcarAterrissagem(); // voltar ao Início pelo logo na 1ª vez deve funcionar
        if (retorno && (ehStakeholder || tela || doHub || S.bancadaAlvo)) retorno = null;
        if (retorno) {
            const padrao = retorno.view === 'inicio' || retorno.view === 'dashboard';
            if (retorno.projeto && (produto !== 'n360' || !padrao)) {
                S.activeProject = retorno.projeto; S.currentProject = retorno.projeto;
                try { localStorage.setItem('niso_activeProject', JSON.stringify(retorno.projeto)); } catch { /* sem storage */ }
                updateActiveProjectWidget();
            }
            if (padrao || (!retorno.projeto && (produto === 'privacy' || produto === 'ot'))) retorno = null;
        }
        if (ehStakeholder) {
            navigate('meus-pedidos');
        } else if (tela) {
            navigate(tela);
        } else if (retorno) {
            navigate(retorno.view);
        } else if (produto === 'n360') {
            // Etapa 5b: na primeira abertura da aba, comercial vai ao funil, 1 projeto com 1 módulo vai ao módulo e a equipe volta ao
            // último módulo e projeto. O resto (e toda volta ao Início pelo logo ou pelo rodapé) é o Início, que não escolhe projeto.
            let lembrado = null;
            try { lembrado = JSON.parse(localStorage.getItem('niso_activeProject')); } catch { /* sem lembrado */ }
            const destino = aterrissagem({ role: S.user.role, comercial: window.ehComercial(), equipe: window.ehEquipeNess(), projetos: S.projects, lembrado });
            if (marcarAterrissagem() && destino) { irPara(destino, true); return; }
            navigate('inicio');
        } else if (!(S.projects || []).length && (produto === 'privacy' || produto === 'ot' || isClient)) {
            // Nenhum projeto com o módulo do caminho: diz isso, em vez de uma tela vazia.
            S.view = 'sem-acesso-produto';
            semAcesso(document.getElementById('content'));
        } else if (doHub) {
            { const unico = projetoDaEntrada(S.activeProject, S.projects); if (unico && !S.activeProject) { S.activeProject = unico; S.currentProject = unico; updateActiveProjectWidget(); } }
            if (doHub.aviso) await window.abrirAviso(doHub.aviso);
            else {
                if (doHub.aba) S.titularAba = doHub.aba;
                if (doHub.filtro && doHub.filtro.aba) S.titularAba = doHub.filtro.aba;
                if (doHub.filtro) navigate(doHub.tela, { filtroPainel: doHub.filtro }); else navigate(doHub.tela);
            }
        } else if (S.bancadaAlvo) {
            { const unico = projetoDaEntrada(S.activeProject, S.projects); if (unico && !S.activeProject) { S.activeProject = unico; S.currentProject = unico; updateActiveProjectWidget(); } }
            navigate('project-detail');
        } else if (produto === 'privacy' || produto === 'ot') {
            const entrada = projetoDaEntrada(S.activeProject, S.projects);
            if (entrada && !S.activeProject) { S.activeProject = entrada; S.currentProject = entrada; updateActiveProjectWidget(); }
            navigate(PRODUTOS[produto].inicio);
        } else {
            navigate('dashboard');
        }
        // ponytail: poll notifications every 60s
        if (!ehStakeholder) window._notifPoll = setInterval(loadNotifications, 60000);
    }

window.showForgotPasswordForm = function() {
        document.getElementById('standard-login-box').style.display = 'none';
        document.getElementById('first-login-reset-box').style.display = 'none';
        document.getElementById('forgot-password-box').style.display = 'flex';
        document.getElementById('forgot-email-step').style.display = 'flex';
        document.getElementById('forgot-code-step').style.display = 'none';
        document.getElementById('forgot-error').style.display = 'none';
        document.getElementById('forgot-success').style.display = 'none';
    }

window.showStandardLoginForm = function() {
        document.getElementById('standard-login-box').style.display = 'flex';
        const convite = document.getElementById('criar-senha-box');
        if (convite) convite.style.display = 'none';
        document.getElementById('first-login-reset-box').style.display = 'none';
        document.getElementById('forgot-password-box').style.display = 'none';
        document.getElementById('login-error').style.display = 'none';
    }

window.doFirstLoginReset = async function() {
        const newPass = document.getElementById('first-new-password').value;
        const confPass = document.getElementById('first-confirm-password').value;
        const err = document.getElementById('first-reset-error');
        err.style.display = 'none';
        
        if (!newPass) {
            err.textContent = 'Nova senha é obrigatória';
            err.style.display = 'block';
            return;
        }
        if (newPass !== confPass) {
            err.textContent = 'As senhas não coincidem';
            err.style.display = 'block';
            return;
        }
        
        try {
            await api('POST', '/api/v1/auth/reset-password-first', { newPassword: newPass });
            mostrarEntrada(false);
            initApp();
        } catch (e) {
            err.textContent = e.message || 'Falha ao redefinir senha';
            err.style.display = 'block';
        }
    }

window.doForgotPasswordRequest = async function() {
        const email = document.getElementById('forgot-email').value;
        const err = document.getElementById('forgot-error');
        const success = document.getElementById('forgot-success');
        err.style.display = 'none';
        success.style.display = 'none';
        
        if (!email) {
            err.textContent = 'E-mail é obrigatório';
            err.style.display = 'block';
            return;
        }
        
        try {
            const res = await api('POST', '/api/v1/auth/forgot-password', { email });
            success.textContent = res.message || 'Código enviado!';
            success.style.display = 'block';
            
            if (res.reset_token) {
                document.getElementById('forgot-code').value = res.reset_token;
            }
            
            document.getElementById('forgot-email-step').style.display = 'none';
            document.getElementById('forgot-code-step').style.display = 'flex';
        } catch (e) {
            err.textContent = e.message || 'Falha ao solicitar código';
            err.style.display = 'block';
        }
    }

window.doForgotPasswordReset = async function() {
        const code = document.getElementById('forgot-code').value;
        const newPass = document.getElementById('forgot-new-password').value;
        const err = document.getElementById('forgot-error');
        err.style.display = 'none';
        
        if (!code || !newPass) {
            err.textContent = 'Código e nova senha são obrigatórios';
            err.style.display = 'block';
            return;
        }
        
        try {
            const email = document.getElementById('forgot-email').value;
            await api('POST', '/api/v1/auth/reset-password', { email, token: code, newPassword: newPass });
            const res = await api('POST', '/api/v1/auth/login', { email, password: newPass });
            S.token = res.token; S.user = res.user; S.otPermissoes = null;
            localStorage.setItem('niso_token', res.token);
            localStorage.setItem('niso_user', JSON.stringify(res.user));
            
            mostrarEntrada(false);
            initApp();
        } catch (e) {
            err.textContent = e.message || 'Falha ao redefinir senha';
            err.style.display = 'block';
        }
    }

window.signEvidence = async function(evidenceId, role, fileHash) {
        if (!evidenceId) {
            showToast('Não é possível assinar: ID da evidência inválido.', 'error');
            return;
        }
        const name = await window.pedirTexto(`Digite seu nome completo para assinar eletronicamente como ${role.toUpperCase()}.`, { titulo: 'Assinar evidência' });
        if (!name) return;
        const password = await window.pedirTexto(`Digite sua senha de login para confirmar a assinatura eletrônica como ${role.toUpperCase()}.`, { titulo: 'Assinar evidência', rotulo: 'Assinar', tipo: 'password' });
        if (!password) return;
        
        try {
            await api('PUT', `/api/v1/evidence/${evidenceId}/approve`, { role, approved_by: name, password, file_hash: fileHash });
            showToast(`Assinatura registrada com sucesso como ${role.toUpperCase()}!`);
            const c = document.getElementById('main-content');
            const h = document.getElementById('header-title');
            const a = document.getElementById('header-actions');
            if (c && h && a && S.view === 'evidence') {
                await renderEvidence(c, h, a);
            }
        } catch(e) {
            showToast('Erro ao registrar assinatura: ' + e.message, 'error');
        }
    }

// scope_changes.status nasce 'Pending' (schema.sql); ainda não há fluxo que aprove.
const STATUS_ESCOPO = { Pending: 'Pendente', Approved: 'Aprovada', Rejected: 'Rejeitada' };

window.openScopeChangeModal = async function(projectId, projData) {
        let history = [];
        try {
            // A rota devolve a lista crua de scope_changes (projects.ts:746-750).
            const res = await api('GET', `/api/v1/projects/${projectId}/scope-changes`);
            if (Array.isArray(res)) history = res;
        } catch (e) { /* secundário: o formulário de mudança abre sem o histórico */ }

        openModal(`
            <div class="modal-header"><span class="modal-title">Alteração de Escopo (Cláusula 6.3)</span></div>
            <div class="form-group">
                <label class="form-label">Escopo Atual do Projeto</label>
                <textarea class="form-input" readonly rows="2" style="background:rgb(var(--wash) / 0.02);color:var(--text-dim);resize:none">${escapeHTML(projData.scope || 'Nenhum escopo definido')}</textarea>
            </div>
            <div class="form-group">
                <label class="form-label">Novo Escopo Proposto</label>
                <textarea class="form-input" id="scope-new" rows="2" placeholder="Descreva o novo escopo do SGSI..."></textarea>
            </div>
            <div class="form-group">
                <label class="form-label">Motivo da Mudança</label>
                <input class="form-input" id="scope-reason" placeholder="Ex: Inclusão de nova API de pagamentos no escopo">
            </div>
            <div class="form-group">
                <label class="form-label">Avaliação de Impacto na Segurança da Informação</label>
                <textarea class="form-input" id="scope-impact" rows="2" placeholder="Quais novos riscos ou mudanças de ativos essa alteração traz?"></textarea>
            </div>
            <div class="form-group">
                <label class="form-label">Solicitado por</label>
                <input class="form-input" id="scope-approved-by" placeholder="Ex: João (ness.) / CISO Cliente">
            </div>
            
            <button class="btn btn-primary" style="width:100%;margin-top:1rem" data-action="submitScopeChange" data-args='${escapeHTML(JSON.stringify([projectId, projData.scope || '']))}'>Registrar Alteração</button>

            <div style="margin-top:1.5rem; border-top:1px solid rgb(var(--wash) / 0.08); padding-top:1rem">
                <h4 style="font-family:'Montserrat',sans-serif;font-size:0.7rem;color:var(--accent-text);margin-bottom:0.5rem;text-transform:uppercase;letter-spacing:0.05em">Histórico de Alterações de Escopo</h4>
                <div style="font-size:var(--fs-xs); color:var(--text-dim); max-height:100px; overflow-y:auto; line-height:1.4">
                    ${history.length ? history.map((c, i) => `
                        <div style="padding:0.3rem 0; border-bottom:1px dashed rgb(var(--wash) / 0.03)">
                            <strong>${escapeHTML(STATUS_ESCOPO[c.status] || c.status || 'Pendente')}</strong> (${formatarData(c.created_at)}) - Solicitado por: ${escapeHTML(c.requested_by)}<br>
                            <strong>Motivo:</strong> ${escapeHTML(c.reason)}<br>
                            <strong>Impacto de Seg.:</strong> ${escapeHTML(c.impact_analysis)}<br>
                            <strong>Novo Escopo:</strong> ${escapeHTML(c.change_description)}
                        </div>
                    `).join('') : 'Sem alterações de escopo registradas.'}
                </div>
            </div>
        `);
    }

window.submitScopeChange = async function(projectId, prevScope) {
        const body = {
            previous_scope: prevScope,
            new_scope: document.getElementById('scope-new').value,
            change_reason: document.getElementById('scope-reason').value,
            security_impact: document.getElementById('scope-impact').value,
            approved_by: document.getElementById('scope-approved-by').value
        };
        if (!body.new_scope || !body.change_reason || !body.approved_by) {
            showToast('Preencha todos os campos obrigatórios.', 'error');
            return;
        }
        // Nomes do scopeChangeSchema (src/schemas/domain.ts:294-301). Os da tela davam 400 sempre.
        try {
            await api('POST', `/api/v1/projects/${projectId}/scope-changes`, {
                change_description: body.new_scope,
                reason: body.change_reason,
                impact_analysis: body.security_impact,
                requested_by: body.approved_by,
            });
        } catch (e) {
            showToast('Erro ao registrar a alteração de escopo: ' + e.message, 'error');
            return;
        }

        // A solicitação fica pendente: o escopo vigente do projeto não muda aqui.
        showToast('Solicitação de mudança de escopo registrada (pendente)');
        forceCloseModal(); render();
    }

window.renderSelfServiceAssessment = async function renderSelfServiceAssessment(token) {
        const c = document.getElementById('content');
        const sidebar = document.querySelector('.sidebar');
        const header = document.querySelector('.header');
        if (sidebar) sidebar.style.display = 'none';
        if (header) header.style.display = 'none';
        document.querySelector('.main').style.marginLeft = '0';

        c.innerHTML = '<div style="max-width:700px;margin:2rem auto;padding:0 1rem"><div style="text-align:center;color:var(--muted)">Carregando assessment...</div></div>';

        try {
            const r = await fetch(API_BASE + '/api/v1/assessments/public/' + encodeURIComponent(token));
            const data = await r.json().catch(() => ({}));
            if (!r.ok) throw new Error(data.error || 'Link invalido ou expirado');

            // Group existing answers by block
            const existingByBlock = {};
            (data.answers || []).forEach(a => {
                if (!existingByBlock[a.block]) existingByBlock[a.block] = {};
                existingByBlock[a.block][a.question_key] = a.answer;
            });

            // ponytail: reuse ASSESSMENT_BLOCKS from the main app
            const blocks = typeof ASSESSMENT_BLOCKS !== 'undefined' ? ASSESSMENT_BLOCKS : [];
            if (!blocks.length) {
                c.innerHTML = '<div style="max-width:700px;margin:2rem auto;text-align:center;color:var(--danger-ink)">Não foi possível carregar as perguntas do levantamento. Recarregue a página.</div>';
                return;
            }

            window._ssToken = token;
            window._ssData = data;
            window._ssBlock = 0;
            window._ssAnswers = existingByBlock;

            renderSelfServiceBlock(c, blocks);
        } catch(e) {
            c.innerHTML = `<div style="max-width:700px;margin:2rem auto;text-align:center">
                <div class="logo" style="font-size:2rem;margin-bottom:1rem">n<span style="color:var(--accent)">.</span>ISO</div>
                <div style="color:var(--danger-ink)">${escapeHTML(e.message)}</div>
            </div>`;
        }
    }

window.renderSelfServiceBlock = function renderSelfServiceBlock(c, blocks) {
        const idx = window._ssBlock;
        const block = blocks[idx];
        if (!idx && idx !== 0 || !block) return;

        const existing = window._ssAnswers[block.block] || {};
        const total = blocks.length;

        c.innerHTML = `<div style="max-width:700px;margin:2rem auto;padding:0 1rem" class="fade-in">
            <div style="text-align:center;margin-bottom:2rem">
                <div class="logo" style="font-size:1.5rem;margin-bottom:0.5rem">n<span style="color:var(--accent)">.</span>iso</div>
                <div style="font-size:0.75rem;color:var(--muted)">Assessment Self-Service para ${escapeHTML(window._ssData.client_name)}</div>
                <div style="margin-top:0.5rem;font-size:var(--fs-xs);color:var(--muted)">Bloco ${idx + 1} de ${total}</div>
                <div style="height:4px;background:rgb(var(--wash) / 0.1);margin-top:0.75rem">
                    <div style="width:100%;height:100%;background:var(--accent);transform-origin:left;transform:scaleX(${((idx + 1) / total).toFixed(3)});transition:transform var(--slow)"></div>
                </div>
            </div>
            <div class="card" style="padding:1.5rem">
                <div style="font-family:'Montserrat',sans-serif;font-weight:500;font-size:0.85rem;margin-bottom:1.25rem">${escapeHTML(block.title)}</div>
                ${block.questions.map((q, qi) => {
                    const val = existing[q.key] || '';
                    if (q.type === 'yesno') {
                        return `<div class="form-group"><label class="form-label">${escapeHTML(q.text)}</label>
                            <select class="form-input ss-answer" data-key="${q.key}">
                                <option value="">Selecione</option>
                                <option value="yes" ${val === 'yes' ? 'selected' : ''}>Sim</option>
                                <option value="no" ${val === 'no' ? 'selected' : ''}>Não</option>
                            </select></div>`;
                    } else if (q.type === 'select' && q.options) {
                        return `<div class="form-group"><label class="form-label">${escapeHTML(q.text)}</label>
                            <select class="form-input ss-answer" data-key="${q.key}">
                                <option value="">Selecione</option>
                                ${q.options.map(o => `<option value="${escapeHTML(o)}" ${val === o ? 'selected' : ''}>${escapeHTML(o)}</option>`).join('')}
                            </select></div>`;
                    } else {
                        return `<div class="form-group"><label class="form-label">${escapeHTML(q.text)}</label>
                            <input class="form-input ss-answer" data-key="${q.key}" value="${escapeHTML(val)}" placeholder="Sua resposta"></div>`;
                    }
                }).join('')}
            </div>
            <div style="display:flex;justify-content:space-between;margin-top:1rem">
                ${idx > 0 ? '<button class="btn" data-action="ssPrev">Anterior</button>' : '<div></div>'}
                <button class="btn btn-primary" data-action="ssNext">${idx < total - 1 ? 'Próximo' : 'Concluir Assessment'}</button>
            </div>
        </div>`;
    }

window.ssPrev = function() {
        const blocks = typeof ASSESSMENT_BLOCKS !== 'undefined' ? ASSESSMENT_BLOCKS : [];
        if (window._ssBlock > 0) { window._ssBlock--; renderSelfServiceBlock(document.getElementById('content'), blocks); }
    }

window.ssNext = async function() {
        const blocks = typeof ASSESSMENT_BLOCKS !== 'undefined' ? ASSESSMENT_BLOCKS : [];
        const block = blocks[window._ssBlock];
        const els = document.querySelectorAll('.ss-answer');
        const answers = [];
        els.forEach(el => {
            answers.push({ question_key: el.dataset.key, question: '', answer: el.value || '', notes: '' });
        });

        // Save to existing answers map
        if (!window._ssAnswers[block.block]) window._ssAnswers[block.block] = {};
        answers.forEach(a => { window._ssAnswers[block.block][a.question_key] = a.answer; });

        // Save to API. Falhou: fica no bloco e diz o motivo (antes concluia sem ter salvo).
        try {
            const r = await fetch(API_BASE + '/api/v1/assessments/public/' + encodeURIComponent(window._ssToken) + '/answers', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ block: block.block, answers })
            });
            if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || `HTTP ${r.status}`);
        } catch (e) {
            showToast('Não foi possível salvar as respostas: ' + e.message, 'error');
            return;
        }

        if (window._ssBlock < blocks.length - 1) {
            window._ssBlock++;
            renderSelfServiceBlock(document.getElementById('content'), blocks);
        } else {
            document.getElementById('content').innerHTML = `<div style="max-width:700px;margin:3rem auto;text-align:center" class="fade-in">
                <div class="logo" style="font-size:2rem;margin-bottom:1rem">n<span style="color:var(--accent)">.</span>ISO</div>
                <div style="font-size:1.2rem;font-weight:500;color:var(--success);margin-bottom:0.5rem">Levantamento concluído</div>
                <div style="color:var(--muted);font-size:0.75rem">Obrigado por completar o assessment. Seu consultor entrara em contato com os proximos passos.</div>
            </div>`;
        }
    }

window.PHASE_PLAYBOOKS = {
    0: { obj: "Mobilização e Mandato (Cláusula 5.1)", guideline: "Definir o patrocinador do projeto (Executive Sponsor), formalizar a equipe de implementação e assinar a Carta de Mandato. O kick-off formaliza o comprometimento da alta direção com o SGSI." },
    1: { obj: "Entrevista Executiva (Cláusula 5.2 & 6.2)", guideline: "Conduzir reuniões com C-Level para entender o apetite de risco da organização, os objetivos estratégicos de negócio e obter inputs diretos para a elaboração da Política de Segurança da Informação." },
    2: { obj: "Entrevistas por Trilha (Cláusula 7.2)", guideline: "Realizar o mapeamento das trilhas de TI, RH, Jurídico e Operações. O objetivo é entender a rotina de cada área e coletar evidências iniciais de procedimentos já existentes." },
    3: { obj: "Definição de Escopo (Cláusula 4.3)", guideline: "Mapear de forma precisa e documentada os limites físicos, organizacionais e tecnológicos do SGSI. Quaisquer exclusões de controles ou áreas devem ser tecnicamente justificadas no documento de escopo." },
    4: { obj: "Análise de lacunas (Cláusula 6.1)", guideline: "Comparar a maturidade atual dos processos internos com os 93 controles da ISO 27001:2022. Identificar 'Quick Wins' (melhorias rápidas e de baixo custo) para iniciar a adequação com impacto." },
    5: { obj: "Governança e Papéis (Cláusula 5.3)", guideline: "Nomear formalmente os papéis-chave do SGSI, como o DPO (Encarregado) e o CISO (Responsável por Segurança). Criar e publicar a Matriz RACI de responsabilidades de segurança." },
    6: { obj: "Contexto e Partes Interessadas (Cláusula 4.1 & 4.2)", guideline: "Conduzir a análise de ambiente interno e externo (SWOT) e identificar os requisitos legais (ex: LGPD, resoluções ANPD) e contratuais com clientes e parceiros." },
    7: { obj: "Inventário de Ativos e Dados (Controle A.5.9)", guideline: "Listar e classificar todos os ativos de informação, softwares, hardwares e dados pessoais (RoPA). Atribuir owners (proprietários) para cada ativo do SGSI/SGPI." },
    8: { obj: "Mapeamento de Processos", guideline: "Desenhar os principais fluxos de dados e processos de negócio, documentando como a informação entra, é processada e sai da organização, identificando pontos críticos de risco." },
    9: { obj: "Riscos de Segurança (Cláusula 6.1.2)", guideline: "Identificar ameaças e vulnerabilidades para cada ativo do inventário. Calcular o risco bruto usando a metodologia impacto × probabilidade e mapear os controles mitigadores do Anexo A." },
    10: { obj: "Riscos de Privacidade (ISO 27701)", guideline: "Avaliar os riscos relacionados à privacidade dos dados de titulares (PII). Conduzir DPIA/RIPD para os fluxos identificados como de alto risco para os direitos dos titulares." },
    11: { obj: "Tratamento de Riscos (Cláusula 6.1.3)", guideline: "Definir a opção de tratamento (Evitar, Transferir, Aceitar ou Mitigar) para cada risco. Elaborar o Plano de Tratamento de Riscos (RTP) com cronogramas e responsáveis." },
    12: { obj: "SoA do SGSI (Cláusula 6.1.3d)", guideline: "Elaborar a Declaração de Aplicabilidade (SoA) para os 93 controles da ISO 27001:2022. Todo controle excluído deve possuir uma justificativa robusta aprovada pela direção." },
    13: { obj: "SoA do SGPI (ISO 27701)", guideline: "Mapear e justificar a aplicabilidade dos controles adicionais de privacidade da ISO 27701 (Anexos A e B), gerando o Statement of Applicability específico para dados pessoais." },
    14: { obj: "Arquitetura Documental (Cláusula 7.5)", guideline: "Estruturar o padrão de nomenclatura, versionamento e templates oficiais de políticas e procedimentos do SGSI, criando a Lista Mestra de Documentos." },
    15: { obj: "Controles Organizacionais (Anexo A.5)", guideline: "Redigir e publicar as políticas organizacionais de SI. Implementar processos de gestão de acessos e monitoramento de ativos organizacionais de SI." },
    16: { obj: "Controles de Pessoas (Anexo A.6)", guideline: "Implementar background check no onboarding de novos funcionários, termos de confidencialidade (NDA) obrigatórios e processos de desligamento seguro (offboarding)." },
    17: { obj: "Controles Físicos (Anexo A.7)", guideline: "Definir perímetros físicos de segurança, controles de acesso de visitantes (biometria/crachá), monitoramento por CFTV e procedimentos de descarte de mídia física." },
    18: { obj: "Controles Tecnológicos (Anexo A.8)", guideline: "Implementar criptografia de dados (trânsito/repouso), antivírus/EDR corporativo, gerenciamento de patches e centralização de logs para auditoria de segurança." },
    19: { obj: "Desenvolvimento Seguro (Controle A.8.25)", guideline: "Criar a Política de Desenvolvimento Seguro (SSDLC). Configurar code reviews obrigatórios e integrar scanners de código estático (SAST) na esteira CI/CD." },
    20: { obj: "Cloud, DevOps e SRE (Controle A.5.23)", guideline: "Garantir a segurança dos serviços em nuvem AWS. Configurar o princípio de menor privilégio no IAM e ativar alarmes de monitoramento no CloudTrail." },
    21: { obj: "Programa de Privacidade (ISO 27701)", guideline: "Estruturar o SGPI: nomear formalmente o encarregado (DPO), manter o RoPA (registro das operações de tratamento) e o processo de DPIA para tratamentos de alto risco. Definir se o SGPI será certificado de forma autônoma (27701:2025, 2ª edição) ou integrado ao SGSI 27001." },
    22: { obj: "Privacy by Design (ISO 27701)", guideline: "Integrar requisitos de privacidade desde a concepção de novos produtos ou sistemas. Garantir a minimização de dados pessoais coletados." },
    23: { obj: "Direitos dos Titulares (ISO 27701)", guideline: "Criar e divulgar o canal oficial para titulares exercerem seus direitos (confirmação, acesso, exclusão). Definir o SLA de resposta legal." },
    24: { obj: "Consentimento e Bases Legais (ISO 27701)", guideline: "Mapear as bases legais de todas as operações de tratamento. Implementar cookie banner e fluxos de consentimento revogáveis e transparentes." },
    25: { obj: "Retenção e Descarte (Controle A.8.10)", guideline: "Elaborar a Tabela de Temporalidade de dados. Implementar rotinas (manuais ou automatizadas) para descarte seguro e definitivo de informações expiradas." },
    26: { obj: "Transferências e Compartilhamento", guideline: "Mapear compartilhamentos com terceiros e transferências internacionais de dados, exigindo cláusulas contratuais padrão (SCCs) adequadas." },
    27: { obj: "Fornecedores e Operadores (Controle A.5.19)", guideline: "Auditar a postura de segurança e privacidade dos fornecedores críticos. Exigir e assinar acordos de tratamento de dados (DPAs) com fornecedores." },
    28: { obj: "Incidentes (Controles A.5.24 a A.5.28)", guideline: "Formalizar o plano de resposta a incidentes. Definir severidade, canais de comunicação, comitê de crise (CSIRT) e o fluxo de notificação à ANPD (em até 72h)." },
    29: { obj: "Treinamento (Controle A.6.3)", guideline: "Elaborar material e aplicar treinamento anual obrigatório de segurança da informação e privacidade para 100% dos colaboradores da empresa." },
    30: { obj: "Monitoramento e Métricas (Cláusula 9.1)", guideline: "Definir indicadores-chave de performance (KPIs) do SGSI, acompanhar a eficácia dos controles e gerar relatórios periódicos para a diretoria." },
    31: { obj: "Auditoria Interna (Cláusula 9.2)", guideline: "Executar a auditoria interna do SGSI contra todos os requisitos da norma ISO 27001. Deve ser feita por profissional independente qualificado." },
    32: { obj: "Não Conformidades (Cláusula 10.1)", guideline: "Investigar as causas-raiz de quaisquer desvios encontrados na auditoria e abrir planos de Ação Corretiva (CAPAs) para eliminar recorrências." },
    33: { obj: "Análise Crítica pela Direção (Cláusula 9.3)", guideline: "Conduzir a reunião de análise crítica anual liderada pelo CEO para avaliar o desempenho do SGSI e aprovar melhorias e orçamentos." },
    34: { obj: "Readiness Review", guideline: "Definir a(s) norma(s) no escopo do certificado antes de contratar a certificadora: ISO 27001, ISO 27701 de forma autônoma (2ª edição, 27701:2025) ou integrado 27001+27701 — a escolha do escopo determina quais entregáveis e evidências o Stage 1 vai revisar. Revisar todos os entregáveis do SGSI/SGPI e confirmar que políticas e evidências mínimas estão disponíveis." },
    35: { obj: "Preparação Stage 1", guideline: "Organizar e compilar a documentação do sistema conforme o escopo do certificado (SGSI e/ou SGPI): Escopo, Política, SoA, RoPA/DPIA quando 27701 no escopo, e BCP — para envio ao auditor externo da certificadora." },
    36: { obj: "Correções Pós-Stage 1", guideline: "Tratar quaisquer apontamentos ou não conformidades levantadas pelo auditor na auditoria documental de Estágio 1." },
    37: { obj: "Preparação Stage 2", guideline: "Consolidar a documentação obrigatória do SGSI/SGPI (conforme o escopo do certificado) e organizar as evidências rastreáveis por controle. Confirmar que as NCs do Estágio 1 foram tratadas e que a auditoria interna/simulado cobriu o escopo do certificado." },
    38: { obj: "Atendimento ao Auditor", guideline: "Preparar owners de controle e entrevistados, definir a interface que conduz a evidência durante a auditoria e acordar reunião de abertura e logística (acessos, salas, remoto). Alinhar-se ao foco indicado pelo organismo para o Estágio 2." },
    39: { obj: "Pós-Auditoria", guideline: "Mapear as não conformidades do Estágio 2, submeter plano de ação corretiva (causa raiz + correção) ao organismo e acordar o prazo para evidenciar a eficácia. Sem parecer de certificação — isso é prerrogativa do organismo acreditado." },
    40: { obj: "Manutenção e Supervisão", guideline: "Manter o SGSI/SGPI vivo após o certificado (conforme o escopo): calendário de auditorias de supervisão (surveillance), programa de auditoria interna do próximo ciclo, reavaliação de riscos residuais na análise crítica e planejamento da recertificação ao fim do ciclo de 3 anos." }
};

window.initApp = window.initApp || function() {};
new MutationObserver(function() {
    document.querySelectorAll('[onclick]').forEach(function(el) {
        if (!['A','BUTTON','INPUT','SELECT','TEXTAREA'].includes(el.tagName)) {
            if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0');
            if (!el.hasAttribute('role')) el.setAttribute('role', 'button');
            if (!el._a11yKey) {
                el._a11yKey = true;
                el.addEventListener('keydown', function(e) {
                    var tag = (e.target||{}).tagName;
                    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
                    if (e.key === 'Enter' || e.key === ' ') { el.click(); e.preventDefault(); }
                });
            }
        }
    });
}).observe(document.body, { childList: true, subtree: true });

window.initApp();
