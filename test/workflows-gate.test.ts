// Catraca de seguranca do gate.yml: o job executa codigo do PR com um token que escreve o status `gate/local`, que a ruleset da
// `main` exige. Cada ponto abaixo, se afrouxado, deixa codigo de fora (ou um status falso) liberar o merge.
// O gate.yml e um workflow de PR que roda codigo do PR: um PR pode editar o proprio workflow. Mitigacao no
// docs/superpowers/plans/2026-12-03-gate-no-actions.md (dono revisa e mergeia todo PR; CODEOWNERS cobre /.github/).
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

describe('gate.yml', () => {
  it('encontrou os arquivos', () => {
    expect(gate.length).toBeGreaterThan(100);
    expect(gateSh.length).toBeGreaterThan(100);
  });

  it('dispara so em pull_request para a main, sem pull_request_target nem outros gatilhos', () => {
    const on = bloco('on');
    expect(on).toMatch(/^\s+pull_request:/m);
    expect(on).toMatch(/branches: \[main\]/);
    expect(on).toMatch(/types: \[opened, synchronize, reopened, ready_for_review\]/);
    expect(on).not.toMatch(/push:|schedule:|workflow_dispatch:|workflow_run:/);
    expect(semComentario).not.toMatch(/pull_request_target/);
  });

  it('permissoes minimas: contents read e statuses write, nada mais', () => {
    const linhas = bloco('permissions').split('\n').map((l) => l.trim()).filter(Boolean);
    expect(linhas.sort()).toEqual(['contents: read', 'statuses: write']);
    expect(semComentario).not.toMatch(/^[ \t]+permissions:/m); // nenhum job amplia
    expect(semComentario).not.toMatch(/secrets\./);
  });

  it('so PR do proprio repositorio e fora de rascunho', () => {
    expect(semComentario).toMatch(/if: github\.event\.pull_request\.head\.repo\.full_name == github\.repository/);
    expect(semComentario).toMatch(/github\.event\.pull_request\.draft == false/);
  });

  it('cancela a execucao antiga do mesmo PR e tem limite de tempo', () => {
    expect(semComentario).toMatch(/concurrency:\s*\n\s+group: gate-\$\{\{ github\.event\.pull_request\.number \}\}\s*\n\s+cancel-in-progress: true/);
    expect(semComentario).toMatch(/timeout-minutes: 60/);
  });

  it('faz checkout do SHA da cabeca do PR, sem deixar credencial no git', () => {
    expect(semComentario).toMatch(/ref: \$\{\{ github\.event\.pull_request\.head\.sha \}\}/);
    expect(semComentario).toMatch(/persist-credentials: false/);
  });

  it('roda o gate.sh de verdade e confere o status no mesmo SHA', () => {
    expect(semComentario).toMatch(/bash scripts\/ci\/gate\.sh/);
    expect(semComentario).toMatch(/GH_TOKEN: \$\{\{ github\.token \}\}/);
    expect(semComentario).toMatch(/statuses" --jq/);
    expect(semComentario).toMatch(/HEAD_SHA: \$\{\{ github\.event\.pull_request\.head\.sha \}\}/);
    expect(semComentario).not.toMatch(/GATE_SEM_STATUS/);
  });

  it('o gate.sh continua sem GATE_SEM_STATUS por padrao e grava no HEAD do checkout', () => {
    expect(gateSh).toMatch(/SHA=\$\(git rev-parse HEAD\)/);
    expect(gateSh).toMatch(/\[ "\$\{GATE_SEM_STATUS:-0\}" = "1" \] && return 0/);
    expect(gateSh).toMatch(/--maxWorkers=\$\{GATE_BACKEND_WORKERS:-8\}/);
  });
});
