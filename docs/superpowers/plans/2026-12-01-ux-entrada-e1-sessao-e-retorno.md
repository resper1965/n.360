# UX Entrada E-1: sessão e retorno — plano

Escopo: ENT-05 e a parte de ENT-04 do fluxo de entrada, com D-32 e PR-20. Nada além disso.

Decisões:
- Só `/auth/me` (ou o teto de 24 h / inatividade, que o servidor devolve como 401) encerra a sessão. Um 401 de outra rota registra a rota (`console.warn`, sem query string) e confirma em `/auth/me`; só desloga se a confirmação também der 401. Falha de rede na confirmação não desloga.
- `doLogout({ forcado: true })` mostra "Sua sessão terminou. Entre de novo para continuar." em `#login-error` (`role="alert"`) e guarda `{ userId, view, projectId, produto }` em `sessionStorage` (`niso_retorno`). `doLogout()` sem argumento (botão, atalho) continua sendo saída voluntária e apaga o retorno. O despacho de `data-action` passa argumentos que não são `{forcado:true}`, por isso o gatilho é esse objeto exato.
- `initApp`, depois de `loadAll`, consome o retorno: só vale para a MESMA pessoa (`userId`), no MESMO módulo, e o projeto só volta se está na lista da pessoa (`S.projects`). O retorno é apagado sempre que consumido, inclusive com outra pessoa.
- O poll de 60 s já passa por `api()`; passa pelo mesmo caminho e agora avisa.

## Tarefa 1: api.js decide pelo `/auth/me`

Teste (`frontend/test/api.test.js`, bloco "401 e logout automatico"):

```js
it('401 de rota comum com sessão viva em /auth/me: não desloga e registra a rota', async () => {
    window.doLogout = vi.fn();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    fetchMock.mockImplementation(async (url) => String(url).endsWith('/auth/me')
        ? resposta({ ok: true, user: { id: 'u1' } }) : resposta({ error: 'Unauthorized' }, { status: 401 }));
    await expect(api('GET', '/api/v1/projects?x=1')).rejects.toMatchObject({ status: 401, codigo: 'rota' });
    expect(window.doLogout).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('/api/v1/projects'));
    expect(warn.mock.calls[0][0]).not.toContain('x=1');
});
it('401 confirmado em /auth/me: desloga como forçado, uma vez só com várias chamadas', async () => {
    window.doLogout = vi.fn();
    S.token = 't';
    fetchMock.mockResolvedValue(resposta({ error: 'Unauthorized' }, { status: 401 }));
    await Promise.allSettled([api('GET', '/api/v1/a'), api('GET', '/api/v1/b')]);
    expect(window.doLogout).toHaveBeenCalledTimes(1);
    expect(window.doLogout).toHaveBeenCalledWith({ forcado: true });
});
it('confirmação sem rede: não desloga', ...);
it('401 do próprio /auth/me desloga sem confirmar', ...);
```

Código (`api.js`): `sessaoTerminada` vira `async (data, detalhe, rota)`; os dois chamadores (`api()` e `ot-levantamento.js`) usam `throw await`. Confirmação única em voo (`confirmando`), `fetch` direto.

## Tarefa 2: `doLogout` forçado mostra o aviso e guarda o retorno

Teste (`frontend/test/globals-contrato.test.js`): `doLogout({forcado:true})` com `S.user={id:'u1'}`, `S.view='risks'`, `S.activeProject={id:'p1'}` mostra o texto em `#login-error` com `role=alert`, grava `niso_retorno`; `doLogout()` simples não mostra e apaga o retorno; segunda chamada forçada (sem `S.user`) não sobrescreve o retorno.

## Tarefa 3: `initApp` volta à tela e ao projeto

Teste (mesmo arquivo): `consumirRetorno` (exportado em `window` para teste) devolve a tela e o projeto da mesma pessoa; recusa outra pessoa, outro módulo, projeto fora da lista; apaga sempre.

Código: `initApp` chama `window.consumirRetorno()` após `loadAll`, restaura `S.activeProject`/`niso_activeProject` e faz `navigate(view)` quando não há `?tela=`, aviso ou Bancada pedidos. O `catch` de `/auth/me` não repete o logout quando `api()` já o fez (`codigo === 'sessao'`).

## Tarefa 4: CHANGELOG e suíte inteira

`cd frontend && npx vitest run`. E2E não cabe aqui (o gate usa a porta 8787): fica registrado como não coberto.
