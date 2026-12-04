// Marca e título certos no primeiro quadro: o login.html traz a marca do n.iso e só o bundle (aplicarCasca, src/produto.js) a
// troca. Este script de mesma origem (dentro do CSP `script-src 'self'`) aplica o mesmo, pelo caminho, antes da primeira pintura.
// Os textos repetem os de aplicarCasca de propósito (o bundle não carrega aqui); frontend/test/aterrissagem.test.js compara os dois.
(function () {
    var m = /^\/(iso|privacy|ot)(\/|$)/.exec(location.pathname || '/');
    var p = m ? m[1] : '360';
    var titulos = { '360': 'n.360 | ness.', iso: 'n.iso | ness. Agentic GRC', privacy: 'n.privacy | ness. Privacidade', ot: 'n.ot | ness. ARCiber' };
    document.title = titulos[p];
    document.querySelectorAll('.entry-mark, .login-brand-logo').forEach(function (el) { el.innerHTML = 'n<span>.</span>' + p; });
    if (p === 'iso') return;
    var abertura = {
        '360': ['Segurança da informação e privacidade, num só lugar.', 'A plataforma onde sua empresa e a ness<span class="entry-dot">.</span> trabalham juntas. Os módulos n.iso (conformidade ISO 27001 e 27701), n.privacy (LGPD) e n.ot (segurança de OT) usam o mesmo cadastro.'],
        privacy: ['Privacidade e LGPD conduzidas, do inventário à resposta ao titular.', 'O ambiente onde sua empresa e a ness<span class="entry-dot">.</span> trabalham juntas: tratamentos, terceiros, pedidos do titular e incidentes em um só lugar.'],
        ot: ['Segurança cibernética do ARCiber, pela rotina operacional RO-CB.BR.01 do ONS.', 'O ambiente onde sua empresa e a ness<span class="entry-dot">.</span> conduzem o levantamento e a conformidade de OT.'],
    }[p];
    var t = document.querySelector('.entry-title');
    var l = document.querySelector('.entry-lede');
    if (t) t.textContent = abertura[0];
    if (l) l.innerHTML = abertura[1];
})();
