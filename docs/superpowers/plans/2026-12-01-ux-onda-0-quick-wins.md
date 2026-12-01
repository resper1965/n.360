# UX/UI Onda 0: quick wins sem risco (PR-01a) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Corrigir, num PR pequeno e sem decisão pendente, os defeitos de UX/UI de CSS e atributos comprovados pela auditoria (toast de erro, rótulos de MFA, foco da busca da SoA, alvos e cabeçalho no celular, nível de risco do RIPD em português).

**Architecture:** Só frontend estático (`frontend/src/style.css` e três views). Cada correção nasce com um teste de arquivo-fonte no padrão de `frontend/test/tema-claro-css.test.js` (lê o CSS/JS como texto), porque não há DOM de view para montar. Nenhuma mudança de API, de banco nem de classe usada por teste existente.

**Tech Stack:** Vitest (`cd frontend && npx vitest run`), CSS puro, módulos ES.

**Spec:** `/tmp/claude-0/-home-user/0c1d5499-e055-503d-a651-849433c76e01/scratchpad/ux/PLANO-UX-UI.md` (seção 6, Onda 0, PR-01; seção 8.2, itens 1-12). Copiar o plano para `docs/superpowers/` não é parte deste PR.

## Global Constraints

- Design system v2: raio 0, sem sombra, accent `#00ADE8` nunca como texto (usar `--accent-text`), tokens `--danger`, `--focus`.
- Não renomear a classe `toast-error` em `ui.js:222`: 3 testes a afirmam (`formularios-niso.test.js:63`, `novo-projeto.test.js:203`, `globals-ui.test.js:187`). A correção é acrescentar o seletor no CSS.
- Sem nome de cliente ou pessoa real em código, testes, docs ou commits.
- Branch própria, nunca force-push, 1 PR de cada vez, gate de nuvem `bash scripts/ci/gate.sh` antes de pedir o `gate/local`.
- Fora deste PR (PR-01b, depois de ler o código de cada item): acentos, `client`→"Cliente", `toLocaleString`, `login.html`, itens de n.ot, servidor e públicas (itens 13-51 da seção 8.2).

---

### Task 1: Toast de erro com a cor de perigo (UX-T01)

**Files:**
- Modify: `frontend/src/style.css:623`
- Create: `frontend/test/ux-onda0-css.test.js`

**Interfaces:**
- Produces: `frontend/test/ux-onda0-css.test.js` com os helpers `CSS` (texto sem comentários) e `bloco(seletor)` que as Tasks 3 e 4 reutilizam no mesmo arquivo.

- [ ] **Step 1: Escrever o teste que falha**

```js
// Onda 0 da auditoria de UX/UI: o que cada correção de CSS/atributos promete, lido do próprio arquivo-fonte.
import { describe, it, expect } from 'vitest';

// import.meta.glob (não readFileSync + URL): o Vitest daqui não serve import.meta.url como file://.
const CSS = Object.values(import.meta.glob('../src/style.css', { query: '?raw', import: 'default', eager: true }))[0].replace(/\/\*[\s\S]*?\*\//g, '');
// Regra cujo seletor contém `seletor` (primeira ocorrência), até a chave de fechamento.
const bloco = (seletor) => { const i = CSS.indexOf(seletor); if (i < 0) return ''; return CSS.slice(i, CSS.indexOf('}', i) + 1); };

describe('toast', () => {
  it('todo tipo que showToast recebe tem borda própria; "error" usa a cor de perigo', () => {
    for (const tipo of ['success', 'warning', 'danger', 'error']) expect(CSS, `.toast-${tipo}`).toMatch(new RegExp(`\\.toast-${tipo}\\b`));
    expect(bloco('.toast-error')).toContain('border-left-color: var(--danger)');
  });
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `cd /home/user/n.360/frontend && npx vitest run test/ux-onda0-css.test.js`
Expected: FAIL em `.toast-error` (o seletor não existe).

- [ ] **Step 3: Implementar**

Em `frontend/src/style.css:623` trocar

```css
        .toast-danger { border-left-color: var(--danger); }
```

por

```css
        .toast-danger, .toast-error { border-left-color: var(--danger); }
```

- [ ] **Step 4: Rodar e ver passar**

Run: `cd /home/user/n.360/frontend && npx vitest run test/ux-onda0-css.test.js test/formularios-niso.test.js test/novo-projeto.test.js test/globals-ui.test.js`
Expected: PASS (os 3 testes que fixam `.toast-error` continuam verdes).

- [ ] **Step 5: Commit**

```bash
git add frontend/src/style.css frontend/test/ux-onda0-css.test.js
git commit -m "fix(ux): toast de erro com a cor de perigo (showToast 'error' não tinha estilo)"
```

---

### Task 2: Rótulos ligados aos campos (UX-T06: MFA e justificativa do incidente)

**Files:**
- Modify: `frontend/src/views/security.js:64,115,224`
- Modify: `frontend/src/views/titular.js:613`
- Create: `frontend/test/ux-onda0-rotulos.test.js`

**Interfaces:**
- Produces: nada que outras tasks consumam.

- [ ] **Step 1: Escrever o teste que falha**

```js
// Onda 0: os campos de senha/código do MFA e a justificativa do incidente têm nome acessível.
import { describe, it, expect } from 'vitest';

const VIEWS = import.meta.glob('../src/views/{security,titular}.js', { query: '?raw', import: 'default', eager: true });
const security = VIEWS['../src/views/security.js'];
const titular = VIEWS['../src/views/titular.js'];

describe('rótulos do MFA', () => {
  it.each(['mfa-setup-pass', 'mfa-codigo', 'mfa-off-pass'])('o rótulo aponta para #%s', (id) => {
    expect(security).toMatch(new RegExp(`<label class="form-label" for="${id}">`));
  });
});

describe('justificativa do incidente', () => {
  it('#in-aval tem aria-label', () => {
    expect(titular).toMatch(/id="in-aval"[^>]*aria-label="[^"]+"|aria-label="[^"]+"[^>]*id="in-aval"/);
  });
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `cd /home/user/n.360/frontend && npx vitest run test/ux-onda0-rotulos.test.js`
Expected: FAIL (4 casos).

- [ ] **Step 3: Implementar**

`frontend/src/views/security.js:64`:
```js
      <label class="form-label" for="mfa-setup-pass">Confirme sua senha</label>
```
`frontend/src/views/security.js:115`:
```js
      <label class="form-label" for="mfa-codigo">Código de 6 dígitos</label>
```
`frontend/src/views/security.js:224`:
```js
      <label class="form-label" for="mfa-off-pass">Para desativar, confirme sua senha</label>
```
`frontend/src/views/titular.js:613` (acrescentar `aria-label="Justificativa da avaliação"` ao textarea):
```js
<textarea class="form-input" id="in-aval" rows="2" maxlength="5000" aria-label="Justificativa da avaliação" placeholder="Justificativa">
```

- [ ] **Step 4: Rodar e ver passar**

Run: `cd /home/user/n.360/frontend && npx vitest run test/ux-onda0-rotulos.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/views/security.js frontend/src/views/titular.js frontend/test/ux-onda0-rotulos.test.js
git commit -m "fix(ux): rótulos ligados aos campos do MFA e à justificativa do incidente"
```

---

### Task 3: Busca da SoA com anel de foco (UX-T07)

**Files:**
- Modify: `frontend/src/views/compliance.js:838`
- Modify: `frontend/src/style.css:447` (adicionar regra de foco)
- Test: `frontend/test/ux-onda0-css.test.js` (acrescentar)

- [ ] **Step 1: Acrescentar o teste que falha** ao final de `ux-onda0-css.test.js`:

```js
const COMPLIANCE = Object.values(import.meta.glob('../src/views/compliance.js', { query: '?raw', import: 'default', eager: true }))[0];

describe('busca da SoA', () => {
  it('não zera o contorno por estilo inline e o campo tem foco visível', () => {
    const linha = COMPLIANCE.split('\n').find((l) => l.includes('id="soa-search"'));
    expect(linha).not.toMatch(/outline\s*:\s*none/);
    expect(CSS).toMatch(/\.form-input:focus-visible/);
  });
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `cd /home/user/n.360/frontend && npx vitest run test/ux-onda0-css.test.js`
Expected: FAIL (a linha tem `outline:none`; não há `.form-input:focus-visible`).

- [ ] **Step 3: Implementar**

`frontend/src/views/compliance.js:838`: remover só `;outline:none` do `style` do `#soa-search` (o campo passa a usar o contorno do navegador até o CSS abaixo valer).

`frontend/src/style.css`, logo depois da regra `.form-input:focus` (linha 448):

```css
        .form-input:focus-visible, #soa-search:focus-visible { outline: 2px solid var(--focus); outline-offset: 1px; }
```

(`#soa-search` entra no seletor porque o campo não tem a classe `.form-input`.)

- [ ] **Step 4: Rodar e ver passar**

Run: `cd /home/user/n.360/frontend && npx vitest run test/ux-onda0-css.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/views/compliance.js frontend/src/style.css frontend/test/ux-onda0-css.test.js
git commit -m "fix(ux): busca da SoA com anel de foco visível"
```

---

### Task 4: Celular: alvos, cabeçalho e sino (UX-T14, UX-T19, UX-T22, N360-auth-01, N360-shell-09)

**Files:**
- Modify: `frontend/src/style.css:257` (`.login-link`), `:388` (`.header-right`), `:396-397` (`.notif-count`, `.notif-dropdown`), `:413` (`.toggle-context`), `:1882` (`.pn-equiv summary`)
- Modify: `frontend/src/style.css` (um bloco novo no fim, dentro de `@media (max-width: 640px)`)
- Test: `frontend/test/ux-onda0-css.test.js` (acrescentar)

- [ ] **Step 1: Acrescentar o teste que falha**

```js
describe('alvos e cabeçalho no celular', () => {
  it('o link de login e o botão de contexto têm 44 px de alvo', () => {
    expect(bloco('.login-link {')).toMatch(/min-height:\s*44px/);
    expect(bloco('.toggle-context {')).toMatch(/min-height:\s*44px/);
  });
  it('o resumo "Ver como tabela" tem pelo menos 24 px', () => {
    expect(bloco('.pn-equiv summary')).toMatch(/min-height:\s*24px/);
  });
  it('até 640 px o cabeçalho quebra linha e o painel do sino não estoura', () => {
    const i = CSS.lastIndexOf('@media (max-width: 640px)');
    const m = CSS.slice(i);
    expect(m).toMatch(/\.header-right\s*\{[^}]*flex-wrap:\s*wrap/);
    expect(m).toMatch(/\.notif-dropdown\s*\{[^}]*position:\s*fixed/);
  });
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `cd /home/user/n.360/frontend && npx vitest run test/ux-onda0-css.test.js`
Expected: FAIL (4 casos novos).

- [ ] **Step 3: Implementar**

`style.css:257` acrescentar ao fim da regra `.login-link`: `display: inline-block; min-height: 44px; padding: 12px 8px;` (substitui o `padding: 0` existente).

`style.css:413` acrescentar ao `.toggle-context`: `min-height: 44px; padding: 0 12px;`.

`style.css:1882` acrescentar ao `.pn-equiv summary`: `min-height: 24px; padding: 6px 0;`.

`style.css:396` trocar `top: 0; right: 0;` por `top: -4px; right: -4px;` em `.notif-count`.

No fim do arquivo (última `@media (max-width: 640px)` do arquivo, mesma que `gaveta.js` cita), acrescentar dentro do bloco:

```css
    .header-right { flex-wrap: wrap; min-width: 0; }
    .org-sel { max-width: 100%; }
    .notif-dropdown { position: fixed; top: auto; left: 8px; right: 8px; width: auto; }
```

(`top: auto` é obrigatório: com `top: 100%` herdado, o `fixed` iria para fora da tela. A última `@media (max-width: 640px)` do arquivo é a do menu, na linha ~2334. Se a última `@media (max-width: 640px)` não for a do menu, criar um bloco novo no fim do arquivo; o teste usa `lastIndexOf`.)

- [ ] **Step 4: Rodar e ver passar; conferir o que mais usa essas classes**

Run: `cd /home/user/n.360/frontend && npx vitest run && grep -rn "login-link\|toggle-context" src --include=*.js | head`
Expected: PASS em toda a suíte; os usos de `.login-link` são links de texto (o alvo maior não quebra layout) e `.toggle-context` fica dentro do painel de contexto.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/style.css frontend/test/ux-onda0-css.test.js
git commit -m "fix(ux): alvos de 44 px, cabeçalho e sino no celular"
```

---

### Task 5: Nível de risco do RIPD em português (UX-T08, `privacy.js:437`)

**Files:**
- Modify: `frontend/src/views/privacy.js:437` e a linha de import
- Create: `frontend/test/ux-onda0-ripd.test.js`

**Interfaces:**
- Consumes: `NIVEIS` de `frontend/src/views/mapa-de-risco.js:18` (`{ Low: 'Baixo', Medium: 'Médio', High: 'Alto', Critical: 'Crítico' }`).

- [ ] **Step 1: Escrever o teste que falha**

```js
import { describe, it, expect } from 'vitest';
const PRIVACY = Object.values(import.meta.glob('../src/views/privacy.js', { query: '?raw', import: 'default', eager: true }))[0];

describe('lista de RIPD', () => {
  it('o risco residual passa por NIVEIS (sem "Medium/Low" cru) e o import existe', () => {
    expect(PRIVACY).toMatch(/import \{[^}]*\bNIVEIS\b[^}]*\} from '\.\/mapa-de-risco\.js'/);
    expect(PRIVACY).toMatch(/NIVEIS\[dp\.residual_risk_level\]/);
    expect(PRIVACY).not.toMatch(/escapeHTML\(dp\.residual_risk_level \|\| '—'\)/);
  });
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `cd /home/user/n.360/frontend && npx vitest run test/ux-onda0-ripd.test.js`
Expected: FAIL.

- [ ] **Step 3: Implementar**

Em `privacy.js`, junto dos outros imports: `import { NIVEIS } from './mapa-de-risco.js';`

`privacy.js:437` trocar por:
```js
            escapeHTML(NIVEIS[dp.residual_risk_level] || dp.residual_risk_level || '—'),
```

- [ ] **Step 4: Rodar e ver passar**

Run: `cd /home/user/n.360/frontend && npx vitest run`
Expected: PASS na suíte inteira.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/views/privacy.js frontend/test/ux-onda0-ripd.test.js
git commit -m "fix(ux): risco residual do RIPD em português na lista"
```

---

### Task 6: Registro, gate e PR

**Files:**
- Modify: `CHANGELOG.md` (entrada no topo, no formato das anteriores)

- [ ] **Step 1: Entrada de changelog** descrevendo as 5 correções (toast de erro, rótulos de MFA, foco da busca da SoA, alvos e cabeçalho no celular, RIPD em português), citando "auditoria de UX/UI, Onda 0".

- [ ] **Step 2: Conferir a suíte completa e o gate de nuvem**

Run: `cd /home/user/n.360 && git branch --show-current && bash scripts/ci/gate.sh > /tmp/claude-0/-home-user/0c1d5499-e055-503d-a651-849433c76e01/scratchpad/gate-ux0.txt 2>&1; echo EXIT=$? >> /tmp/claude-0/-home-user/0c1d5499-e055-503d-a651-849433c76e01/scratchpad/gate-ux0.txt`
Expected: `EXIT=0` e nenhum `FAIL`. (Matar processo só por PID próprio.)

- [ ] **Step 3: Verificação visual**

Subir `wrangler dev --local` numa porta própria, abrir com `127.0.0.2:<porta>`, e conferir 4 capturas: toast de erro (borda vermelha), campo de senha do MFA com nome acessível, busca da SoA com anel ao Tab, Organizações e Propostas em 375 px sem rolagem horizontal da página.

- [ ] **Step 4: Branch, push, PR em rascunho** (`claude/ux-onda-0`), dono grava `gate/local` no SHA completo (copiar de `git rev-parse HEAD`), conferir com `gh api repos/resper1965/n.360/commits/<sha>/status`, marcar pronto e fazer squash-merge.

---

## Self-Review

- **Cobertura do PR-01 da seção 6:** Esta plano cobre UX-T01, T06 (MFA e `in-aval`), T07, T14, T19 (CSS), T22 (`summary`), N360-auth-01, N360-shell-09 e UX-T08 do RIPD. **Não cobre**, de propósito: T13, T21, T22 (checkboxes), `label` de `in-aval` além do aria-label, N360-auth-07, shell-11, ISO-*, OT-*, CL-*, acentos, `rotulos.js`. Eles vão para o PR-01b e PR-01c, a escrever depois de ler cada arquivo (nenhuma linha do `file:linha` desses itens foi reconferida no código).
- **Placeholders:** nenhum; o único ponto condicional é a escolha do bloco `@media` na Task 4, com instrução.
- **Consistência:** `CSS` e `bloco` nascem na Task 1 e são usados nas Tasks 3 e 4 no mesmo arquivo.
- **Risco:** o teste de `.notif-count` não afirma o deslocamento (`top: -4px`); conferir na captura da Task 6.
