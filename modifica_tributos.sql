-- Alteração da tabela contracts para inclusão do campo INSS e Transparência Fiscal
ALTER TABLE public.contracts 
ADD COLUMN inss DECIMAL(20, 2),
ADD COLUMN transparencia_fiscal TEXT;
