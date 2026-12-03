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
  const fim = linhas.findIndex((l, i) => i > ini && /^  [a-z]+:$/.test(l));
  return linhas.slice(ini + 1, fim < 0 ? undefined : fim).join('\n') + '\n';
};
const NOMES = ['pendente', 'gate', 'status'];

describe('gate.yml', () => {
  it('encontrou os arquivos e os tres jobs', () => {
    expect(gate.length).toBeGreaterThan(100);
    expect(gateSh.length).toBeGreaterThan(100);
    for (const n of NOMES) expect(job(n).length).toBeGreaterThan(20);
    expect([...bloco('jobs').matchAll(/^  ([a-z]+):\n/gm)].map((m) => m[1])).toEqual(NOMES);
  });

  it('o unico gatilho e pull_request para a main (sem pull_request_target)', () => {
    const on = bloco('on');
    expect([...on.matchAll(/^  (\w+):/gm)].map((m) => m[1])).toEqual(['pull_request']);
    expect(on).toMatch(/branches: \[main\]/);
    expect(on).toMatch(/types: \[opened, synchronize, reopened, ready_for_review, edited\]/);
    expect(semComentario).not.toMatch(/pull_request_target/);
  });

  it('todo job tem o interruptor, so PR do mesmo repositorio e fora de rascunho', () => {
    for (const n of NOMES) {
      const j = job(n);
      expect(j, n).toMatch(/if: .*vars\.GATE_NO_ACTIONS == 'true'/);
      expect(j, n).toMatch(/github\.event\.pull_request\.head\.repo\.full_name == github\.repository/);
      expect(j, n).toMatch(/github\.event\.pull_request\.draft == false/);
      // `edited` so vale quando mudou a base; titulo/descricao nao re-disparam o gate de 25-35 min.
      expect(j, n).toMatch(/\(github\.event\.action != 'edited' \|\| github\.event\.changes\.base != null\)/);
    }
  });

  it('o job status roda mesmo com o gate reprovado, mas nao quando cancelado', () => {
    expect(job('status')).toMatch(/needs: gate/);
    expect(job('status')).toMatch(/if: \$\{\{ !cancelled\(\) &&.* \}\}$/m);
    expect(job('status')).not.toMatch(/always\(\)/);
  });

  it('permissao padrao so le; statuses write apenas em pendente e status', () => {
    expect(bloco('permissions').trim()).toBe('contents: read');
    expect(job('gate')).not.toMatch(/statuses:/);
    expect(job('gate')).toMatch(/permissions:\s*\n\s+contents: read\s*\n/);
    for (const n of ['pendente', 'status']) {
      const perms = /permissions:\s*\n((?:\s+\w[\w-]*: \w+\s*\n)+)/.exec(job(n))?.[1].split('\n').map((l) => l.trim()).filter(Boolean);
      expect(perms, n).toEqual(['statuses: write']);
    }
    expect(semComentario).not.toMatch(/secrets\./);
  });

  it('o job gate nao tem token nem grava status; pendente e status nao fazem checkout', () => {
    const g = job('gate');
    expect(g).not.toMatch(/GH_TOKEN|github\.token|GITHUB_TOKEN|gh api/);
    expect(g).toMatch(/GATE_SEM_STATUS: '1'/);
    expect(g).toMatch(/bash scripts\/ci\/gate\.sh/);
    expect(g).toMatch(/ref: \$\{\{ github\.event\.pull_request\.head\.sha \}\}/);
    expect(g).toMatch(/persist-credentials: false/);
    expect(g).toMatch(/timeout-minutes: 60/);
    for (const n of ['pendente', 'status']) {
      expect(job(n), n).not.toMatch(/\buses:|npm ci|scripts\/ci\/gate/);
      expect(job(n), n).toMatch(/statuses\/\$HEAD_SHA/);
      expect(job(n), n).toMatch(/HEAD_SHA: \$\{\{ github\.event\.pull_request\.head\.sha \}\}/);
    }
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
