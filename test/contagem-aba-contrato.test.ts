import { describe, it, expect, beforeAll } from 'vitest';
import { env } from 'cloudflare:test';
import { diaMaisSP } from '../src/services/hoje';
import { visaoDoEncarregado } from '../src/services/encarregado';
import { listarPedidos } from '../src/services/titular-pedidos';
import { listarIncidentes } from '../src/services/incidentes';
import { applySchema } from './helpers/d1';
// @ts-expect-error módulo do frontend, JS puro
import { pedidosATratar, comunicacoesATratar, comunicacoesAtrasadas } from '../frontend/src/contagem-aba.js';

// Contrato (UX 3.1): o número da aba é o do selo do menu, sobre os mesmos dados.
describe('contagem da aba = selo do menu', () => {
  beforeAll(async () => {
    await applySchema();
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO projects (id, client_name, standards, org_role, status) VALUES ('ca1','A','ISO 27701','controller','Active')`),
      env.DB.prepare(`INSERT INTO parametros_legais (chave, valor, unidade, fonte, revisado_em, revisado_por) VALUES ('incidente.comunicacao_anpd', 72, 'horas', 'F', '2026-10-01', 'X'), ('incidente.comunicacao_titular', 72, 'horas', 'F', '2026-10-01', 'X')`),
      env.DB.prepare(`INSERT INTO titular_pedidos (id, project_id, protocolo, tipo, recebido_em, prazo_em, status, respondido_em) VALUES
        ('a1','ca1','PT-1','acesso','2026-09-01',?1,'recebido',NULL), ('a2','ca1','PT-2','acesso','2026-09-01',?2,'em_andamento',NULL), ('a3','ca1','PT-3','acesso','2026-09-01',?3,'recebido',NULL),
        ('a4','ca1','PT-4','acesso','2026-09-01',NULL,'recebido',NULL), ('a5','ca1','PT-5','acesso','2026-09-01',?1,'respondido','2026-09-05')`).bind(diaMaisSP(-5), diaMaisSP(7), diaMaisSP(8)),
      env.DB.prepare(`INSERT INTO incidentes (id, project_id, protocolo, titulo, ciencia_em, prazo_anpd_em, prazo_titular_em, status, risco_titular) VALUES
        ('i1','ca1','IN-1','Atrasado','2026-09-01',?1,?1,'avaliado','relevante'), ('i2','ca1','IN-2','Sem prazo','2026-10-01',NULL,NULL,'aberto',NULL),
        ('i3','ca1','IN-3','Baixo','2026-09-01',?1,?1,'avaliado','baixo'), ('i4','ca1','IN-4','Encerrado','2026-09-01',?1,?1,'encerrado','baixo')`).bind(diaMaisSP(-2)),
    ]);
  });

  it('pedidos e comunicações de incidente batem com exigem_atencao, comunicacoes_pendentes e comunicacoes_atrasadas', async () => {
    const v = await visaoDoEncarregado(env.DB, 'ca1');
    const pedidos = await listarPedidos(env.DB, 'ca1');
    const incidentes = await listarIncidentes(env.DB, 'ca1');
    expect(v.pedidos_titular.exigem_atencao).toBe(2); // atrasado e o que vence em 7 dias (borda); o de 8 dias, o sem prazo e o respondido ficam de fora
    expect(pedidosATratar(pedidos)).toBe(v.pedidos_titular.exigem_atencao);
    expect(comunicacoesATratar(incidentes)).toBe(v.incidentes.comunicacoes_pendentes);
    expect(comunicacoesAtrasadas(incidentes)).toBe(v.incidentes.comunicacoes_atrasadas);
  });
});
