import { describe, it, expect } from 'vitest';
import { tipoDoAnexo, tipoDoArquivo, MIME_ANEXO } from '../src/services/ropa-abas/anexos';

const com = (...b: number[]) => { const u = new Uint8Array(8); u.set(b); return u; };
const PDF = com(0x25, 0x50, 0x44, 0x46), PNG = com(0x89, 0x50, 0x4e, 0x47), JPG = com(0xff, 0xd8, 0xff, 0xe0), EXE = com(0x4d, 0x5a);
const TODOS = ['pdf', 'doc', 'docx', 'png', 'jpg'] as const;

describe('tipoDoArquivo', () => {
  it('confere a extensão com o conteúdo; .jpeg é jpg', () => {
    expect(tipoDoArquivo('a.PNG', PNG, TODOS)).toBe('png');
    expect(tipoDoArquivo('foto.jpeg', JPG, TODOS)).toBe('jpg');
    expect(tipoDoArquivo('foto.jpg', JPG, TODOS)).toBe('jpg');
    expect(tipoDoArquivo('a.pdf', PDF, TODOS)).toBe('pdf');
  });
  it('executável renomeado, extensão trocada e tipo fora dos aceitos são recusados', () => {
    expect(tipoDoArquivo('a.pdf', EXE, TODOS)).toBeNull();
    expect(tipoDoArquivo('a.png', JPG, TODOS)).toBeNull();
    expect(tipoDoArquivo('a.png', PNG, ['pdf'])).toBeNull();
    expect(tipoDoArquivo('sem-extensao', PDF, TODOS)).toBeNull();
  });
  it('os outros anexos do sistema seguem só com PDF e Word', () => {
    expect(tipoDoAnexo('a.png', PNG)).toBeNull();
    expect(tipoDoAnexo('a.pdf', PDF)).toBe('pdf');
    expect(MIME_ANEXO.jpg).toBe('image/jpeg');
  });
});
