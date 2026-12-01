import { describe, it, expect } from 'vitest';
import { montarEmail } from '../src/services/email-layout';
import { emailPedidoAprovacao } from '../src/services/emails';
import { assuntoResumo } from '../src/services/avisos-prazo';

/** Layout dos e-mails (PUB-EML-01/05/06/10). Dados fictícios. */
describe('e-mails', () => {
  const base = { assunto: 'A', titulo: 'T', motivo: 'sim.' };

  it('rótulo da tabela de fatos não fixa largura nem proíbe quebra', () => {
    const m = montarEmail({ ...base, quemPede: { nome: 'Ana', email: 'ana@x.lat' }, acao: 'Fazer', prazo: 'Hoje' });
    expect(m.html).not.toContain('width:120px');
    expect(m.html).not.toContain('white-space:nowrap');
  });

  it('dados em texto comum: sem negrito e sem mono', () => {
    const m = montarEmail({ ...base, dados: [['Título', 'Política de Segurança'], ['Papel', 'Líder SGSI']] });
    expect(m.html).toContain('Política de Segurança');
    expect(m.html).not.toMatch(/<strong>Política de Segurança<\/strong>/);
    expect(m.html).not.toMatch(/monospace[^"]*"[^>]*><strong>Política/);
  });

  it('pedido de aprovação: o tipo do item não se repete no título', () => {
    const m = emailPedidoAprovacao({ tipo: 'politica', titulo: 'Política: Política de Segurança', papel: 'ciso', nome: 'Carla', link: 'https://x.lat/', quem: { cliente: 'Cliente', pessoa: null } });
    expect(m.html).toContain('Aprovação pedida: Política de Segurança');
    expect(m.html).not.toContain('Aprovação pedida: Política:');
  });

  it('risco: o prefixo longo sai e o tipo é "Aceite de risco residual"; título legítimo com dois pontos fica inteiro', () => {
    const q = { cliente: 'Cliente', pessoa: null };
    const r = emailPedidoAprovacao({ tipo: 'risco', titulo: 'Aceite do risco residual: Vazamento (CRM)', papel: 'ceo', nome: null, link: 'https://x.lat/', quem: q });
    expect(r.html).toContain('Aprovação pedida: Vazamento (CRM)');
    expect(r.html).toContain('Aceite de risco residual');
    expect(r.html).not.toContain('>Documento<');
    const d = emailPedidoAprovacao({ tipo: 'documento', titulo: 'Documento: Plano: fase 1', papel: 'ciso', nome: null, link: 'https://x.lat/', quem: q });
    expect(d.html).toContain('Aprovação pedida: Plano: fase 1');
    const s = emailPedidoAprovacao({ tipo: 'politica', titulo: 'Plano: fase 1', papel: 'ciso', nome: null, link: 'https://x.lat/', quem: q });
    expect(s.html).toContain('Aprovação pedida: Plano: fase 1');
  });

  it('resumo de prazos tem assunto próprio (o gerador de amostras mostrava "undefined")', () => {
    expect(assuntoResumo(1)).toBe('n.360: 1 prazo para acompanhar');
    expect(assuntoResumo(0)).toBe('n.360: 0 prazos para acompanhar');
    expect(assuntoResumo(3)).toBe('n.360: 3 prazos para acompanhar');
  });
});
