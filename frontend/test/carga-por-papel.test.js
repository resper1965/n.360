// Etapa 5b.4: o que a carga inicial pede por entrada. O Início do n.360 e o n.ot não pedem controles nem estatísticas do n.iso.
import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';

const { apiMock } = vi.hoisted(() => ({ apiMock: vi.fn() }));
vi.mock('../src/api.js', () => ({ api: apiMock, API_BASE: 'http://api.test' }));
vi.mock('../src/router.js', () => ({ navigate: vi.fn(), render: vi.fn() }));

import { S } from '../src/state.js';

beforeAll(async () => {
    vi.stubGlobal('MutationObserver', class { observe() {} disconnect() {} takeRecords() { return []; } });
    document.body.innerHTML = '<div id="content"></div>';
    await import('../src/globals.js');
});
beforeEach(() => { apiMock.mockReset(); apiMock.mockResolvedValue([]); S.user = { id: 'u1', role: 'org_user' }; });
afterEach(() => history.replaceState(null, '', '/'));

const pedidos = async (caminho) => {
    history.replaceState(null, '', caminho);
    await window.loadAll();
    return apiMock.mock.calls.map(([, url]) => url);
};

describe('loadAll por entrada', () => {
    it.each(['/', '/ot'])('%s: sem controles nem estatísticas', async (caminho) => {
        const urls = await pedidos(caminho);
        expect(urls).toContain('/api/v1/projects');
        expect(urls).not.toContain('/api/v1/controls');
        expect(urls).not.toContain('/api/v1/dashboard/stats');
    });
    it.each(['/iso', '/privacy'])('%s: mantém controles e estatísticas', async (caminho) => {
        const urls = await pedidos(caminho);
        expect(urls).toContain('/api/v1/controls');
        expect(urls).toContain('/api/v1/dashboard/stats');
    });
});
