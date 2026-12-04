// Modal que espera a API mostra o skeleton COM o texto "Carregando…" (DS 2.5); sem ele a caixa parece vazia.
import { describe, it, expect, vi, beforeEach } from 'vitest';

const { apiMock } = vi.hoisted(() => ({ apiMock: vi.fn() }));
vi.mock('../src/api.js', () => ({ api: apiMock, baixarArquivo: vi.fn(), abrirRelatorio: vi.fn(), API_BASE: 'http://api.test', cabecalhosAuth: () => ({}) }));

import { S } from '../src/state.js';
import '../src/globals.js';
import.meta.glob('../src/views/*.js', { eager: true });

beforeEach(() => {
    apiMock.mockReset();
    apiMock.mockReturnValue(new Promise(() => {})); // a API nunca responde: o modal fica no carregando
    document.body.innerHTML = '<div id="modal-overlay"><div id="modal"><div id="modal-content"></div></div></div>';
    S.user = { id: 'u1', role: 'consultor' };
});

describe('modais em carregamento', () => {
    it.each([
        ['Segurança (MFA)', () => window.openSecurityModal()],
        ['Editor de documento interno', () => window.openInternalDocumentEditor('e1')],
        ['Diagnóstico de prontidão', () => window.runReadinessCheck('p1')],
    ])('%s: skeleton com "Carregando…"', (_, abrir) => {
        abrir();
        const m = document.getElementById('modal-content');
        expect(m.querySelector('.loading')).not.toBeNull();
        expect(m.textContent).toContain('Carregando…');
    });
});
