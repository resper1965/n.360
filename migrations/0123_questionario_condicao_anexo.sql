-- 0123 — questionário do fornecedor: pergunta condicionada, forma de resposta e anexo (spec 2026-11-30-questionario-condicionado-e-anexo-design).
-- Aditiva: sete colunas com padrão, uma tabela, um índice e três gatilhos. Não altera linha existente: toda pergunta fica 'escolha',
-- sem condição, e todo modelo fica na versão 1 do catálogo (o código da fatia 3 leva à versão 2).
--
-- ANTES de aplicar: `npm run db:backup`.
-- DEPOIS: `PRAGMA table_info(fornecedor_modelo_perguntas)` mostra forma, depende_de e abre_com; `PRAGMA table_info(homologacao_anexos)`
-- lista 10 colunas; `SELECT count(*) FROM fornecedor_modelo_perguntas WHERE forma <> 'escolha' OR depende_de IS NOT NULL` devolve 0.
ALTER TABLE fornecedor_modelo_perguntas ADD COLUMN forma TEXT NOT NULL DEFAULT 'escolha' CHECK (forma IN ('escolha', 'texto', 'documento'));
ALTER TABLE fornecedor_modelo_perguntas ADD COLUMN depende_de TEXT;
ALTER TABLE fornecedor_modelo_perguntas ADD COLUMN abre_com TEXT CHECK (abre_com IS NULL OR abre_com IN ('positiva', 'negativa'));
ALTER TABLE homologacao_perguntas ADD COLUMN forma TEXT NOT NULL DEFAULT 'escolha' CHECK (forma IN ('escolha', 'texto', 'documento'));
ALTER TABLE homologacao_perguntas ADD COLUMN depende_de TEXT;
ALTER TABLE homologacao_perguntas ADD COLUMN abre_com TEXT CHECK (abre_com IS NULL OR abre_com IN ('positiva', 'negativa'));
ALTER TABLE fornecedor_modelos ADD COLUMN catalogo_versao INTEGER NOT NULL DEFAULT 1;

CREATE TABLE IF NOT EXISTS homologacao_anexos (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    homologacao_id TEXT NOT NULL REFERENCES homologacoes(id) ON DELETE CASCADE,
    pergunta_id TEXT NOT NULL,
    file_name TEXT NOT NULL,
    r2_key TEXT NOT NULL,
    file_hash TEXT NOT NULL,
    file_type TEXT NOT NULL CHECK (file_type IN ('pdf', 'doc', 'docx', 'png', 'jpg')),
    file_size INTEGER NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_homologacao_anexos ON homologacao_anexos(homologacao_id, pergunta_id);

-- O anexo é do fornecedor e só existe enquanto ele responde: entra só em homologação ABERTA do mesmo projeto.
CREATE TRIGGER IF NOT EXISTS homologacao_anexo_so_aberta
BEFORE INSERT ON homologacao_anexos
WHEN NOT EXISTS (SELECT 1 FROM homologacoes h WHERE h.id = NEW.homologacao_id AND h.project_id IS NEW.project_id AND h.status = 'aberta')
BEGIN
    SELECT RAISE(ABORT, 'homologacao: anexo so entra em questionario aberto');
END;
CREATE TRIGGER IF NOT EXISTS homologacao_anexo_imutavel
BEFORE UPDATE ON homologacao_anexos
BEGIN
    SELECT RAISE(ABORT, 'homologacao: anexo nao se altera');
END;
-- Depois do envio o anexo é evidência: não se apaga, nem se o questionário for cancelado depois (enviada_em fica). Aberta (o fornecedor remove) e cancelada sem envio (a manutenção purga) deixam apagar.
CREATE TRIGGER IF NOT EXISTS homologacao_anexo_fica
BEFORE DELETE ON homologacao_anexos
WHEN EXISTS (SELECT 1 FROM homologacoes h WHERE h.id = OLD.homologacao_id AND (h.enviada_em IS NOT NULL OR h.status IN ('respondida', 'concluida')))
BEGIN
    SELECT RAISE(ABORT, 'homologacao: anexo de questionario enviado nao se apaga');
END;
