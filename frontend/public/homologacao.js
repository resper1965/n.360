// Questionário de homologação do fornecedor (homologacao.html). Sem sessão: a credencial é o token do link, que chega no
// FRAGMENTO (#token): o navegador não o manda ao servidor nem o põe no Referer. Ele sai da barra na hora
// (history.replaceState), fica nesta variável (e na sessão da aba, para o F5) e vai só no CORPO das rotas de
// src/routes/public-homologacao.ts. Nunca em URL nem no console.
//
// Script clássico servido como está (public/): nada de import, nenhum handler inline (CSP script-src 'self'). Todo dado do
// servidor entra por textContent ou por esc().
(function () {
    const INVALIDO = 'Link inválido ou expirado';
    const GUARDA = 'homologacao-token';
    const OPCOES = [['sim', 'Sim'], ['nao', 'Não'], ['parcial', 'Parcial'], ['na', 'Não se aplica']];

    // Cópia de `visiveis` (as outras: src/services/homologacao-condicao.ts e frontend/src/homologacao-visiveis.js). As três são conferidas
    // com os mesmos casos (test/fixtures/homologacao-visiveis.json): mudar a regra é mudar as três.
    const ABRE = { positiva: ['sim', 'parcial'], negativa: ['nao'] };
    const MAX_NIVEIS = 5;
    function visiveis(perguntas, dadas) {
        const porId = new Map(perguntas.map((p) => [p.id, p]));
        const ve = (p, nivel) => {
            if (!p.depende_de || !p.abre_com) return true;
            if (nivel >= MAX_NIVEIS) return false;
            const mae = porId.get(p.depende_de);
            return !!mae && (ABRE[p.abre_com] || []).includes((dadas[mae.id] && dadas[mae.id].resposta) || '') && ve(mae, nivel + 1);
        };
        return new Set(perguntas.filter((p) => ve(p, 0)).map((p) => p.id));
    }
    let perguntasDoEnvio = [];
    const MAX_ARQUIVO = 10 * 1024 * 1024;
    const TIPOS_ACEITOS = '.pdf,.doc,.docx,.png,.jpg,.jpeg';
    let anexosDoEnvio = {};
    // o que o servidor guarda de justificativa por pergunta (de /ver e do último salvar): só assim se sabe que apagar é mudar
    let guardadas = {};
    let enviando = 0;
    let salvando = false;
    let submetendo = false;
    let anexosTravados = false;
    const tamanho = (n) => (n >= 1024 * 1024 ? `${(n / (1024 * 1024)).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
    const listaDeAnexos = (id) => (anexosDoEnvio[id] || []).map((a) => `<li>${esc(a.file_name)} <span class="hq-anexo-tam">(${esc(tamanho(a.file_size))})</span>
        <button type="button" class="pub-link" data-remover="${esc(a.id)}" aria-label="${esc(`Remover ${a.file_name}`)}">Remover</button></li>`).join('');
    let token = '';
    let cliente = '';
    const guardar = (t) => { try { sessionStorage.setItem(GUARDA, t); } catch { /* sem storage: F5 pede o link de novo */ } };
    const guardado = () => { try { return sessionStorage.getItem(GUARDA) || ''; } catch { return ''; } };
    const esquecer = () => { try { sessionStorage.removeItem(GUARDA); } catch { /* nada a fazer */ } };

    const $ = (id) => document.getElementById(id);
    const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ESC[ch]);

    /** Instante do SQLite ('AAAA-MM-DD HH:MM:SS', UTC) -> DD/MM/AAAA em Brasília. */
    function data(s) {
        if (!s) return '';
        const t = String(s);
        const d = new Date(/^\d{4}-\d{2}-\d{2} \d/.test(t) ? t.replace(' ', 'T') + 'Z' : t);
        return isNaN(d) ? '' : new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric' }).format(d);
    }

    /**
     * POST com o token no corpo. Falha de rede vira null. Quem chama passa o caminho literal
     * (/api/v1/public/homologacao/...): é o que test/contrato-tela-api.test.ts confere contra as rotas.
     */
    async function chamar(caminho, extra) {
        const multipart = extra instanceof FormData;
        if (multipart) extra.append('token', token);
        try {
            return await fetch(caminho, {
                method: 'POST',
                // multipart: o navegador escreve o Content-Type com a borda; fixá-lo aqui quebraria o envio
                ...(multipart ? {} : { headers: { 'Content-Type': 'application/json' } }),
                body: multipart ? extra : JSON.stringify({ token, ...extra }),
                credentials: 'omit',
                cache: 'no-store',
            });
        } catch {
            return null;
        }
    }
    async function lerJson(r) { try { return (await r.json()) || {}; } catch { return {}; } }

    function estado(titulo, texto) {
        $('hq-conteudo').hidden = true;
        $('hq-estado').hidden = false;
        $('hq-estado-titulo').textContent = titulo;
        $('hq-estado-texto').textContent = texto || '';
    }
    function falhou(r) {
        if (!r) return estado('Sem conexão', 'Não foi possível falar com o servidor. Confira a conexão e tente de novo.');
        if (r.status === 404) return estado(INVALIDO, 'O link venceu, já foi usado para enviar as respostas ou foi cancelado. Peça um novo link a quem o enviou.');
        if (r.status === 429) return estado('Muitas tentativas', 'Tente novamente em alguns minutos.');
        return estado('Não foi possível abrir', 'Tente de novo em instantes.');
    }

    function pergunta(p, i, r) {
        const forma = p.forma || 'escolha';
        const nome = `hq-r-${i}`;
        const texto = esc((r && r.justificativa) || '');
        const cabeca = `<fieldset class="hq-pergunta" id="hq-p-${i}" data-pergunta="${esc(p.id)}" data-forma="${esc(forma)}">
            <legend class="hq-texto"><span class="hq-num">${i + 1}.</span> ${esc(p.texto)}</legend>`;
        if (forma === 'texto') {
            return `${cabeca}<label class="hq-just-rotulo" for="${nome}-j">Resposta</label>
                <textarea class="hq-just" id="${nome}-j" rows="3" maxlength="2000">${texto}</textarea></fieldset>`;
        }
        if (forma === 'documento') {
            return `${cabeca}<ul class="hq-anexos" id="${nome}-a">${listaDeAnexos(p.id)}</ul>
                <label class="hq-just-rotulo" for="${nome}-f">Anexar arquivo (PDF, Word, PNG ou JPG; até 10 MB; até 3 arquivos)</label>
                <input class="hq-arquivo" id="${nome}-f" type="file" accept="${TIPOS_ACEITOS}">
                <p class="hq-anexo-erro" role="alert"></p>
                <label class="hq-just-rotulo" for="${nome}-j">Observação (opcional)</label>
                <textarea class="hq-just" id="${nome}-j" rows="2" maxlength="2000">${texto}</textarea></fieldset>`;
        }
        const atual = (r && r.resposta) || '';
        return `${cabeca}<div class="hq-opcoes">${OPCOES.map(([v, rot]) => `<label class="hq-opcao"><input type="radio" name="${nome}" value="${v}"${atual === v ? ' checked' : ''}> ${rot}</label>`).join('')}</div>
            <label class="hq-just-rotulo" for="${nome}-j">Justificativa (opcional)</label>
            <textarea class="hq-just" id="${nome}-j" rows="2" maxlength="2000">${texto}</textarea></fieldset>`;
    }

    /** A pergunta está respondida na tela? Escolha marcada, texto escrito, documento com anexo. A regra única do progresso e da confirmação. */
    function respondidaNaTela(f) {
        if (f.dataset.forma === 'documento') return (anexosDoEnvio[f.dataset.pergunta] || []).length > 0;
        if (f.dataset.forma === 'texto') return !!f.querySelector('textarea').value.trim();
        return !!f.querySelector('input[type="radio"]:checked');
    }

    function mostrarPercentual(d) {
        $('hq-percentual').textContent = `${d.percentual ?? 0}% (${d.respondidas ?? 0} de ${d.total ?? 0} perguntas)`;
        $('hq-progresso').textContent = d.total ? `${d.respondidas ?? 0} de ${d.total} respondidas` : '';
    }

    /** O que está marcado na tela agora (o servidor só conta o que foi salvo). */
    function progressoNaTela() {
        const campos = [...document.querySelectorAll('fieldset[data-pergunta]:not([hidden])')];
        const respondidas = campos.filter(respondidaNaTela).length;
        return { total: campos.length, respondidas, percentual: campos.length ? Math.round((100 * respondidas) / campos.length) : 0, campos };
    }

    /** Esconde a filha cuja mãe não abre, renumera as que ficaram e atualiza o progresso (que é aria-live: o total novo é anunciado). */
    function aplicarVisibilidade() {
        const ve = visiveis(perguntasDoEnvio, respostas());
        let n = 0;
        for (const f of document.querySelectorAll('fieldset[data-pergunta]')) {
            f.hidden = !ve.has(f.dataset.pergunta);
            if (!f.hidden) f.querySelector('.hq-num').textContent = `${++n}.`;
        }
        // tema sem nenhuma pergunta à vista não mostra o título solto
        for (const s of document.querySelectorAll('.hq-tema')) s.hidden = !s.querySelector('fieldset[data-pergunta]:not([hidden])');
        mostrarPercentual(progressoNaTela());
    }

    /** Resposta mudou: o painel de confirmação aberto traria uma lista velha de faltantes, então fecha. */
    function mudou(visibilidade) {
        fecharConfirmacao();
        if (visibilidade) aplicarVisibilidade(); else mostrarPercentual(progressoNaTela());
    }

    function mostrar(d) {
        perguntasDoEnvio = d.perguntas || [];
        anexosDoEnvio = d.anexos || {};
        guardadas = {};
        for (const [id, r] of Object.entries(d.respostas || {})) guardadas[id] = (r && r.justificativa) || '';
        cliente = d.cliente || '';
        $('hq-org').textContent = cliente || 'Questionário de homologação';
        if (cliente) document.title = `Questionário de homologação · ${cliente} | n.360 · ness.`;
        $('hq-meta').textContent = d.expira_em ? `Link válido até ${data(d.expira_em)}` : '';
        $('hq-cliente').textContent = d.cliente || '';
        $('hq-fornecedor').textContent = d.fornecedor || '';
        const respostas = d.respostas || {};
        const porTema = new Map();
        (d.perguntas || []).forEach((p, i) => porTema.set(p.tema, [...(porTema.get(p.tema) || []), [p, i]]));
        $('hq-perguntas').innerHTML = [...porTema.entries()].map(([tema, lista]) => `<section class="hq-tema">
            <h2 class="hq-tema-titulo">${esc(tema)}</h2>
            ${lista.map(([p, i]) => pergunta(p, i, respostas[p.id])).join('')}
        </section>`).join('') || '<p class="hq-vazio">Nenhuma pergunta neste questionário.</p>';
        aplicarVisibilidade();
        $('hq-estado').hidden = true;
        $('hq-conteudo').hidden = false;
    }

    /** Escolha: só as marcadas. Texto e documento: só a justificativa, quando escrita ou apagada (em branco, para o servidor esquecer). As nunca respondidas não vão. */
    function respostas() {
        const out = {};
        for (const f of document.querySelectorAll('fieldset[data-pergunta]')) {
            const just = f.querySelector('textarea').value.trim();
            if (f.dataset.forma === 'texto' || f.dataset.forma === 'documento') {
                // apagado: manda em branco para o servidor esquecer o texto antigo; nunca respondida não vai
                if (just || guardadas[f.dataset.pergunta]) out[f.dataset.pergunta] = { justificativa: just };
                continue;
            }
            const marcada = f.querySelector('input[type="radio"]:checked');
            if (!marcada) continue;
            out[f.dataset.pergunta] = just ? { resposta: marcada.value, justificativa: just } : { resposta: marcada.value };
        }
        return out;
    }

    async function carregar() {
        const r = await chamar('/api/v1/public/homologacao/ver');
        if (!r || r.status !== 200) return falhou(r);
        mostrar(await lerJson(r));
    }

    async function salvar() {
        $('hq-aviso').textContent = '';
        $('hq-msg').textContent = '';
        salvando = true;
        atualizarBotoes();
        try {
            const enviadas = respostas();
            const r = await chamar('/api/v1/public/homologacao/salvar', { respostas: enviadas });
            if (!r || r.status !== 200) {
                if (r && r.status === 404) return falhou(r);
                $('hq-aviso').textContent = 'Não foi possível salvar. Confira as respostas e tente de novo.';
                return;
            }
            for (const [id, v] of Object.entries(enviadas)) guardadas[id] = v.justificativa || '';
            mostrarPercentual(await lerJson(r));
            $('hq-msg').textContent = 'Rascunho salvo.';
        } finally {
            salvando = false;
            atualizarBotoes();
        }
    }

    /**
     * Antes de enviar, a confirmação fica na própria página: o que ficou sem resposta, com um botão para cada pergunta
     * (botão, não âncora: com #hq-p-3 no endereço, o F5 leria "hq-p-3" como token), e "Enviar mesmo assim".
     */
    function pedirConfirmacao() {
        $('hq-aviso').textContent = '';
        $('hq-msg').textContent = '';
        const { campos } = progressoNaTela();
        const faltam = campos.filter((f) => !respondidaNaTela(f));
        $('hq-confirma-titulo').textContent = faltam.length
            ? `${faltam.length === 1 ? 'Falta 1 pergunta' : `Faltam ${faltam.length} perguntas`} sem resposta`
            : 'Enviar as respostas?';
        $('hq-confirma-texto').textContent = faltam.length
            ? 'Você pode voltar a elas agora ou enviar assim. Depois do envio as respostas não podem mais ser alteradas.'
            : `Todas as ${campos.length} perguntas têm resposta. Depois do envio elas não podem mais ser alteradas.`;
        $('hq-faltam').innerHTML = faltam.map((f) => `<li><button type="button" class="pub-link" data-ir="${esc(f.id)}">Pergunta ${esc(f.querySelector('.hq-num').textContent.replace('.', ''))}</button></li>`).join('');
        $('hq-confirma-enviar').textContent = faltam.length ? 'Enviar mesmo assim' : 'Enviar agora';
        $('hq-confirma').hidden = false;
        $('hq-acoes').hidden = true;
        $('hq-confirma-titulo').focus();
    }

    function fecharConfirmacao() {
        $('hq-confirma').hidden = true;
        $('hq-acoes').hidden = false;
    }

    function irPara(id) {
        fecharConfirmacao();
        const f = $(id);
        if (!f) return;
        f.scrollIntoView?.({ block: 'center' });
        f.querySelector('input, textarea')?.focus({ preventScroll: true });
    }

    /**
     * Uma função só decide o que fica desabilitado: arquivo subindo ou saindo, salvamento e envio em curso travam Salvar e Enviar
     * (o envio contaria uma lista de anexos incompleta). Durante o envio das respostas, os campos de arquivo e o Remover também.
     */
    function atualizarBotoes() {
        const ocupado = enviando > 0 || salvando || submetendo;
        for (const id of ['hq-salvar', 'hq-enviar', 'hq-confirma-enviar']) $(id).disabled = ocupado;
        if (anexosTravados === submetendo) return;
        anexosTravados = submetendo;
        for (const b of $('hq-perguntas').querySelectorAll('input[type="file"], button[data-remover]')) b.disabled = submetendo;
    }

    function travarEnvio(delta) {
        enviando += delta;
        atualizarBotoes();
    }

    function redesenharAnexos(f) {
        f.querySelector('.hq-anexos').innerHTML = listaDeAnexos(f.dataset.pergunta);
        mudou(false);
    }

    async function anexarArquivo(entrada) {
        const f = entrada.closest('fieldset[data-pergunta]');
        const erro = f.querySelector('.hq-anexo-erro');
        const arquivo = entrada.files && entrada.files[0];
        erro.textContent = '';
        if (!arquivo) return;
        if (arquivo.size > MAX_ARQUIVO) { erro.textContent = 'O arquivo passa de 10 MB.'; entrada.value = ''; return; }
        const corpo = new FormData();
        corpo.append('pergunta_id', f.dataset.pergunta);
        corpo.append('arquivo', arquivo);
        entrada.disabled = true;
        travarEnvio(1);
        $('hq-msg').textContent = 'Enviando arquivo…';
        let ok = false;
        try {
            const r = await chamar('/api/v1/public/homologacao/anexar', corpo);
            if (r && r.status === 404) return falhou(r);
            const d = r ? await lerJson(r) : {};
            if (!r || r.status !== 201) { erro.textContent = d.error || 'Não foi possível enviar o arquivo. Tente de novo.'; return; }
            anexosDoEnvio[f.dataset.pergunta] = (anexosDoEnvio[f.dataset.pergunta] || []).concat([{ id: d.id, file_name: d.file_name, file_size: d.file_size }]);
            redesenharAnexos(f);
            ok = true;
        } finally {
            entrada.disabled = false;
            entrada.value = '';
            travarEnvio(-1);
            $('hq-msg').textContent = ok ? 'Arquivo anexado.' : '';
            // o navegador tira o foco do campo desabilitado; se a página virou "link inválido", não há para onde voltar
            if (!$('hq-conteudo').hidden) entrada.focus();
        }
    }

    async function removerAnexo(botao) {
        const f = botao.closest('fieldset[data-pergunta]');
        const erro = f.querySelector('.hq-anexo-erro');
        erro.textContent = '';
        $('hq-msg').textContent = '';
        // uma remoção por vez na pergunta: dois cliques seguidos não mandam duas requisições
        const botoes = [...f.querySelectorAll('button[data-remover]')];
        for (const b of botoes) b.disabled = true;
        travarEnvio(1);
        let r;
        try { r = await chamar('/api/v1/public/homologacao/anexo/remover', { anexo_id: botao.dataset.remover }); } finally { travarEnvio(-1); }
        if (r && r.status === 404) return falhou(r);
        if (!r || r.status !== 200) { erro.textContent = 'Não foi possível remover o arquivo. Tente de novo.'; for (const b of botoes) b.disabled = false; return; }
        anexosDoEnvio[f.dataset.pergunta] = (anexosDoEnvio[f.dataset.pergunta] || []).filter((a) => a.id !== botao.dataset.remover);
        redesenharAnexos(f);
        // o botão clicado saiu da página: o foco iria para o corpo
        f.querySelector('input[type="file"]').focus();
        $('hq-msg').textContent = 'Arquivo removido.';
    }

    async function enviar() {
        if (submetendo) return;
        submetendo = true;
        atualizarBotoes();
        let enviado = false;
        try {
            const r = await chamar('/api/v1/public/homologacao/enviar', { respostas: respostas() });
            if (!r || r.status !== 200) {
                if (r && r.status === 404) return falhou(r);
                fecharConfirmacao();
                $('hq-aviso').textContent = 'Não foi possível enviar. Confira as respostas e tente de novo.';
                return;
            }
            const d = await lerJson(r);
            esquecer();
            $('hq-meta').textContent = '';
            const hoje = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date());
            const para = cliente ? `para ${cliente}` : 'para quem pediu';
            estado('Respostas enviadas', `Suas respostas foram enviadas ${para} em ${hoje}, com ${d.respondidas ?? 0} de ${d.total ?? 0} perguntas respondidas. `
                + 'A consultoria que conduz a homologação vai revisar e, se precisar de algum esclarecimento, responde por e-mail. Este link deixa de valer agora; pode fechar a página.');
            $('hq-estado-titulo').focus();
            enviado = true;
        } finally {
            // depois do envio nada reabilita: a página mostra o estado final
            if (!enviado) { submetendo = false; atualizarBotoes(); }
        }
    }

    function iniciar() {
        if (!$('hq-main')) return;
        token = location.hash.slice(1);
        if (token) guardar(token); else token = guardado();
        // some da barra, do histórico e de qualquer cópia do endereço
        if (location.hash) history.replaceState(null, '', location.pathname + location.search);
        $('hq-salvar').addEventListener('click', () => salvar());
        $('hq-enviar').addEventListener('click', pedirConfirmacao);
        $('hq-confirma-voltar').addEventListener('click', fecharConfirmacao);
        $('hq-confirma-enviar').addEventListener('click', () => enviar());
        $('hq-faltam').addEventListener('click', (e) => {
            const b = e.target.closest('button[data-ir]');
            if (b) irPara(b.dataset.ir);
        });
        // o % acompanha a marcação, antes de salvar
        $('hq-perguntas').addEventListener('change', (e) => {
            if (e.target.matches('input[type="file"]')) return anexarArquivo(e.target);
            mudou(true);
        });
        // o texto conta enquanto a pessoa escreve
        $('hq-perguntas').addEventListener('input', (e) => { if (e.target.matches('textarea')) mudou(false); });
        $('hq-perguntas').addEventListener('click', (e) => {
            const b = e.target.closest('button[data-remover]');
            if (b) removerAnexo(b);
        });
        if (!token) return estado(INVALIDO, 'Abra o endereço completo que recebeu, incluindo a parte depois do #.');
        carregar();
    }

    window.homologacaoPublica = { iniciar, visiveis };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
    else iniciar();
})();
