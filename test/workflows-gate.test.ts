// Catraca de seguranca do gate.yml. O job `gate` executa codigo do PR (npm ci, testes): nele NAO pode haver token com escrita.
// Quem escreve o status `gate/local` (que a ruleset da `main` exige) e o job `status`, sem checkout. Interruptor: so liga com a
// variavel de repositorio GATE_NO_ACTIONS=true (o Actions esta ligado no repo: workflow novo chegaria ativo sem ele).
// Limite conhecido: com `pull_request` vale o gate.yml/gate.sh do HEAD do PR; o status protege contra acidente, nao contra
// quem escreve o PR (docs/superpowers/plans/2026-12-03-gate-no-actions.md).
import { describe, it, expect } from 'vitest';

const bruto = (glob: Record<string, string>) => Object.values(glob)[0] ?? '';
const gate = bruto(
  import.meta.glob('../.github/workflows/gate.yml', { query: '?raw', import: 'default', eager: true }) as Record<string, string>,
);
const gateSh = bruto(
  import.meta.glob('../scripts/ci/gate.sh', { query: '?raw', import: 'default', eager: true }) as Record<string, string>,
);

const yml = gate.replace(/\r\n/g, '\n');
const semComentario = yml.split('\n').filter((l) => !/^\s*#/.test(l)).join('\n');
const bloco = (chave: string) => new RegExp(`^${chave}:\\s*\\n((?:[ \\t]+.*\\n|\\s*\\n)*)`, 'm').exec(semComentario)?.[1] ?? '';
/** Texto de um job: de `  nome:` ate o proximo job (ou o fim). */
const job = (nome: string) => {
  const linhas = bloco('jobs').split('\n');
  const ini = linhas.findIndex((l) => l === `  ${nome}:`);
  expect(ini, `job ${nome}`).toBeGreaterThanOrEqual(0);
  const fim = linhas.findIndex((l, i) => i > ini && /^  [a-z0-9-]+:$/.test(l));
  return linhas.slice(ini + 1, fim < 0 ? undefined : fim).join('\n') + '\n';
};
const NOMES = ['pendente', 'escopo', 'tipos-e-build', 'frontend', 'backend', 'e2e', 'status'];
const EXECUTAM = ['tipos-e-build', 'frontend', 'backend', 'e2e']; // rodam codigo do PR: sem token com escrita
const PESADOS = ['frontend', 'backend', 'e2e'];

describe('gate.yml', () => {
  it('encontrou os arquivos e os sete jobs', () => {
    expect(gate.length).toBeGreaterThan(100);
    expect(gateSh.length).toBeGreaterThan(100);
    for (const n of NOMES) expect(job(n).length).toBeGreaterThan(20);
    expect([...bloco('jobs').matchAll(/^  ([a-z0-9-]+):\n/gm)].map((m) => m[1])).toEqual(NOMES);
  });

  it('o unico gatilho e pull_request para a main (sem pull_request_target)', () => {
    const on = bloco('on');
    expect([...on.matchAll(/^  (\w+):/gm)].map((m) => m[1])).toEqual(['pull_request']);
    expect(on).toMatch(/branches: \[main\]/);
    expect(on).toMatch(/types: \[opened, synchronize, reopened, ready_for_review\]/);
    expect(on).not.toMatch(/edited/); // um run `edited` cancelaria o gate em andamento e deixaria `pending`
    expect(semComentario).not.toMatch(/pull_request_target/);
  });

  it('todo job tem o interruptor, so PR do mesmo repositorio e fora de rascunho', () => {
    for (const n of NOMES) {
      const j = job(n);
      expect(j, n).toMatch(/if: .*vars\.GATE_NO_ACTIONS == 'true'/);
      expect(j, n).toMatch(/github\.event\.pull_request\.head\.repo\.full_name == github\.repository/);
      expect(j, n).toMatch(/github\.event\.pull_request\.draft == false/);
      expect(j, n).not.toMatch(/edited|changes\.base/);
    }
  });

  it('status depende de todos os jobs e roda mesmo com falha, mas nao quando cancelado', () => {
    const st = job('status');
    const needs = /needs: \[([^\]]*)\]/.exec(st)?.[1].split(',').map((x) => x.trim());
    expect(needs).toEqual(NOMES.filter((n) => n !== 'status'));
    expect(st).toMatch(/if: \$\{\{ !cancelled\(\) &&.* \}\}$/m);
    expect(st).not.toMatch(/always\(\)/);
    // so documentacao: os pesados podem ficar skipped; o resto exige success
    expect(st).toMatch(/SO_DOC.*= "true".*= "skipped"/);
  });

  it('permissao padrao so le; statuses write apenas em pendente e status', () => {
    expect(bloco('permissions').trim()).toBe('contents: read');
    for (const n of EXECUTAM) {
      expect(job(n), n).not.toMatch(/statuses:/);
      expect(job(n), n).toMatch(/permissions:\s*\n\s+contents: read\s*\n/);
    }
    expect(job('escopo')).not.toMatch(/statuses:|contents: write/);
    for (const n of ['pendente', 'status']) {
      const perms = /permissions:\s*\n((?:\s+\w[\w-]*: \w+\s*\n)+)/.exec(job(n))?.[1].split('\n').map((l) => l.trim()).filter(Boolean);
      expect(perms, n).toEqual(['statuses: write']);
    }
    expect(semComentario).not.toMatch(/secrets\./);
  });

  it('os jobs que rodam codigo nao tem token nem gravam status; pendente e status nao fazem checkout', () => {
    for (const n of EXECUTAM) {
      const g = job(n);
      expect(g, n).not.toMatch(/GH_TOKEN|github\.token|GITHUB_TOKEN|gh api/);
      expect(g, n).toMatch(/GATE_SEM_STATUS: '1'/);
      expect(g, n).toMatch(new RegExp(`GATE_PASSO: ${n}\\n`));
      expect(g, n).toMatch(/bash scripts\/ci\/gate\.sh/);
      expect(g, n).toMatch(/ref: \$\{\{ github\.event\.pull_request\.head\.sha \}\}/);
      expect(g, n).toMatch(/persist-credentials: false/);
      expect(g, n).toMatch(/timeout-minutes: \d+/);
    }
    for (const n of ['pendente', 'status']) {
      expect(job(n), n).not.toMatch(/\buses:|npm ci|scripts\/ci\/gate/);
      expect(job(n), n).toMatch(/statuses\/\$HEAD_SHA/);
      expect(job(n), n).toMatch(/HEAD_SHA: \$\{\{ github\.event\.pull_request\.head\.sha \}\}/);
    }
  });

  it('backend roda em matriz de 4 fatias que somam a suite (1/4 a 4/4)', () => {
    const b = job('backend');
    expect(b).toMatch(/fail-fast: false/);
    expect(b).toMatch(/shard: \[1, 2, 3, 4\]/);
    expect(b).toMatch(/GATE_SHARD: \$\{\{ matrix\.shard \}\}\/4/);
    expect(gateSh).toMatch(/\$\{GATE_SHARD:\+--shard=\$GATE_SHARD\}/);
    expect(gateSh).toMatch(/case "\$\{GATE_SHARD:-1\/1\}" in 1\/\*\)/); // o teste de desempenho roda so na fatia 1
  });

  it('gate.sh: GATE_PASSO escolhe os grupos; sem ela roda tudo e grava status', () => {
    expect(gateSh).toMatch(/quer\(\) \{ \[ -z "\$\{GATE_PASSO:-\}" \]/);
    for (const n of ['tipos-e-build', 'frontend', 'backend', 'e2e']) expect(gateSh).toMatch(new RegExp(`quer ${n}`));
    expect(gateSh).toMatch(/\[ -n "\$\{GATE_PASSO:-\}" \] && return 0/); // passo isolado nunca marca o commit
  });

  it('escopo lista os arquivos pela API sem checkout, e os pesados dependem da saida dele', () => {
    const e = job('escopo');
    expect(e).not.toMatch(/\buses:|npm ci|scripts\/ci\/gate/);
    expect(e).toMatch(/gh api --paginate "repos\/\$GITHUB_REPOSITORY\/pulls\/\$PR\/files"/);
    expect(e).toMatch(/grep -qvE '\^docs\/\(superpowers\|auditoria-ux\)\/\|\^\(AGENTS\|CHANGELOG\|README\)\\\.md\$'/);
    expect(e).toMatch(/so_doc: \$\{\{ steps\.lista\.outputs\.so_doc \}\}/);
    for (const n of EXECUTAM) expect(job(n), n).toMatch(/needs: escopo\n/);
    for (const n of PESADOS) expect(job(n), n).toMatch(/if: .*needs\.escopo\.outputs\.so_doc != 'true'/);
    expect(job('tipos-e-build')).not.toMatch(/so_doc/); // tipos e build rodam sempre
  });

  it('cache do npm (tres lockfiles) e do navegador do Playwright (chave pela versao)', () => {
    for (const n of EXECUTAM) {
      const j = job(n);
      expect(j, n).toMatch(/cache: npm/);
      for (const l of ['package-lock.json', 'frontend/package-lock.json', 'mcp-server-niso/package-lock.json']) expect(j, n).toContain(`            ${l}\n`);
    }
    const e = job('e2e');
    expect(e).toMatch(/path: ~\/\.cache\/ms-playwright/);
    expect(e).toMatch(/key: playwright-\$\{\{ runner\.os \}\}-\$\{\{ steps\.pw\.outputs\.versao \}\}/);
    expect(e).toMatch(/frontend\/package-lock\.json'\)\.packages\['node_modules\/playwright-core'\]\.version/);
  });

  it('cancela a execucao antiga do mesmo PR', () => {
    expect(semComentario).toMatch(/concurrency:\s*\n\s+group: gate-\$\{\{ github\.event\.pull_request\.number \}\}\s*\n\s+cancel-in-progress: true/);
  });

  it('o gate.sh continua gravando no HEAD por padrao e so liga --with-deps com 1', () => {
    expect(gateSh).toMatch(/SHA=\$\(git rev-parse HEAD\)/);
    expect(gateSh).toMatch(/\[ "\$\{GATE_SEM_STATUS:-0\}" = "1" \] && return 0/);
    expect(gateSh).toMatch(/--maxWorkers=\$\{GATE_BACKEND_WORKERS:-8\}/);
    expect(gateSh).toMatch(/\[ "\$\{GATE_PLAYWRIGHT_DEPS:-0\}" = "1" \]/);
  });
});
