
-- Adição de campos de tributos na tabela de contratos
ALTER TABLE public.contracts 
ADD COLUMN irpj DECIMAL(20, 2),
ADD COLUMN csll DECIMAL(20, 2),
ADD COLUMN pis_pasep DECIMAL(20, 2),
ADD COLUMN cofins DECIMAL(20, 2),
ADD COLUMN ipi DECIMAL(20, 2),
ADD COLUMN icms DECIMAL(20, 2),
ADD COLUMN issqn DECIMAL(20, 2);
