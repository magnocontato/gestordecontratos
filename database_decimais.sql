
-- Reversão da precisão decimal para valores financeiros (2 casas decimais)

-- Tabela de Contratos
ALTER TABLE public.contracts 
ALTER COLUMN valor TYPE DECIMAL(20, 2);

-- Tabela de Itens de Contrato (Projetos)
ALTER TABLE public.projects 
ALTER COLUMN valor_unitario TYPE DECIMAL(20, 2),
ALTER COLUMN valor_total TYPE DECIMAL(20, 2);

-- Tabela de Aditivos
ALTER TABLE public.addendums 
ALTER COLUMN valor_aditivo TYPE DECIMAL(20, 2);

-- Tabela de Itens do Boletim de Medição (BMM)
ALTER TABLE public.bmm_itens 
ALTER COLUMN valor_unitario TYPE DECIMAL(20, 2),
ALTER COLUMN valor_total_item TYPE DECIMAL(20, 2);
