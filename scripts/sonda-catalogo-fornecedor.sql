-- Só leitura. Antes e depois de publicar a fatia 3 (catálogo versão 2). Rodar: npx wrangler d1 execute niso-db --remote --file scripts/sonda-catalogo-fornecedor.sql
-- ANTES (medido em 30/11/2026): 2 organizações, 8 modelos na versão 1, 82 perguntas, todas padrão e ativas.
-- DEPOIS da primeira leitura de cada organização (abrir Fornecedores ou Modelos): modelos de questionário na versão 3 (a 2 era a fatia 3 sem a ordem das desativadas);
-- por modelo, ativas = 79 (pequeno), 141 (médio), 167 (crítico) e 12 inativas; o grande provedor segue na versão 1 com 5.
SELECT m.org_id, m.tipo, m.catalogo_versao,
       sum(p.ativa) AS ativas, sum(1 - p.ativa) AS inativas,
       sum(p.origem = 'consultoria') AS editadas, sum(p.depende_de IS NOT NULL) AS condicionadas
  FROM fornecedor_modelos m LEFT JOIN fornecedor_modelo_perguntas p ON p.modelo_id = m.id
 GROUP BY m.org_id, m.tipo, m.catalogo_versao ORDER BY m.org_id, m.tipo;
